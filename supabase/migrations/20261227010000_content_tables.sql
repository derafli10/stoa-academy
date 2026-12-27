-- Content tables, answer keys and read access.
-- Design: docs/architecture/database-schema.md, sections 2 and 7; identifiers: ADR-0005.
-- Rows are written only by private.publish_content (next migration).

create domain private.content_status as text
  check (value in ('draft', 'review', 'approved', 'published', 'retired'));
create domain private.skill_domain as text
  check (value in ('LIS', 'REA', 'WRI', 'SPK', 'GRA', 'VOC'));

-- 1. Curriculum registry
create table public.learning_outcomes (
  id bigint generated always as identity primary key,
  outcome_key text not null unique
    check (outcome_key ~ '^LO-P[1-4]-(LIS|REA|WRI|SPK|GRA|VOC)-0[12]$'),
  phase smallint not null check (phase between 1 and 4),
  domain private.skill_domain not null,
  description text not null check (description <> ''),
  version integer not null check (version > 0),
  status private.content_status not null,
  check (outcome_key like 'LO-P' || phase || '-' || domain || '-%')
);

create table public.units (
  id bigint generated always as identity primary key,
  unit_code text not null unique check (unit_code ~ '^P[1-4]-U(?!000)\d{3}$'),
  phase smallint not null check (phase between 1 and 4),
  title text not null check (title <> ''),
  summary text not null,
  status private.content_status not null,
  check (unit_code like 'P' || phase || '-%')
);

create table public.learning_paths (
  id bigint generated always as identity primary key,
  path_key text not null,
  version integer not null check (version > 0),
  route text not null check (route in ('academic', 'gt')),
  title text not null check (title <> ''),
  status private.content_status not null,
  unique (path_key, version)
);
create unique index learning_paths_one_published_idx
  on public.learning_paths (path_key) where status = 'published';

create table public.learning_path_units (
  path_id bigint not null references public.learning_paths (id),
  unit_id bigint not null references public.units (id),
  path_order integer not null check (path_order > 0),
  prerequisite_unit_id bigint references public.units (id),
  primary key (path_id, unit_id),
  unique (path_id, path_order),
  check (prerequisite_unit_id <> unit_id)
);
create index learning_path_units_unit_id_idx on public.learning_path_units (unit_id);
create index learning_path_units_prerequisite_idx
  on public.learning_path_units (prerequisite_unit_id);

create table public.error_patterns (
  id bigint generated always as identity primary key,
  domain text not null check (domain in ('grammar', 'vocabulary', 'pronunciation', 'other')),
  concept_key text not null check (concept_key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  error_code text not null check (error_code ~ '^[a-z_]+$'),
  label text not null check (label <> ''),
  unique (concept_key, error_code),
  check (concept_key like domain || '.%')
);

create table public.rubrics (
  id bigint generated always as identity primary key,
  rubric_key text not null check (rubric_key ~ '^P[1-4]-(LIS|REA|WRI|SPK|GRA|VOC)-[A-Z]+$'),
  version integer not null check (version > 0),
  criteria jsonb not null check (jsonb_typeof(criteria) = 'array'),
  status private.content_status not null,
  unique (rubric_key, version)
);
create unique index rubrics_one_published_idx
  on public.rubrics (rubric_key) where status = 'published';

-- 2. Stimuli and items
create table public.stimulus_versions (
  id bigint generated always as identity primary key,
  stimulus_key text not null check (stimulus_key ~ '^[A-Z0-9-]+$'),
  version integer not null check (version > 0),
  kind text not null check (kind in ('text', 'audio')),
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  asset_path text,
  is_scorable boolean not null,
  status private.content_status not null,
  unique (stimulus_key, version),
  -- Browser speech is never a scorable recording.
  constraint stimulus_versions_scorable_audio_check
    check (kind <> 'audio' or not is_scorable or asset_path is not null)
);
create unique index stimulus_versions_one_published_idx
  on public.stimulus_versions (stimulus_key) where status = 'published';

create table public.items (
  id bigint generated always as identity primary key,
  item_key text not null unique,
  kind text not null check (kind in ('session', 'assessment', 'review')),
  unit_id bigint not null references public.units (id),
  outcome_id bigint not null references public.learning_outcomes (id),
  domain private.skill_domain not null,
  source_skill text
    check (source_skill in ('grammar', 'reading', 'listening', 'writing', 'speaking')),
  pattern_id bigint references public.error_patterns (id),
  unique (id, kind),
  constraint items_item_key_check check (
    case kind
      when 'session' then item_key ~
        '^STOA-P[1-4]-U(?!000)\d{3}-S(?!00)\d{2}-(OBJ|TXT|VOC|GRA|QST|FDB|AUD|SPK|WRT|L1|REF|MIE)-(?!000)\d{3}$'
      when 'assessment' then item_key ~
        '^ASM-P[1-4]-U(?!000)\d{3}-UNIT-[A-Z]-(LIS|REA|WRI|SPK|GRA|VOC)-(?!000)\d{3}$'
      else item_key ~
        '^REV-P[1-4]-U(?!000)\d{3}-(LIS|REA|WRI|SPK|GRA|VOC)-(?!000)\d{3}$'
    end
  ),
  constraint items_key_domain_check
    check (kind = 'session' or split_part(item_key, '-', case kind when 'review' then 4 else 6 end) = domain),
  constraint items_review_pattern_check
    check ((kind = 'review') = (pattern_id is not null)),
  constraint items_grammar_source_check
    check (domain <> 'GRA' or source_skill is not null)
);
create index items_unit_id_idx on public.items (unit_id);
create index items_outcome_id_idx on public.items (outcome_id);
create index items_pattern_id_idx on public.items (pattern_id);

create table public.item_versions (
  id bigint generated always as identity primary key,
  item_id bigint not null,
  -- Repeated from items so that access rules need no join.
  item_kind text not null,
  version integer not null check (version > 0),
  status private.content_status not null,
  response_type text not null check (response_type in ('choice', 'text', 'writing')),
  prompt jsonb not null check (jsonb_typeof(prompt) = 'object'),
  max_points smallint not null check (max_points >= 0),
  feedback_key text not null check (feedback_key <> ''),
  stimulus_version_id bigint references public.stimulus_versions (id),
  rubric_id bigint references public.rubrics (id),
  foreign key (item_id, item_kind) references public.items (id, kind),
  unique (item_id, item_kind, version)
);
create unique index item_versions_one_published_idx
  on public.item_versions (item_id) where status = 'published';
create index item_versions_stimulus_idx on public.item_versions (stimulus_version_id);
create index item_versions_rubric_idx on public.item_versions (rubric_id);

-- 3. Sessions and forms
create table public.sessions (
  id bigint generated always as identity primary key,
  unit_id bigint not null references public.units (id),
  session_no smallint not null check (session_no between 1 and 99),
  session_key text not null unique
    check (session_key ~ '^STOA-P[1-4]-U(?!000)\d{3}-S(?!00)\d{2}$'),
  unique (unit_id, session_no)
);

create table public.session_versions (
  id bigint generated always as identity primary key,
  session_id bigint not null references public.sessions (id),
  version integer not null check (version > 0),
  status private.content_status not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  published_at timestamptz,
  unique (session_id, version)
);
create unique index session_versions_one_published_idx
  on public.session_versions (session_id) where status = 'published';

create table public.session_version_items (
  session_version_id bigint not null references public.session_versions (id),
  item_version_id bigint not null references public.item_versions (id),
  block_key text not null check (block_key <> ''),
  position integer not null check (position > 0),
  is_required boolean not null,
  primary key (session_version_id, item_version_id),
  unique (session_version_id, position)
);
create index session_version_items_item_idx on public.session_version_items (item_version_id);

create table public.assessment_forms (
  id bigint generated always as identity primary key,
  form_key text not null check (form_key ~ '^ASM-P[1-4]-U(?!000)\d{3}-UNIT-[A-Z]$'),
  version integer not null check (version > 0),
  unit_id bigint not null references public.units (id),
  form_type text not null check (form_type in ('unit')),
  blueprint_version text not null check (blueprint_version <> ''),
  policy_version text not null check (policy_version <> ''),
  status private.content_status not null,
  unique (form_key, version)
);
create unique index assessment_forms_one_published_idx
  on public.assessment_forms (form_key) where status = 'published';
create index assessment_forms_unit_id_idx on public.assessment_forms (unit_id);

create table public.assessment_form_items (
  form_id bigint not null references public.assessment_forms (id),
  item_version_id bigint not null references public.item_versions (id),
  position integer not null check (position > 0),
  primary key (form_id, item_version_id),
  unique (form_id, position)
);
create index assessment_form_items_item_idx on public.assessment_form_items (item_version_id);

-- 4. Answers and publishing records. Learners can never read these.
create table private.item_keys (
  item_version_id bigint primary key references public.item_versions (id),
  answer_key_version integer not null check (answer_key_version > 0),
  accepted_answers text[] not null check (cardinality(accepted_answers) > 0),
  rationale text not null check (rationale <> '')
);

create table private.item_error_map (
  item_version_id bigint not null references public.item_versions (id),
  -- Option code, or typed answer after private.normalise_text.
  response_value text not null check (response_value <> ''),
  pattern_id bigint not null references public.error_patterns (id),
  primary key (item_version_id, response_value)
);
create index item_error_map_pattern_idx on private.item_error_map (pattern_id);

create table private.stimulus_transcripts (
  stimulus_version_id bigint primary key references public.stimulus_versions (id),
  transcript text not null check (transcript <> '')
);

-- The hash covers answers too. Exposing it would let learners test guesses.
create table private.published_versions (
  kind text not null,
  object_key text not null,
  version integer not null check (version > 0),
  content_hash text not null,
  published_by uuid references auth.users (id) on delete set null,
  published_at timestamptz not null default now(),
  primary key (kind, object_key, version)
);
create index published_versions_published_by_idx on private.published_versions (published_by);

-- 5. Published content is fixed. The only allowed change is published -> retired.
create function private.protect_content()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_old jsonb := to_jsonb(old);
  v_status text := v_old ->> 'status';
begin
  -- Tables without a status hold parts of a version and never change.
  if v_status in ('draft', 'review', 'approved') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'published content cannot be deleted: %', tg_table_name;
  end if;
  if v_status = 'published'
    and to_jsonb(new) = v_old || jsonb_build_object('status', 'retired')
  then
    return new;
  end if;
  raise exception 'published content cannot be changed: %', tg_table_name;
end;
$$;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'public.learning_paths', 'public.learning_path_units', 'public.rubrics',
    'public.stimulus_versions', 'public.items', 'public.item_versions',
    'public.sessions', 'public.session_versions', 'public.session_version_items',
    'public.assessment_forms', 'public.assessment_form_items',
    'private.item_keys', 'private.item_error_map', 'private.stimulus_transcripts'
  ] loop
    execute format(
      'create trigger protect_content before update or delete on %s
         for each row execute function private.protect_content()',
      v_table
    );
  end loop;
end;
$$;

-- 6. Access. Tables without a policy or grant stay closed.
alter table public.learning_outcomes enable row level security;
alter table public.units enable row level security;
alter table public.learning_paths enable row level security;
alter table public.learning_path_units enable row level security;
alter table public.error_patterns enable row level security;
alter table public.rubrics enable row level security;
alter table public.stimulus_versions enable row level security;
alter table public.items enable row level security;
alter table public.item_versions enable row level security;
alter table public.sessions enable row level security;
alter table public.session_versions enable row level security;
alter table public.session_version_items enable row level security;
alter table public.assessment_forms enable row level security;
alter table public.assessment_form_items enable row level security;
alter table private.item_keys enable row level security;
alter table private.item_error_map enable row level security;
alter table private.stimulus_transcripts enable row level security;
alter table private.published_versions enable row level security;

grant select on
  public.learning_outcomes, public.units, public.learning_paths, public.learning_path_units,
  public.error_patterns, public.rubrics, public.stimulus_versions, public.items,
  public.item_versions, public.sessions, public.session_versions, public.session_version_items,
  public.assessment_forms
to authenticated;

create policy "read published outcomes" on public.learning_outcomes
  for select to authenticated using (status = 'published');
create policy "read published units" on public.units
  for select to authenticated using (status = 'published');
create policy "read published paths" on public.learning_paths
  for select to authenticated using (status = 'published');
create policy "read units of published paths" on public.learning_path_units
  for select to authenticated using (
    exists (select 1 from public.learning_paths p where p.id = path_id)
    and exists (select 1 from public.units u where u.id = unit_id)
  );
create policy "read error patterns" on public.error_patterns
  for select to authenticated using (true);
create policy "read published rubrics" on public.rubrics
  for select to authenticated using (status = 'published');
create policy "read session items" on public.items
  for select to authenticated using (kind = 'session');
create policy "read published session item versions" on public.item_versions
  for select to authenticated using (item_kind = 'session' and status = 'published');
create policy "read stimuli of session items" on public.stimulus_versions
  for select to authenticated using (
    exists (select 1 from public.item_versions v where v.stimulus_version_id = stimulus_versions.id)
  );
create policy "read sessions of published units" on public.sessions
  for select to authenticated using (
    exists (select 1 from public.units u where u.id = unit_id)
  );
create policy "read published session versions" on public.session_versions
  for select to authenticated using (status = 'published');
create policy "read items of published sessions" on public.session_version_items
  for select to authenticated using (
    exists (select 1 from public.session_versions v where v.id = session_version_id)
  );
create policy "read published forms" on public.assessment_forms
  for select to authenticated using (status = 'published');
