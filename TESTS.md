# Automated Tests

## How to Run

```bash
npm run test
```

## Test Inventory

| File | Coverage | Test Count | Status |
| :--- | :--- | :--- | :--- |
| `src/data/pricing.test.ts` | 6-provider coverage, unique model IDs, ordered prompt-length tiers, `gemini-3.8-flash` date boundary (`2026-12-31` vs `2027-01-01`), prompt-length boundary checks (`100k`, `272k`, `200k`), zero savings for `unknown` discounts, DeepSeek peak/off-peak weight sum | 6 | Passing |
| `src/lib/cost-engine/engine.test.ts` | No double-counting on downgrade+cache, exact lever-sum invariant + separate Meterline 20%, Haiku `100k` tier boundary, caching that loses money refused, unknown stacking (`mistral-large-latest`), `must_stay_frontier` routing vs `agentic` 0% routing, already-efficient zero savings, multi-line report (support bot 40k + ticket tagger 200k), brute-force minimum across all eligible models, low-volume sparse traffic cache rejection | 10 | Passing |
| `src/lib/storage/workload-storage.test.ts` | Storage round-trip, corrupt JSON recovery, outdated version/deprecated model recovery, Zod validation | 4 | Passing |
| `src/lib/intake/intake.test.ts` | Valid extraction + GPT-4-class assumption, bad JSON, schema mismatch, unknown model rejection, timeout, per-IP rate limit with hashed IPs, daily cap reached, concurrent parallel reservations, fail-closed store | 9 | Passing |
| `src/lib/leads/leads.test.ts` | Lead Zod validation, private field stripping (email/company/role/spendBand), server-side recomputation ignoring client totals, per-recipient email spam cap + per-IP rate limit | 4 | Passing |
