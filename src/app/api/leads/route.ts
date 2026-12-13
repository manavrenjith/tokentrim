import { NextResponse } from "next/server";
import {
  SupabaseRateLimiter,
  extractTrustedClientIp,
} from "@/lib/intake/rate-limit";
import { ResendEmailSender } from "@/lib/leads/email";
import { handleLeadSubmission } from "@/lib/leads/service";
import { SupabaseLeadsStore } from "@/lib/leads/store";

const rateLimiter = new SupabaseRateLimiter(5, 15 * 60);
const store = new SupabaseLeadsStore();
const emailSender = new ResendEmailSender();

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

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ??
    new URL(request.url).origin;

  const result = await handleLeadSubmission(rawBody, {
    clientIp: extractTrustedClientIp(request.headers),
    appOrigin: origin,
    store,
    rateLimiter,
    emailSender,
  });

  return NextResponse.json(result.body, { status: result.status });
}
