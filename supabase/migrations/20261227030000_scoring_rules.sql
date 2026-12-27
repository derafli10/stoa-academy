-- Scoring and review rules. They store nothing.
-- Every function must pass packages/assessment-engine/test-cases, like the TypeScript engine.

create function private.score_response(
  p_response_type text, p_accepted text[], p_max_points integer, p_response text,
  out status text, out is_correct boolean, out awarded_points integer
)
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_response is null or p_response ~ '^\s*$' then
    status := 'omitted';
    awarded_points := 0;
    return;
  end if;

  status := 'answered';
  is_correct := case p_response_type
    when 'choice' then p_response = p_accepted[1]
    else exists (
      select 1 from unnest(p_accepted) a
      where private.normalise_text(a) = private.normalise_text(p_response)
    )
  end;
  awarded_points := case when is_correct then p_max_points else 0 end;
end;
$$;

-- Pattern of a confirmed, mapped Grammar error; otherwise null.
create function private.find_error_pattern(p_item_version_id bigint, p_response text)
returns bigint
language sql
stable
set search_path = ''
as $$
  select m.pattern_id
  from public.item_versions v
  join public.items i on i.id = v.item_id
  join private.item_keys k on k.item_version_id = v.id
  join private.item_error_map m on m.item_version_id = v.id
    and m.response_value = case v.response_type
      when 'choice' then p_response else private.normalise_text(p_response) end
  where v.id = p_item_version_id
    and i.domain = 'GRA'
    and (private.score_response(v.response_type, k.accepted_answers, v.max_points, p_response)).is_correct
      = false;
$$;

create type private.mistake_state as (
  stage integer,
  wrong_count integer,
  next_review_at timestamptz,
  mastered_at timestamptz,
  last_seen_at timestamptz
);

-- Intervals use hours, because a "day" can last 23 or 25 hours in some time zones.
create function private.record_error(p_state private.mistake_state, p_now timestamptz)
returns private.mistake_state
language sql
immutable
set search_path = ''
as $$
  select 1, coalesce((p_state).wrong_count, 0) + 1, p_now + interval '24 hours',
    null::timestamptz, p_now;
$$;

-- Early practice and cleared mistakes stay unchanged.
create function private.apply_review(
  p_state private.mistake_state, p_is_correct boolean, p_now timestamptz
)
returns private.mistake_state
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_state.stage = 4 or p_state.next_review_at > p_now then
    return p_state;
  end if;
  if not p_is_correct then
    return private.record_error(p_state, p_now);
  end if;

  p_state.stage := p_state.stage + 1;
  p_state.last_seen_at := p_now;
  p_state.next_review_at := case p_state.stage
    when 2 then p_now + interval '72 hours'
    when 3 then p_now + interval '168 hours'
  end;
  if p_state.stage = 4 then
    p_state.mastered_at := p_now;
  end if;
  return p_state;
end;
$$;

-- First unseen item; otherwise the least recently seen one. Skips items open elsewhere.
create function private.choose_review_item(p_pool text[], p_seen_at jsonb, p_open text[])
returns table (item_key text, is_repeat boolean)
language sql
stable
set search_path = ''
as $$
  select p.key, p_seen_at ? p.key
  from unnest(p_pool) with ordinality as p (key, position)
  where p.key <> all (p_open)
  order by (p_seen_at ->> p.key)::timestamptz nulls first, p.position
  limit 1;
$$;
