# Model Quality Tiers

Every model in `src/data/pricing.ts` is placed into a capability tier (`flagship`, `mid`, `small`) per task type (`chat`, `classification`, `summarisation`, `code_generation`, `rag_qa`, `agentic`), backed by official provider documentation opened and checked on `2026-12-13`. Where a model lacks verified capability evidence for a task type, it is marked `not_recommended` and excluded from downgrade recommendations for that task.

## Tier Definitions & Task Quality Gates

- **`must_stay_frontier`**: Keeps the user's current model, or routes an easy share to a verified `small` model (when routing is beneficial for that task type).
- **`good_enough`**: Allows downgrading to any model whose tier for that task type is `flagship` or `mid`.
- **`cheapest_that_works`**: Allows downgrading to any model whose tier for that task type is `flagship`, `mid`, or `small`.

## Model Placements by Provider

| Model ID | Chat | Classification | Summarisation | Code Generation | RAG / Q&A | Agentic | Official Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gpt-6.3-astra` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | https://developers.openai.com/api/docs/pricing |
| `gpt-6.2-sol` | `mid` | `mid` | `mid` | `mid` | `mid` | `mid` | https://developers.openai.com/api/docs/pricing |
| `gpt-6-luna` | `small` | `small` | `small` | `small` | `small` | `not_recommended` | https://developers.openai.com/api/docs/pricing |
| `claude-opus-5-5` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | https://platform.claude.com/docs/en/about-claude/models/overview |
| `claude-sonnet-5-5` | `mid` | `mid` | `mid` | `mid` | `mid` | `mid` | https://platform.claude.com/docs/en/about-claude/models/overview |
| `claude-haiku-5-5` | `small` | `small` | `small` | `small` | `small` | `not_recommended` | https://platform.claude.com/docs/en/about-claude/models/overview |
| `gemini-3.1-pro-preview` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | https://ai.google.dev/gemini-api/docs/pricing |
| `gemini-3.8-flash` | `mid` | `mid` | `mid` | `mid` | `mid` | `mid` | https://ai.google.dev/gemini-api/docs/pricing |
| `gemini-3.1-flash-lite` | `small` | `small` | `small` | `not_recommended` | `small` | `not_recommended` | https://ai.google.dev/gemini-api/docs/pricing |
| `mistral-large-latest` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | https://docs.mistral.ai/models/mistral-large-4-0 |
| `mistral-small-latest` | `mid` | `mid` | `mid` | `mid` | `mid` | `mid` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 |
| `ministral-3b-latest` | `small` | `small` | `small` | `not_recommended` | `small` | `not_recommended` | https://docs.mistral.ai/models/ministral-3-3b-25-12 |
| `deepseek-v4-pro` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | https://api-docs.deepseek.com/quick_start/pricing/ |
| `deepseek-flash` | `small` | `small` | `small` | `small` | `small` | `not_recommended` | https://api-docs.deepseek.com/quick_start/pricing/ |
| `meta-models/Muse-Spark-Open-816B-A42B` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | `flagship` | https://docs.together.ai/docs/serverless/models |
| `meta-models/Muse-Glimmer-30B` | `mid` | `mid` | `mid` | `mid` | `mid` | `not_recommended` | https://docs.together.ai/docs/serverless/models |
| `zai-org/GLM-5.3-Flash` | `small` | `small` | `small` | `small` | `small` | `not_recommended` | https://docs.together.ai/docs/serverless/models |

## Evidence for Example Downgrades

1. **Support Bot (`chat`, `good_enough`): `gpt-6.3-astra` → `mistral-small-latest` (`Mistral Small 4`)**
   - Official model page (`https://docs.mistral.ai/models/mistral-small-4-0-26-03`): *"Hybrid instruct and reasoning MoE; unifies Instruct, Magistral, and Devstral into one model with multimodal input."* Supports Structured Outputs, Predicted Outputs, and multi-turn Chat Completions at GA status, making it suitable for standard customer support chat where frontier-only reasoning is not required.
2. **Nightly Ticket Tagger (`classification`, `cheapest_that_works`): `gpt-6.3-astra` → `claude-haiku-5-5` (`Claude Haiku 5.5`)**
   - Official Anthropic documentation (`https://platform.claude.com/docs/en/about-claude/models/overview` & `pricing`): *"Claude Haiku 5.5 — Built for high-volume extraction, classification, and routing."* Supports 512-token minimum prompt caching and 50% Batch API discounts that stack together (`https://platform.claude.com/docs/en/about-claude/pricing`).
3. **Note on `ministral-3b-latest` (`Ministral 3 (3B)`):**
   - Official model page (`https://docs.mistral.ai/models/ministral-3-3b-25-12`) rates it `Speed: 4/4, Performance: 1/4` (*"Best-in-class frontier AI to the edge"*). It is included in `small` only for `cheapest_that_works` on simple non-code tasks (`chat`, `classification`, `summarisation`, `rag_qa`) and excluded from `code_generation` and `agentic`.

## Judgment Calls

1. **Small models excluded from `agentic` (`not_recommended`):** Multi-step agentic tool loops compound per-step error rates; official docs position `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.1-flash-lite`, and `ministral-3b-latest` for high-volume classification, translation, and routing rather than autonomous multi-step agents.
2. **Ultra-light models excluded from `code_generation` (`not_recommended`):** `gemini-3.1-flash-lite` ("translation and simple data processing") and `ministral-3b-latest` (3B edge model, Speed 4/4, Performance 1/4) are excluded from `code_generation` recommendations because they are not positioned for code synthesis.
3. **`mistral-small-latest` (`Mistral Small 4`) placed in `mid`:** Following Mistral's deprecation of `Mistral Medium 3.5` (`2026-10-31`), Mistral Small 4 unifies Instruct, Magistral (reasoning), and Devstral (coding) with function calling and structured outputs, serving as Mistral's mid-tier workhorse above `ministral-3b-latest` (`small`).
4. **Routing easy-share assumptions (`must_stay_frontier`):**
   - `classification`: `0.70` (70% of requests are straightforward taxonomy/sentiment cases routable to a small model; 30% stay frontier).
   - `rag_qa`: `0.50` (50% are direct fact lookup from retrieved context).
   - `chat`: `0.40` (40% are greetings, FAQ, or simple follow-ups).
   - `summarisation`: `0.40` (40% are short/structured summaries).
   - `code_generation`: `0.25` (25% are boilerplate/linting/simple edits; 75% require frontier reasoning).
   - `agentic`: `0.00` (0% routed — multi-step tool-use chains require consistent frontier planning).
