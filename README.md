# Stoa Academy — Engineering Repository

Source repository for the Stoa Academy MVP. The project has an application scaffold and database migrations for content, progress, assessment and MIE. The learning screens at `/belajar` use invented sample lessons and save progress in the browser only. Google login, onboarding and logout exist but need the [setup guide](docs/guides/login-setup.md). The learning screens are not connected to accounts, and no hosted database exists.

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

## Run locally
Requires Node.js 24 or later and pnpm 12.

```sh
pnpm install
pnpm dev     # http://localhost:3000
pnpm check   # lint, types, tests and production build
```

Database tests run in PGlite, without Docker. GitHub Actions repeats them on a temporary Supabase stack and adds tests of the real API and simultaneous requests. With Docker, the same checks run locally through `pnpm exec supabase start` and `pnpm test:supabase`. These tests refuse any database that is not on the same machine.

## Start
1. Read `CLAUDE.md` and `docs/PROJECT_BASELINE.md`.
2. Read the decisions in `docs/decisions/`.
3. Follow milestones M0–M5 in Technical PRD v1.0 (`docs/prd/`).

Never commit `.env`, secrets, answer keys, learner data, raw audio, or copyrighted source PDFs.
