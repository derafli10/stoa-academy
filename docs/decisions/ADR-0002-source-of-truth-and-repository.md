# ADR-0002: Source of truth and repository visibility

- Status: Accepted
- Date: 2026-12-26
- Decision owners: Project owner

## Context
Project documents referred to Technical PRD V3.1, which is not in this repository. Technical PRD v1.0 consolidates V3.1, corrects the swapped phase labels and adds the assessment data model. v1.0 only summarises the older tables (`profiles`, `subscriptions`, `units`, `user_unit_progress`, `mistake_log`).

The README and PRD milestone M0 required a private repository. The repository is public, under an MIT license, and already contains internal documents and the Form A/B answer keys.

## Options considered
- Source of truth: v1.0 only; v1.0 supplemented by V3.1; keep V3.1.
- Visibility: private repository; public repository with items and keys held in a separate private repository.

## Decision
1. Technical PRD v1.0 is the only technical source of truth. V3.1 is archival and must not be used for seed data or schema.
2. Column definitions for the older tables are redesigned in the schema specification.
3. Accepted ADRs override the PRDs where they differ. The differences are listed below until PRD v1.1 absorbs them.
4. This repository stays public. New assessment items, distractors, answer keys, rationales, review-pool items and listening scripts go in a separate private repository, not yet created.
5. The published Form A/B are treated as exposed: usable for practice, not for scored assessment.

## Amendments to Technical PRD v1.0

| PRD reference | PRD v1.0 says | Changed to | ADR |
|---|---|---|---|
| §2.2, FR-012 | Human reviewer workflow for Writing/Speaking | Automated feedback only; human raters calibrate samples | ADR-0003 |
| §2.3 | AI grading and generative feedback out of scope | Writing feedback in MVP, no learner-visible rating | ADR-0003 |
| §1.3, §10.2 | Essays and audio not stored by default | Temporary storage with consent | ADR-0003 |
| §9.2 | No session progress object | Session progress and activity responses persisted | ADR-0004 |
| §7.2 | One `error_code` per item | `error_code` per answer option | ADR-0004 |
| §2.2, FR-017 | Basic XP and streaks in the MVP | Deferred until rules are defined | ADR-0007 |
| §9.2 | `criterion_reviews` and `phase_gate_decisions` required | Replaced by calibration ratings; phase gates deferred | ADR-0007 |
| FR-016, §9.1 | Subscription and entitlement state modelled | Deferred until payments enter scope | ADR-0007 |
| §8.3 | Full monorepo layout | Light monorepo; other packages added when needed | ADR-0006 |
| §15, M0 | Private GitHub repository | Public repository plus private item repository | This ADR |

## Consequences
- Anything committed here is world-readable, including history. Removing a file later does not recall copies.
- CI must reject real answer keys in this repository. Only clearly fake fixtures are allowed.
- A replacement Form A/B is required before a scored pilot.

## Open items
- Whether the internal documents in `docs/` stay in this repository.
- Whether the MIT license is replaced. Copies already obtained under MIT keep that permission.

## Revisit when
PRD v1.1 is approved, or the visibility decision changes.
