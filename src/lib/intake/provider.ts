import { INTAKE_JSON_SCHEMA } from "./schema";

export interface IntakeLlmCallArgs {
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens: number;
  timeoutMs: number;
}

export interface IntakeLlmCallResult {
  rawText: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface IntakeLlmProvider {
  readonly providerName: "anthropic" | "openai" | "google";
  readonly modelId: string;
  extractWorkload(args: IntakeLlmCallArgs): Promise<IntakeLlmCallResult>;
}

export class IntakeProviderError extends Error {
  readonly code: "missing_key" | "timeout" | "upstream_error";
  constructor(
    code: "missing_key" | "timeout" | "upstream_error",
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

export class AnthropicIntakeProvider implements IntakeLlmProvider {
  readonly providerName = "anthropic" as const;
  readonly modelId = "claude-haiku-5-5";
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async extractWorkload(args: IntakeLlmCallArgs): Promise<IntakeLlmCallResult> {
    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.modelId,
          max_tokens: args.maxOutputTokens,
          system: args.systemPrompt,
          messages: [{ role: "user", content: args.userPrompt }],
          output_config: {
            format: {
              type: "json_schema",
              schema: INTAKE_JSON_SCHEMA,
            },
          },
        }),
        signal: AbortSignal.timeout(args.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new IntakeProviderError("timeout", "LLM intake request timed out.");
      }
      throw new IntakeProviderError(
        "upstream_error",
        err instanceof Error ? err.message : "Network error calling Anthropic.",
      );
    }

    if (!res.ok) {
      throw new IntakeProviderError(
        "upstream_error",
        `Anthropic API returned HTTP ${res.status}.`,
      );
    }

    const data = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const rawText =
      data.content?.find((c) => c.type === "text")?.text ?? "";
    return {
      rawText,
      inputTokens: data.usage?.input_tokens,
      outputTokens: data.usage?.output_tokens,
    };
  }
}

export class OpenAIIntakeProvider implements IntakeLlmProvider {
  readonly providerName = "openai" as const;
  readonly modelId = "gpt-6-luna";
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async extractWorkload(args: IntakeLlmCallArgs): Promise<IntakeLlmCallResult> {
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.modelId,
          max_completion_tokens: args.maxOutputTokens,
          reasoning_effort: "low",
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "workload_intake",
              strict: true,
              schema: INTAKE_JSON_SCHEMA,
            },
          },
          messages: [
            { role: "system", content: args.systemPrompt },
            { role: "user", content: args.userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(args.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new IntakeProviderError("timeout", "LLM intake request timed out.");
      }
      throw new IntakeProviderError(
        "upstream_error",
        err instanceof Error ? err.message : "Network error calling OpenAI.",
      );
    }

    if (!res.ok) {
      throw new IntakeProviderError(
        "upstream_error",
        `OpenAI API returned HTTP ${res.status}.`,
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      rawText: data.choices?.[0]?.message?.content ?? "",
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
    };
  }
}

/**
 * Defaults to claude-haiku-5-5 (Anthropic). Set INTAKE_PROVIDER=openai if using OPENAI_API_KEY.
 */
export function createIntakeProviderFromEnv(): IntakeLlmProvider {
  const configured = (process.env.INTAKE_PROVIDER ?? "anthropic").toLowerCase();
  if (configured === "openai") {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      throw new IntakeProviderError("missing_key", "OPENAI_API_KEY is not configured.");
    }
    return new OpenAIIntakeProvider(key);
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new IntakeProviderError("missing_key", "ANTHROPIC_API_KEY is not configured.");
  }
  return new AnthropicIntakeProvider(key);
}
