-- Forgets deleted accounts after a while, and lets learners accept newer terms.
-- Design: docs/architecture/database-schema.md, sections 6 and 9.

insert into private.app_settings (key, value, description) values
  ('erasure_log_days', 30,
   'Days before the ID of a deleted account is forgotten; must be longer than backups are kept');

-- 1. Daily clean-up, now including the erasure log. The daily schedule stays the same.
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
    'unfinishedAccounts', v_unfinished
  );
end;
$$;

-- 2. Records a newer version of the terms for a learner who finished onboarding before.
create function private.accept_policy(p_policy_version text)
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
  if not exists (select 1 from public.profiles p where p.user_id = v_user_id) then
    raise exception 'onboarding is required';
  end if;
  insert into public.policy_acceptances (user_id, policy_version)
  values (v_user_id, p_policy_version)
  on conflict (user_id, policy_version) do nothing;
end;
$$;

create function public.accept_policy(p_policy_version text)
returns void language sql security invoker set search_path = '' as
$$ select private.accept_policy(p_policy_version) $$;

grant execute on function private.accept_policy(text), public.accept_policy(text)
to authenticated;
