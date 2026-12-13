import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
  unavailable?: boolean;
}

export interface RateLimiter {
  check(scope: string, rawIp: string): Promise<RateLimitDecision>;
}

/**
 * Hashes client IP with SHA-256 and a server-side salt so raw IPs are never stored.
 */
export function hashClientIp(
  rawIp: string,
  salt = process.env.RATE_LIMIT_SALT ?? "tokentrim-rate-limit-v1",
): string {
  return createHash("sha256").update(`${salt}:${rawIp}`).digest("hex");
}

export function extractTrustedClientIp(headers: Headers): string {
  const vercelIp = headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();

  const realIp = headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();

  return "unknown";
}

/**
 * Distributed Supabase rate limiter. Fails closed if Supabase is unavailable.
 */
export class SupabaseRateLimiter implements RateLimiter {
  private readonly maxRequests: number;
  private readonly windowSeconds: number;

  constructor(maxRequests = 10, windowSeconds = 600) {
    this.maxRequests = maxRequests;
    this.windowSeconds = windowSeconds;
  }

  async check(scope: string, rawIp: string): Promise<RateLimitDecision> {
    const url = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return { allowed: false, retryAfterSeconds: 60, unavailable: true };
    }

    const bucketKey = `${scope}:${hashClientIp(rawIp)}`;
    try {
      const supabase = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await supabase.rpc(
        "check_and_increment_rate_limit",
        {
          p_bucket_key: bucketKey,
          p_window_seconds: this.windowSeconds,
          p_max_requests: this.maxRequests,
        },
      );
      if (error || !Array.isArray(data) || data.length === 0) {
        return { allowed: false, retryAfterSeconds: 60, unavailable: true };
      }
      const row = data[0] as {
        allowed?: boolean;
        retry_after_seconds?: number;
      };
      return {
        allowed: Boolean(row.allowed),
        retryAfterSeconds: row.retry_after_seconds ?? 0,
      };
    } catch {
      return { allowed: false, retryAfterSeconds: 60, unavailable: true };
    }
  }
}

/**
 * In-memory rate limiter for unit tests only (never used in production routes).
 */
export class MemoryRateLimiter implements RateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly hits = new Map<string, number[]>();
  readonly seenKeys: string[] = [];

  constructor(maxRequests = 10, windowMs = 10 * 60 * 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  async check(
    scope: string,
    rawIp: string,
    nowMs = Date.now(),
  ): Promise<RateLimitDecision> {
    const hashed = `${scope}:${hashClientIp(rawIp)}`;
    this.seenKeys.push(hashed);

    const cutoff = nowMs - this.windowMs;
    const prev = (this.hits.get(hashed) ?? []).filter((t) => t > cutoff);

    if (prev.length >= this.maxRequests) {
      const oldest = prev[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + this.windowMs - nowMs) / 1000),
      );
      this.hits.set(hashed, prev);
      return { allowed: false, retryAfterSeconds };
    }

    prev.push(nowMs);
    this.hits.set(hashed, prev);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
