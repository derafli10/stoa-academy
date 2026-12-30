-- Writing feedback: consent check, quotas and a technical record. The text is never stored.
-- Design: docs/decisions/ADR-0011-writing-feedback.md

insert into private.app_settings (key, value, description) values
  ('ai_feedback_enabled', 0, '1 lets learners ask for writing feedback; 0 stops new requests at once'),
  ('feedback_record_days', 30, 'Days to keep the technical record of a feedback request');

-- 1. Who asked when, and how it ended. Never add the text or the feedback.
create table private.writing_feedback_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  item_version_id bigint not null references public.item_versions (id),
  rubric_id bigint not null references public.rubrics (id),
  status text not null default 'started' check (status in ('started', 'delivered', 'failed')),
  provider text not null check (char_length(provider) between 1 and 50),
  model text not null check (char_length(model) between 1 and 100),
  prompt_version text not null check (char_length(prompt_version) between 1 and 50),
  failure_code text constraint writing_feedback_requests_failure_code_check
    check (failure_code in ('timeout', 'rate_limited', 'provider_error', 'unusable_answer')),
  started_at timestamptz not null default now(),
  check ((status = 'failed') = (failure_code is not null))
);
create index writing_feedback_requests_user_idx
  on private.writing_feedback_requests (user_id, started_at);
create index writing_feedback_requests_started_at_idx
  on private.writing_feedback_requests (started_at);
create index writing_feedback_requests_item_version_idx
  on private.writing_feedback_requests (item_version_id);
create index writing_feedback_requests_rubric_idx
  on private.writing_feedback_requests (rubric_id);
alter table private.writing_feedback_requests enable row level security;

-- 2. Requests this learner may still make. Failed requests count, so one account cannot use up
--    the limit of the whole project.
create function private.feedback_remaining(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(0, private.setting_int('ai_evaluations_per_user_24h') - count(*)::integer)
  from private.writing_feedback_requests r
  where r.user_id = p_user_id and r.started_at > now() - interval '24 hours';
$$;

create function private.has_feedback_consent(p_user_id uuid, p_consent_version text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.consents c
    where c.user_id = p_user_id and c.purpose = 'ai_feedback' and c.withdrawn_at is null
      and c.policy_version = p_consent_version
  );
$$;

create function private.get_writing_feedback_status(p_consent_version text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'sign-in is required';
  end if;
  return jsonb_build_object(
    'enabled', private.setting_int('ai_feedback_enabled') = 1,
    'consented', private.has_feedback_consent(v_user_id, p_consent_version),
    'remaining', private.feedback_remaining(v_user_id)
  );
end;
$$;

-- 3. Reserves one request before anything is sent to the provider.
create function private.start_writing_feedback(
  p_session_progress_id uuid, p_item_version_id bigint, p_consent_version text,
  p_provider text, p_model text, p_prompt_version text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_run public.user_session_progress := private.open_run(v_user_id, p_session_progress_id);
  v_task text;
  v_rubric public.rubrics;
  v_feedback_id uuid;
begin
  if private.setting_int('ai_feedback_enabled') <> 1 then
    raise exception 'feedback is off';
  end if;
  if not private.has_feedback_consent(v_user_id, p_consent_version) then
    raise exception 'consent is required';
  end if;

  select v.prompt ->> 'stem' into v_task
  from public.session_version_items l
  join public.item_versions v on v.id = l.item_version_id
  where l.session_version_id = v_run.session_version_id and v.id = p_item_version_id
    and v.response_type = 'writing';
  if not found then
    raise exception 'not a writing task of this session';
  end if;
  select r.* into strict v_rubric
  from public.item_versions v join public.rubrics r on r.id = v.rubric_id
  where v.id = p_item_version_id;

  if exists (
    select 1 from private.writing_feedback_requests r
    where r.user_id = v_user_id and r.status = 'started'
      and r.started_at > now() - interval '1 minute'
  ) then
    raise exception 'feedback is already running';
  end if;
  if private.feedback_remaining(v_user_id) = 0 then
    raise exception 'daily feedback limit is reached';
  end if;
  -- The profile lock covers one learner only, so the project total needs its own lock.
  perform pg_advisory_xact_lock(hashtextextended('writing_feedback_requests', 0));
  if (
    select count(*) from private.writing_feedback_requests r
    where r.started_at > now() - interval '24 hours'
  ) >= private.setting_int('ai_evaluations_project_24h') then
    raise exception 'feedback is busy today';
  end if;

  insert into private.writing_feedback_requests
    (user_id, item_version_id, rubric_id, provider, model, prompt_version)
  values (v_user_id, p_item_version_id, v_rubric.id, p_provider, p_model, p_prompt_version)
  returning id into v_feedback_id;

  return jsonb_build_object(
    'feedbackId', v_feedback_id,
    'task', v_task,
    'criteria', v_rubric.criteria,
    'remaining', private.feedback_remaining(v_user_id)
  );
end;
$$;

-- 4. Records how the request ended. Null means that the learner received feedback.
create function private.finish_writing_feedback(p_feedback_id uuid, p_failure_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
begin
  update private.writing_feedback_requests r
  set status = case when p_failure_code is null then 'delivered' else 'failed' end,
    failure_code = p_failure_code
  where r.id = p_feedback_id and r.user_id = v_user_id and r.status = 'started';
  if not found then
    raise exception 'feedback request is not open';
  end if;
end;
$$;

-- 5. Public API
create function public.get_writing_feedback_status(p_consent_version text)
returns jsonb language sql stable security invoker set search_path = '' as
$$ select private.get_writing_feedback_status(p_consent_version) $$;

create function public.start_writing_feedback(
  p_session_progress_id uuid, p_item_version_id bigint, p_consent_version text,
  p_provider text, p_model text, p_prompt_version text
) returns jsonb language sql security invoker set search_path = '' as
$$ select private.start_writing_feedback(p_session_progress_id, p_item_version_id,
  p_consent_version, p_provider, p_model, p_prompt_version) $$;

create function public.finish_writing_feedback(p_feedback_id uuid, p_failure_code text default null)
returns void language sql security invoker set search_path = '' as
$$ select private.finish_writing_feedback(p_feedback_id, p_failure_code) $$;

grant execute on function
  private.get_writing_feedback_status(text), public.get_writing_feedback_status(text),
  private.start_writing_feedback(uuid, bigint, text, text, text, text),
  public.start_writing_feedback(uuid, bigint, text, text, text, text),
  private.finish_writing_feedback(uuid, text), public.finish_writing_feedback(uuid, text)
to authenticated;

-- 6. Daily clean-up, now including the technical records. The daily schedule stays the same.
create or replace function private.purge_expired()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requests integer;
  v_audit_entries integer;
  v_erasure_entries integer;
  v_feedback_requests integer;
  v_unfinished integer := 0;
  v_unfinished_before timestamptz :=
    now() - make_interval(days => private.setting_int('unfinished_account_days'));
  v_user_id uuid;
begin
  delete from private.processed_requests r
  where r.created_at <= now() - make_interval(days => private.setting_int('idempotency_retention_days'));
  get diagnostics v_requests = row_count;

  delete from private.audit_log a
  where a.created_at <= now() - make_interval(days => private.setting_int('audit_retention_days'));
  get diagnostics v_audit_entries = row_count;

  -- Backups are kept for a shorter time, so none can bring these accounts back any more.
  -- A deletion that was not completed stays listed.
  delete from private.erasure_log l
  where l.completed_at <= now() - make_interval(days => private.setting_int('erasure_log_days'));
  get diagnostics v_erasure_entries = row_count;

  delete from private.writing_feedback_requests r
  where r.started_at <= now() - make_interval(days => private.setting_int('feedback_record_days'));
  get diagnostics v_feedback_requests = row_count;

  -- These people never confirmed their age, so their Google details must not stay.
  -- An account of unknown age is kept. A locked account is in use and waits for the next run.
  for v_user_id in
    select u.id from auth.users u
    where u.created_at <= v_unfinished_before
      and coalesce(u.last_sign_in_at, u.created_at) <= v_unfinished_before
      and not exists (select 1 from public.profiles p where p.user_id = u.id)
      and not exists (select 1 from private.user_roles r where r.user_id = u.id)
    for update of u skip locked
  loop
    perform private.erase_user(v_user_id);
    v_unfinished := v_unfinished + 1;
  end loop;

  return jsonb_build_object(
    'requests', v_requests,
    'auditEntries', v_audit_entries,
    'erasureEntries', v_erasure_entries,
    'feedbackRequests', v_feedback_requests,
    'unfinishedAccounts', v_unfinished
  );
end;
$$;
