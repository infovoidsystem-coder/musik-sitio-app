begin;

create table if not exists public.course_groups (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  class_count smallint not null check (class_count between 1 and 300),
  released_classes smallint not null default 0 check (released_classes between 0 and class_count),
  created_at timestamptz not null default now(),
  unique (id, course_id),
  unique (course_id, name)
);

alter table public.course_groups enable row level security;
alter table public.enrollments add column if not exists group_id uuid;
alter table public.enrollments add column if not exists access_granted_by_admin boolean not null default false;
alter table public.club_content add column if not exists lesson_number smallint;

alter table public.enrollments drop constraint if exists enrollment_group_course;
alter table public.enrollments add constraint enrollment_group_course
  foreign key (group_id, course_id) references public.course_groups(id, course_id);
alter table public.club_content drop constraint if exists content_lesson_course;
alter table public.club_content add constraint content_lesson_course
  check (lesson_number is null or (lesson_number between 1 and 300 and access_scope = 'course' and course_id is not null));

create index if not exists enrollments_group_idx on public.enrollments(group_id);
create index if not exists course_content_lesson_idx on public.club_content(course_id, lesson_number)
  where lesson_number is not null;

grant select, insert, update on public.course_groups to authenticated;
drop policy if exists "admins manage course groups" on public.course_groups;
create policy "admins manage course groups" on public.course_groups
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "students read own course groups" on public.course_groups;
create policy "students read own course groups" on public.course_groups for select to authenticated
  using (not public.is_manually_blocked() and exists (
    select 1 from public.enrollments e
    where e.group_id = course_groups.id and e.user_id = (select auth.uid())
      and e.status in ('active', 'completed')
  ));

drop policy if exists "release numbered materials by class" on public.club_content;
create policy "release numbered materials by class" on public.club_content
  as restrictive for select to authenticated using (
    lesson_number is null or public.is_admin() or exists (
      select 1 from public.enrollments e
      join public.course_groups g on g.id = e.group_id and g.course_id = e.course_id
      where e.user_id = (select auth.uid()) and e.course_id = club_content.course_id
        and e.status in ('active', 'completed')
        and g.released_classes >= club_content.lesson_number
    )
  );

drop policy if exists "manually assigned students read course material" on public.club_content;
create policy "manually assigned students read course material" on public.club_content
  for select to authenticated using (
    published and access_scope = 'course' and course_id is not null
    and not public.is_manually_blocked() and exists (
      select 1 from public.enrollments e
      where e.user_id = (select auth.uid()) and e.course_id = club_content.course_id
        and e.status in ('active', 'completed') and e.access_granted_by_admin
    )
  );

create or replace function public.school_course_entitlements()
returns table (course_id uuid) language sql stable security invoker set search_path = '' as $$
  select e.course_id from public.enrollments e
  where e.user_id = (select auth.uid()) and e.status in ('active', 'completed')
    and not public.is_manually_blocked() and (
      e.access_granted_by_admin or public.has_manual_access() or exists (
        select 1 from public.payments p where p.enrollment_id = e.id and p.status = 'approved'
      )
    )
$$;
revoke all on function public.school_course_entitlements() from public, anon;
grant execute on function public.school_course_entitlements() to authenticated;

create or replace function public.assign_student_to_course_group(student_id uuid, target_group uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  selected_course uuid;
begin
  if not public.is_admin() then raise exception 'Solo administración puede asignar grupos' using errcode = '42501'; end if;
  if not exists (select from public.profiles where id = student_id and role = 'student') then
    raise exception 'Seleccioná una cuenta de alumno';
  end if;
  select course_id into strict selected_course from public.course_groups where id = target_group;
  insert into public.enrollments (user_id, course_id, group_id, status, access_granted_by_admin)
  values (student_id, selected_course, target_group, 'active', true)
  on conflict (user_id, course_id) do update set group_id = excluded.group_id,
    status = case when enrollments.status = 'completed' then 'completed' else 'active' end,
    access_granted_by_admin = true;
end;
$$;
revoke all on function public.assign_student_to_course_group(uuid, uuid) from public, anon;
grant execute on function public.assign_student_to_course_group(uuid, uuid) to authenticated;

commit;
