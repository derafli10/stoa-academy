# Stoa Academy — Claude Code Project Instructions

## Mission
Build an affordable, high-quality, mobile-friendly IELTS Academic learning platform. Prioritize measurable learning, evidence, accessibility, privacy, maintainability, and low operating cost.

## Read first
- `docs/PROJECT_BASELINE.md`
- All ADRs in `docs/decisions/`. Accepted ADRs override the PRDs where they differ.
- `docs/prd/technical-prd.docx` (Technical PRD v1.0, the only technical source of truth; V3.1 is archival)
- `docs/architecture/database-schema.md` before any schema or data-access work.
- Relevant approved PRD, curriculum, content, and assessment documents under `docs/`.
If a referenced source is missing, ask for it. Do not invent requirements from a filename or summary.

## Product scope
- IELTS Academic is the initial scope. General Training is a separate future extension.
- Four phases: P1 Foundation A2–A2+; P2 Transition B1; P3 IELTS Core B2; P4 Advanced enrichment (C1 is an aspiration, not a gate).
- Domains: Listening, Reading, Writing, Speaking, Grammar, Vocabulary.
- MVP scope: P1-U001 and P1-U002 only (ADR-0012). XP, streaks, subscriptions, phase gates and Speaking storage are deferred (ADR-0007).
- Learner flow: Dashboard → Phase → Unit overview → Session Player → Session result → Unit Assessment → Result → Review queue.
- Current curriculum baseline: 48 canonical learning outcomes.
- Content ID: `STOA-P{PHASE}-U{UNIT:03d}-S{SESSION:02d}-{TYPE}-{SEQ:03d}`. Assessment and review item formats are in ADR-0005.
- Interface language is staged by phase; P1 uses Indonesian menus and simple English instructions with translation (ADR-0006).

## Technical baseline
- Next.js App Router + TypeScript + Tailwind CSS.
- Supabase Postgres + Auth + Row Level Security. Google is the only MVP login method.
- Light monorepo with pnpm; layout in ADR-0006.
- Hosting: Vercel Hobby and Supabase Free (Singapore), non-commercial use only.
- The Supabase project `stoa-dev` is the pilot database with real learners. Local work uses a temporary database (PGlite); database tests run in GitHub Actions. Never connect development or test code to the pilot project (ADR-0006, ADR-0009).
- Enforce authorization server-side and in RLS. Never trust client-supplied `user_id`.
- Browser speech APIs are progressive enhancements; detect support and provide fallbacks.
- Do not upload or persist learner audio until the Speaking design and its privacy rules are approved.
- Learner writing may be sent to an AI provider only with consent. It is never stored on the server or logged (ADR-0011).
- GLM 5.3 is only for development and demos with invented text. No provider is approved for learners yet; do not weaken `apps/web/src/feedback/access.ts`.
- Keep the AI evaluator behind an isolated service interface. Every request must enforce zero data retention and fail safely to the self-checklist.
- Paid AI models stay off unless the project owner approves them.

## Assessment and MIE invariants
- Top-level domains: `grammar`, `vocabulary`, `pronunciation`, `other`.
- Source types: `auto_keyed`, `self_reported`, `teacher_reviewed`, `ai_pro`.
- MVP: write MIE records only for mapped, deterministic Grammar items. Other misses stay in assessment evidence.
- Official scoring runs in the database. `packages/assessment-engine` is the test reference; both must pass its shared `test-cases/`.
- Map `error_code` per answer option. Reviews use equivalent items, never Form A/B items (ADR-0004).
- Subtypes belong in `concept_key` / `error_code`; do not add top-level domains without an approved decision.
- Auto-key only valid objective items with deterministic, versioned answer keys and tested error mappings.
- Automated Writing/Speaking output is feedback only. It must not show a rating, set learning-outcome status, report an IELTS band or write to `mistake_log`. These outcomes stay NR until the evaluator is validated against human ratings.
- Store provenance for every evaluation: rubric, provider, model and prompt versions. Do not record a confidence stated by the model (ADR-0011).
- Never infer learner errors solely from uncertain ASR/transcription.
- Validate authenticated identity, ownership, item/form version, and idempotency server-side before writing `mistake_log`.
- Preserve evidence fields: item key, learning outcome, domain, concept key, error code, source skill, answer-key version, feedback key.
- Review schedule baseline: H+1 / H+3 / H+7; change only through an approved decision and tests.

## Copyright
Use the 17 source books for objectives, sequencing, themes, strategies, and task types. Create original Stoa passages, questions, audio, examples, and feedback. Do not copy passages, question sets, answer keys, audio, or distinctive expression into this repository.

## Public repository
- This repository is public. Never commit new assessment items, distractors, answer keys, rationales, review-pool items or listening scripts here; they belong in the separate private repository (ADR-0002).
- Use clearly fake items as test fixtures.
- The Form A/B already published here are exposed. Do not use them for scored assessment.

## Engineering rules
1. Inspect existing code and relevant docs before changes.
2. For non-trivial work, propose a plan and affected files.
3. Make small, reviewable changes; avoid unrelated rewrites.
4. Add/update tests for behavior changes. Report exact checks run; never claim tests passed if not run.
5. Use reviewed SQL migrations for schema changes; add RLS policies and tests for every user-owned table.
6. Keep secrets in environment variables; never print or commit them.
7. Ask before destructive actions, data deletion, production deployment, paid services, or broad refactors.
8. If PRDs conflict, stop and report the conflict; do not silently reconcile.
9. Distinguish approved requirements from hypotheses/pilot thresholds and suggestions.
10. Use short feature branches and PRs; avoid concurrent agents editing the same files.

## Engineering response
Report changes, files affected, decisions/assumptions, checks and results, risks/open questions, and the next smallest useful step.
