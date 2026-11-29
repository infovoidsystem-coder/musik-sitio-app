-- Apply after functional_access.sql and club_bookings.sql (if bookings are enabled).
begin;

alter table public.profiles
  add column if not exists artist_name text,
  add column if not exists document_number text,
  add column if not exists birth_date date,
  add column if not exists address text,
  add column if not exists emergency_contact text,
  add column if not exists current_course text,
  add column if not exists membership_label text,
  add column if not exists account_status text not null default 'pendiente'
    check (account_status in ('activo', 'pendiente', 'pausado', 'finalizado')),
  add column if not exists admin_notes text,
  add column if not exists club_admission text not null default 'none'
    check (club_admission in ('none', 'pending', 'approved', 'denied'));

alter table public.enrollments
  add column if not exists access_granted_by_admin boolean not null default false;

-- Ensure the public programs can be assigned manually. Existing entries and
-- their prices are kept. A zero price remains ineligible for checkout.
insert into public.courses (title, description, price_ars, active)
select seed.title, seed.description, 0, true
from (values
  ('DJ Profesional 1', 'Aprendé desde cero a utilizar una cabina profesional, seleccionar música y construir mezclas sólidas para presentarte en vivo.'),
  ('DJ Profesional 2', 'Perfeccioná tu técnica, desarrollá un estilo propio y convertí la cabina en una herramienta creativa de performance.'),
  ('Producción Musical 1', 'Empezá desde cero con Ableton Live y transformá ideas, samples y loops en producciones propias.'),
  ('Producción Musical 2', 'Llevá tus producciones a un nivel profesional con herramientas avanzadas, grabación y pre-mastering.'),
  ('Carrera DJ Profesional', 'Una formación integral para dominar mezcla, vinilos, Ableton Live y performance Hybrid.'),
  ('Carrera DJ Productor', 'Combiná dominio de cabina y creación musical para construir una identidad artística completa.'),
  ('Músico Electrónico', 'Creá sonidos propios, producí tracks y desarrollá una mirada musical integral desde cero.'),
  ('Teclado y Sintetizador', 'Incorporá armonía, interpretación y recursos de teclado aplicados a la música electrónica.'),
  ('CDJs Pioneer', 'Dominá de manera profesional el estándar de cabina utilizado en clubes y festivales.'),
  ('Scratch & Freestyle', 'Entrená técnicas avanzadas, creatividad e improvisación con acompañamiento profesional.')
) as seed(title, description)
where not exists (
  select 1 from public.courses c where lower(trim(c.title)) = lower(trim(seed.title))
);

-- Only the owner or an administrator can change approval. The request RPC
-- below runs as the database owner and can only transition none to pending.
create or replace function public.protect_profile_access_fields()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin()
     and row(new.role, new.access_mode, new.access_ends_at, new.content_enabled,
             new.account_status, new.admin_notes, new.club_admission)
         is distinct from
         row(old.role, old.access_mode, old.access_ends_at, old.content_enabled,
             old.account_status, old.admin_notes, old.club_admission) then
    raise exception 'Solo administración puede cambiar los permisos del perfil' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.request_club_admission()
returns text language plpgsql security definer set search_path = ''
as $$
declare admission text;
begin
  if auth.uid() is null then
    raise exception 'Iniciá sesión para solicitar ingreso' using errcode = '42501';
  end if;
  update public.profiles set club_admission = 'pending'
  where id = auth.uid() and club_admission = 'none';
  select club_admission into admission from public.profiles where id = auth.uid();
  if admission is null then raise exception 'No encontramos tu perfil'; end if;
  return admission;
end;
$$;
revoke all on function public.request_club_admission() from public, anon;
grant execute on function public.request_club_admission() to authenticated;

-- Keep the name used by the application and storage policies.
create or replace function public.has_active_club_access(target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = ''
as $$
  select not public.is_manually_blocked(target_user) and exists (
    select 1 from public.profiles
    where id = target_user and club_admission = 'approved'
  )
$$;

create or replace function public.has_paid_panel_access(target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = ''
as $$
  select not public.is_manually_blocked(target_user) and (
    public.has_active_club_access(target_user) or public.has_paid_course_access(target_user)
    or exists (
      select 1 from public.enrollments
      where user_id = target_user and status in ('active', 'completed')
        and (access_granted_by_admin or public.has_manual_access(target_user))
    )
  )
$$;

drop policy if exists "paid or manually enabled users read entitled content" on public.club_content;
create policy "paid or manually enabled users read entitled content"
on public.club_content for select to authenticated using (
  public.is_admin() or (
    published and not public.is_manually_blocked() and (
      (access_scope = 'club' and public.has_active_club_access())
      or (access_scope = 'course' and exists (
        select 1 from public.enrollments e
        where e.user_id = (select auth.uid()) and e.status in ('active', 'completed')
          and (club_content.course_id is null or club_content.course_id = e.course_id)
          and ((club_content.course_id is not null
                and (e.access_granted_by_admin or public.has_manual_access())) or exists (
            select 1 from public.payments p
            where p.enrollment_id = e.id and p.status = 'approved'
          ))
      ))
    )
  )
);

drop policy if exists "active or manually enabled club downloads" on storage.objects;
create policy "active or manually enabled club downloads"
on storage.objects for select to authenticated using (
  bucket_id = 'member-downloads' and (
    public.is_admin() or (
      not public.is_manually_blocked() and (
        exists (select 1 from public.club_content c where c.file_path = storage.objects.name and c.published)
        or (public.has_active_club_access() and exists (
          select 1 from public.member_downloads d where d.file_path = storage.objects.name and d.enabled
        ))
      )
    )
  )
);

drop policy if exists "public reads download catalog" on public.member_downloads;
drop policy if exists "approved club reads download sources" on public.member_downloads;
create policy "approved club reads download sources" on public.member_downloads
for select to authenticated using (public.is_admin() or (enabled and public.has_active_club_access()));

-- The public catalog deliberately excludes the file path and external URL.
create or replace function public.get_member_download_catalog()
returns table (id uuid, category text, title text, description text, file_name text)
language sql stable security definer set search_path = ''
as $$
  select d.id, d.category, d.title, d.description, d.file_name
  from public.member_downloads d where d.enabled order by d.created_at desc
$$;
revoke all on function public.get_member_download_catalog() from public;
grant execute on function public.get_member_download_catalog() to anon, authenticated;

do $$
begin
  if to_regclass('public.club_bookings') is not null then
    execute 'drop policy if exists club_approval_required on public.club_bookings';
    execute 'create policy club_approval_required on public.club_bookings as restrictive
      for insert to authenticated with check (public.is_admin() or public.has_active_club_access())';
  end if;
  if to_regclass('public.reservations') is not null then
    execute 'drop policy if exists club_approval_required on public.reservations';
    execute 'create policy club_approval_required on public.reservations as restrictive
      for insert to authenticated with check (public.is_admin() or public.has_active_club_access())';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
