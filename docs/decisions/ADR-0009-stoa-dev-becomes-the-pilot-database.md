# ADR-0009: The live database becomes the pilot database

- Status: Accepted
- Date: 2026-12-29
- Decision owners: Project owner

## Context
ADR-0006 plans two hosted Supabase projects: one for development with invented data that may be reset, and one for the pilot with real learners. Only one project exists, `stoa-dev` in Singapore. The live site uses it, and it already holds accounts, learning progress and published lessons.

## Options considered
- Use `stoa-dev` as the pilot database.
- Create a new pilot project and move the live site, its Google login and its environment variables to it.

## Decision
1. `stoa-dev` is the pilot database. It is never reset, and it receives no invented accounts or test data.
2. There is no hosted development project for now. Local work uses a temporary database (PGlite), and database tests run in GitHub Actions.
3. A new project is created if hosted development is needed. It never receives a copy of learner data.
4. Schema changes reach the pilot database only as reviewed migrations that passed the automated tests.
5. The project owner approves every content publication. Published versions are not edited.
6. The invented sample unit (`P1-U099`) that is already published stays until the owner decides to retire it. (Settled in ADR-0012.)

This replaces the separation of the development and pilot projects in ADR-0006. Its other rules stay in force.

## Consequences
- The live site, login and existing accounts keep working without a move.
- The project name is misleading. It can be renamed in the Supabase dashboard; the project reference and address stay the same.
- `apps/web/.env.local` on a developer's computer must not point to this database.
- Mistakes affect real learners directly, because no hosted copy exists to try changes on.
- Open: ADR-0006 requires a written and tested backup and restore procedure before the pilot. It does not exist yet, and Supabase Free has no automatic backups.

## Revisit when
A change needs a hosted test environment, a second developer joins, or the project moves to a paid plan.
