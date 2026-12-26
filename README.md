# Stoa Academy — Engineering Repository

Private source repository. Stage 1 establishes project memory, decisions, and governance; it does not scaffold the production app yet.

## Baseline
- Next.js App Router, TypeScript, Tailwind CSS
- Supabase Postgres, Auth, RLS; Edge Functions where justified
- Browser-side speech APIs with capability detection and graceful fallback
- IELTS Academic first; General Training is a separate future extension
- Domains: Listening, Reading, Writing, Speaking, Grammar, Vocabulary
- Phases: P1 Foundation A2–A2+; P2 Transition B1; P3 IELTS Core B2; P4 Advanced/academic specialization
- Assessment: deterministic answer keys only for objective items; Writing/Speaking free responses require teacher review or a validated evaluator with provenance/confidence
- MIE: preserve Technical PRD V3.1 enums and validation rules
- No cloud storage of raw learner audio under the current design
- Create original Stoa content; do not reproduce source-book material

## Start
1. Read `CLAUDE.md` and `docs/PROJECT_BASELINE.md`.
2. Create a **private** GitHub repository named `stoa-academy`.
3. Copy the approved PRDs/curriculum/assessment docs into `docs/` (not source-book PDFs).
4. Push this starter structure.
5. Proceed to Stage 2 (skills/subagents), then Stage 3 (application/database foundation).

Never commit `.env`, keys, learner data, raw audio, or copyrighted source PDFs.
