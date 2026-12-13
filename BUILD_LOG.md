# Build Log

## Day 1 — 2026-12-13
**Hours worked:** TODO
**Shipped today:** Scaffolded Next.js (App Router, TypeScript strict, Tailwind, ESLint), configured `lint`/`typecheck`/`test` scripts with Vitest + Zod, added `.github/workflows/ci.yml`, created all required documentation stubs, defined core types for workload lines, models, and pricing, and researched official LLM pricing across 6 providers (`src/data/pricing.ts` and `PRICING_SOURCES.md`).
**Learned:** Several providers (e.g., Groq on Llama 3.x, DeepSeek's 2-model lineup) have shifted their self-serve catalogs and stacking rules; verifying official pricing pages avoids stale assumptions.
**Stuck on:** TODO (update with any blockers or deployment notes before committing).
**Tomorrow:** Implement deterministic cost engine (`src/lib/cost-engine/`), unit tests proving no double-counting, and workload intake UI.
