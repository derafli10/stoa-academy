# ADR-0004: Progress, responses and the Mistake Intelligence Engine

- Status: Accepted
- Date: 2026-12-26
- Decision owners: Project owner

## Context
FR-004 requires sessions to resume, but the PRD data model stores progress per unit only. The proposed response record omits the selected option, which distractor analysis needs. The PRD tracks mistakes per item, while the pilot specification asks for a fresh equivalent item at review. The Content Blueprint gives the same `-s/-es` error two different concept keys.

## Options considered
- Progress: per unit; per activity; every interaction.
- Review item: same item; equivalent item with an item-level record; concept-level record.
- Error mapping: one code per item; one code per answer option.

## Decision

### Progress and responses
1. Progress is saved per activity. Session progress records the last position, status and content version.
2. Objective responses store the option code, item version and answer-key version. Short answers are length-limited.
3. Unsent writing stays as a draft on the learner's device and can be cleared.
4. Each submission carries a unique ID, so a repeated request is processed once.
5. Session practice and Unit Assessment results are stored separately.
6. A learner finishes a session on the content version they started.

### MIE scope and review
1. The MVP writes MIE records only for mapped, deterministic Grammar items. Reading, Listening and Vocabulary misses stay in assessment evidence and learning review.
2. The unique record remains `(user_id, unit_id, item_key)`, and the schedule remains H+1 / H+3 / H+7.
3. Reviews show an equivalent item with the same error pattern. The result updates the original record.
4. Each error pattern has at least three review items. Reuse is allowed only when the pool is exhausted, least recently seen first, and is recorded.
5. Mistakes with the same pattern that are due together use different review items.
6. Form A/B items are never used for review.
7. The next due date is calculated from the time the review is completed. Late reviews carry no penalty. Early practice does not advance a stage.

### Taxonomy for P1-U001
Error codes attach to answer options. An option without a clear cause is scored as wrong but creates no MIE record.

Concept keys:
- `grammar.tense.present_simple.affirmative`
- `grammar.tense.present_simple.negative`
- `grammar.tense.present_simple.question`

| `error_code` | Example of the error |
|---|---|
| `verb_form_missing_s` | She *study* |
| `verb_form_extra_s` | They *studies* |
| `do_does_agreement` | He *do not* work |
| `auxiliary_missing` | I *not* work |
| `be_with_base_verb` | I *am study* |

The `other` domain is reserved for items awaiting manual classification. The Blueprint's `other.writing.*`, `other.speaking.*` and `other.reading.*` keys are not used in the MVP.

## Consequences
- The schema needs session progress, activity responses and processed-submission records in addition to the PRD objects.
- P1-U001 needs at least 15 review items (five patterns, three each), and more if a pattern is reviewed under several concepts.
- Form A/B replacements must be written with reviewed distractors and option-level codes.
- Required tests: duplicate submissions, stage transitions, reopening, pool exhaustion and cross-user access.

## Revisit when
Vocabulary MIE is proposed, another unit is added, or pilot data shows that the mapping is wrong.
