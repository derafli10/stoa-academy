-- Deleting accounts and cleaning up expired data.
-- Design: docs/architecture/database-schema.md, section 9.

insert into private.app_settings (key, value, description) values
  ('unfinished_account_days', 7,
   'Days without a sign-in before an account that never finished onboarding is deleted');

-- 1. What was deleted. It has no foreign key and holds only the account ID, so that
--    accounts can be deleted again after an older backup is restored.
create table private.erasure_log (
  user_id uuid primary key,
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table private.erasure_log enable row level security;

-- 2. Deleting an account. Foreign keys remove the learner's rows and sign-in sessions with it,
--    and clear the person from the audit log. Returns false when there was no account.
create function private.erase_user(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted boolean;
begin
  if p_user_id is null then
    raise exception 'user ID is required';
  end if;
  insert into private.erasure_log (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  delete from auth.users u where u.id = p_user_id;
  v_deleted := found;

  update private.erasure_log l set completed_at = now()
  where l.user_id = p_user_id and (v_deleted or l.completed_at is null);
  return v_deleted;
end;
$$;

create function public.erase_user(p_user_id uuid)
returns boolean language sql security invoker set search_path = '' as
$$ select private.erase_user(p_user_id) $$;

-- Learners delete only themselves, so the function takes no user ID.
-- It also works before onboarding is finished.
create function private.delete_my_account()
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
  perform private.erase_user(v_user_id);
end;
$$;

create function public.delete_my_account()
returns void language sql security invoker set search_path = '' as
$$ select private.delete_my_account() $$;

-- 3. Daily clean-up. Returns how many rows were deleted, never which ones.
create function private.purge_expired()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requests integer;
  v_audit_entries integer;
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
    'unfinishedAccounts', v_unfinished
  );
end;
$$;

create function public.purge_expired()
returns jsonb language sql security invoker set search_path = '' as
$$ select private.purge_expired() $$;

-- 4. Access
grant execute on function
  private.erase_user(uuid), public.erase_user(uuid),
  private.purge_expired(), public.purge_expired()
to service_role;
grant execute on function private.delete_my_account(), public.delete_my_account()
to authenticated;

-- 5. Runs every day at 18:23 UTC (01:23 in Jakarta).
--    The in-memory test database has no scheduler, so it skips this step.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('purge-expired', '23 18 * * *', 'select private.purge_expired()');
  else
    raise notice 'pg_cron is not available: purge_expired() is not scheduled';
  end if;
end;
$$;
