# Stoa Academy — Engineering Repository

Source repository for the Stoa Academy MVP. The project is at milestone M0 (project memory and decisions); the application is not scaffolded yet.

**This repository is public.** Real assessment items and answer keys must not be committed here.

## Baseline
- Next.js App Router, TypeScript, Tailwind CSS
- Supabase Postgres, Auth, RLS; Edge Functions where justified; Google sign-in only
- Light monorepo; Vercel Hobby and Supabase Free for the MVP and pilot
- Browser-side speech APIs with capability detection and graceful fallback
- IELTS Academic first; General Training is a separate future extension
- Domains: Listening, Reading, Writing, Speaking, Grammar, Vocabulary
- Phases: P1 Foundation A2–A2+; P2 Transition B1; P3 IELTS Core B2; P4 Advanced enrichment
- MVP scope: the P1-U001 vertical slice only
- Assessment: deterministic answer keys only for objective items; automated Writing/Speaking output is feedback only and does not set learning-outcome status
- MIE: Grammar items only in the MVP, following Technical PRD v1.0 and ADR-0004
- Learner writing is stored temporarily with consent; no learner audio is uploaded until the Speaking design is approved
- Create original Stoa content; do not reproduce source-book material

## Start
1. Read `CLAUDE.md` and `docs/PROJECT_BASELINE.md`.
2. Read the decisions in `docs/decisions/`.
3. Follow milestones M0–M5 in Technical PRD v1.0 (`docs/prd/`).

Never commit `.env`, secrets, answer keys, learner data, raw audio, or copyrighted source PDFs.
