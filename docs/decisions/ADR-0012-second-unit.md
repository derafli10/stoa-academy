# ADR-0012: A second unit in the MVP

- Status: Accepted
- Date: 2026-12-30
- Decision owners: Project owner

## Context
The MVP scope is the P1-U001 slice only (ADR-0007), and that unit is live. The curriculum gives P1-U002 the topic "Daily Life": routines, the present simple and frequency adverbs. P1-U001 already teaches the first two, and the curriculum does not allow two sessions with the same objective.

Two things in the app stand in the way of a second unit:
- A unit opens after the previous one is completed, which needs its first test (ADR-0007). After the last session, however, the dashboard moved on to the next open unit. On the live site that is the invented unit `P1-U099`, so it hid the test.
- The second test opens three days later. By then the dashboard shows the next unit.

## Options considered
- **P1-U002, turned from "my day" to "your week":** builds on P1-U001 and teaches questions, which later units need. The topic stays close to P1-U001.
- **P1-U003 "House and Home" first:** a fresh topic, but questions stay untaught.
- **No second unit yet:** least work, but learners have nothing after P1-U001.

## Decision
1. The MVP scope becomes P1-U001 and P1-U002. Everything else that ADR-0007 defers stays deferred.
2. P1-U002 is "Your week and mine": asking about habits, saying how often, and inviting a friend. It has five sessions, a review pool, and Form A and B.
3. It targets `LO-P1-VOC-02`, `REA-02`, `LIS-02`, `GRA-02` and `WRI-02`. `SPK-01` is practice only.
4. P1-U002 opens when P1-U001 is completed.
5. P1-U002 uses four error patterns, each with at least three review items:

| `concept_key` | `error_code` | Example of the error |
|---|---|---|
| `grammar.tense.present_simple.question` | `do_does_agreement` | *Do* she work? |
| `grammar.tense.present_simple.question` | `auxiliary_missing` | *You work* on Friday? |
| `grammar.tense.present_simple.question` | `verb_form_extra_s` | Does she *works*? |
| `grammar.adverb.frequency` (new) | `adverb_position` (new) | I *go always* by bus |

6. Items use `adverb_position` only when the order is clearly wrong. Orders that emphasis or style can make correct are not scored.
7. The dashboard stays on a unit until it is completed. It also links to an open test of a completed unit.
8. The invented unit `P1-U099` leaves the learners' path. This settles point 6 of ADR-0009. Its content and existing progress stay in the database, and the public sample at `/contoh` does not change.

## Consequences
- Session listening uses one device voice, so P1-U002 uses messages and replies instead of two-person dialogues.
- A learner cannot reach P1-U002 without sending Form A of P1-U001. There is no pass mark.
- A learner who started `P1-U099` can no longer continue it.
- The dashboard asks the database once more for each completed unit.
- Publishing P1-U002 needs a new version of the learning path and the owner's approval (ADR-0009).

## Revisit when
Pilot results show that the unit order, the session length or the error mapping is wrong.
