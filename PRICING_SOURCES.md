# Pricing Sources

Every price in `src/data/pricing.ts`, with official provider URLs and the date checked (`2026-12-13`). Items that could not be confirmed directly on an official provider rate card are explicitly marked `UNVERIFIED`.

## OpenAI
- `gpt-6.3-astra` (flagship): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-13
- Prompt caching (`gpt-6.3-astra`): write (30m TTL) $10.00 / read $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-13
- Batch API (`gpt-6.3-astra`): input $4.00 / output $20.00 / cached $0.20 per 1M tokens (50% off) — https://openai.com/api/pricing/ — checked 2026-12-13
- `gpt-6.2-sol` (mid): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-13
- Prompt caching (`gpt-6.2-sol`): write (30m TTL) $2.50 / read $0.10 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-13
- Batch API (`gpt-6.2-sol`): input $1.00 / output $5.00 / cached $0.05 per 1M tokens (50% off) — https://openai.com/api/pricing/ — checked 2026-12-13
- `gpt-6-luna` (small): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-13
- Prompt caching (`gpt-6-luna`): write (30m TTL) $0.125 / read $0.01 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-13
- Batch API (`gpt-6-luna`): input $0.05 / output $0.25 / cached $0.005 per 1M tokens (50% off) — https://openai.com/api/pricing/ — checked 2026-12-13
- **Stacking (Cache + Batch):** Published batch cached-input rates are 50% of standard cached-input rates, though actual batch cache hits depend on request ordering and server state.

## Anthropic
- `claude-opus-5-5` (flagship): input $4.00 / output $20.00 per 1M tokens — https://claude.com/pricing#api — checked 2026-12-13
- Prompt caching (`claude-opus-5-5`): write (5m TTL) $5.00 / read $0.20 per 1M tokens — https://claude.com/pricing#api — checked 2026-12-13
- Batch API (`claude-opus-5-5`): input $2.00 / output $10.00 per 1M tokens (50% off) — https://claude.com/pricing#api — checked 2026-12-13
- `claude-sonnet-5-5` (mid): input $2.00 / output $10.00 per 1M tokens — https://claude.com/pricing#api — checked 2026-12-13
- Prompt caching (`claude-sonnet-5-5`): write (5m TTL) $2.50 / read $0.10 per 1M tokens — https://claude.com/pricing#api — checked 2026-12-13
- Batch API (`claude-sonnet-5-5`): input $1.00 / output $5.00 per 1M tokens (50% off) — https://claude.com/pricing#api — checked 2026-12-13
- `claude-haiku-5-5` (small, <100k prompts): input $0.10 / output $0.50 per 1M tokens — https://claude.com/pricing#api — checked 2026-12-13
- Prompt caching (`claude-haiku-5-5`): write (5m TTL) $0.125 / read $0.01 per 1M tokens — https://claude.com/pricing#api — checked 2026-12-13
- Batch API (`claude-haiku-5-5`): input $0.05 / output $0.25 per 1M tokens (50% off) — https://claude.com/pricing#api — checked 2026-12-13
- **Stacking (Cache + Batch):** **Yes.** Anthropic documents that Message Batches (50% off) stack with Prompt Caching multipliers (cache hits are best-effort async).

## Google (Gemini)
- `gemini-3.1-pro-preview` (flagship, <=200k): input $2.00 / output $12.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- Context caching (`gemini-3.1-pro-preview`): read $0.20 per 1M tokens / storage $4.50 per 1M tokens per hour — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- Batch API (`gemini-3.1-pro-preview`): input $1.00 / output $6.00 per 1M tokens (50% off) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- `gemini-3.8-flash` (mid, promo through 2026-12-31): input $0.75 / output $3.75 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- Context caching (`gemini-3.8-flash`): read $0.075 per 1M tokens / storage $1.00 per 1M tokens per hour — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- Batch API (`gemini-3.8-flash`): input $0.375 / output $1.875 per 1M tokens (50% off) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- `gemini-3.1-flash-lite` (small, text/image/video): input $0.25 / output $1.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- Context caching (`gemini-3.1-flash-lite`): read $0.025 per 1M tokens / storage $1.00 per 1M tokens per hour — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- Batch API (`gemini-3.1-flash-lite`): input $0.125 / output $0.75 per 1M tokens (50% off) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- **Stacking (Cache + Batch):** **Model-dependent.** `gemini-3.8-flash` applies full context caching discounts on Batch; `gemini-3.1-pro-preview` bills batch cache hits at the Standard cached rate ($0.20, 80% off batch input); `gemini-3.1-flash-lite` stacking is **UNVERIFIED**.

## Mistral AI
- `mistral-large-4` (flagship): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-13
- Prompt caching (`mistral-large-4`): read $0.07 per 1M tokens (automatic 64-token blocks) — https://mistral.ai/pricing — checked 2026-12-13
- Batch API (`mistral-large-4`): input $0.35 / output $1.05 per 1M tokens (50% off) — https://mistral.ai/pricing — checked 2026-12-13
- `mistral-medium-3.5` (mid): input $1.50 / output $7.50 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-13 (**UNVERIFIED** on primary Mistral table; corroborated by secondary listings)
- Prompt caching (`mistral-medium-3.5`): read $0.15 per 1M tokens — **UNVERIFIED** — checked 2026-12-13
- Batch API (`mistral-medium-3.5`): input $0.75 / output $3.75 per 1M tokens (50% off) — https://mistral.ai/pricing — checked 2026-12-13
- `mistral-small-4` (small): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-13
- Prompt caching (`mistral-small-4`): read $0.015 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-13
- Batch API (`mistral-small-4`): input $0.075 / output $0.30 per 1M tokens (50% off) — https://mistral.ai/pricing — checked 2026-12-13
- **Stacking (Cache + Batch):** **UNVERIFIED** — Mistral's official documentation does not explicitly confirm whether Batch (50% off) and Prompt Caching (90% off) stack.

## DeepSeek
- `deepseek-v4-pro` (flagship, Peak): input (cache miss) $1.32 / output $3.96 / cache hit $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-13
- `deepseek-v4-pro` (Off-Peak, 50% off): input (cache miss) $0.66 / output $1.98 / cache hit $0.022 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-13
- `deepseek-flash` (`DeepSeek-V4.1-Flash-1017`, small/fast, Peak): input (cache miss) $0.30 / output $1.20 / cache hit $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-13
- `deepseek-flash` (Off-Peak, 50% off): input (cache miss) $0.15 / output $0.60 / cache hit $0.003 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-13
- **Note:** DeepSeek's official API exposes two active model handles (`deepseek-v4-pro` and `deepseek-flash`), with no separate Batch API tier (uses Off-Peak UTC hours for 50% savings instead).

## Together AI (Hosted Open-Weight)
- `meta-llama/Llama-3.3-70B-Instruct-Turbo` (flagship): input $1.04 / output $1.04 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-13 (**UNVERIFIED** direct model card; confirmed via third-party rate aggregators)
- `meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8` (mid): input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-13 (**UNVERIFIED** direct model card)
- `meta-llama/Llama-4-Scout-17B-16E-Instruct` (small): input $0.18 / output $0.59 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-13 (**UNVERIFIED** direct model card)
- Prompt caching (Llama models on Together AI): **UNVERIFIED** — Together AI supports prompt caching on select models (e.g., DeepSeek/Qwen), but per-model Llama cache rates were not confirmed on `together.ai/pricing`.
- Batch API: up to 50% off standard serverless rates on supported models — https://www.together.ai/pricing — checked 2026-12-13
- **Stacking (Cache + Batch):** **UNVERIFIED**.
