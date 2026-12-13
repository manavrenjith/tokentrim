import { NextResponse } from "next/server";
import { createIntakeProviderFromEnv } from "@/lib/intake/provider";
import {
  SlidingWindowRateLimiter,
  extractTrustedClientIp,
} from "@/lib/intake/rate-limit";
import { handleIntakeRequest } from "@/lib/intake/service";
import { SupabaseSpendCapStore } from "@/lib/intake/spend-cap";

const rateLimiter = new SlidingWindowRateLimiter(10, 10 * 60 * 1000);
const spendCapStore = new SupabaseSpendCapStore();

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "invalid_json", error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const clientIp = extractTrustedClientIp(request.headers);
  const result = await handleIntakeRequest(rawBody, {
    clientIp,
    providerFactory: createIntakeProviderFromEnv,
    spendCapStore,
    rateLimiter,
  });

  return NextResponse.json(result.body, { status: result.status });
}
