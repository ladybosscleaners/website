-- 003: let the static admin page (www.ladybosscleaners.com/admin/) work directly
-- against Supabase, without the Python API or the secret key.
--
-- Run once in the Supabase SQL Editor, after 001 (this repo) and
-- 002_production_backend.sql (admin-platform repo). Safe to re-run.
--
-- Security model: a signed-in Supabase Auth user gets access ONLY if they
-- have an active row in public.admin_profiles. Everyone else who signs in
-- (if public sign-ups were ever left on) sees and changes nothing.
-- Visitors (anon) keep exactly the access 001/002 gave them.

begin;

-- 1. Admin check used by every policy below.
create or replace function public.ladyboss_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles
    where user_id = auth.uid() and is_active
  );
$$;
revoke all on function public.ladyboss_is_admin() from public, anon;
grant execute on function public.ladyboss_is_admin() to authenticated;

-- 2. Username sign-in ("admin" instead of the full email).
-- Returns the sign-in email only for an active admin username, nothing otherwise.
create or replace function public.ladyboss_admin_login_email(login_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select email from public.admin_profiles
  where lower(username) = lower(btrim(login_username)) and is_active
  limit 1;
$$;
revoke all on function public.ladyboss_admin_login_email(text) from public;
grant execute on function public.ladyboss_admin_login_email(text) to anon, authenticated;

-- 3. admin_profiles: an admin can read their own profile row. No writes from the browser.
alter table public.admin_profiles enable row level security;
revoke all on public.admin_profiles from anon, authenticated;
grant select on public.admin_profiles to authenticated;
drop policy if exists admin_read_own_profile on public.admin_profiles;
create policy admin_read_own_profile on public.admin_profiles
  for select to authenticated
  using (user_id = auth.uid() and is_active);

-- 4. Content tables: full management for active admins only.
grant select, insert, update, delete on
  public.testimonials, public.job_listings, public.job_applications, public.website_content
  to authenticated;

drop policy if exists admin_manage_testimonials on public.testimonials;
create policy admin_manage_testimonials on public.testimonials
  for all to authenticated
  using (public.ladyboss_is_admin()) with check (public.ladyboss_is_admin());

drop policy if exists admin_manage_jobs on public.job_listings;
create policy admin_manage_jobs on public.job_listings
  for all to authenticated
  using (public.ladyboss_is_admin()) with check (public.ladyboss_is_admin());

drop policy if exists admin_manage_applications on public.job_applications;
create policy admin_manage_applications on public.job_applications
  for all to authenticated
  using (public.ladyboss_is_admin()) with check (public.ladyboss_is_admin());

drop policy if exists admin_manage_content on public.website_content;
create policy admin_manage_content on public.website_content
  for all to authenticated
  using (public.ladyboss_is_admin()) with check (public.ladyboss_is_admin());

-- 5. Storage: admins manage the three buckets (photos, site media, private résumés).
drop policy if exists admin_manage_ladyboss_files on storage.objects;
create policy admin_manage_ladyboss_files on storage.objects
  for all to authenticated
  using (
    bucket_id in ('testimonial-photos', 'site-media', 'job-resumes')
    and public.ladyboss_is_admin()
  )
  with check (
    bucket_id in ('testimonial-photos', 'site-media', 'job-resumes')
    and public.ladyboss_is_admin()
  );

commit;
