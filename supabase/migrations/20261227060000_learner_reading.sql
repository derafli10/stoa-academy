-- One call per learner screen. Design: docs/architecture/database-schema.md, section 6.
-- Both public functions run with the caller's own rights, so the access rules still decide
-- which rows they can see. Only the explanations of answered questions need more rights.

-- Latest answer per question in the caller's own run, with its explanation.
create function private.run_answers(p_session_progress_id uuid)
returns table (
  item_version_id bigint, response text, is_correct boolean, tries integer,
  correct_answers text[], rationale text
)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (r.item_version_id)
    r.item_version_id, r.response_value, r.is_correct, r.try_no, k.accepted_answers, k.rationale
  from public.activity_responses r
  join private.item_keys k on k.item_version_id = r.item_version_id
  where r.session_progress_id = p_session_progress_id and r.user_id = (select auth.uid())
  order by r.item_version_id, r.try_no desc;
$$;

create function public.get_dashboard()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'units', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'unitCode', u.unit_code,
        'title', u.title,
        'summary', u.summary,
        'isOpen', pu.prerequisite_unit_id is null or exists (
          select 1 from public.user_unit_progress done
          where done.unit_id = pu.prerequisite_unit_id and done.status = 'completed'
        ),
        'status', coalesce(own.status, 'not_started'),
        'sessions', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'number', s.session_no,
            'title', v.payload ->> 'title',
            'focus', v.payload ->> 'focus',
            'minutes', v.payload -> 'minutes',
            'status', case
              when runs.is_open then 'in_progress'
              when runs.is_done then 'completed'
              else 'not_started'
            end
          ) order by s.session_no), '[]')
          from public.sessions s
          join public.session_versions v on v.session_id = s.id and v.status = 'published'
          cross join lateral (
            select bool_or(p.status = 'in_progress') as is_open,
              bool_or(p.status = 'completed') as is_done
            from public.user_session_progress p
            where p.session_id = s.id
          ) runs
          where s.unit_id = u.id
        )
      ) order by pu.path_order), '[]')
      from public.learning_path_units pu
      join public.learning_paths path on path.id = pu.path_id
      join public.units u on u.id = pu.unit_id
      left join public.user_unit_progress own on own.unit_id = u.id
      where path.status = 'published' and path.route = 'academic'
    ),
    'reviews', (
      select jsonb_build_object('count', count(*), 'nextAt', min(m.next_review_at))
      from public.mistake_log m
      where m.next_review_at is not null
    )
  );
$$;

-- The latest run decides the version. Without a run, the published version is used.
create function public.get_session(p_unit_code text, p_session_no integer)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'sessionId', s.id,
    'payload', v.payload,
    'hasNext', exists (
      select 1 from public.sessions later
      join public.session_versions lv on lv.session_id = later.id and lv.status = 'published'
      where later.unit_id = s.unit_id and later.session_no = s.session_no + 1
    ),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'itemKey', i.item_key,
        'itemVersionId', iv.id,
        'responseType', iv.response_type,
        'prompt', iv.prompt,
        'passage', stimulus.body ->> 'text'
      ) order by l.position), '[]')
      from public.session_version_items l
      join public.item_versions iv on iv.id = l.item_version_id
      join public.items i on i.id = iv.item_id
      left join public.stimulus_versions stimulus on stimulus.id = iv.stimulus_version_id
      where l.session_version_id = v.id
    ),
    'run', case when run.id is not null then jsonb_build_object(
      'id', run.id,
      'status', run.status,
      'lastBlockKey', run.last_block_key,
      'reflection', run.reflection_note,
      'answers', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'itemVersionId', a.item_version_id,
          'response', a.response,
          'isCorrect', a.is_correct,
          'tries', a.tries,
          'correctAnswers', a.correct_answers,
          'rationale', a.rationale
        ) order by a.item_version_id), '[]')
        from private.run_answers(run.id) a
      )
    ) end
  )
  from public.units u
  join public.sessions s on s.unit_id = u.id
  left join lateral (
    select p.* from public.user_session_progress p
    where p.session_id = s.id
    order by p.run_no desc
    limit 1
  ) run on true
  join public.session_versions v on v.session_id = s.id
    and case when run.id is null then v.status = 'published' else v.id = run.session_version_id end
  where u.unit_code = p_unit_code and s.session_no = p_session_no;
$$;

grant execute on function private.run_answers(uuid) to authenticated;
grant execute on function public.get_dashboard() to authenticated;
grant execute on function public.get_session(text, integer) to authenticated;

-- Same function as before. The result now also says whether the answer was saved for review.
create or replace function private.submit_activity(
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
      'tryNo', v_try,
      'isMistake', private.find_error_pattern(p_item_version_id, p_response) is not null
    ));
end;
$$;
