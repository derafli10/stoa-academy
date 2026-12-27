-- Access foundation: private schema, opt-in privileges, settings, roles and audit log.
-- Design: docs/architecture/database-schema.md, sections 1, 4 and 7.

-- 1. New objects stay closed until a migration grants access.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;

-- 2. Holds answer keys, internal records and privileged functions.
--    Do not add this schema to the exposed schemas of the Data API.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- 3. Settings
create table private.app_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  value integer not null check (value >= 0),
  description text not null,
  updated_at timestamptz not null default now()
);
alter table private.app_settings enable row level security;

insert into private.app_settings (key, value, description) values
  ('ai_evaluations_per_user_24h', 3, 'AI evaluations one learner may request in 24 hours'),
  ('ai_evaluations_project_24h', 40, 'AI evaluations for the whole project in 24 hours; provider limit is 50 per day'),
  ('audit_retention_days', 365, 'Days before audit entries may be deleted'),
  ('form_b_interval_days', 3, 'Days between completing Form A and opening Form B'),
  ('idempotency_retention_days', 7, 'Days to keep results of processed requests'),
  ('writing_retention_days', 30, 'Days to keep the text of a writing submission');

create function private.setting_int(p_key text)
returns integer
language plpgsql
stable
set search_path = ''
as $$
declare
  v_value integer;
begin
  select s.value into v_value from private.app_settings s where s.key = p_key;
  if not found then
    raise exception 'unknown setting: %', p_key;
  end if;
  return v_value;
end;
$$;

-- 4. Roles. Accounts without a row are learners.
create table private.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null constraint user_roles_role_check check (role in ('admin', 'calibration_rater')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);
create index user_roles_granted_by_idx on private.user_roles (granted_by);
alter table private.user_roles enable row level security;

-- Reads the table on every call, so a removed role stops working at once.
-- Never use JWT metadata here: users can edit user_metadata.
create function private.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.user_roles r
    where r.user_id = (select auth.uid()) and r.role = p_role
  );
$$;

-- 5. Audit log. Never store learner text in details.
create table private.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  subject_user_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_actor_id_idx on private.audit_log (actor_id);
create index audit_log_subject_user_id_idx on private.audit_log (subject_user_id);
create index audit_log_created_at_idx on private.audit_log (created_at);
alter table private.audit_log enable row level security;

create function private.protect_audit_log()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'TRUNCATE' then
    raise exception 'audit log cannot be truncated';
  end if;

  if tg_op = 'DELETE' then
    if old.created_at > now() - make_interval(days => private.setting_int('audit_retention_days')) then
      raise exception 'audit log entries cannot be deleted yet';
    end if;
    return old;
  end if;

  -- Deleting an account may clear the person, and nothing else.
  if (new.actor_id is null or new.actor_id is not distinct from old.actor_id)
    and (new.subject_user_id is null or new.subject_user_id is not distinct from old.subject_user_id)
    and to_jsonb(new) - array['actor_id', 'subject_user_id']
      = to_jsonb(old) - array['actor_id', 'subject_user_id']
  then
    return new;
  end if;
  raise exception 'audit log entries cannot be changed';
end;
$$;

create trigger protect_audit_log_rows
  before update or delete on private.audit_log
  for each row execute function private.protect_audit_log();
create trigger protect_audit_log_table
  before truncate on private.audit_log
  for each statement execute function private.protect_audit_log();

-- 6. Granting and removing roles: server only.
create function private.set_role(p_user_id uuid, p_role text, p_enabled boolean, p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_enabled is null then
    raise exception 'enabled is required';
  end if;

  if p_enabled then
    insert into private.user_roles (user_id, role, granted_by)
    values (p_user_id, p_role, p_actor_id)
    on conflict (user_id, role) do nothing;
  else
    delete from private.user_roles r where r.user_id = p_user_id and r.role = p_role;
  end if;

  if found then
    insert into private.audit_log (actor_id, subject_user_id, action, details)
    values (
      p_actor_id,
      p_user_id,
      case when p_enabled then 'role.granted' else 'role.revoked' end,
      jsonb_build_object('role', p_role)
    );
  end if;
end;
$$;

create function public.set_role(
  p_user_id uuid,
  p_role text,
  p_enabled boolean,
  p_actor_id uuid default null
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_role(p_user_id, p_role, p_enabled, p_actor_id);
$$;

grant execute on function private.set_role(uuid, text, boolean, uuid) to service_role;
grant execute on function public.set_role(uuid, text, boolean, uuid) to service_role;
