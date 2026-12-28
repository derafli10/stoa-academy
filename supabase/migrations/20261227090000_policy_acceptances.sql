-- Records which version of the terms and the privacy policy each learner accepted.
-- Design: docs/architecture/database-schema.md, sections 4 and 6.

create table public.policy_acceptances (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  policy_version text not null constraint policy_acceptances_version_check
    check (policy_version ~ '^[0-9A-Za-z.-]{1,20}$'),
  accepted_at timestamptz not null default now(),
  primary key (user_id, policy_version)
);
alter table public.policy_acceptances enable row level security;
grant select on public.policy_acceptances to authenticated;
create policy "read own rows" on public.policy_acceptances
  for select to authenticated using ((select auth.uid()) = user_id);

-- Onboarding now also needs the accepted version, so the old functions are replaced.
drop function public.complete_onboarding(text, text, text, boolean);
drop function private.complete_onboarding(text, text, text, boolean);

-- A repeated call keeps the first profile. A call with a newer version records that version too.
create function private.complete_onboarding(
  p_display_name text, p_ui_language text, p_timezone text, p_age_confirmed boolean,
  p_policy_version text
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
  if p_policy_version is null then
    raise exception 'accepting the terms is required';
  end if;
  insert into public.profiles
    (user_id, display_name, ui_language, timezone, current_path_id, age_confirmed_at)
  values (v_user_id, p_display_name, p_ui_language, p_timezone,
    (select p.id from public.learning_paths p where p.status = 'published' order by p.id limit 1),
    now())
  on conflict (user_id) do nothing;
  insert into public.policy_acceptances (user_id, policy_version)
  values (v_user_id, p_policy_version)
  on conflict (user_id, policy_version) do nothing;
end;
$$;

create function public.complete_onboarding(
  p_display_name text, p_ui_language text, p_timezone text, p_age_confirmed boolean,
  p_policy_version text
) returns void language sql security invoker set search_path = '' as
$$ select private.complete_onboarding(
  p_display_name, p_ui_language, p_timezone, p_age_confirmed, p_policy_version
) $$;

grant execute on function
  private.complete_onboarding(text, text, text, boolean, text),
  public.complete_onboarding(text, text, text, boolean, text)
to authenticated;
