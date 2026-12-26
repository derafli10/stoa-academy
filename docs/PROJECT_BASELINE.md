# Stoa Academy — Project Baseline

Working baseline for repository setup, not a replacement for approved PRDs.

## Learning architecture
| Phase | Working level | Focus |
|---|---|---|
| P1 | A2–A2+ | Foundation |
| P2 | B1 | Transition |
| P3 | B2 | IELTS Core |
| P4 | Advanced | Academic specialization |

Six domains: Listening, Reading, Writing, Speaking, Grammar, Vocabulary. Current curriculum baseline: 48 canonical learning outcomes.

Learner flow: Dashboard → Phase → Unit overview → Session Player → Result → Next session / due review.

Content ID: `STOA-P{PHASE}-U{UNIT:03d}-S{SESSION:02d}-{TYPE}-{SEQ:03d}`.

## Technical baseline from Technical PRD V3.1
- Next.js App Router + TypeScript + Tailwind CSS.
- Supabase Postgres, Auth, RLS; Edge Functions when appropriate.
- Browser Web Speech API and MediaRecorder for supported exercises, with fallback UX.
- Database-light approach; no raw learner audio cloud storage in the current design.
- Future AI Writing/Speaking evaluation must be modular.
- Revalidate hosting provider terms and free-tier limits before deployment; do not assume historical limits remain current.

## MIE invariants
Domains: `grammar`, `vocabulary`, `pronunciation`, `other`.
Source types: `auto_keyed`, `self_reported`, `teacher_reviewed`, `ai_pro`.
Auto-key only valid objective items with versioned deterministic keys. Writing/Speaking free responses and ambiguous responses require teacher review or validated evaluation with traceable provenance. ASR uncertainty is not proof of an error. Validate auth, ownership, item/form version, and idempotency server-side before mistake-log writes.

## Content/IP
The 17 source books are a research base, not a content bank to copy. Do not add source PDFs, audio, answer keys, or copied passages to Git. Store bibliographic metadata and curriculum mapping where appropriate.

## Add to this repository
Place approved current versions of Technical PRD V3.1, current Business PRD, Integrated Master Curriculum, Content Blueprint, Assessment and Mastery Framework, and relevant MVP spec/audit documents under `docs/`. Keep historical drafts clearly labelled or outside the implementation source of truth.

## Open checks before implementation
1. Confirm latest approved Business PRD and resolve any conflicts with Technical PRD V3.1.
2. Revalidate hosting target and commercial terms before public launch.
3. Define browser support matrix and speech-feature fallback UX.
4. Finalize MIE schema/migration plan and acceptance tests.
5. Define learner-data retention, deletion, export, and consent policies.
