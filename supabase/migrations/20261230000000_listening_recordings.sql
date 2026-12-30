-- Private recordings for Listening in the Unit Assessment. Design: ADR-0010.

-- 1. The owner uploads files in the dashboard. A file is never replaced; a correction gets a new path.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listening', 'listening', false, 1048576, array['audio/mpeg']);

-- 2. It needs more rights than the caller, because form questions are not readable,
--    so it filters by owner itself.
create function private.can_hear(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assessment_attempts a
    join public.assessment_form_items l on l.form_id = a.form_id
    join public.item_versions v on v.id = l.item_version_id
    join public.stimulus_versions s on s.id = v.stimulus_version_id
    where a.user_id = (select auth.uid())
      and a.status in ('in_progress', 'completed')
      and s.is_scorable
      and s.asset_path = p_path
  );
$$;
grant execute on function private.can_hear(text) to authenticated;

-- 3. The only policy for this bucket. Without others, learners cannot add, change or delete files.
create policy "Learners hear recordings of their own attempts"
on storage.objects for select to authenticated
using (bucket_id = 'listening' and private.can_hear(name));
