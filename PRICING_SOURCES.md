# Pricing Sources

Every price in `src/data/pricing.ts` is traced to an official provider page checked on `2026-12-13`. No secondary aggregators are used. Unknown discounts are typed as `"unknown"` and yield zero savings.

## OpenAI
- Source: https://developers.openai.com/api/docs/pricing (markdown mirror `.md`) — checked 2026-12-13
- Prompt-length rule: `Short context: <=272K input tokens. Long context: >272K input tokens.`
- `gpt-6.3-astra` (flagship):
  - `<=272K`: input `$8.00` / output `$40.00` / cached `$0.40` / 30m write `$10.00` / 12h write `$20.00` per 1M tokens
  - `>272K`: input `$16.00` / output `$60.00` / cached `$0.80` / 30m write `$20.00` / 12h write `$40.00` per 1M tokens
  - Batch (`<=272K` / `>272K`): input `$4.00` (`$8.00`) / output `$20.00` (`$30.00`) / cached `$0.20` (`$0.40`)
- `gpt-6.2-sol` (mid):
  - `<=272K`: input `$2.00` / output `$10.00` / cached `$0.10` / 30m write `$2.50` / 12h write `$5.00` per 1M tokens
  - `>272K`: input `$4.00` / output `$15.00` / cached `$0.20` / 30m write `$5.00` / 12h write `$10.00` per 1M tokens
  - Batch (`<=272K` / `>272K`): input `$1.00` (`$2.00`) / output `$5.00` (`$7.50`) / cached `$0.05` (`$0.10`)
- `gpt-6-luna` (small):
  - `<=272K`: input `$0.10` / output `$0.50` / cached `$0.01` / 30m write `$0.125` / 12h write `$0.25` per 1M tokens
  - `>272K`: input `$0.20` / output `$0.75` / cached `$0.02` / 30m write `$0.25` / 12h write `$0.50` per 1M tokens
  - Batch (`<=272K` / `>272K`): input `$0.05` (`$0.10`) / output `$0.25` (`$0.375`) / cached `$0.005` (`$0.01`)
- **Stacking:** Yes — Batch table explicitly publishes 50%-discounted cached input rates.

## Anthropic
- Sources: https://platform.claude.com/docs/en/about-claude/pricing (`pricing.md`) and https://platform.claude.com/docs/en/about-claude/models/overview (`overview.md`) — checked 2026-12-13
- `claude-opus-5-5` (flagship, flat 1M context): input `$4` / 5m write `$5` / 1h write `$8` / cache hit `$0.20` / output `$20` per MTok; Batch: `$2` / `$10`
- `claude-sonnet-5-5` (mid, flat 1M context): input `$2` / 5m write `$2.50` / 1h write `$4` / cache hit `$0.10` / output `$10` per MTok; Batch: `$1` / `$5`
- `claude-haiku-5-5` (small):
  - `<=100,000` tokens: input `$0.10` / 5m write `$0.125` / 1h write `$0.20` / cache hit `$0.01` / output `$0.50` per MTok; Batch: `$0.05` / `$0.25`
  - `>100,000` tokens: input `$0.50` / 5m write `$0.625` / 1h write `$1` / cache hit `$0.05` / output `$2.50` per MTok; Batch: `$0.25` / `$1.25`
- **Stacking:** Yes — *"Batch API and prompt caching discounts can be combined."*

## Google (Gemini)
- Source: https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-13
- `gemini-3.1-pro-preview` (flagship):
  - `<=200k` tokens: input `$2.00` / output `$12.00` / cache read `$0.20` / storage `$4.50`/1M/hr; Batch: `$1.00` / `$6.00` / cache read `$0.20` (*Same as Standard*)
  - `>200k` tokens: input `$4.00` / output `$18.00` / cache read `$0.40` / storage `$4.50`/1M/hr; Batch: `$2.00` / `$9.00` / cache read `$0.40`
- `gemini-3.8-flash` (mid, date-effective):
  - Through `2026-12-31`: input `$0.75` / output `$3.75` / cache read `$0.075` / storage `$0.50`/1M/hr; Batch: `$0.375` / `$1.875` / cache read `$0.0375` / storage `$0.50`/1M/hr
  - Starting `2027-01-01`: input `$1.50` / output `$7.50` / cache read `$0.15` / storage `$1.00`/1M/hr; Batch: `$0.75` / `$3.75` / cache read `$0.075` / storage `$1.00`/1M/hr
- `gemini-3.1-flash-lite` (small, text/image/video):
  - Input `$0.25` / output `$1.50` / cache read `$0.025` / storage `$1.00`/1M/hr; Batch: `$0.125` / `$0.75` / cache read `$0.0125` / storage `$0.50`/1M/hr
- **Stacking:** Yes on `gemini-3.8-flash` and `gemini-3.1-flash-lite`; No on `gemini-3.1-pro-preview` (Batch cache read is billed at Standard rate).

## Mistral AI
- Sources:
  - `Mistral Large 4`: https://docs.mistral.ai/models/mistral-large-4-0 — checked 2026-12-13
  - `Mistral Small 4`: https://docs.mistral.ai/models/mistral-small-4-0-26-03 — checked 2026-12-13
  - `Ministral 3 (3B)`: https://docs.mistral.ai/models/ministral-3-3b-25-12 — checked 2026-12-13
  - Batch & Prompt Caching docs: https://docs.mistral.ai/inference/batch-processing and https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-13
- **Why `Mistral Medium 3.5` was left out:** Per Mistral's official model page (https://docs.mistral.ai/models/mistral-medium-3-5-26-04) and lifecycle policy (https://docs.mistral.ai/inference/model-lifecycle), `Mistral Medium 3.5` (`mistral-medium-3-5`, `mistral-medium-latest`) has **Status: Deprecated** (`Deprecated: 2026-10-31`, `Retired: 2027-04-30`), with the official notice: *"This model is deprecated (2026-10-31). Use Mistral Large 4 for new integrations."*
- Verified GA models:
  - `mistral-large-latest` (`Mistral Large 4`, flagship): input `$0.70` / cached `$0.07` / output `$2.10` per 1M; Batch 50% off (`$0.35` / `$1.05`)
  - `mistral-small-latest` (`Mistral Small 4`, mid): input `$0.15` / output `$0.60` per 1M; cached `$0.015` (10% rule per official prompt-caching doc); Batch 50% off (`$0.075` / `$0.30`)
  - `ministral-3b-latest` (`Ministral 3 (3B)`, small, 256K context): input `$0.10` / output `$0.10` per 1M; cached `$0.01` (10% rule); Batch 50% off (`$0.05` / `$0.05`)
- **Stacking:** **Unknown** (typed as `"unknown"`, yields zero additional stacking savings).
- **Minimum cacheable prefix:** `64` tokens (`https://docs.mistral.ai/inference/conversations/advanced/prompt-caching`: *"Cache blocks contain 64 tokens... Prompts with fewer than 64 prompt tokens do not have cache hits."*).
- **10% cached input rule confirmation:** Confirmed on `https://docs.mistral.ai/inference/conversations/advanced/prompt-caching`: *"Cached tokens are billed at 10% of the model's standard input token price, unless the pricing page lists a different cached input price for that model."* Neither `Mistral Small 4` nor `Ministral 3 (3B)` lists a different cached input price on its model page, so the 10% rule applies to both (`$0.015` and `$0.01`).

## DeepSeek
- Source: https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-13
- **Two-model lineup:** DeepSeek's official API exposes only two active models (`deepseek-flash` and `deepseek-v4-pro`); no third model is invented.
- **Peak / Off-Peak schedule & time-weighted default:**
  - Official schedule: Peak hours are `01:00 - 04:00` and `06:00 - 10:00` UTC, Monday–Friday (excluding Chinese public holidays). All other hours are off-peak (50% of peak).
  - Time-weighted default assumption: Uniform 24/7 traffic (`35 / 168 = 20.8333%` Peak, `133 / 168 = 79.1667%` Off-Peak, excluding holidays).
- `deepseek-v4-pro` (`DeepSeek-V4-Pro-0813`, flagship): Peak `$1.32` in / `$3.96` out / `$0.044` cache hit; Off-Peak `$0.66` in / `$1.98` out / `$0.022` cache hit; Time-weighted default `$0.7975` in / `$2.3925` out / `$0.026583` cache hit.
- `deepseek-flash` (`DeepSeek-V4.1-Flash-1017`, small): Peak `$0.30` in / `$1.20` out / `$0.006` cache hit; Off-Peak `$0.15` in / `$0.60` out / `$0.003` cache hit; Time-weighted default `$0.18125` in / `$0.725` out / `$0.003625` cache hit.
- **Batch:** Unsupported (no dedicated Batch API).

## Together AI (Hosted Open-Weight)
- Sources: https://docs.together.ai/docs/serverless/models and https://docs.together.ai/docs/deprecations — checked 2026-12-13
- Note: Previously listed Llama 3.3 70B / Llama 4 Maverick / Llama 4 Scout are deprecated on serverless per `deprecations.md`. Replaced with active open-weight serverless models:
  - `meta-models/Muse-Spark-Open-816B-A42B` (flagship): input `$1.25` / cached `$0.15` / output `$4.25` per 1M — Open-weight under the Muse Model License (https://huggingface.co/meta-models/Muse-Spark-Open-816B-A42B)
  - `meta-models/Muse-Glimmer-30B` (mid): input `$0.35` / cached `$0.04` / output `$1.50` per 1M — Open-weight under Apache 2.0 (https://docs.together.ai/docs/serverless/models)
  - `zai-org/GLM-5.3-Flash` (small): input `$0.15` / cached `$0.03` / output `$0.50` per 1M — Open-weight under the MIT License (https://huggingface.co/zai-org/GLM-5.3-Flash)
- **Batch:** Unsupported for chat savings — Together Batch docs state most chat/language models bill at standard real-time serverless rates.
