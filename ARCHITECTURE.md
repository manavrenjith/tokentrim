# Architecture

## System Diagram

```mermaid
flowchart LR
  User["User Browser"] --> Form["/ Workload Form (Client)"]
  Form -->|"Optional plain-English text"| IntakeAPI["POST /api/intake"]
  IntakeAPI -->|"1. Distributed rate limit (hashed IP)"| Limiter["Supabase RPC: check_and_increment_rate_limit"]
  IntakeAPI -->|"2. Atomic reserve worst-case cost"| SupaRPC["Supabase RPC: reserve_daily_llm_spend (RLS)"]
  IntakeAPI -->|"3. Untrusted XML-wrapped prompt"| LLM["IntakeLlmProvider (claude-haiku-5-5)"]
  LLM -->|"JSON"| ZodCheck["Zod + Catalog Validator"]
  ZodCheck -->|"Editable Review Step"| Form
  Form -->|"localStorage (meterline_workload_v1)"| Results["/results"]
  Results --> Engine["Pure Deterministic Cost Engine"]
```

## Data Flow (Plain-English Input to Final Report)

1. The user enters an optional plain-English workload description (max 2,000 chars) or turns AI intake off and fills the manual form directly.
2. `POST /api/intake` validates the request length, enforces a per-IP sliding-window rate limit, reserves the worst-case call cost atomically in Supabase, and calls `claude-haiku-5-5` with `<untrusted_workload_description>` tags and `max_tokens = 1024`.
3. The server validates the JSON against `ExtractedIntakeSchema` and verifies every `modelId` against `MODEL_PRICING`.
4. The UI populates the editable form, marks every field as **Stated** or **Inferred**, surfaces any model-mapping assumptions (such as `"GPT-4-class"`), and waits for the user to click **Calculate savings →**.
5. `/results` runs the pure deterministic cost engine (`calculateWorkloadReport`) on the reviewed workload lines.

## Why This Stack

- **Next.js (App Router) + TypeScript strict:** Single full-stack deployment on Vercel with server-only API routes keeping keys off the client bundle.
- **Tailwind CSS:** Fast mobile-first styling without prebuilt dashboard templates.
- **Zod + Vitest:** Shared runtime validation across storage, intake, and fast deterministic unit tests.
- **Supabase:** PostgreSQL with Row-Level Security and atomic `PL/pgSQL` row-locked RPCs for spend caps (and Day 5 lead/report persistence).

## Bounding LLM Cost, Latency, and Daily Spend Cap

- **Input/output bounds:** Description capped at `2,000` chars; `max_tokens` capped at `1,024`; HTTP request timeout at `12,000ms`. Worst-case reservation uses `3,000` input tokens (`~650` system prompt + catalog + `~2,000` untrusted input tokens + XML wrapper margin) + `1,024` output tokens.
- **Distributed per-IP rate limit:** `SupabaseRateLimiter` (`10` reqs / `10` min on `/api/intake`, `5` reqs / `15` min on `/api/leads`) using atomic PostgreSQL row locks (`check_and_increment_rate_limit`) and SHA-256 salted IP hashes (`hashClientIp`). Fails closed if Supabase is unavailable.
- **RPC & RLS security:** `daily_llm_spend`, `rate_limits`, `reports`, `leads`, and `email_sends` all enable Row-Level Security with no `anon` or `authenticated` policies. `REVOKE ALL ... FROM public, anon, authenticated` is explicitly applied to all `SECURITY DEFINER` RPCs (`search_path = public, pg_temp`), granting `EXECUTE` to `service_role` only.
- **Atomic daily spend cap (`INTAKE_DAILY_CAP_USD`, default `$1.00`, hard-clamped `<= $5.00`):**
  - Before calling the LLM, `SupabaseSpendCapStore.reserve()` executes `reserve_daily_llm_spend(spend_date, reserve_micro_usd, cap_micro_usd)` in PostgreSQL.
  - PostgreSQL acquires a row lock on `daily_llm_spend(spend_date)` and increments `reserved_micro_usd` only if `reserved_micro_usd + p_reserve_micro_usd <= p_cap_micro_usd`, preventing parallel requests from overshooting the cap.
  - **Fail-closed:** If `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are missing or the RPC errors/times out, the route returns `503` without calling the LLM and the UI falls back to the manual form.

## Scaling to 10,000 Reports a Day

- Replace the in-memory per-IP rate limiter with a shared Redis/Upstash sliding window across serverless instances.
- Cache identical plain-English intake hashes in Supabase/Redis to skip duplicate LLM calls.
- Move report generation/email delivery to an async queue if needed.
