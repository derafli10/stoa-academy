# Stoa Academy — Engineering Repository

Source repository for the Stoa Academy MVP. The project has an application scaffold and database migrations for content, progress, assessment and MIE. The sample at `/contoh` uses invented lessons and saves progress in the browser only. Signed-in learners use `/belajar`, where the database scores answers and saves progress, `/belajar/ulang` to review their mistakes, and a Unit Assessment with results per domain. They can delete their account at `/akun/hapus`. The privacy policy and terms at `/privasi` and `/ketentuan` are drafts: their text is in `content/legal/`, and their version is in `apps/web/src/legal/version.ts`. That needs the [setup guide](docs/guides/login-setup.md), because no hosted database exists yet.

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

## Writing feedback in development

Automatic feedback uses GLM 5.3 and is only for development and demos with invented text (ADR-0011). It is off without these settings in `apps/web/.env.local`:

- `WRITING_FEEDBACK`: `development` or `demo`
- `OPENROUTER_API_KEY`: a key from an OpenRouter account set to "ZDR only"

`demo` opens it in the sample unit at `/contoh`. `development` also opens it for signed-in learners, but only with a database on this computer where `ai_feedback_enabled` is 1. It never opens on Vercel production.

Never commit `.env`, secrets, answer keys, learner data, raw audio, or copyrighted source PDFs.
