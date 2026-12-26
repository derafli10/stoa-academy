# ADR-0001: Technical baseline

- Status: Accepted as project baseline; implementation details require verification
- Date: 2026-12-25

## Context
Stoa requires a maintainable learning web app with authentication, relational progress, assessment records, and a cost-conscious initial operating model. Technical PRD V3.1 specifies Next.js and Supabase.

## Decision
Adopt Next.js App Router, TypeScript, Tailwind CSS, Supabase Postgres/Auth/RLS, browser-side speech APIs where supported, and isolated service interfaces for future AI evaluation.

## Constraints
- Do not store raw learner audio in cloud storage under the current design.
- Never trust browser-supplied `user_id`.
- Preserve MIE domain/source-type enums and evidence requirements.
- IELTS Academic is initial scope; General Training remains separate.
- Keep source-book PDFs and copied source content out of Git.

## Consequences
Schema changes require reviewed migrations and RLS tests. Speech features require capability detection and fallbacks. AI evaluation is not a prerequisite for MVP. Revalidate hosting/free-tier assumptions before deployment.

## Revisit when
An approved PRD changes the stack, privacy model, hosting requirements, or product scope.
