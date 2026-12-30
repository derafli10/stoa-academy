# Stoa Academy — Project Baseline

Working baseline for repository setup, not a replacement for approved PRDs. Technical PRD v1.0 is the technical source of truth, and accepted ADRs in `decisions/` override it where they differ.

## Learning architecture
| Phase | Working level | Focus |
|---|---|---|
| P1 | A2–A2+ | Foundation |
| P2 | B1 | Transition |
| P3 | B2 | IELTS Core |
| P4 | Advanced (C1 aspiration) | Advanced academic enrichment |

Six domains: Listening, Reading, Writing, Speaking, Grammar, Vocabulary. Current curriculum baseline: 48 canonical learning outcomes.

MVP scope: units P1-U001 and P1-U002 only (ADR-0012).

Learner flow: Dashboard → Phase → Unit overview → Session Player → Session result → Unit Assessment → Result → Review queue.

Content ID: `STOA-P{PHASE}-U{UNIT:03d}-S{SESSION:02d}-{TYPE}-{SEQ:03d}`. Other identifiers: ADR-0005.

## Technical baseline from Technical PRD v1.0 and ADRs
- Next.js App Router + TypeScript + Tailwind CSS.
- Supabase Postgres, Auth, RLS; Edge Functions when appropriate. Google sign-in only.
- Light monorepo; Vercel Hobby and Supabase Free for the MVP and pilot (ADR-0006).
- Browser Web Speech API and MediaRecorder for supported exercises, with fallback UX.
- Progress and objective responses are saved per activity (ADR-0004). XP, streaks, subscriptions and phase gates are deferred (ADR-0007).
- Content is reviewed in Git and published to the database; answer keys stay on the server (ADR-0005).
- Automated Writing feedback ships first, behind a modular interface. Writing is sent only with consent and is never stored on the server. GLM 5.3 is limited to development and demos; the provider for learners is not chosen, so the feature is off on the live site (ADR-0011). No learner audio is uploaded until the Speaking design is approved (ADR-0003).
- Revalidate hosting provider terms and free-tier limits before deployment; do not assume historical limits remain current.

## MIE invariants
Domains: `grammar`, `vocabulary`, `pronunciation`, `other`.
Source types: `auto_keyed`, `self_reported`, `teacher_reviewed`, `ai_pro`.
The MVP writes MIE records only for mapped, deterministic Grammar items with versioned keys, using option-level error codes. Automated Writing/Speaking feedback never creates MIE records or changes learning-outcome status. ASR uncertainty is not proof of an error. Validate auth, ownership, item/form version, and idempotency server-side before mistake-log writes.

## Content/IP
The 17 source books are a research base, not a content bank to copy. Do not add source PDFs, audio, answer keys, or copied passages to Git. Store bibliographic metadata and curriculum mapping where appropriate.

This repository is public. New assessment items, answer keys, rationales and listening scripts belong in a separate private repository (ADR-0002).

## Document versions

| File | Version |
|---|---|
| `prd/technical-prd.docx` | 1.0 |
| `prd/business_prd.docx` | 1.0 |
| `curriculum/integrated-master-curriculum.docx` | 0.3 |
| `curriculum/content-blueprint.docx` | 0.17 |
| `curriculum/master-curriculum-audit-log.docx` | 0.21 |
| `assessment/assessment-mastery-framework.docx` | 0.2 |
| `assessment/mvp-assessment-prototype-and-learner-pilot.docx` | 0.1 |

The Curriculum, Blueprint, Audit Log and Framework are working drafts, and parts of them describe earlier project states.

## Open checks before implementation
1. Decide whether internal documents stay in this public repository, and which license applies.
2. Turn the [schema specification](architecture/database-schema.md) into reviewed migrations with RLS tests.
3. Create the private item repository, the replacement Form A/B and the review pool.
4. Settle the number of questions per P1-U001 session.
5. Define the browser support matrix and speech-feature fallback UX.

## Open checks before the pilot
1. Complete the provider, hosting and legal checks in ADR-0003 and ADR-0006.
2. Write consent, retention, deletion and export procedures.
3. Produce fixed Listening recordings.
4. Test database backup and restore.
5. Confirm that scheduled deletion works on the chosen hosting plan.
