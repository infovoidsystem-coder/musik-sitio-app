-- Apply after access_controls, course_content_workflow and member_downloads.
begin;

-- Students can edit their own contact details. Administrative fields are
-- protected even when the client has a generic UPDATE grant on profiles.
create or replace function public.protect_profile_access_fields()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and not public.is_admin()
     and row(new.role, new.access_mode, new.access_ends_at,
             new.content_enabled, new.account_status, new.admin_notes)
         is distinct from
         row(old.role, old.access_mode, old.access_ends_at,
             old.content_enabled, old.account_status, old.admin_notes) then
    raise exception 'Solo administración puede cambiar los permisos del perfil'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_access_fields on public.profiles;
create trigger protect_profile_access_fields
before update on public.profiles
for each row execute function public.protect_profile_access_fields();

drop policy if exists "published content read" on public.club_content;
drop policy if exists "paid users read entitled content" on public.club_content;
drop policy if exists "paid or manually enabled users read entitled content" on public.club_content;
create policy "paid or manually enabled users read entitled content"
on public.club_content for select to authenticated using (
  public.is_admin() or (
    published and not public.is_manually_blocked() and (
      (access_scope = 'club' and (public.has_manual_access() or public.has_active_club_access()))
      or (
        access_scope = 'course' and exists (
          select 1 from public.enrollments e
          where e.user_id = (select auth.uid())
            and e.status in ('active', 'completed')
            and (club_content.course_id is null or club_content.course_id = e.course_id)
            and ((club_content.course_id is not null and public.has_manual_access()) or exists (
              select 1 from public.payments p
              where p.enrollment_id = e.id and p.status = 'approved'
            ))
        )
      )
    )
  )
);

drop policy if exists "members download private files" on storage.objects;
drop policy if exists "active club downloads private files" on storage.objects;
drop policy if exists "active or manually enabled club downloads" on storage.objects;
create policy "active or manually enabled club downloads"
on storage.objects for select to authenticated using (
  bucket_id = 'member-downloads' and (
    public.is_admin() or (
      not public.is_manually_blocked() and (
        -- This query inherits the content policy above, including course membership.
        exists (
          select 1 from public.club_content c
          where c.file_path = storage.objects.name and c.published
        ) or (
          (public.has_manual_access() or public.has_active_club_access()) and exists (
            select 1 from public.member_downloads d
            where d.file_path = storage.objects.name and d.enabled
          )
        )
      )
    )
  )
);

commit;
