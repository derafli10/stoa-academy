-- Functions that learners call. Design: docs/architecture/database-schema.md, section 6.
-- Each public function is a thin wrapper around a checked function in private.

-- 1. Shared checks

-- Returns the caller and locks their profile, so one learner's writes run one at a time.
create function private.current_learner()
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'sign-in is required';
  end if;
  perform 1 from public.profiles p where p.user_id = v_user_id for no key update;
  if not found then
    raise exception 'onboarding is required';
  end if;
  return v_user_id;
end;
$$;

-- Returns the saved result of a repeated request, or null for a new one.
create function private.begin_request(
  p_user_id uuid, p_request_id uuid, p_operation text, p_input jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_hash text := encode(sha256(convert_to(p_input::text, 'UTF8')), 'hex');
  v_known private.processed_requests;
begin
  if p_request_id is null then
    raise exception 'request ID is required';
  end if;
  insert into private.processed_requests (user_id, request_id, operation, input_hash)
  values (p_user_id, p_request_id, p_operation, v_hash)
  on conflict (user_id, request_id) do nothing;
  if found then
    return null;
  end if;

  select r.* into v_known
  from private.processed_requests r
  where r.user_id = p_user_id and r.request_id = p_request_id;
  if v_known.operation <> p_operation or v_known.input_hash <> v_hash then
    raise exception 'request ID was already used for something else';
  end if;
  return v_known.result;
end;
$$;

create function private.finish_request(p_user_id uuid, p_request_id uuid, p_result jsonb)
returns jsonb
language sql
set search_path = ''
as $$
  update private.processed_requests r set result = p_result
  where r.user_id = p_user_id and r.request_id = p_request_id
  returning r.result;
$$;

create function private.assert_answer(p_response text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_response is null or p_response ~ '^\s*$' then
    raise exception 'answer is required';
  end if;
  if char_length(p_response) > 200 then
    raise exception 'answer is too long';
  end if;
end;
$$;

-- Everything a learner may see about an item after answering it.
create function private.item_explanation(p_item_version_id bigint)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'correctAnswers', to_jsonb(k.accepted_answers),
    'rationale', k.rationale,
    'feedbackKey', v.feedback_key,
    'transcript', t.transcript
  )
  from public.item_versions v
  join private.item_keys k on k.item_version_id = v.id
  left join private.stimulus_transcripts t on t.stimulus_version_id = v.stimulus_version_id
  where v.id = p_item_version_id;
$$;

-- A question without its key, for forms and reviews.
create function private.item_question(p_item_version_id bigint)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'itemVersionId', v.id,
    'responseType', v.response_type,
    'prompt', v.prompt,
    'maxPoints', v.max_points,
    'stimulus', case when s.id is not null then jsonb_build_object(
      'id', s.id,
      'kind', s.kind,
      'body', s.body,
      'assetPath', s.asset_path,
      'isScorable', s.is_scorable
    ) end
  )
  from public.item_versions v
  left join public.stimulus_versions s on s.id = v.stimulus_version_id
  where v.id = p_item_version_id;
$$;

create function private.open_unit(p_user_id uuid, p_unit_id bigint)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.learning_path_units pu
    join public.learning_paths p on p.id = pu.path_id and p.status = 'published'
    where pu.unit_id = p_unit_id
      and (
        pu.prerequisite_unit_id is null
        or exists (
          select 1 from public.user_unit_progress up
          where up.user_id = p_user_id and up.unit_id = pu.prerequisite_unit_id
            and up.status = 'completed'
        )
      )
  ) then
    raise exception 'unit is locked';
  end if;
  insert into public.user_unit_progress (user_id, unit_id)
  values (p_user_id, p_unit_id)
  on conflict (user_id, unit_id) do nothing;
end;
$$;

-- Completed means all sessions finished and Form A submitted (ADR-0007). It is not mastery.
create function private.refresh_unit_completion(p_user_id uuid, p_unit_id bigint)
returns void
language sql
set search_path = ''
as $$
  update public.user_unit_progress up
  set status = 'completed', completed_at = now()
  where up.user_id = p_user_id and up.unit_id = p_unit_id and up.status = 'in_progress'
    and private.setting_int('unit_session_count') <= (
      select count(distinct sp.session_id)
      from public.user_session_progress sp
      join public.sessions s on s.id = sp.session_id
      where sp.user_id = p_user_id and s.unit_id = p_unit_id and sp.status = 'completed'
    )
    and exists (
      select 1
      from public.assessment_attempts a
      join public.assessment_forms f on f.id = a.form_id
      where a.user_id = p_user_id and f.unit_id = p_unit_id and a.status = 'completed'
        and right(f.form_key, 1) = 'A'
    );
$$;

-- Creates, restarts or reopens the MIE record for a confirmed, mapped error.
create function private.record_mistake(p_user_id uuid, p_item_version_id bigint, p_response text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_pattern_id bigint := private.find_error_pattern(p_item_version_id, p_response);
  v_state private.mistake_state;
begin
  if v_pattern_id is null then
    return;
  end if;

  select m.review_stage, m.wrong_count, m.next_review_at, m.mastered_at, m.last_seen_at
  into v_state
  from public.mistake_log m
  join public.items i on i.id = m.item_id and i.unit_id = m.unit_id
  join public.item_versions v on v.item_id = i.id
  where m.user_id = p_user_id and v.id = p_item_version_id;
  v_state := private.record_error(v_state, now());

  insert into public.mistake_log (user_id, unit_id, item_id, item_version_id, outcome_id, domain,
    concept_key, error_code, source_skill, source_type, answer_key_version, feedback_key,
    review_stage, wrong_count, next_review_at, last_seen_at, mastered_at)
  select p_user_id, i.unit_id, i.id, v.id, i.outcome_id, p.domain, p.concept_key, p.error_code,
    i.source_skill, 'auto_keyed', k.answer_key_version, v.feedback_key, v_state.stage,
    v_state.wrong_count, v_state.next_review_at, v_state.last_seen_at, v_state.mastered_at
  from public.item_versions v
  join public.items i on i.id = v.item_id
  join private.item_keys k on k.item_version_id = v.id
  join public.error_patterns p on p.id = v_pattern_id
  where v.id = p_item_version_id
  on conflict (user_id, unit_id, item_id) do update set
    item_version_id = excluded.item_version_id,
    outcome_id = excluded.outcome_id,
    domain = excluded.domain,
    concept_key = excluded.concept_key,
    error_code = excluded.error_code,
    answer_key_version = excluded.answer_key_version,
    feedback_key = excluded.feedback_key,
    review_stage = excluded.review_stage,
    wrong_count = excluded.wrong_count,
    next_review_at = excluded.next_review_at,
    last_seen_at = excluded.last_seen_at,
    mastered_at = excluded.mastered_at;
end;
$$;

-- 2. Profile and consent
create function private.complete_onboarding(
  p_display_name text, p_ui_language text, p_timezone text, p_age_confirmed boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'sign-in is required';
  end if;
  if p_age_confirmed is not true then
    raise exception 'age confirmation is required';
  end if;
  insert into public.profiles
    (user_id, display_name, ui_language, timezone, current_path_id, age_confirmed_at)
  values (v_user_id, p_display_name, p_ui_language, p_timezone,
    (select p.id from public.learning_paths p where p.status = 'published' order by p.id limit 1),
    now())
  on conflict (user_id) do nothing;
end;
$$;

create function private.set_consent(p_purpose text, p_granted boolean, p_policy_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
begin
  if p_granted is null then
    raise exception 'granted is required';
  end if;
  if p_granted and exists (
    select 1 from public.consents c
    where c.user_id = v_user_id and c.purpose = p_purpose and c.withdrawn_at is null
      and c.policy_version = p_policy_version
  ) then
    return;
  end if;
  update public.consents c set withdrawn_at = now()
  where c.user_id = v_user_id and c.purpose = p_purpose and c.withdrawn_at is null;
  if p_granted then
    insert into public.consents (user_id, purpose, policy_version)
    values (v_user_id, p_purpose, p_policy_version);
  end if;
end;
$$;

-- 3. Sessions
create function private.open_run(p_user_id uuid, p_session_progress_id uuid)
returns public.user_session_progress
language plpgsql
stable
set search_path = ''
as $$
declare
  v_run public.user_session_progress;
begin
  select p.* into v_run
  from public.user_session_progress p
  where p.id = p_session_progress_id and p.user_id = p_user_id and p.status = 'in_progress';
  if not found then
    raise exception 'session is not open';
  end if;
  return v_run;
end;
$$;

create function private.start_session(p_session_id bigint)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_run_id uuid;
  v_unit_id bigint;
  v_version_id bigint;
begin
  select p.id into v_run_id
  from public.user_session_progress p
  where p.user_id = v_user_id and p.session_id = p_session_id and p.status = 'in_progress';
  if found then
    return v_run_id;
  end if;

  select s.unit_id, v.id into v_unit_id, v_version_id
  from public.sessions s
  join public.session_versions v on v.session_id = s.id and v.status = 'published'
  where s.id = p_session_id;
  if not found then
    raise exception 'session is not available';
  end if;
  perform private.open_unit(v_user_id, v_unit_id);

  insert into public.user_session_progress (user_id, session_id, session_version_id, run_no)
  select v_user_id, p_session_id, v_version_id, coalesce(max(p.run_no), 0) + 1
  from public.user_session_progress p
  where p.user_id = v_user_id and p.session_id = p_session_id
  returning id into v_run_id;
  return v_run_id;
end;
$$;

create function private.save_position(p_session_progress_id uuid, p_block_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.user_session_progress :=
    private.open_run(private.current_learner(), p_session_progress_id);
begin
  update public.user_session_progress p set last_block_key = p_block_key where p.id = v_run.id;
end;
$$;

create function private.submit_activity(
  p_request_id uuid, p_session_progress_id uuid, p_item_version_id bigint, p_response text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_result jsonb := private.begin_request(v_user_id, p_request_id, 'submit_activity',
    jsonb_build_array(p_session_progress_id, p_item_version_id, p_response));
  v_run public.user_session_progress;
  v_type text;
  v_max integer;
  v_key private.item_keys;
  v_score record;
  v_try integer;
begin
  if v_result is not null then
    return v_result;
  end if;
  v_run := private.open_run(v_user_id, p_session_progress_id);

  select v.response_type, v.max_points into v_type, v_max
  from public.session_version_items l
  join public.item_versions v on v.id = l.item_version_id
  where l.session_version_id = v_run.session_version_id and l.item_version_id = p_item_version_id;
  if not found then
    raise exception 'item does not belong to this session';
  end if;
  if v_type = 'writing' then
    raise exception 'writing is not scored here';
  end if;
  perform private.assert_answer(p_response);

  select k.* into strict v_key from private.item_keys k where k.item_version_id = p_item_version_id;
  select * into v_score
  from private.score_response(v_type, v_key.accepted_answers, v_max, p_response);

  insert into public.activity_responses (user_id, session_progress_id, item_version_id, try_no,
    response_value, is_correct, answer_key_version)
  select v_user_id, v_run.id, p_item_version_id, coalesce(max(r.try_no), 0) + 1,
    p_response, v_score.is_correct, v_key.answer_key_version
  from public.activity_responses r
  where r.session_progress_id = v_run.id and r.item_version_id = p_item_version_id
  returning try_no into v_try;
  perform private.record_mistake(v_user_id, p_item_version_id, p_response);

  return private.finish_request(v_user_id, p_request_id,
    private.item_explanation(p_item_version_id) || jsonb_build_object(
      'isCorrect', v_score.is_correct,
      'awardedPoints', v_score.awarded_points,
      'maxPoints', v_max,
      'tryNo', v_try
    ));
end;
$$;

create function private.complete_session(
  p_request_id uuid, p_session_progress_id uuid, p_reflection_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_result jsonb := private.begin_request(v_user_id, p_request_id, 'complete_session',
    jsonb_build_array(p_session_progress_id, p_reflection_note));
  v_run public.user_session_progress;
begin
  if v_result is not null then
    return v_result;
  end if;
  v_run := private.open_run(v_user_id, p_session_progress_id);

  -- Writing may stay on the learner's device, so it cannot block completion.
  if exists (
    select 1
    from public.session_version_items l
    join public.item_versions v on v.id = l.item_version_id
    where l.session_version_id = v_run.session_version_id and l.is_required
      and v.response_type <> 'writing'
      and not exists (
        select 1 from public.activity_responses r
        where r.session_progress_id = v_run.id and r.item_version_id = l.item_version_id
      )
  ) then
    raise exception 'required activities are missing';
  end if;

  update public.user_session_progress p
  set status = 'completed', completed_at = now(), reflection_note = p_reflection_note
  where p.id = v_run.id;
  perform private.refresh_unit_completion(v_user_id, s.unit_id)
  from public.sessions s where s.id = v_run.session_id;

  return private.finish_request(v_user_id, p_request_id, '{"status": "completed"}');
end;
$$;

-- 4. Assessment
create function private.open_attempt(p_user_id uuid, p_attempt_id uuid)
returns public.assessment_attempts
language plpgsql
stable
set search_path = ''
as $$
declare
  v_attempt public.assessment_attempts;
begin
  select a.* into v_attempt
  from public.assessment_attempts a
  where a.id = p_attempt_id and a.user_id = p_user_id and a.status = 'in_progress';
  if not found then
    raise exception 'attempt is not open';
  end if;
  return v_attempt;
end;
$$;

create function private.start_attempt(p_form_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_attempt public.assessment_attempts;
  v_form public.assessment_forms;
begin
  select a.* into v_attempt
  from public.assessment_attempts a
  where a.user_id = v_user_id and a.form_id = p_form_id and a.status <> 'invalid';
  if v_attempt.status = 'in_progress' then
    null; -- Resume below.
  elsif found then
    raise exception 'form was already completed';
  else
    select f.* into v_form
    from public.assessment_forms f where f.id = p_form_id and f.status = 'published';
    if not found then
      raise exception 'form is not available yet';
    end if;
    -- A later form is a separate evidence occasion.
    if right(v_form.form_key, 1) <> 'A' and not exists (
      select 1
      from public.assessment_attempts a
      join public.assessment_forms f on f.id = a.form_id
      where a.user_id = v_user_id and a.status = 'completed'
        and f.unit_id = v_form.unit_id
        and right(f.form_key, 1) = chr(ascii(right(v_form.form_key, 1)) - 1)
        and a.completed_at
          <= now() - make_interval(hours => 24 * private.setting_int('form_b_interval_days'))
    ) then
      raise exception 'form is not available yet';
    end if;
    perform private.open_unit(v_user_id, v_form.unit_id);

    insert into public.assessment_attempts (user_id, form_id, policy_version)
    values (v_user_id, v_form.id, v_form.policy_version)
    returning * into v_attempt;
    insert into public.assessment_responses (user_id, attempt_id, item_version_id, outcome_id)
    select v_user_id, v_attempt.id, v.id, i.outcome_id
    from public.assessment_form_items l
    join public.item_versions v on v.id = l.item_version_id
    join public.items i on i.id = v.item_id
    where l.form_id = v_form.id;
  end if;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'items', (
      select coalesce(jsonb_agg(
        private.item_question(r.item_version_id)
          || jsonb_build_object('position', l.position, 'response', r.response_value)
        order by l.position), '[]')
      from public.assessment_responses r
      join public.assessment_form_items l
        on l.form_id = v_attempt.form_id and l.item_version_id = r.item_version_id
      where r.attempt_id = v_attempt.id
    )
  );
end;
$$;

create function private.save_answer(p_attempt_id uuid, p_item_version_id bigint, p_response text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.assessment_attempts :=
    private.open_attempt(private.current_learner(), p_attempt_id);
  v_response text := case when p_response !~ '^\s*$' then p_response end;
begin
  if v_response is not null then
    perform private.assert_answer(v_response);
  end if;
  update public.assessment_responses r
  set response_value = v_response, answered_at = case when v_response is not null then now() end
  where r.attempt_id = v_attempt.id and r.item_version_id = p_item_version_id;
  if not found then
    raise exception 'item does not belong to this attempt';
  end if;
end;
$$;

create function private.attempt_result(p_attempt_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'attemptId', a.id,
    'rawScore', a.raw_score,
    'maxScore', a.max_score,
    'items', (
      select jsonb_agg(
        private.item_explanation(r.item_version_id) || jsonb_build_object(
          'itemVersionId', r.item_version_id,
          'position', l.position,
          'response', r.response_value,
          'status', r.response_status,
          'isCorrect', r.is_correct,
          'awardedPoints', r.awarded_points,
          'maxPoints', r.max_points
        ) order by l.position)
      from public.assessment_responses r
      join public.assessment_form_items l
        on l.form_id = a.form_id and l.item_version_id = r.item_version_id
      where r.attempt_id = a.id
    )
  )
  from public.assessment_attempts a
  where a.id = p_attempt_id;
$$;

create function private.submit_attempt(p_request_id uuid, p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_result jsonb := private.begin_request(v_user_id, p_request_id, 'submit_attempt',
    jsonb_build_array(p_attempt_id));
  v_attempt public.assessment_attempts;
  v_unit_id bigint;
begin
  -- The record keeps only the ID, because the result contains the learner's answers.
  if v_result is not null then
    return private.attempt_result(p_attempt_id);
  end if;
  v_attempt := private.open_attempt(v_user_id, p_attempt_id);

  update public.assessment_responses r
  set response_status = case when c.is_scorable then c.status else 'not_scorable' end,
    is_correct = case when c.is_scorable then c.is_correct end,
    awarded_points = case when c.is_scorable then c.awarded_points else 0 end,
    max_points = c.max_points,
    answer_key_version = c.answer_key_version
  from (
    select v.id, v.max_points, k.answer_key_version, coalesce(s.is_scorable, true) as is_scorable,
      score.*
    from public.assessment_responses own
    join public.item_versions v on v.id = own.item_version_id
    join private.item_keys k on k.item_version_id = v.id
    left join public.stimulus_versions s on s.id = v.stimulus_version_id
    cross join lateral private.score_response(
      v.response_type, k.accepted_answers, v.max_points, own.response_value) score
    where own.attempt_id = v_attempt.id
  ) c
  where r.attempt_id = v_attempt.id and r.item_version_id = c.id;

  update public.assessment_attempts a
  set status = 'completed', completed_at = now(), raw_score = c.raw_score, max_score = c.max_score,
    evidence_completeness = c.completeness
  from (
    select
      coalesce(sum(r.awarded_points), 0) as raw_score,
      coalesce(sum(r.max_points) filter (where r.response_status <> 'not_scorable'), 0) as max_score,
      coalesce(avg((r.response_status = 'answered')::integer), 0) as completeness
    from public.assessment_responses r
    where r.attempt_id = v_attempt.id
  ) c
  where a.id = v_attempt.id
  returning a.* into v_attempt;

  perform private.record_mistake(v_user_id, r.item_version_id, r.response_value)
  from public.assessment_responses r
  where r.attempt_id = v_attempt.id and r.is_correct = false;

  select f.unit_id into strict v_unit_id
  from public.assessment_forms f where f.id = v_attempt.form_id;
  if v_attempt.max_score > 0 then
    update public.user_unit_progress up
    set best_score_percent = greatest(
      up.best_score_percent, round(100.0 * v_attempt.raw_score / v_attempt.max_score))
    where up.user_id = v_user_id and up.unit_id = v_unit_id;
  end if;
  perform private.refresh_unit_completion(v_user_id, v_unit_id);

  perform private.finish_request(
    v_user_id, p_request_id, jsonb_build_object('attemptId', v_attempt.id));
  return private.attempt_result(v_attempt.id);
end;
$$;

create function private.get_attempt_result(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.assessment_attempts a
    where a.id = p_attempt_id and a.user_id = (select auth.uid()) and a.status = 'completed'
  ) then
    raise exception 'attempt is not completed';
  end if;
  return private.attempt_result(p_attempt_id);
end;
$$;

-- 5. Reviews
create function private.start_review(p_mistake_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_mistake public.mistake_log;
  v_review public.mistake_reviews;
  v_pick record;
begin
  select m.* into v_mistake
  from public.mistake_log m where m.id = p_mistake_id and m.user_id = v_user_id;
  if not found then
    raise exception 'mistake not found';
  end if;
  if v_mistake.review_stage = 4 then
    raise exception 'mistake is already cleared';
  end if;

  select r.* into v_review
  from public.mistake_reviews r where r.mistake_id = v_mistake.id and r.answered_at is null;
  if not found then
    select * into v_pick
    from private.choose_review_item(
      (
        select coalesce(array_agg(i.item_key order by i.item_key), '{}')
        from public.items i
        join public.item_versions v on v.item_id = i.id and v.status = 'published'
        join public.error_patterns p on p.id = i.pattern_id
        where i.kind = 'review' and p.concept_key = v_mistake.concept_key
          and p.error_code = v_mistake.error_code
      ),
      (
        select coalesce(jsonb_object_agg(seen.item_key, seen.issued_at), '{}')
        from (
          select i.item_key, max(r.issued_at) as issued_at
          from public.mistake_reviews r
          join public.item_versions v on v.id = r.item_version_id
          join public.items i on i.id = v.item_id
          where r.mistake_id = v_mistake.id
          group by i.item_key
        ) seen
      ),
      (
        select coalesce(array_agg(i.item_key), '{}')
        from public.mistake_reviews r
        join public.item_versions v on v.id = r.item_version_id
        join public.items i on i.id = v.item_id
        where r.user_id = v_user_id and r.answered_at is null
      )
    );
    if not found then
      raise exception 'no review item is available';
    end if;
    insert into public.mistake_reviews
      (user_id, mistake_id, item_version_id, stage_at_issue, is_repeat_item)
    select v_user_id, v_mistake.id, v.id, v_mistake.review_stage, v_pick.is_repeat
    from public.item_versions v join public.items i on i.id = v.item_id
    where i.item_key = v_pick.item_key and v.status = 'published'
    returning * into v_review;
  end if;

  return private.item_question(v_review.item_version_id)
    || jsonb_build_object('reviewId', v_review.id, 'isRepeat', v_review.is_repeat_item);
end;
$$;

create function private.submit_review(p_request_id uuid, p_review_id uuid, p_response text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := private.current_learner();
  v_result jsonb := private.begin_request(v_user_id, p_request_id, 'submit_review',
    jsonb_build_array(p_review_id, p_response));
  v_review public.mistake_reviews;
  v_state private.mistake_state;
  v_is_due boolean;
  v_is_correct boolean;
begin
  if v_result is not null then
    return v_result;
  end if;
  select r.* into v_review
  from public.mistake_reviews r
  where r.id = p_review_id and r.user_id = v_user_id and r.answered_at is null;
  if not found then
    raise exception 'review is not open';
  end if;
  perform private.assert_answer(p_response);

  select (private.score_response(v.response_type, k.accepted_answers, v.max_points, p_response)).is_correct
  into strict v_is_correct
  from public.item_versions v join private.item_keys k on k.item_version_id = v.id
  where v.id = v_review.item_version_id;

  select m.review_stage, m.wrong_count, m.next_review_at, m.mastered_at, m.last_seen_at
  into strict v_state
  from public.mistake_log m where m.id = v_review.mistake_id;
  v_is_due := v_state.next_review_at is not null and v_state.next_review_at <= now();
  v_state := private.apply_review(v_state, v_is_correct, now());

  update public.mistake_log m
  set review_stage = v_state.stage, wrong_count = v_state.wrong_count,
    next_review_at = v_state.next_review_at, mastered_at = v_state.mastered_at,
    last_seen_at = v_state.last_seen_at
  where m.id = v_review.mistake_id;
  update public.mistake_reviews r
  set answered_at = now(), response_value = p_response, is_correct = v_is_correct, is_due = v_is_due
  where r.id = v_review.id;

  return private.finish_request(v_user_id, p_request_id,
    private.item_explanation(v_review.item_version_id) || jsonb_build_object(
      'isCorrect', v_is_correct,
      'counted', v_is_due,
      'stage', v_state.stage,
      'nextReviewAt', v_state.next_review_at
    ));
end;
$$;

-- 6. Public API
create function public.complete_onboarding(
  p_display_name text, p_ui_language text, p_timezone text, p_age_confirmed boolean
) returns void language sql security invoker set search_path = '' as
$$ select private.complete_onboarding(p_display_name, p_ui_language, p_timezone, p_age_confirmed) $$;

create function public.set_consent(p_purpose text, p_granted boolean, p_policy_version text)
returns void language sql security invoker set search_path = '' as
$$ select private.set_consent(p_purpose, p_granted, p_policy_version) $$;

create function public.start_session(p_session_id bigint)
returns uuid language sql security invoker set search_path = '' as
$$ select private.start_session(p_session_id) $$;

create function public.save_position(p_session_progress_id uuid, p_block_key text)
returns void language sql security invoker set search_path = '' as
$$ select private.save_position(p_session_progress_id, p_block_key) $$;

create function public.submit_activity(
  p_request_id uuid, p_session_progress_id uuid, p_item_version_id bigint, p_response text
) returns jsonb language sql security invoker set search_path = '' as
$$ select private.submit_activity(p_request_id, p_session_progress_id, p_item_version_id, p_response) $$;

create function public.complete_session(
  p_request_id uuid, p_session_progress_id uuid, p_reflection_note text default null
) returns jsonb language sql security invoker set search_path = '' as
$$ select private.complete_session(p_request_id, p_session_progress_id, p_reflection_note) $$;

create function public.start_attempt(p_form_id bigint)
returns jsonb language sql security invoker set search_path = '' as
$$ select private.start_attempt(p_form_id) $$;

create function public.save_answer(p_attempt_id uuid, p_item_version_id bigint, p_response text)
returns void language sql security invoker set search_path = '' as
$$ select private.save_answer(p_attempt_id, p_item_version_id, p_response) $$;

create function public.submit_attempt(p_request_id uuid, p_attempt_id uuid)
returns jsonb language sql security invoker set search_path = '' as
$$ select private.submit_attempt(p_request_id, p_attempt_id) $$;

create function public.get_attempt_result(p_attempt_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as
$$ select private.get_attempt_result(p_attempt_id) $$;

create function public.start_review(p_mistake_id uuid)
returns jsonb language sql security invoker set search_path = '' as
$$ select private.start_review(p_mistake_id) $$;

create function public.submit_review(p_request_id uuid, p_review_id uuid, p_response text)
returns jsonb language sql security invoker set search_path = '' as
$$ select private.submit_review(p_request_id, p_review_id, p_response) $$;

do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname in (
      'complete_onboarding', 'set_consent', 'start_session', 'save_position', 'submit_activity',
      'complete_session', 'start_attempt', 'save_answer', 'submit_attempt', 'get_attempt_result',
      'start_review', 'submit_review'
    )
  loop
    execute format('grant execute on function %s to authenticated', v_function);
  end loop;
end;
$$;
