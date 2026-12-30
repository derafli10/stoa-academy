# Database schema specification

- Status: Approved design. Migration steps 1 to 6 of section 14 are written and tested locally with PGlite, and so is the account deletion and clean-up part of step 7. They have not been applied to a Supabase project.
- Date: 2026-12-26
- Scope: MVP vertical slice P1-U001
- Based on: Technical PRD v1.0 and ADR-0002 to ADR-0007

## 1. Design rules

1. **Learners read their own rows and write through functions.** The only direct write is to three profile columns. Scoring, progress, MIE and consent changes run in database functions.
2. **Ownership comes from `auth.uid()`.** No function accepts a `user_id` from the learner.
3. **Answer keys never sit in a table a learner can read.** They live in a schema that the Data API does not expose.
4. **Published content is immutable.** A correction creates a new version. User records point to the exact version used.
5. **Access is opt-in.** Default privileges are revoked, and each table or function is granted explicitly.
6. **Repeated requests are safe.** Every scoring or submission call carries a `request_id`.
7. **Time is stored as `timestamptz` in UTC** and shown in the learner's time zone.

### Schemas

| Schema | Exposed by the Data API | Contents |
|---|---|---|
| `public` | Yes | Learner-readable tables and callable functions |
| `private` | No | Answer keys, roles, internal ratings, calibration, audit, idempotency and privileged function bodies |

Functions in `public` are thin `security invoker` wrappers. When elevated rights are required, they call a `security definer` function in `private` that sets `search_path = ''`, checks `auth.uid()` and has `EXECUTE` granted only to the role that needs it. `authenticated` gets `USAGE` on `private` for these calls, but no table privileges there.

### Conventions

- Content rows use `bigint` identity keys plus a stable unique text identifier from ADR-0005.
- Rows created by learners use `uuid` keys.
- Learner tables reference `profiles`, so nothing can be saved before onboarding.
- Child rows repeat `user_id` and use a composite foreign key, such as `(attempt_id, user_id)`, so a row cannot point to another learner's parent.
- Fixed value lists use `text` with a `CHECK` constraint.
- Content versions are whole numbers starting at 1. A new version must be higher than the last one.
- Every foreign key is indexed.
- User-owned rows cascade when the account is deleted. Content referenced by user records cannot be deleted, only retired.

## 2. Content tables

All tables in this section are in `public` unless marked `private`. `status` is `draft`, `review`, `approved`, `published` or `retired`.

| Table | Main columns | Rules |
|---|---|---|
| `learning_paths` | `id`, `path_key`, `route`, `version`, `title`, `status` | `route` is `academic` or `gt`; the MVP publishes only `academic` |
| `learning_outcomes` | `id`, `outcome_key`, `phase`, `domain`, `description`, `version`, `status` | Registry of all 48 outcomes |
| `units` | `id`, `unit_code`, `phase`, `title`, `summary`, `status` | `unit_code` is unique and never renumbered; `phase` is 1–4 |
| `learning_path_units` | `path_id`, `unit_id`, `path_order`, `prerequisite_unit_id` | Unique `(path_id, path_order)`; learning order comes from here, not from `unit_code` |
| `sessions` | `id`, `unit_id`, `session_no`, `session_key` | Unique `(unit_id, session_no)` |
| `session_versions` | `id`, `session_id`, `version`, `status`, `payload`, `published_at` | Unique `(session_id, version)`; at most one `published` version per session |
| `session_version_items` | `session_version_id`, `item_version_id`, `block_key`, `position`, `is_required` | Exact item versions used by a session version; only `session` items of that session |
| `error_patterns` | `id`, `domain`, `concept_key`, `error_code`, `label` | Unique `(concept_key, error_code)`; holds the taxonomy in ADR-0004 |
| `stimulus_versions` | `id`, `stimulus_key`, `version`, `kind`, `body`, `asset_path`, `is_scorable`, `status` | Listening is not scorable until a fixed recording is approved |
| `items` | `id`, `item_key`, `kind`, `unit_id`, `outcome_id`, `domain`, `source_skill`, `pattern_id` | `kind` is `session`, `assessment` or `review`; `pattern_id` is required for review items |
| `item_versions` | `id`, `item_id`, `version`, `status`, `response_type`, `prompt`, `max_points`, `feedback_key`, `stimulus_version_id`, `rubric_id` | One version number per item; writing items need a rubric; `prompt` holds the question and option codes, never the answer |
| `assessment_forms` | `id`, `form_key`, `version`, `unit_id`, `form_type`, `blueprint_version`, `policy_version`, `status` | Unique `(form_key, version)` |
| `assessment_form_items` | `form_id`, `item_version_id`, `position` | Only `assessment` items; unique `(form_id, position)` |
| `rubrics` | `id`, `rubric_key`, `version`, `criteria`, `status` | Unique `(rubric_key, version)` |
| `private.item_keys` | `item_version_id`, `answer_key_version`, `accepted_answers`, `rationale` | One key per item version |
| `private.item_error_map` | `item_version_id`, `response_value`, `pattern_id` | One row per diagnosable wrong option; options without a row create no MIE record |
| `private.stimulus_transcripts` | `stimulus_version_id`, `transcript` | Required for audio; returned only after submission |
| `private.published_versions` | `kind`, `object_key`, `version`, `content_hash`, `published_by`, `published_at` | Publishing record; the hash also covers answers, so learners must not see it |

`payload`, `prompt`, `criteria` and `body` are `jsonb`; `accepted_answers` is a text array.

`publish_content` checks these rules in the database and saves nothing if one fails:
- A prompt has only its known fields. A payload or stimulus body has no field named after an answer, rationale, transcript or error code.
- A published session or form uses only published item versions. A published item uses only published stimuli and rubrics.
- A stimulus is never shared between session items and hidden items.
- Only Grammar items map errors, and every mapped pattern has at least three published review items.

Field names cannot reveal an answer written into ordinary text. The publishing script must compare the text with the key, rationale and transcript, and reviewers must check it.

## 3. Learner tables

These tables are in `public` and are owned by `user_id`, which references `auth.users`.

### Profile and consent

| Table | Main columns | Rules |
|---|---|---|
| `profiles` | `user_id` (key), `display_name`, `ui_language`, `timezone`, `current_path_id`, `age_confirmed_at`, `created_at` | Created during onboarding; no email copy; role is never stored here |
| `consents` | `id`, `user_id`, `purpose`, `policy_version`, `granted_at`, `withdrawn_at` | `purpose` is `ai_feedback` or `calibration`; one active row per purpose |
| `policy_acceptances` | `user_id`, `policy_version`, `accepted_at` | Key `(user_id, policy_version)`; written only by `complete_onboarding` and `accept_policy`; the texts are in `content/legal/` |

### Progress

| Table | Main columns | Rules |
|---|---|---|
| `user_unit_progress` | `user_id`, `unit_id`, `status`, `best_score_percent`, `started_at`, `completed_at` | Key `(user_id, unit_id)`; a summary, not assessment evidence; completed when all five sessions are finished and Form A is submitted |
| `user_session_progress` | `id`, `user_id`, `session_id`, `session_version_id`, `run_no`, `status`, `last_block_key`, `reflection_note`, `started_at`, `completed_at` | Unique `(user_id, session_id, run_no)`; one run in progress per session; note limited to 280 characters |
| `activity_responses` | `id`, `user_id`, `session_progress_id`, `item_version_id`, `try_no`, `response_value`, `is_correct`, `answer_key_version`, `submitted_at` | Unique `(session_progress_id, item_version_id, try_no)`; `response_value` limited to 200 characters |

### Assessment

| Table | Main columns | Rules |
|---|---|---|
| `assessment_attempts` | `id`, `user_id`, `form_id`, `status`, `policy_version`, `started_at`, `completed_at`, `raw_score`, `max_score`, `evidence_completeness` | `status` is `in_progress`, `completed`, `invalid` or `review_required`; one attempt per form version unless the earlier one is `invalid` |
| `assessment_responses` | `id`, `user_id`, `attempt_id`, `item_version_id`, `outcome_id`, `response_value`, `response_status`, `is_correct`, `awarded_points`, `max_points`, `answer_key_version`, `answered_at` | Unique `(attempt_id, item_version_id)`; `response_status` is `answered`, `omitted`, `invalid` or `not_scorable`; score columns stay empty until the attempt is submitted |

The result per outcome is calculated by the view `outcome_evidence` (`security_invoker = true`). It returns correct, total, invalid and omitted counts for each form. An outcome without valid evidence is reported as `NR`, never as zero. It returns no IELTS band and no phase decision.

### Mistake Intelligence Engine

| Table | Main columns | Rules |
|---|---|---|
| `mistake_log` | `id`, `user_id`, `unit_id`, `item_id`, `item_version_id`, `outcome_id`, `domain`, `concept_key`, `error_code`, `source_skill`, `source_type`, `answer_key_version`, `feedback_key`, `review_stage`, `wrong_count`, `next_review_at`, `last_seen_at`, `mastered_at` | Unique `(user_id, unit_id, item_id)`; enums follow the PRD; no raw response |
| `mistake_reviews` | `id`, `user_id`, `mistake_id`, `item_version_id`, `stage_at_issue`, `is_due`, `is_repeat_item`, `issued_at`, `answered_at`, `response_value`, `is_correct` | History of review items; one open review per mistake; `is_due` is set when the learner answers, and false means early practice |

`mistake_log` constraints:
- `review_stage` is between 1 and 4.
- At stage 4, `next_review_at` is null and `mastered_at` is set.
- At stages 1–3, `next_review_at` is set and `mastered_at` is null.
- In the MVP, functions write only `domain = 'grammar'` and `source_type = 'auto_keyed'`.

### Writing feedback

| Table | Main columns | Rules |
|---|---|---|
| `writing_submissions` | `id`, `user_id`, `session_progress_id`, `item_version_id`, `word_count`, `status`, `submitted_at`, `body_deleted_at` | `status` is `submitted`, `evaluating`, `feedback_ready`, `feedback_unavailable` or `rejected` |
| `writing_submission_bodies` | `submission_id` (key), `user_id`, `body`, `expires_at` | Limited to 4,000 characters; kept apart so that backups can exclude it |
| `writing_feedback` | `submission_id` (key), `user_id`, `strength`, `improvements`, `next_step`, `created_at` | What the learner sees; no rating; quotations are short |

Without `ai_feedback` consent, the text stays on the device and no submission is created.

## 4. Internal tables

These tables are in `private`. No learner role has table privileges on them.

| Table | Main columns | Purpose |
|---|---|---|
| `user_roles` | `user_id`, `role`, `granted_by`, `granted_at` | `calibration_rater` and `admin`; everyone else is a learner |
| `pilot_participants` | `user_id`, `pilot_code` | Anonymous code for exports |
| `processed_requests` | `user_id`, `request_id`, `operation`, `input_hash`, `result`, `created_at` | Idempotency; key `(user_id, request_id)`; never stores writing |
| `ai_evaluations` | `id`, `submission_id`, `user_id`, `status`, `provider`, `model`, `prompt_version`, `rubric_id`, `ratings`, `confidence`, `limitations`, `failure_code`, `created_at` | Internal rating and provenance; also used for quotas; no text |
| `calibration_samples` | `id`, `submission_id`, `consent_id`, `body`, `closed_at` | Copy used for human rating, with separate consent |
| `calibration_assignments` | `sample_id`, `rater_id`, `assigned_at` | Limits each rater to assigned samples |
| `calibration_ratings` | `sample_id`, `rater_id`, `rubric_id`, `criterion_code`, `rating`, `note`, `rated_at` | Unique per sample, rater and criterion; rating 1–4 |
| `app_settings` | `key`, `value` (integer), `description`, `updated_at` | Quotas, retention days, form interval, feature switches |
| `audit_log` | `id`, `actor_id`, `subject_user_id`, `action`, `target`, `details`, `created_at` | Append-only; no learner text; deleting an account clears its IDs and keeps the entry |
| `erasure_log` | `user_id`, `requested_at`, `completed_at` | No foreign key; lets a restored backup be cleaned again |

## 5. Relationships

```mermaid
erDiagram
  units ||--o{ sessions : contains
  sessions ||--o{ session_versions : has
  units ||--o{ items : groups
  items ||--o{ item_versions : has
  error_patterns ||--o{ items : "review pool"
  assessment_forms ||--o{ assessment_form_items : lists
  item_versions ||--o{ assessment_form_items : "used in"
  profiles ||--o{ user_session_progress : owns
  session_versions ||--o{ session_version_items : lists
  item_versions ||--o{ session_version_items : "used in"
  session_versions ||--o{ user_session_progress : "runs on"
  user_session_progress ||--o{ activity_responses : records
  profiles ||--o{ assessment_attempts : owns
  assessment_forms ||--o{ assessment_attempts : "taken as"
  assessment_attempts ||--o{ assessment_responses : records
  profiles ||--o{ mistake_log : owns
  mistake_log ||--o{ mistake_reviews : schedules
  user_session_progress ||--o{ writing_submissions : produces
  writing_submissions ||--o| writing_submission_bodies : "temporary text"
  writing_submissions ||--o| writing_feedback : receives
```

## 6. Functions

### Called by learners
Granted to `authenticated` only.

| Function | Behaviour |
|---|---|
| `complete_onboarding(display_name, ui_language, timezone, age_confirmed, policy_version)` | Creates the profile and records the accepted terms; refuses if age is not confirmed or no version is given |
| `accept_policy(policy_version)` | Records a newer version of the terms after onboarding. The app asks for it at `/persetujuan` before learning can go on |
| `get_dashboard()` | Returns the published units and sessions with the learner's status, and the number of mistakes waiting for review |
| `get_session(unit_code, session_no)` | Returns one lesson with its questions but no keys, plus the learner's latest run; answered questions include their explanation. An open run keeps its own version |
| `set_consent(purpose, granted, policy_version)` | Records or withdraws consent; withdrawing `calibration` deletes open samples |
| `start_session(session_id)` | Resumes the open run or starts one on the published version |
| `save_position(session_progress_id, block_key)` | Saves the last position |
| `submit_activity(request_id, session_progress_id, item_version_id, response)` | Scores, stores the response, updates MIE and returns the rationale and whether the mistake was saved for review |
| `complete_session(request_id, session_progress_id, reflection_note)` | Completes the run when its required questions are answered; writing does not block it, because the text may stay on the device |
| `get_assessments(unit_code)` | Returns the forms of a unit with the learner's status, score, number of scorable questions and, for a waiting form, its opening time. A started form keeps its own version |
| `start_attempt(form_id)` | Checks availability, creates or resumes the attempt and returns its questions without keys |
| `save_answer(attempt_id, item_version_id, response)` | Saves an answer without revealing whether it is correct |
| `submit_attempt(request_id, attempt_id)` | Scores the whole attempt once, updates MIE and returns the questions with results and rationales |
| `get_attempt_result(attempt_id)` | Returns the same result of a completed attempt again |
| `start_review(mistake_id)` | Picks an equivalent item and returns it without its key |
| `submit_review(request_id, review_id, response)` | Scores the review and moves the original record |
| `submit_writing(request_id, session_progress_id, item_version_id, body)` | Requires consent; stores the text with an expiry date |
| `delete_writing(submission_id)` | Deletes the text, feedback and any calibration copy at once |
| `delete_my_account()` | Deletes the caller's own account at once, also before onboarding. It takes no user ID |
| `export_my_data()` | Returns the learner's records; writing is included only on explicit request |

**Session payload.** `get_session` returns the published payload as it is. `sessionPayloadSchema` in `apps/web/src/learning/lesson-data.ts` defines its form: title, focus, minutes, objective and blocks. Quiz and writing blocks name an item key, so question texts live only in item versions. `content/sample/bundle.json` is a complete invented example.

### Called by the server or scripts
Granted to `service_role` only.

| Function | Behaviour |
|---|---|
| `begin_evaluation(submission_id)` | Checks consent and quotas under a lock, then returns the text without identity data |
| `save_evaluation(...)` | Saves learner feedback and the internal rating in one transaction |
| `publish_content(bundle, actor_id)` | Publishes a bundle in one transaction and retires the previous versions; repeating the same bundle changes nothing |
| `purge_expired()` | Deletes old idempotency rows, audit entries older than one year and unfinished accounts, and returns the counts. Expired text is added with the writing tables |
| `erase_user(user_id)` | Logs the erasure and deletes the account; its rows and sign-in sessions go with it in the same transaction. Returns whether the account existed |
| `set_role(...)`, `assign_sample(...)` | Changes access and writes to the audit log |

Raters use two further functions, `get_assigned_samples()` and `submit_rating(...)`. Both check the `calibration_rater` role and the assignment.

### Main rules

**Official scoring runs in the database.** The TypeScript package `packages/assessment-engine` is the reference used by tests and content validation; it never decides a learner's result. Both implementations must pass the same cases in `packages/assessment-engine/test-cases/`. A rule change starts by changing those cases.

Every learner function first locks the caller's profile row, so one learner's writes run one at a time.

**Submitting an answer** runs in one transaction:
1. Insert `(user_id, request_id)` into `processed_requests`. If it exists with the same input, return the saved result. If the input differs, reject the call.
2. Lock the parent run, attempt or review, and check its owner and status.
3. Check that the item version belongs to that session version, form or review.
4. Score against the key and save the key version.
5. If the answer is wrong and its option has an error pattern, update `mistake_log`.
6. Save and return the result. The saved copy never contains the learner's answer.

**Opening content:** a unit opens when it is on a published path and its prerequisite is completed. Form B and later forms open after the form before them. Form A does not require finished sessions; the interface may recommend them.

**MIE transitions**

| Event | Stage | Next review | Count |
|---|---|---|---|
| New mapped error | 1 | now + 1 day | 1 |
| The same item answered wrongly again outside a review | 1 | now + 1 day | + 1 |
| Correct due review at stage 1 / 2 / 3 | 2 / 3 / 4 | now + 3 days / now + 7 days / none | Unchanged |
| Wrong answer in a due review | 1 | now + 1 day | + 1 |
| Error after stage 4 | 1, `mastered_at` cleared | now + 1 day | + 1 |
| Early practice, right or wrong | Unchanged | Unchanged | Unchanged |

**Choosing a review item:** same error pattern, `review` kind and `published` status. Items already used for this mistake or open in another review are skipped. If none remain, the least recently seen item is used and marked as a repeat.

**Unit Assessment pages:** the form shows one section per domain and text, has no time limit and saves every answer as it is given. Opening the page never starts an attempt. The result shows a score per domain; a domain without evidence is shown as not assessed, never as zero. Questions without a recording are not shown. A scored recording plays above its questions, as often as the learner wants, and its script appears only in the result (ADR-0010). The app refuses a scorable recording without a file path.

**Review page:** the app reads the learner's open rows from `mistake_log` directly, because the access rules already limit them to the owner. It offers only due mistakes. `submit_review` decides again whether a review counts.

**AI quotas:** three evaluations per learner in any 24 hours, plus a limit for the whole project that stays below the provider's daily limit. Both are settings. If a quota is reached, the learner gets the checklist.

## 7. Access rules

RLS is enabled on every table in both schemas. `anon` has no access to any table or function.

### Tables in `public`

| Table | `authenticated` may | Row condition |
|---|---|---|
| `learning_paths`, `learning_outcomes`, `units`, `rubrics` | Select | `status = 'published'` |
| `learning_path_units`, `sessions`, `session_version_items` | Select | Parent is readable |
| `session_versions` | Select | Published, or used by the learner's own run |
| `items`, `item_versions` | Select | `kind = 'session'` only, and published or used in the learner's own run |
| `stimulus_versions` | Select | Used by a readable session item |
| `error_patterns` | Select | All rows |
| `assessment_forms` | Select | Published, or used in the learner's own attempt |
| `assessment_form_items` | Nothing | Questions come from `start_attempt` |
| `profiles` | Select; update `display_name`, `ui_language`, `timezone` | Own row, checked before and after the update |
| `consents`, `policy_acceptances`, `user_unit_progress`, `user_session_progress`, `activity_responses` | Select | Own rows |
| `assessment_attempts`, `assessment_responses` | Select | Own rows |
| `mistake_log`, `mistake_reviews` | Select | Own rows |
| `writing_submissions`, `writing_feedback` | Select | Own rows |
| `writing_submission_bodies` | Select | Own rows with `expires_at > now()` |

Assessment and review questions cannot be read directly, because a learner could otherwise see Form B before taking it.

### Recordings in Storage

- The private bucket `listening` holds MP3 files of at most 1 MB at `{stimulus_key}/v{version}.mp3`, the same text as `stimulus_versions.asset_path`. A file is never replaced.
- `authenticated` may select a file only when `private.can_hear(name)` is true: the learner has an open or completed attempt on a form that uses the recording. No one else has a policy, so learners cannot add, change or delete files.
- The app creates a link that works for 3 hours with the learner's own login. Anyone who has the link can use it until then.
- The owner uploads files in the dashboard before publishing the form. Database backups do not contain them.

### Policy patterns

```sql
-- Own rows
create policy "read own attempts" on public.assessment_attempts
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Profile update: column grants limit what can change
grant update (display_name, ui_language, timezone) on public.profiles to authenticated;
create policy "update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
```

### Roles and keys
- Roles are read from `private.user_roles` on each call, not from the JWT, so a removed role stops working immediately.
- `user_metadata` is never used for authorization because users can edit it.
- `service_role` bypasses RLS. Only server code and publishing scripts may use it, and only for the functions listed for it. Ordinary learner requests use the learner's own session.
- Admins have no function that returns learner writing.
- Anonymous sign-in stays disabled.

## 8. Indexes beyond keys and foreign keys

| Table | Index | Used for |
|---|---|---|
| `mistake_log` | `(user_id, next_review_at)` where `next_review_at is not null` | Due queue |
| `mistake_log` | `(user_id, concept_key)` | Grouping by concept |
| `assessment_attempts` | `(user_id, started_at desc)` | Attempt history |
| `user_session_progress` | Unique `(user_id, session_id)` where `status = 'in_progress'` | One open run |
| `mistake_reviews` | Unique `(mistake_id)` where `answered_at is null` | One open review |
| `consents` | Unique `(user_id, purpose)` where `withdrawn_at is null` | One active consent |
| `session_versions` | Unique `(session_id)` where `status = 'published'` | One live version |
| `writing_submission_bodies` | `(expires_at)` | Purge job |
| `private.ai_evaluations` | `(user_id, created_at)` and `(created_at)` | Quotas |

Other indexes are added only after checking real query plans.

## 9. Retention, deletion and backups

| Data | Kept for |
|---|---|
| Writing text | 30 days (working assumption in ADR-0003) |
| Feedback, internal ratings, progress, attempts and MIE | While the account is active |
| Calibration copies | Until calibration ends or consent is withdrawn |
| Idempotency rows | 7 days (proposed) |
| Audit log | 1 year |
| Accounts that never finished onboarding | 7 days after the last sign-in; accounts with a role are kept |
| Erasure log | 30 days after the deletion was completed. It holds only the account ID and two times |
| Manual backups | 14 days (not automated yet), always shorter than the erasure log |
| Learner audio | Not stored in the MVP |

- `purge_expired()` runs daily at 18:23 UTC with Supabase Cron. The migration schedules it when `pg_cron` is available. The Supabase documentation names no plan limit (checked 2026-12-27), but a real run on the Free plan must still be confirmed.
- A paused Free project may miss its purge. Expired text is therefore also blocked by the access rule and purged when the project resumes.
- Manual backups exclude `writing_submission_bodies` and `calibration_samples`. Otherwise a backup would keep text beyond its deletion date.
- After a restore, `erase_user` runs again for every entry in the latest `erasure_log`, which is exported separately.
- A deleted account can keep a valid access token until it expires. Its sessions are deleted with it, so the token cannot be renewed. Until then (at most one hour) the token finds no rows and cannot create a profile.
- Writing drafts live only on the learner's devices. Deleting the account removes them from the device used, not from others.

## 10. Test list

Database tests run the real migrations in PGlite through Vitest, in transactions that roll back. PGlite imitates Supabase roles and sign-in, so the same migrations must also pass on a temporary Supabase stack in GitHub Actions before any hosted project uses them. PGlite has a single connection, so tests of simultaneous requests (ASM-03, MIE-12, PRV-03) also need that stack. Application tests use Vitest and Playwright. All fixtures use invented items.

### Access

| ID | Test |
|---|---|
| RLS-01 | Every table in `public` and `private` has RLS enabled |
| RLS-02 | `anon` cannot read any table or run any function |
| RLS-03 | For every user-owned table, user A sees none of user B's rows |
| RLS-04 | User A cannot insert, update or delete rows directly, for either user, except the three editable columns of their own profile |
| RLS-05 | A profile update cannot change `user_id`, path or age confirmation |
| RLS-06 | Every learner function rejects an ID belonging to user B |
| RLS-07 | A learner cannot read `private` tables through the API or SQL as `authenticated` |
| RLS-08 | Form and review questions cannot be selected directly |
| RLS-09 | Draft, review, approved and unrelated retired content is hidden |
| RLS-10 | A learner cannot call service, admin or rater functions |
| RLS-11 | A rater sees only assigned samples, without name, email or user ID |
| RLS-12 | Removing a role takes effect on the next call with the same token |
| RLS-13 | Editing `user_metadata` grants nothing |
| RLS-14 | Every `security definer` function is in `private` and has a fixed `search_path` |
| RLS-15 | Expired writing cannot be read before it is purged |
| RLS-16 | A recording opens only for a learner with an open or completed attempt that uses it |
| RLS-17 | Learners cannot add, change or delete recordings, and there is no public address |

### Content and keys

| ID | Test |
|---|---|
| CNT-01 | Published versions cannot be edited |
| CNT-02 | Publishing fails without an outcome, key, rationale or version |
| CNT-03 | Learner-readable fields contain no key, rationale or transcript |
| CNT-04 | Publishing a new version retires the old one without changing past results |
| CNT-05 | Identifiers match the ADR-0005 formats and are unique |
| CNT-06 | A form accepts only assessment items, and the review pool only review items |
| CNT-07 | Each active error pattern has at least three published review items |

### Progress and assessment

| ID | Test |
|---|---|
| ASM-01 | A session resumes at the saved activity with earlier answers present |
| ASM-02 | A learner finishes on the version they started after a new one is published |
| ASM-03 | Two simultaneous starts create one open run or attempt |
| ASM-04 | Repeating a `request_id` returns the same result and creates no new row |
| ASM-05 | Reusing a `request_id` with different input is rejected |
| ASM-06 | Correctness is hidden until the attempt is submitted |
| ASM-07 | A submitted attempt cannot be changed or scored again |
| ASM-08 | An item outside the session, form or review is rejected |
| ASM-09 | Accepted variants, letter case and spacing are scored as defined |
| ASM-10 | Omitted, invalid and unscorable answers are counted separately; omitted items stay in the total, and an outcome with no answered item is `NR` |
| ASM-11 | Listening without a fixed recording is `NR` and leaves the score; with one, it is scored like other domains |
| ASM-12 | Outcomes not covered by P1-U001 are `NR` |
| ASM-13 | No result contains a band or triggers a phase change |
| ASM-14 | Form B cannot start until three days after Form A is completed |
| ASM-15 | A unit is completed only after five finished sessions and a submitted Form A, and completion changes no outcome status |
| ASM-16 | SQL scoring and outcome evidence match every shared test case |

### MIE

| ID | Test |
|---|---|
| MIE-01 | A mapped Grammar error creates one record with the code of the chosen option |
| MIE-02 | An unmapped wrong option creates no record |
| MIE-03 | Reading, Listening, Vocabulary and Writing never create records |
| MIE-04 | Correct due reviews move through stages 1, 2, 3 and 4 with the right dates |
| MIE-05 | A wrong due review returns to stage 1 and adds one to the count |
| MIE-06 | A stage 4 record leaves the queue and reopens after a new error |
| MIE-07 | A late review is scheduled from the time it was completed |
| MIE-08 | Early practice changes neither stage nor date |
| MIE-09 | Reviews use an unseen equivalent item, never the original or a form item |
| MIE-10 | When the pool is exhausted, the least recently seen item is marked as a repeat |
| MIE-11 | Two due mistakes with one pattern receive different items |
| MIE-12 | Two simultaneous review submissions advance one stage only |
| MIE-13 | A wrong answer to the same item outside a review restarts stage 1 and adds one to the count |
| MIE-14 | SQL error mapping, transitions and review selection match every shared test case |

### Writing, privacy and deletion

| ID | Test |
|---|---|
| PRV-01 | Writing is refused without active consent |
| PRV-02 | Evaluation is refused if consent was withdrawn after submission |
| PRV-03 | Learner and project quotas hold under simultaneous requests |
| PRV-04 | A provider failure keeps the text and shows the checklist |
| PRV-05 | The provider request contains no name, email or ID, and enforces zero data retention |
| PRV-06 | Internal ratings are absent from every learner response |
| PRV-07 | An evaluation changes no outcome, attempt or MIE record |
| PRV-08 | Deleting a submission removes its text, feedback and calibration copy |
| PRV-09 | The purge removes only expired text, expired idempotency rows, audit entries older than one year and unfinished accounts |
| PRV-10 | Deleting an account leaves no learner row except the erasure entry |
| PRV-11 | A restored backup contains no writing and no erased account after clean-up |
| PRV-12 | Logs, audit rows and idempotency results contain no learner text |
| PRV-13 | An export contains only the caller's data |

## 11. Requirement coverage

| PRD requirement | Covered by |
|---|---|
| FR-001, FR-002 | Supabase Auth, `profiles` |
| FR-003 | Paths, units and prerequisites |
| FR-004, FR-005 | Session progress and activity responses |
| FR-006, FR-007 | Forms, attempts, responses and `outcome_evidence` |
| FR-008 | `user_unit_progress` plus kept history |
| FR-009 to FR-011 | `mistake_log`, `mistake_reviews`, functions |
| FR-012 | Writing feedback under ADR-0003; Speaking is not modelled yet |
| FR-014, FR-015 | Publishing, roles and audit log |
| FR-018 | `export_my_data`, `delete_writing`, `delete_my_account`, `erase_user` |
| FR-016, FR-017 | Deferred, see below |

FR-013 needs no database storage.

## 12. Deferred objects

These PRD objects are left out of the first migrations (ADR-0007).

| Object | Reason |
|---|---|
| `subscriptions` | No payments in the pilot; FR-016 allows the MVP to run without it |
| `phase_gate_decisions` | The phase gate is not run in the MVP |
| `criterion_reviews` | Replaced by internal evaluations and calibration ratings under ADR-0003 |
| XP and streak tables | Rules are undefined |
| Speaking and audio tables | Wait for the Speaking design |

## 13. Settled rules

The Form B interval, repeat-mistake rule, backup exclusion, audit retention and unit completion rule are recorded in ADR-0007.

## 14. Suggested migration order

1. Schemas, default privileges, roles and settings
2. Content tables and publishing
3. Profiles, consent and access rules
4. Progress and activity responses
5. Assessment
6. MIE
7. Writing feedback, retention and deletion
8. Calibration

Each step ships with its access rules and tests.

## 15. References checked on 2026-12-26

- [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api): explicit grants, default privileges and private schemas
- [Supabase Cron](https://supabase.com/docs/guides/cron)
- [Database testing](https://supabase.com/docs/guides/local-development/testing/overview)
- [Supabase changelog](https://supabase.com/changelog): recheck breaking changes before writing migrations
