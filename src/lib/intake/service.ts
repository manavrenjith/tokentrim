import { PRICING_CHECKED_DATE } from "@/data/pricing";
import { buildIntakeSystemPrompt, buildIntakeUserPrompt } from "./prompt";
import {
  IntakeProviderError,
  type IntakeLlmProvider,
} from "./provider";
import type { RateLimiter } from "./rate-limit";
import {
  INTAKE_TIMEOUT_MS,
  IntakeRequestSchema,
  MAX_INTAKE_OUTPUT_TOKENS,
  parseAndValidateIntakeOutput,
  type ParsedIntakeResult,
} from "./schema";
import {
  computeWorstCaseIntakeMicroUsd,
  getDailyCapMicroUsd,
  type SpendCapStore,
} from "./spend-cap";

export interface IntakeHttpResponse {
  status: number;
  body:
    | ({ ok: true } & ParsedIntakeResult)
    | { ok: false; code: string; error: string };
}

export interface IntakeServiceDeps {
  clientIp: string;
  providerFactory: () => IntakeLlmProvider;
  spendCapStore: SpendCapStore;
  rateLimiter: RateLimiter;
  asOfDate?: string;
}

export async function handleIntakeRequest(
  rawBody: unknown,
  deps: IntakeServiceDeps,
): Promise<IntakeHttpResponse> {
  // 1. Validate request body & max input length
  const parsedReq = IntakeRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    return {
      status: 400,
      body: {
        ok: false,
        code: "invalid_input",
        error: parsedReq.error.issues[0]?.message ?? "Invalid description.",
      },
    };
  }

  // 2. Distributed per-IP rate limit (hashed IP)
  const rate = await deps.rateLimiter.check("intake", deps.clientIp);
  if (!rate.allowed) {
    if (rate.unavailable) {
      return {
        status: 503,
        body: {
          ok: false,
          code: "rate_limit_unavailable",
          error:
            "AI intake rate limiter is temporarily unavailable. Please use the manual form below.",
        },
      };
    }
    return {
      status: 429,
      body: {
        ok: false,
        code: "rate_limited",
        error: `Too many AI intake requests. Please wait ${rate.retryAfterSeconds}s or use the manual form below.`,
      },
    };
  }

  // 3. Instantiate provider (fails cleanly if API key is missing)
  let provider: IntakeLlmProvider;
  try {
    provider = deps.providerFactory();
  } catch (err) {
    const message =
      err instanceof IntakeProviderError
        ? err.message
        : "AI intake provider is not configured.";
    return {
      status: 503,
      body: { ok: false, code: "provider_unavailable", error: message },
    };
  }

  // 4. Atomic daily spend cap reservation BEFORE calling the model (fail closed)
  const asOfDate = deps.asOfDate ?? PRICING_CHECKED_DATE;
  const todayUtc = new Date().toISOString().slice(0, 10);
  const reserveMicroUsd = computeWorstCaseIntakeMicroUsd(
    provider.modelId,
    asOfDate,
  );
  const capMicroUsd = getDailyCapMicroUsd();

  const reservation = await deps.spendCapStore.reserve(
    todayUtc,
    reserveMicroUsd,
    capMicroUsd,
  );
  if (!reservation.allowed) {
    const isCap = reservation.reason === "cap_reached";
    return {
      status: isCap ? 429 : 503,
      body: {
        ok: false,
        code: isCap ? "daily_cap_reached" : "spend_cap_unavailable",
        error: isCap
          ? "Daily AI intake budget has been reached. Please fill in the manual form below."
          : "AI intake budget guard is temporarily unavailable. Please use the manual form below.",
      },
    };
  }

  // 5. Call LLM with bounded output tokens and timeout
  let rawText: string;
  try {
    const result = await provider.extractWorkload({
      systemPrompt: buildIntakeSystemPrompt(),
      userPrompt: buildIntakeUserPrompt(parsedReq.data.description),
      maxOutputTokens: MAX_INTAKE_OUTPUT_TOKENS,
      timeoutMs: INTAKE_TIMEOUT_MS,
    });
    rawText = result.rawText;
  } catch (err) {
    if (err instanceof IntakeProviderError && err.code === "timeout") {
      return {
        status: 504,
        body: {
          ok: false,
          code: "timeout",
          error: "AI intake timed out. Please try again or use the manual form below.",
        },
      };
    }
    return {
      status: 502,
      body: {
        ok: false,
        code: "upstream_error",
        error: "AI intake failed to reach the model. Please use the manual form below.",
      },
    };
  }

  // 6. Validate JSON + Zod schema + verified catalog model IDs
  try {
    const validated = parseAndValidateIntakeOutput(rawText);
    return {
      status: 200,
      body: {
        ok: true,
        ...validated,
      },
    };
  } catch (err) {
    return {
      status: 422,
      body: {
        ok: false,
        code: "invalid_model_output",
        error:
          err instanceof Error
            ? `${err.message} Please fill in the manual form below.`
            : "AI output could not be validated. Please use the manual form below.",
      },
    };
  }
}
