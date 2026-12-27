-- Learner-owned tables and read access. Learners write through functions (next migration).
-- Design: docs/architecture/database-schema.md, sections 3 and 7.

insert into private.app_settings (key, value, description)
values ('unit_session_count', 5, 'Sessions that must be finished to complete a unit');

-- 1. Profile and consent
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 50),
  ui_language text not null check (ui_language in ('id', 'en')),
  timezone text not null,
  current_path_id bigint references public.learning_paths (id),
  age_confirmed_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index profiles_current_path_id_idx on public.profiles (current_path_id);

create function private.check_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Raises when Postgres does not know the time zone.
  perform now() at time zone new.timezone;
  return new;
end;
$$;
create trigger check_timezone before insert or update of timezone on public.profiles
  for each row execute function private.check_timezone();

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  purpose text not null constraint consents_purpose_check
    check (purpose in ('ai_feedback', 'calibration')),
  policy_version text not null check (char_length(policy_version) between 1 and 50),
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
create index consents_user_id_idx on public.consents (user_id);
create unique index consents_one_active_idx
  on public.consents (user_id, purpose) where withdrawn_at is null;

-- 2. Results of processed requests, so a repeated request has no second effect.
create table private.processed_requests (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  request_id uuid not null,
  operation text not null,
  input_hash text not null,
  result jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
create index processed_requests_created_at_idx on private.processed_requests (created_at);

-- 3. Progress
create table public.user_unit_progress (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  unit_id bigint not null references public.units (id),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  best_score_percent smallint check (best_score_percent between 0 and 100),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, unit_id),
  check ((status = 'completed') = (completed_at is not null))
);
create index user_unit_progress_unit_id_idx on public.user_unit_progress (unit_id);

create table public.user_session_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  session_id bigint not null references public.sessions (id),
  session_version_id bigint not null references public.session_versions (id),
  run_no integer not null check (run_no > 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  last_block_key text check (char_length(last_block_key) <= 100),
  reflection_note text constraint user_session_progress_reflection_note_check
    check (char_length(reflection_note) <= 280),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (id, user_id),
  unique (user_id, session_id, run_no),
  check ((status = 'completed') = (completed_at is not null))
);
create unique index user_session_progress_one_open_idx
  on public.user_session_progress (user_id, session_id) where status = 'in_progress';
create index user_session_progress_session_id_idx on public.user_session_progress (session_id);
create index user_session_progress_version_idx on public.user_session_progress (session_version_id);

create table public.activity_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_progress_id uuid not null,
  item_version_id bigint not null references public.item_versions (id),
  try_no integer not null check (try_no > 0),
  response_value text not null check (char_length(response_value) <= 200),
  is_correct boolean not null,
  answer_key_version integer not null,
  submitted_at timestamptz not null default now(),
  foreign key (session_progress_id, user_id)
    references public.user_session_progress (id, user_id) on delete cascade,
  unique (session_progress_id, item_version_id, try_no)
);
create index activity_responses_owner_idx
  on public.activity_responses (session_progress_id, user_id);
create index activity_responses_user_id_idx on public.activity_responses (user_id);
create index activity_responses_item_idx on public.activity_responses (item_version_id);

-- 4. Assessment
create table public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  form_id bigint not null references public.assessment_forms (id),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed', 'invalid', 'review_required')),
  policy_version text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  raw_score integer check (raw_score >= 0),
  max_score integer check (max_score >= raw_score),
  evidence_completeness numeric(5, 4) check (evidence_completeness between 0 and 1),
  unique (id, user_id),
  check (
    status <> 'completed'
    or (completed_at is not null and raw_score is not null and max_score is not null
      and evidence_completeness is not null)
  )
);
create unique index assessment_attempts_one_per_form_idx
  on public.assessment_attempts (user_id, form_id) where status <> 'invalid';
create index assessment_attempts_history_idx
  on public.assessment_attempts (user_id, started_at desc);
create index assessment_attempts_form_id_idx on public.assessment_attempts (form_id);

create table public.assessment_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  attempt_id uuid not null,
  item_version_id bigint not null references public.item_versions (id),
  outcome_id bigint not null references public.learning_outcomes (id),
  response_value text check (char_length(response_value) <= 200),
  answered_at timestamptz,
  -- Empty until the attempt is submitted.
  response_status text
    check (response_status in ('answered', 'omitted', 'invalid', 'not_scorable')),
  is_correct boolean,
  awarded_points integer check (awarded_points >= 0),
  max_points integer check (max_points >= awarded_points),
  answer_key_version integer,
  foreign key (attempt_id, user_id)
    references public.assessment_attempts (id, user_id) on delete cascade,
  unique (attempt_id, item_version_id),
  check ((is_correct is not null) = (response_status is not distinct from 'answered')),
  check ((awarded_points is null) = (response_status is null)),
  check ((max_points is null) = (response_status is null))
);
create index assessment_responses_owner_idx on public.assessment_responses (attempt_id, user_id);
create index assessment_responses_user_id_idx on public.assessment_responses (user_id);
create index assessment_responses_item_idx on public.assessment_responses (item_version_id);
create index assessment_responses_outcome_idx on public.assessment_responses (outcome_id);

-- 5. Mistake Intelligence Engine. No raw answers in mistake_log.
create table public.mistake_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  unit_id bigint not null references public.units (id),
  item_id bigint not null references public.items (id),
  item_version_id bigint not null references public.item_versions (id),
  outcome_id bigint not null references public.learning_outcomes (id),
  domain text not null check (domain in ('grammar', 'vocabulary', 'pronunciation', 'other')),
  concept_key text not null,
  error_code text not null,
  source_skill text not null
    check (source_skill in ('grammar', 'reading', 'listening', 'writing', 'speaking')),
  source_type text not null
    check (source_type in ('auto_keyed', 'self_reported', 'teacher_reviewed', 'ai_pro')),
  answer_key_version integer not null,
  feedback_key text not null,
  review_stage smallint not null check (review_stage between 1 and 4),
  wrong_count integer not null check (wrong_count > 0),
  next_review_at timestamptz,
  last_seen_at timestamptz not null,
  mastered_at timestamptz,
  foreign key (concept_key, error_code) references public.error_patterns (concept_key, error_code),
  unique (id, user_id),
  unique (user_id, unit_id, item_id),
  check ((review_stage = 4) = (next_review_at is null)),
  check ((review_stage = 4) = (mastered_at is not null))
);
create index mistake_log_due_idx
  on public.mistake_log (user_id, next_review_at) where next_review_at is not null;
create index mistake_log_concept_idx on public.mistake_log (user_id, concept_key);
create index mistake_log_pattern_idx on public.mistake_log (concept_key, error_code);
create index mistake_log_unit_id_idx on public.mistake_log (unit_id);
create index mistake_log_item_id_idx on public.mistake_log (item_id);
create index mistake_log_item_version_idx on public.mistake_log (item_version_id);
create index mistake_log_outcome_id_idx on public.mistake_log (outcome_id);

create table public.mistake_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  mistake_id uuid not null,
  item_version_id bigint not null references public.item_versions (id),
  stage_at_issue smallint not null check (stage_at_issue between 1 and 3),
  is_repeat_item boolean not null,
  issued_at timestamptz not null default now(),
  -- Decided when the learner answers: false means early practice.
  is_due boolean,
  answered_at timestamptz,
  response_value text check (char_length(response_value) <= 200),
  is_correct boolean,
  foreign key (mistake_id, user_id)
    references public.mistake_log (id, user_id) on delete cascade,
  check ((answered_at is null) = (is_correct is null)),
  check ((answered_at is null) = (is_due is null))
);
create index mistake_reviews_owner_idx on public.mistake_reviews (mistake_id, user_id);
create index mistake_reviews_user_id_idx on public.mistake_reviews (user_id);
create index mistake_reviews_item_idx on public.mistake_reviews (item_version_id);
create unique index mistake_reviews_one_open_idx
  on public.mistake_reviews (mistake_id) where answered_at is null;

-- 6. Access: learners read their own rows. The only direct write is to three profile columns.
alter table private.processed_requests enable row level security;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'profiles', 'consents', 'user_unit_progress', 'user_session_progress', 'activity_responses',
    'assessment_attempts', 'assessment_responses', 'mistake_log', 'mistake_reviews'
  ] loop
    execute format('alter table public.%I enable row level security', v_table);
    execute format('grant select on public.%I to authenticated', v_table);
    execute format(
      'create policy "read own rows" on public.%I
         for select to authenticated using ((select auth.uid()) = user_id)',
      v_table
    );
  end loop;
end;
$$;

grant update (display_name, ui_language, timezone) on public.profiles to authenticated;
create policy "update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 7. Learners keep access to the exact versions they used after those are replaced.
drop policy "read published session versions" on public.session_versions;
create policy "read published or used session versions" on public.session_versions
  for select to authenticated using (
    status = 'published'
    or exists (
      select 1 from public.user_session_progress p
      where p.session_version_id = session_versions.id and p.user_id = (select auth.uid())
    )
  );

drop policy "read published session item versions" on public.item_versions;
create policy "read published or used session item versions" on public.item_versions
  for select to authenticated using (
    item_kind = 'session'
    and (
      status = 'published'
      or exists (
        select 1 from public.session_version_items l where l.item_version_id = item_versions.id
      )
    )
  );

drop policy "read published rubrics" on public.rubrics;
create policy "read published or used rubrics" on public.rubrics
  for select to authenticated using (
    status = 'published'
    or exists (select 1 from public.item_versions v where v.rubric_id = rubrics.id)
  );

drop policy "read published forms" on public.assessment_forms;
create policy "read published or used forms" on public.assessment_forms
  for select to authenticated using (
    status = 'published'
    or exists (
      select 1 from public.assessment_attempts a
      where a.form_id = assessment_forms.id and a.user_id = (select auth.uid())
    )
  );

-- 8. Evidence per outcome for each submitted form. NR means not assessed, never zero.
create view public.outcome_evidence
with (security_invoker = true)
as
select
  a.id as attempt_id,
  a.user_id,
  a.form_id,
  o.outcome_key,
  case when c.answered > 0 then 'assessed' else 'NR' end as status,
  case when c.answered > 0 then c.awarded_points end as awarded_points,
  case when c.answered > 0 then c.max_points end as max_points,
  c.omitted,
  c.invalid,
  c.not_scorable
from public.assessment_attempts a
join public.assessment_forms f on f.id = a.form_id
join public.units u on u.id = f.unit_id
join public.learning_outcomes o on o.phase = u.phase
cross join lateral (
  select
    count(*) filter (where r.response_status = 'answered')::integer as answered,
    count(*) filter (where r.response_status = 'omitted')::integer as omitted,
    count(*) filter (where r.response_status = 'invalid')::integer as invalid,
    count(*) filter (where r.response_status = 'not_scorable')::integer as not_scorable,
    sum(r.awarded_points) filter (where r.response_status in ('answered', 'omitted'))::integer
      as awarded_points,
    sum(r.max_points) filter (where r.response_status in ('answered', 'omitted'))::integer
      as max_points
  from public.assessment_responses r
  where r.attempt_id = a.id and r.outcome_id = o.id
) c
where a.status = 'completed';
grant select on public.outcome_evidence to authenticated;
