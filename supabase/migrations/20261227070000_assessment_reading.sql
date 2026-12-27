-- What the Unit Assessment screens need. Design: docs/architecture/database-schema.md, section 6.

-- Same function as before. The question now also names its domain, so the form can be
-- divided into sections.
create or replace function private.item_question(p_item_version_id bigint)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'itemVersionId', v.id,
    'domain', i.domain,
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
  join public.items i on i.id = v.item_id
  left join public.stimulus_versions s on s.id = v.stimulus_version_id
  where v.id = p_item_version_id;
$$;

-- Same function as before. The result now repeats the questions, because learners cannot
-- read assessment items directly. Callers must check that the attempt is completed.
create or replace function private.attempt_result(p_attempt_id uuid)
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
        private.item_question(r.item_version_id)
          || private.item_explanation(r.item_version_id)
          || jsonb_build_object(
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

-- The forms of a unit with the caller's own status. It needs more rights than the caller,
-- because the interval and the question list are not readable, so it filters by owner itself.
-- The rule for later forms must stay the same as in private.start_attempt.
create function private.get_assessments(p_unit_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with own as (
    select a.id, a.form_id, a.status, a.raw_score, a.max_score, a.started_at, a.completed_at,
      f.form_key
    from public.assessment_attempts a
    join public.assessment_forms f on f.id = a.form_id
    where a.user_id = (select auth.uid()) and a.status in ('in_progress', 'completed')
  ),
  -- A learner stays on the version they started.
  forms as (
    select distinct on (f.form_key)
      f.id, f.form_key, right(f.form_key, 1) as letter,
      own.id as attempt_id, own.status, own.raw_score, own.max_score
    from public.assessment_forms f
    join public.units u on u.id = f.unit_id
    left join own on own.form_id = f.id
    where u.unit_code = p_unit_code and (f.status = 'published' or own.id is not null)
    order by f.form_key, own.started_at desc nulls last, f.version desc
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'formId', f.id,
    'form', f.letter,
    'status', coalesce(f.status, case
      when f.letter = 'A' or before.opens_at <= now() then 'not_started'
      else 'locked'
    end),
    'questionCount', (
      select count(*)
      from public.assessment_form_items l
      join public.item_versions v on v.id = l.item_version_id
      left join public.stimulus_versions s on s.id = v.stimulus_version_id
      where l.form_id = f.id and coalesce(s.is_scorable, true)
    ),
    'opensAt', case when f.status is null and before.opens_at > now() then before.opens_at end,
    'attemptId', f.attempt_id,
    'rawScore', f.raw_score,
    'maxScore', f.max_score
  ) order by f.letter), '[]')
  from forms f
  cross join lateral (
    select min(own.completed_at)
      + make_interval(hours => 24 * private.setting_int('form_b_interval_days')) as opens_at
    from own
    where own.status = 'completed'
      and own.form_key = left(f.form_key, -1) || chr(ascii(f.letter) - 1)
  ) before;
$$;

create function public.get_assessments(p_unit_code text)
returns jsonb language sql stable security invoker set search_path = '' as
$$ select private.get_assessments(p_unit_code) $$;

grant execute on function private.get_assessments(text), public.get_assessments(text)
to authenticated;
