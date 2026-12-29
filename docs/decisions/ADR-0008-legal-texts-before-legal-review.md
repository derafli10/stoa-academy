# ADR-0008: Legal texts take effect before a legal review

- Status: Accepted
- Date: 2026-12-29
- Decision owners: Project owner

## Context
The site is live and accepts Google login, but its privacy policy and terms were marked as drafts. ADR-0003 requires a legal review before public release. That review has not happened.

## Options considered
- Keep both texts marked as drafts until they are reviewed.
- Put both texts into force now and review them later.

## Decision
1. Version 1.0 of both texts takes effect on the day it is released, without a prior legal review. This replaces that requirement of ADR-0003 for the current release only.
2. The review is still required before AI feedback, learner audio or paid features are released.
3. The policy states openly that Vercel offers no data processing agreement on the free plan.
4. Vercel functions run in Singapore (`apps/web/vercel.json`), as the policy says.

## Consequences
- The texts may need corrections after the review. Learners must then accept a new version.
- The contact address is public and must be read every day, because the policy promises an answer within 3 x 24 hours.
- Open: a data processing agreement for hosting, and a separate Supabase project for real learners (ADR-0006).

## Revisit when
A legal review is available, the hosting plan changes, or the date in the texts no longer matches the release.
