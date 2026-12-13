# TokenTrim (by Meterline)

TokenTrim is a free LLM API cost-optimisation calculator for engineering leads and founders. Enter your workloads manually or in plain English to see deterministic savings across model downgrades, routing, prompt caching, and batch pricing—plus a shareable report URL.

## Live Demo & Media

- **Live URL:** TODO (deploy on Vercel and paste URL)
- **Demo Video:** TODO
- **Screenshots:** TODO

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your keys:

```bash
cp .env.example .env.local
```

Required for full functionality:
- `ANTHROPIC_API_KEY` (default `claude-haiku-5-5`, or set `INTAKE_PROVIDER=openai` + `OPENAI_API_KEY` for `gpt-6-luna`)
- `INTAKE_DAILY_CAP_USD=1.00` (hard-clamped `<= 5.00` in code)
- `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
- `RATE_LIMIT_SALT` (random server secret for hashing client IPs)
- `RESEND_API_KEY` & `RESEND_FROM_EMAIL` (optional, for report emails)
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`

### 3. Run Supabase migrations

Run the SQL files in `supabase/migrations/` in order in your Supabase SQL Editor:
1. `20261213_001_intake_spend_cap.sql`
2. `20261213_002_rate_limit_and_rpc_perms.sql`
3. `20261213_003_leads_and_reports.sql`
4. `20261213_004_revoke_spend_rpc_explicit.sql`

To verify `anon` cannot execute `reserve_daily_llm_spend`:

```bash
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/reserve_daily_llm_spend" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"p_spend_date":"2026-12-13","p_reserve_micro_usd":1000,"p_cap_micro_usd":1000000}'
```

### 4. Run locally & verify

```bash
npm run dev       # http://localhost:3000
npm run lint      # ESLint
npm run typecheck # tsc --noEmit
npm run test      # Vitest (33 tests)
npm run build     # Next.js production build
```

## Decisions

TODO: Document 5 trade-offs made and why.
