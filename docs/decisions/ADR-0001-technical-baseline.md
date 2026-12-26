# ADR-0001: Technical baseline

- Status: Accepted as project baseline; implementation details require verification
- Date: 2026-12-25
- Amended by: ADR-0002 to ADR-0006 (accepted 2026-12-26)

## Context
Stoa requires a maintainable learning web app with authentication, relational progress, assessment records, and a cost-conscious initial operating model. Technical PRD v1.0, which consolidates V3.1, specifies Next.js and Supabase.

## Decision
Adopt Next.js App Router, TypeScript, Tailwind CSS, Supabase Postgres/Auth/RLS, browser-side speech APIs where supported, and isolated service interfaces for future AI evaluation.

## Constraints
- Do not upload learner audio until the Speaking design is approved. Temporary storage of learner writing follows ADR-0003.
- Never trust browser-supplied `user_id`.
- Preserve MIE domain/source-type enums and evidence requirements.
- IELTS Academic is initial scope; General Training remains separate.
- Keep source-book PDFs and copied source content out of Git.

## Consequences
Schema changes require reviewed migrations and RLS tests. Speech features require capability detection and fallbacks. Automated Writing feedback is part of the MVP, but the product must work without it (ADR-0003). Revalidate hosting/free-tier assumptions before deployment.

## Revisit when
An approved PRD changes the stack, privacy model, hosting requirements, or product scope.
