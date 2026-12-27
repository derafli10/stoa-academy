# ADR-0007: MVP schema scope and rules

- Status: Accepted
- Date: 2026-12-26
- Decision owners: Project owner

## Context
The [database schema specification](../architecture/database-schema.md) left six points that the PRD and earlier ADRs did not settle.

## Options considered
- Build every PRD object now, or defer those the P1-U001 slice does not use.
- Include learner writing in backups, or leave it out so that deletion dates hold.

## Decision
1. These objects are deferred: subscriptions, phase-gate decisions, XP and streaks, and Speaking or audio tables. Internal evaluations and calibration ratings replace `criterion_reviews`.
2. Form B opens three days after Form A is completed. The interval is a setting.
3. A wrong answer to the same item outside a review restarts that mistake at stage 1 and adds one to its count.
4. Manual backups exclude learner writing and calibration copies.
5. Audit log entries are kept for one year.
6. A unit is completed when all five sessions are finished and Form A is submitted. Completion is not evidence of mastery.
7. Official scoring and MIE transitions run in database functions. The TypeScript engine is the test reference, and both must pass the same shared cases.

## Consequences
- The MVP ships without the basic XP and streaks listed in Technical PRD §2.2 and FR-017.
- Learner writing cannot be recovered if the database is lost.
- Scoring rules exist in SQL and TypeScript, so a rule change must update both.
- The purge job must also remove audit entries older than one year.

## Revisit when
Payments, phase gates, gamification or Speaking enter scope, or pilot data suggests another Form B interval.
