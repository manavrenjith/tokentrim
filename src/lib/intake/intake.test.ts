import { describe, expect, it } from "vitest";
import { IntakeProviderError, type IntakeLlmProvider } from "./provider";
import { MemoryRateLimiter } from "./rate-limit";
import { handleIntakeRequest } from "./service";
import type { SpendCapStore, SpendReservationResult } from "./spend-cap";

class MemorySpendCapStore implements SpendCapStore {
  reserved = 0;
  failClosed = false;

  async reserve(
    _spendDate: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<SpendReservationResult> {
    if (this.failClosed) {
      return { allowed: false, reason: "store_unavailable" };
    }
    if (this.reserved + reserveMicroUsd > capMicroUsd) {
      return { allowed: false, reason: "cap_reached" };
    }
    this.reserved += reserveMicroUsd;
    return { allowed: true };
  }
}

function mockProvider(
  impl: IntakeLlmProvider["extractWorkload"],
): IntakeLlmProvider {
  return {
    providerName: "anthropic",
    modelId: "claude-haiku-5-5",
    extractWorkload: impl,
  };
}

const VALID_PAYLOAD = JSON.stringify({
  lines: [
    {
      label: "Support Bot",
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 40000,
      avgInputTokens: 2500,
      avgOutputTokens: 350,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
      inferredFields: ["provider", "modelId", "avgInputTokens", "avgOutputTokens"],
      assumptions: [
        "Mapped 'GPT-4-class' to gpt-6.2-sol (OpenAI mid-tier equivalent in catalog).",
      ],
    },
    {
      label: "Nightly Ticket Tagger",
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 200000,
      avgInputTokens: 500,
      avgOutputTokens: 50,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.2,
      batchEligibleShare: 1.0,
      inferredFields: ["provider", "modelId", "avgInputTokens", "avgOutputTokens"],
      assumptions: [],
    },
  ],
  assumptions: [],
});

describe("AI intake service", () => {
  it("1. parses valid structured JSON output and flags GPT-4-class assumption", async () => {
    const store = new MemorySpendCapStore();
    const res = await handleIntakeRequest(
      {
        description:
          "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
      },
      {
        clientIp: "1.2.3.4",
        providerFactory: () => mockProvider(async () => ({ rawText: VALID_PAYLOAD })),
        spendCapStore: store,
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    if (res.body.ok) {
      expect(res.body.lines).toHaveLength(2);
      expect(res.body.lines[0].inferredFields).toContain("modelId");
      expect(res.body.assumptions.some((a) => a.includes("GPT-4-class"))).toBe(true);
    }
  });

  it("2. rejects bad JSON from the model with 422", async () => {
    const res = await handleIntakeRequest(
      { description: "We run a chatbot with 10k requests per month." },
      {
        clientIp: "1.2.3.4",
        providerFactory: () => mockProvider(async () => ({ rawText: "{not valid json" })),
        spendCapStore: new MemorySpendCapStore(),
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
    if (!res.body.ok) expect(res.body.code).toBe("invalid_model_output");
  });

  it("3. rejects schema mismatch from the model with 422", async () => {
    const badSchema = JSON.stringify({
      lines: [
        {
          label: "Bot",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 2.5, // invalid (>1)
          batchEligibleShare: 0,
        },
      ],
    });

    const res = await handleIntakeRequest(
      { description: "We run a chatbot with 10k requests per month." },
      {
        clientIp: "1.2.3.4",
        providerFactory: () => mockProvider(async () => ({ rawText: badSchema })),
        spendCapStore: new MemorySpendCapStore(),
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
  });

  it("4. rejects unknown / invented model IDs with 422", async () => {
    const unknownModel = JSON.stringify({
      lines: [
        {
          label: "Bot",
          provider: "openai",
          modelId: "gpt-99-invented",
          requestsPerMonth: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.2,
          batchEligibleShare: 0,
        },
      ],
    });

    const res = await handleIntakeRequest(
      { description: "We run a chatbot with 10k requests per month." },
      {
        clientIp: "1.2.3.4",
        providerFactory: () => mockProvider(async () => ({ rawText: unknownModel })),
        spendCapStore: new MemorySpendCapStore(),
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
    if (!res.body.ok) expect(res.body.error).toContain("not in the verified catalog");
  });

  it("5. handles provider timeout with 504", async () => {
    const res = await handleIntakeRequest(
      { description: "We run a chatbot with 10k requests per month." },
      {
        clientIp: "1.2.3.4",
        providerFactory: () =>
          mockProvider(async () => {
            throw new IntakeProviderError("timeout", "LLM intake request timed out.");
          }),
        spendCapStore: new MemorySpendCapStore(),
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(504);
    expect(res.body.ok).toBe(false);
    if (!res.body.ok) expect(res.body.code).toBe("timeout");
  });

  it("6. enforces per-IP rate limit with 429 and stores hashed IPs only", async () => {
    const limiter = new MemoryRateLimiter(2, 60_000);
    const deps = {
      clientIp: "5.6.7.8",
      providerFactory: () => mockProvider(async () => ({ rawText: VALID_PAYLOAD })),
      spendCapStore: new MemorySpendCapStore(),
      rateLimiter: limiter,
    };

    const r1 = await handleIntakeRequest({ description: "Valid workload description #1" }, deps);
    const r2 = await handleIntakeRequest({ description: "Valid workload description #2" }, deps);
    const r3 = await handleIntakeRequest({ description: "Valid workload description #3" }, deps);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    if (!r3.body.ok) expect(r3.body.code).toBe("rate_limited");
    expect(limiter.seenKeys.every((k) => !k.includes("5.6.7.8"))).toBe(true);
  });

  it("7. blocks when daily spend cap is reached without calling the model", async () => {
    let modelCalled = false;
    const store = new MemorySpendCapStore();
    store.reserved = 1_000_000; // already at $1.00 cap

    const res = await handleIntakeRequest(
      { description: "We run a chatbot with 10k requests per month." },
      {
        clientIp: "1.2.3.4",
        providerFactory: () =>
          mockProvider(async () => {
            modelCalled = true;
            return { rawText: VALID_PAYLOAD };
          }),
        spendCapStore: store,
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(429);
    expect(modelCalled).toBe(false);
    if (!res.body.ok) expect(res.body.code).toBe("daily_cap_reached");
  });

  it("8. prevents concurrent parallel requests from exceeding the daily cap", async () => {
    // claude-haiku-5-5 worst-case = ceil((3000/1M * 0.10 + 1024/1M * 0.50) * 1e6) = 812 micro-USD
    // Set INTAKE_DAILY_CAP_USD so only 2 reservations fit (1700 micro-USD = $0.0017)
    const prevCap = process.env.INTAKE_DAILY_CAP_USD;
    process.env.INTAKE_DAILY_CAP_USD = "0.0017";
    try {
      const store = new MemorySpendCapStore();
      const limiter = new MemoryRateLimiter(20, 60_000);
      let calls = 0;

      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          handleIntakeRequest(
            { description: `Concurrent workload description #${i}` },
            {
              clientIp: `10.0.0.${i}`,
              providerFactory: () =>
                mockProvider(async () => {
                  calls += 1;
                  return { rawText: VALID_PAYLOAD };
                }),
              spendCapStore: store,
              rateLimiter: limiter,
            },
          ),
        ),
      );

      const okCount = results.filter((r) => r.status === 200).length;
      const capCount = results.filter((r) => r.status === 429).length;
      expect(okCount).toBe(2);
      expect(capCount).toBe(3);
      expect(calls).toBe(2);
      expect(store.reserved).toBeLessThanOrEqual(1700);
    } finally {
      if (prevCap === undefined) delete process.env.INTAKE_DAILY_CAP_USD;
      else process.env.INTAKE_DAILY_CAP_USD = prevCap;
    }
  });

  it("9. fails closed when the spend-cap store is unavailable", async () => {
    let modelCalled = false;
    const store = new MemorySpendCapStore();
    store.failClosed = true;

    const res = await handleIntakeRequest(
      { description: "We run a chatbot with 10k requests per month." },
      {
        clientIp: "1.2.3.4",
        providerFactory: () =>
          mockProvider(async () => {
            modelCalled = true;
            return { rawText: VALID_PAYLOAD };
          }),
        spendCapStore: store,
        rateLimiter: new MemoryRateLimiter(10, 60_000),
      },
    );

    expect(res.status).toBe(503);
    expect(modelCalled).toBe(false);
    if (!res.body.ok) expect(res.body.code).toBe("spend_cap_unavailable");
  });
});
