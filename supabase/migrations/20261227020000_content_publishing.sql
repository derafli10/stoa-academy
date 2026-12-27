-- Publishing reviewed content from Git as one transaction.
-- Design: docs/architecture/database-schema.md, sections 2 and 6; ADR-0005.

-- Must match normaliseText in packages/assessment-engine.
create function private.normalise_text(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(btrim(regexp_replace(
    replace(replace(normalize(p_value, nfkc), '‘', ''''), '’', ''''),
    '\s+', ' ', 'g'
  )));
$$;

-- Returns the first field name that would reveal an answer, at any depth.
create function private.find_protected_field(p_content jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  with recursive nodes (key, value) as (
    select null::text, p_content
    union all
    select child.key, child.value
    from nodes n
    cross join lateral (
      select e.key, e.value
      from jsonb_each(case when jsonb_typeof(n.value) = 'object' then n.value else '{}' end) e
      union all
      select null, a.value
      from jsonb_array_elements(case when jsonb_typeof(n.value) = 'array' then n.value else '[]' end) a
    ) child
  )
  select n.key
  from nodes n
  where lower(regexp_replace(n.key, '[^A-Za-z]', '', 'g')) in (
    'answer', 'answers', 'answerkey', 'acceptedanswers', 'correct', 'iscorrect',
    'correctanswer', 'correctoption', 'solution', 'rationale', 'explanation',
    'transcript', 'errors', 'errorcode', 'errormap'
  )
  limit 1;
$$;

create function private.assert_no_answers(p_name text, p_content jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_field text := private.find_protected_field(p_content);
begin
  if v_field is not null then
    raise exception '% contains a protected field: %', p_name, v_field;
  end if;
end;
$$;

-- True when the version is new. Raises when a published version would change.
create function private.register_version(
  p_kind text, p_key text, p_content jsonb, p_actor_id uuid
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_version integer := (p_content ->> 'version')::integer;
  v_hash text := encode(sha256(convert_to(p_content::text, 'UTF8')), 'hex');
  v_known text;
  v_latest integer;
begin
  if p_key is null then
    raise exception '% without a key', p_kind;
  end if;
  if v_version is null then
    raise exception '% %: version is required', p_kind, p_key;
  end if;

  select v.content_hash into v_known
  from private.published_versions v
  where v.kind = p_kind and v.object_key = p_key and v.version = v_version;
  if found then
    if v_known = v_hash then
      return false;
    end if;
    raise exception '% % version % is already published with different content',
      p_kind, p_key, v_version;
  end if;

  select max(v.version) into v_latest
  from private.published_versions v
  where v.kind = p_kind and v.object_key = p_key;
  if v_version <= v_latest then
    raise exception '% % version % must be greater than %', p_kind, p_key, v_version, v_latest;
  end if;

  insert into private.published_versions (kind, object_key, version, content_hash, published_by)
  values (p_kind, p_key, v_version, v_hash, p_actor_id);
  return true;
end;
$$;

create function private.unit_id(p_unit_code text)
returns bigint
language plpgsql
stable
set search_path = ''
as $$
declare
  v_id bigint;
begin
  select u.id into v_id from public.units u where u.unit_code = p_unit_code;
  if not found then
    raise exception 'unknown unit: %', p_unit_code;
  end if;
  return v_id;
end;
$$;

create function private.pattern_id(p_pattern jsonb)
returns bigint
language plpgsql
stable
set search_path = ''
as $$
declare
  v_id bigint;
begin
  select p.id into v_id
  from public.error_patterns p
  where p.concept_key = p_pattern ->> 'conceptKey' and p.error_code = p_pattern ->> 'errorCode';
  if not found then
    raise exception 'unknown error pattern: %/%',
      p_pattern ->> 'conceptKey', p_pattern ->> 'errorCode';
  end if;
  return v_id;
end;
$$;

create function private.item_version_id(p_item_key text, p_version integer)
returns bigint
language plpgsql
stable
set search_path = ''
as $$
declare
  v_id bigint;
begin
  select v.id into v_id
  from public.item_versions v join public.items i on i.id = v.item_id
  where i.item_key = p_item_key and v.version = p_version;
  if not found then
    raise exception 'unknown item version: % version %', p_item_key, p_version;
  end if;
  return v_id;
end;
$$;

create function private.publish_item(p_item jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_key text := p_item ->> 'itemKey';
  v_type text := p_item ->> 'responseType';
  v_prompt jsonb := p_item -> 'prompt';
  v_answer jsonb := nullif(p_item -> 'key', 'null');
  v_accepted text[];
  v_options text[];
  v_field text;
  v_unit_id bigint;
  v_outcome public.learning_outcomes;
  v_pattern_id bigint;
  v_item public.items;
  v_version_id bigint;
  v_stimulus_id bigint;
  v_rubric_id bigint;
  v_error jsonb;
  v_response text;
begin
  -- Identity: fixed for the life of the item.
  select o.* into v_outcome
  from public.learning_outcomes o where o.outcome_key = p_item ->> 'outcomeKey';
  if not found then
    raise exception 'unknown outcome: %', p_item ->> 'outcomeKey';
  end if;
  if nullif(p_item -> 'pattern', 'null') is not null then
    v_pattern_id := private.pattern_id(p_item -> 'pattern');
  end if;

  select i.* into v_item from public.items i where i.item_key = v_key;
  if not found then
    -- A malformed key has no unit. The first unit lets the key check report it.
    v_unit_id := case
      when v_key ~ 'P[1-4]-U\d{3}' then private.unit_id(substring(v_key from 'P[1-4]-U\d{3}'))
      else (select min(u.id) from public.units u)
    end;
    insert into public.items
      (item_key, kind, unit_id, outcome_id, domain, source_skill, pattern_id)
    values (v_key, p_item ->> 'kind', v_unit_id, v_outcome.id, p_item ->> 'domain',
      p_item ->> 'sourceSkill', v_pattern_id)
    returning * into v_item;
  elsif (v_item.kind, v_item.outcome_id, v_item.domain::text, v_item.source_skill, v_item.pattern_id)
    is distinct from
    (p_item ->> 'kind', v_outcome.id, p_item ->> 'domain', p_item ->> 'sourceSkill', v_pattern_id)
  then
    raise exception 'identity of item % cannot change', v_key;
  end if;
  if v_outcome.domain <> v_item.domain
    or v_outcome.phase <> (select u.phase from public.units u where u.id = v_item.unit_id)
  then
    raise exception 'item %: outcome does not match its domain and phase', v_key;
  end if;

  -- Prompt: only known fields, so an answer cannot slip in under a new name.
  select f into v_field
  from jsonb_object_keys(v_prompt) f
  where f <> all (
    array['instruction', 'instructionTranslation', 'stem']
    || case v_type
      when 'choice' then array['options']
      when 'writing' then array['minWords', 'maxWords']
      else '{}'
    end)
  limit 1;
  if found then
    raise exception 'item %: prompt field not allowed: %', v_key, v_field;
  end if;
  if coalesce(v_prompt ->> 'stem', '') = '' then
    raise exception 'item %: stem is required', v_key;
  end if;

  if v_type = 'choice' then
    if exists (
      select 1 from jsonb_array_elements(v_prompt -> 'options') o
      where (select array_agg(k order by k) from jsonb_object_keys(o) k)
        is distinct from array['code', 'text']
    ) then
      raise exception 'item %: options may only contain code and text', v_key;
    end if;
    select array_agg(o ->> 'code') into v_options
    from jsonb_array_elements(v_prompt -> 'options') o;
    if coalesce(cardinality(v_options), 0) < 2 then
      raise exception 'item %: at least two options are required', v_key;
    end if;
    if cardinality(v_options) <> (select count(distinct o) from unnest(v_options) o) then
      raise exception 'item %: option codes must be unique', v_key;
    end if;
  end if;

  if nullif(p_item -> 'stimulus', 'null') is not null then
    select s.id into v_stimulus_id
    from public.stimulus_versions s
    where s.stimulus_key = p_item -> 'stimulus' ->> 'stimulusKey'
      and s.version = (p_item -> 'stimulus' ->> 'version')::integer;
    if not found then
      raise exception 'item %: unknown stimulus version', v_key;
    end if;
  end if;
  if nullif(p_item -> 'rubric', 'null') is not null then
    select r.id into v_rubric_id
    from public.rubrics r
    where r.rubric_key = p_item -> 'rubric' ->> 'rubricKey'
      and r.version = (p_item -> 'rubric' ->> 'version')::integer;
    if not found then
      raise exception 'item %: unknown rubric version', v_key;
    end if;
  end if;

  update public.item_versions set status = 'retired'
  where item_id = v_item.id and status = 'published';
  insert into public.item_versions (item_id, item_kind, version, status, response_type, prompt,
    max_points, feedback_key, stimulus_version_id, rubric_id)
  values (v_item.id, v_item.kind, (p_item ->> 'version')::integer, 'published', v_type, v_prompt,
    (p_item ->> 'maxPoints')::smallint, p_item ->> 'feedbackKey', v_stimulus_id, v_rubric_id)
  returning id into v_version_id;

  -- Writing has a rubric instead of an answer key.
  if v_type = 'writing' then
    if v_rubric_id is null then
      raise exception 'item %: writing items need a rubric', v_key;
    end if;
    if v_answer is not null or jsonb_array_length(coalesce(p_item -> 'errors', '[]')) > 0 then
      raise exception 'item %: writing items cannot have an answer key or error map', v_key;
    end if;
    return;
  end if;

  if v_answer is null then
    raise exception 'item %: answer key is required', v_key;
  end if;
  select coalesce(array_agg(a), '{}') into v_accepted
  from jsonb_array_elements_text(v_answer -> 'acceptedAnswers') a;
  if v_type = 'choice' then
    if cardinality(v_accepted) <> 1 then
      raise exception 'item %: choice items need exactly one correct option', v_key;
    end if;
    if v_accepted[1] <> all (v_options) then
      raise exception 'item %: correct option % is not in the prompt', v_key, v_accepted[1];
    end if;
  elsif exists (select 1 from unnest(v_accepted) a where private.normalise_text(a) = '') then
    raise exception 'item %: accepted answers cannot be empty', v_key;
  end if;
  insert into private.item_keys (item_version_id, answer_key_version, accepted_answers, rationale)
  values (v_version_id, (v_answer ->> 'answerKeyVersion')::integer, v_accepted,
    v_answer ->> 'rationale');

  for v_error in select e from jsonb_array_elements(coalesce(p_item -> 'errors', '[]')) e loop
    if v_item.domain <> 'GRA' then
      raise exception 'item %: only Grammar items can map errors', v_key;
    end if;
    v_response := v_error ->> 'response';
    if v_type = 'choice' then
      if v_response <> all (v_options) or v_response = v_accepted[1] then
        raise exception 'item %: mapped response % must be a wrong option', v_key, v_response;
      end if;
    else
      v_response := private.normalise_text(v_response);
      if exists (select 1 from unnest(v_accepted) a where private.normalise_text(a) = v_response) then
        raise exception 'item %: mapped response % is an accepted answer', v_key, v_response;
      end if;
    end if;
    insert into private.item_error_map (item_version_id, response_value, pattern_id)
    values (v_version_id, v_response, private.pattern_id(v_error));
  end loop;
end;
$$;

-- Rules across the whole published set, checked after every bundle.
create function private.assert_published_content()
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_name text;
begin
  select 'session ' || s.session_key into v_name
  from public.session_versions sv
  join public.sessions s on s.id = sv.session_id
  join public.session_version_items l on l.session_version_id = sv.id
  join public.item_versions v on v.id = l.item_version_id
  where sv.status = 'published' and v.status <> 'published'
  union all
  select 'form ' || f.form_key
  from public.assessment_forms f
  join public.assessment_form_items l on l.form_id = f.id
  join public.item_versions v on v.id = l.item_version_id
  where f.status = 'published' and v.status <> 'published'
  limit 1;
  if found then
    raise exception '% uses an item version that is not published', v_name;
  end if;

  select i.item_key into v_name
  from public.item_versions v
  join public.items i on i.id = v.item_id
  left join public.stimulus_versions s on s.id = v.stimulus_version_id
  left join public.rubrics r on r.id = v.rubric_id
  where v.status = 'published' and (s.status <> 'published' or r.status <> 'published')
  limit 1;
  if found then
    raise exception 'item % uses a stimulus or rubric that is not published', v_name;
  end if;

  select s.stimulus_key into v_name
  from public.item_versions v
  join public.stimulus_versions s on s.id = v.stimulus_version_id
  group by s.stimulus_key
  having bool_or(v.item_kind = 'session') and bool_or(v.item_kind <> 'session')
  limit 1;
  if found then
    raise exception 'stimulus % is shared between session and hidden items', v_name;
  end if;

  select p.concept_key || '/' || p.error_code into v_name
  from public.error_patterns p
  where exists (
      select 1 from private.item_error_map m
      join public.item_versions v on v.id = m.item_version_id
      where m.pattern_id = p.id and v.status = 'published'
    )
    and (
      select count(*) from public.items i
      join public.item_versions v on v.item_id = i.id
      where i.pattern_id = p.id and i.kind = 'review' and v.status = 'published'
    ) < 3
  limit 1;
  if found then
    raise exception 'error pattern needs at least 3 published review items: %', v_name;
  end if;
end;
$$;

create function private.publish_content(p_bundle jsonb, p_actor_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_section text;
  v_entry jsonb;
  v_link jsonb;
  v_position integer;
  v_key text;
  v_id bigint;
  v_published integer := 0;
begin
  if p_bundle is null or jsonb_typeof(p_bundle) <> 'object' then
    raise exception 'bundle must be an object';
  end if;
  select s into v_section
  from jsonb_object_keys(p_bundle) s
  where s not in ('outcomes', 'units', 'paths', 'errorPatterns', 'rubrics', 'stimuli', 'items',
    'sessions', 'forms')
  limit 1;
  if found then
    raise exception 'unknown section: %', v_section;
  end if;

  -- One publication at a time.
  perform pg_advisory_xact_lock(hashtext('private.publish_content'));

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'outcomes', '[]')) e loop
    continue when not private.register_version('outcome', v_entry ->> 'outcomeKey', v_entry, p_actor_id);
    v_published := v_published + 1;
    insert into public.learning_outcomes (outcome_key, phase, domain, description, version, status)
    values (v_entry ->> 'outcomeKey', (v_entry ->> 'phase')::smallint, v_entry ->> 'domain',
      v_entry ->> 'description', (v_entry ->> 'version')::integer, 'published')
    on conflict (outcome_key) do update
      set description = excluded.description, version = excluded.version, status = 'published';
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'units', '[]')) e loop
    continue when not private.register_version('unit', v_entry ->> 'unitCode', v_entry, p_actor_id);
    v_published := v_published + 1;
    insert into public.units (unit_code, phase, title, summary, status)
    values (v_entry ->> 'unitCode', (v_entry ->> 'phase')::smallint, v_entry ->> 'title',
      v_entry ->> 'summary', 'published')
    on conflict (unit_code) do update
      set title = excluded.title, summary = excluded.summary, status = 'published';
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'paths', '[]')) e loop
    v_key := v_entry ->> 'pathKey';
    if v_entry ->> 'route' is distinct from 'academic' then
      raise exception 'only the academic route can be published: %', v_key;
    end if;
    continue when not private.register_version('path', v_key, v_entry, p_actor_id);
    v_published := v_published + 1;
    update public.learning_paths set status = 'retired'
    where path_key = v_key and status = 'published';
    insert into public.learning_paths (path_key, version, route, title, status)
    values (v_key, (v_entry ->> 'version')::integer, 'academic', v_entry ->> 'title', 'published')
    returning id into v_id;
    insert into public.learning_path_units (path_id, unit_id, path_order, prerequisite_unit_id)
    select v_id, private.unit_id(u ->> 'unitCode'), (u ->> 'order')::integer,
      case when u ->> 'prerequisite' is not null then private.unit_id(u ->> 'prerequisite') end
    from jsonb_array_elements(v_entry -> 'units') u;
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'errorPatterns', '[]')) e loop
    continue when not private.register_version('error pattern',
      (v_entry ->> 'conceptKey') || '/' || (v_entry ->> 'errorCode'), v_entry, p_actor_id);
    v_published := v_published + 1;
    insert into public.error_patterns (domain, concept_key, error_code, label)
    values (v_entry ->> 'domain', v_entry ->> 'conceptKey', v_entry ->> 'errorCode', v_entry ->> 'label')
    on conflict (concept_key, error_code) do update set label = excluded.label;
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'rubrics', '[]')) e loop
    v_key := v_entry ->> 'rubricKey';
    continue when not private.register_version('rubric', v_key, v_entry, p_actor_id);
    v_published := v_published + 1;
    update public.rubrics set status = 'retired' where rubric_key = v_key and status = 'published';
    insert into public.rubrics (rubric_key, version, criteria, status)
    values (v_key, (v_entry ->> 'version')::integer, v_entry -> 'criteria', 'published');
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'stimuli', '[]')) e loop
    v_key := v_entry ->> 'stimulusKey';
    continue when not private.register_version('stimulus', v_key, v_entry, p_actor_id);
    v_published := v_published + 1;
    perform private.assert_no_answers('stimulus ' || v_key, v_entry -> 'body');
    if v_entry ->> 'kind' = 'audio' and v_entry ->> 'transcript' is null then
      raise exception 'stimulus %: audio needs a transcript', v_key;
    end if;
    update public.stimulus_versions set status = 'retired'
    where stimulus_key = v_key and status = 'published';
    insert into public.stimulus_versions
      (stimulus_key, version, kind, body, asset_path, is_scorable, status)
    values (v_key, (v_entry ->> 'version')::integer, v_entry ->> 'kind', v_entry -> 'body',
      v_entry ->> 'assetPath', (v_entry ->> 'isScorable')::boolean, 'published')
    returning id into v_id;
    if v_entry ->> 'transcript' is not null then
      insert into private.stimulus_transcripts (stimulus_version_id, transcript)
      values (v_id, v_entry ->> 'transcript');
    end if;
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'items', '[]')) e loop
    continue when not private.register_version('item', v_entry ->> 'itemKey', v_entry, p_actor_id);
    v_published := v_published + 1;
    perform private.publish_item(v_entry);
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'sessions', '[]')) e loop
    v_key := v_entry ->> 'sessionKey';
    continue when not private.register_version('session', v_key, v_entry, p_actor_id);
    v_published := v_published + 1;
    perform private.assert_no_answers('session ' || v_key, v_entry -> 'payload');
    insert into public.sessions (unit_id, session_no, session_key)
    values (private.unit_id(substring(v_key from 'P[1-4]-U\d{3}')),
      substring(v_key from 'S(\d{2})$')::smallint, v_key)
    on conflict (session_key) do nothing;
    select s.id into v_id from public.sessions s where s.session_key = v_key;
    update public.session_versions set status = 'retired'
    where session_id = v_id and status = 'published';
    insert into public.session_versions (session_id, version, status, payload, published_at)
    values (v_id, (v_entry ->> 'version')::integer, 'published', v_entry -> 'payload', now())
    returning id into v_id;
    for v_link, v_position in
      select l, n from jsonb_array_elements(v_entry -> 'items') with ordinality as t (l, n)
    loop
      if not starts_with(v_link ->> 'itemKey', v_key || '-') then
        raise exception 'item % does not belong to session %', v_link ->> 'itemKey', v_key;
      end if;
      insert into public.session_version_items
        (session_version_id, item_version_id, block_key, position, is_required)
      values (v_id, private.item_version_id(v_link ->> 'itemKey', (v_link ->> 'version')::integer),
        v_link ->> 'blockKey', v_position, (v_link ->> 'isRequired')::boolean);
    end loop;
  end loop;

  for v_entry in select e from jsonb_array_elements(coalesce(p_bundle -> 'forms', '[]')) e loop
    v_key := v_entry ->> 'formKey';
    continue when not private.register_version('form', v_key, v_entry, p_actor_id);
    v_published := v_published + 1;
    update public.assessment_forms set status = 'retired'
    where form_key = v_key and status = 'published';
    insert into public.assessment_forms
      (form_key, version, unit_id, form_type, blueprint_version, policy_version, status)
    values (v_key, (v_entry ->> 'version')::integer,
      private.unit_id(substring(v_key from 'P[1-4]-U\d{3}')), v_entry ->> 'formType',
      v_entry ->> 'blueprintVersion', v_entry ->> 'policyVersion', 'published')
    returning id into v_id;
    for v_link, v_position in
      select l, n from jsonb_array_elements(v_entry -> 'items') with ordinality as t (l, n)
    loop
      if not starts_with(v_link ->> 'itemKey', v_key || '-') then
        raise exception 'item % does not belong to form %', v_link ->> 'itemKey', v_key;
      end if;
      insert into public.assessment_form_items (form_id, item_version_id, position)
      values (v_id, private.item_version_id(v_link ->> 'itemKey', (v_link ->> 'version')::integer),
        v_position);
    end loop;
  end loop;

  perform private.assert_published_content();

  if v_published > 0 then
    insert into private.audit_log (actor_id, action, details)
    values (p_actor_id, 'content.published', jsonb_build_object('published', v_published));
  end if;
  return v_published;
end;
$$;

create function public.publish_content(p_bundle jsonb, p_actor_id uuid default null)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.publish_content(p_bundle, p_actor_id);
$$;

grant execute on function private.publish_content(jsonb, uuid) to service_role;
grant execute on function public.publish_content(jsonb, uuid) to service_role;
