# ADR-0005: Content publishing, identifiers and answer keys

- Status: Accepted
- Date: 2026-12-26
- Decision owners: Project owner

## Context
The PRD keeps versioned content in Git but does not say whether the application reads files or the database. Item keys appear in three formats across the documents, type codes are inconsistent, and the PRD and Content Blueprint define different status lists.

## Options considered
- Content delivery: files only; Git published to the database; database with a CMS.
- Identifiers: one canonical format; legacy formats with a mapping table.

## Decision

### Publishing
1. Git is the source of content. A script validates it and publishes it to the database. Nobody edits published rows directly.
2. The script rejects content without a learning outcome, required version, answer key or rationale.
3. Published versions are immutable. A correction creates a new version.
4. Answer keys are stored in a separate table that learners cannot read. Scoring runs on the server.
5. Rationales and listening transcripts are sent only after the learner submits an answer.
6. Private items follow the repository split in ADR-0002.

### Identifiers

| Object | Format | Example |
|---|---|---|
| Content and session item | `STOA-P{PHASE}-U{UNIT:03d}-S{SESSION:02d}-{TYPE}-{SEQ:03d}` | `STOA-P1-U001-S01-QST-002` |
| Unit assessment form | `ASM-P{PHASE}-U{UNIT:03d}-UNIT-{FORM}` | `ASM-P1-U001-UNIT-A` |
| Unit assessment item | `{form ID}-{DOMAIN}-{SEQ:03d}` | `ASM-P1-U001-UNIT-A-GRA-001` |
| Review item | `REV-P{PHASE}-U{UNIT:03d}-{DOMAIN}-{SEQ:03d}` | `REV-P1-U001-GRA-001` |
| Rubric | `P{PHASE}-{DOMAIN}-{NAME}` | `P1-WRI-ROUTINE` |

- `item_key` equals the item's identifier.
- Versions are stored in a separate field, never inside the identifier.
- `TYPE` is one of `OBJ`, `TXT`, `VOC`, `GRA`, `QST`, `FDB`, `AUD`, `SPK`, `WRT`, `L1`, `REF`, `MIE`. Other Blueprint codes are not used in the MVP.
- `DOMAIN` is one of `LIS`, `REA`, `WRI`, `SPK`, `GRA`, `VOC`, matching learning-outcome IDs.
- Identifiers are never reused or renumbered.

### Status
`draft → review → approved → published → retired`. Source, academic and UX checks are a checklist within `review`. Learners see only `published` content.

## Consequences
- Older examples such as `P1U001S01Q002` must be converted before use.
- Validation must cover identifier format, uniqueness and required metadata.
- The number of questions per P1-U001 session differs between the Blueprint and the pilot specification and must be settled when the content is written.
- Baseline item D1 repeats Form A item V1 and must not be reused with a replacement form.

## Revisit when
A CMS is needed, General Training is added, or a new content type is required.
