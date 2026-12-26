# Stoa Academy — Claude Code Project Instructions

## Mission
Build an affordable, high-quality, mobile-friendly IELTS Academic learning platform. Prioritize measurable learning, evidence, accessibility, privacy, maintainability, and low operating cost.

## Read first
- `docs/PROJECT_BASELINE.md`
- `docs/decisions/ADR-0001-technical-baseline.md`
- Relevant approved PRD, curriculum, content, and assessment documents under `docs/`.
If a referenced source is missing, ask for it. Do not invent requirements from a filename or summary.

## Product scope
- IELTS Academic is the initial scope. General Training is a separate future extension.
- Four phases: P1 Foundation A2–A2+; P2 Transition B1; P3 IELTS Core B2; P4 Advanced/academic specialization.
- Domains: Listening, Reading, Writing, Speaking, Grammar, Vocabulary.
- Learner flow: Dashboard → Phase → Unit overview → Session Player → Result → Next session / due review.
- Current curriculum baseline: 48 canonical learning outcomes.
- Content ID: `STOA-P{PHASE}-U{UNIT:03d}-S{SESSION:02d}-{TYPE}-{SEQ:03d}`.

## Technical baseline
- Next.js App Router + TypeScript + Tailwind CSS.
- Supabase Postgres + Auth + Row Level Security.
- Enforce authorization server-side and in RLS. Never trust client-supplied `user_id`.
- Browser speech APIs are progressive enhancements; detect support and provide fallbacks.
- Do not upload or persist raw learner audio under the current privacy baseline.
- Keep future AI evaluators behind isolated service interfaces.

## Assessment and MIE invariants
- Top-level domains: `grammar`, `vocabulary`, `pronunciation`, `other`.
- Source types: `auto_keyed`, `self_reported`, `teacher_reviewed`, `ai_pro`.
- Subtypes belong in `concept_key` / `error_code`; do not add top-level domains without an approved decision.
- Auto-key only valid objective items with deterministic, versioned answer keys and tested error mappings.
- Free Writing/Speaking and ambiguous responses need teacher review or a validated evaluator with provenance, rubric/model version, confidence, and limitations.
- Never infer learner errors solely from uncertain ASR/transcription.
- Validate authenticated identity, ownership, item/form version, and idempotency server-side before writing `mistake_log`.
- Preserve evidence fields: item key, learning outcome, domain, concept key, error code, source skill, answer-key version, feedback key.
- Review schedule baseline: H+1 / H+3 / H+7; change only through an approved decision and tests.

## Copyright
Use the 17 source books for objectives, sequencing, themes, strategies, and task types. Create original Stoa passages, questions, audio, examples, and feedback. Do not copy passages, question sets, answer keys, audio, or distinctive expression into this repository.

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
