-- 005: customers can attach up to 6 photos of the cleaning to a review.
--
-- Visitor uploads go to the PRIVATE bucket review-submissions (only admins can
-- view them). Nothing is public until an admin clicks "Show photos on website",
-- which copies the photos into the public testimonial-photos bucket under
-- customer/ and lists them in testimonials.photos. Safe to re-run.

begin;

-- Path checker used by the column rules below.
create or replace function public.ladyboss_valid_photo_paths(paths jsonb, pattern text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(paths) = 'array'
     and jsonb_array_length(paths) <= 6
     and not exists (
       select 1 from jsonb_array_elements(paths) e
       where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ pattern
     );
$$;

alter table public.testimonials
  add column if not exists submitted_photos jsonb not null default '[]'::jsonb,
  add column if not exists photos jsonb not null default '[]'::jsonb;

alter table public.testimonials drop constraint if exists testimonials_submitted_photos_check;
alter table public.testimonials add constraint testimonials_submitted_photos_check
  check (public.ladyboss_valid_photo_paths(submitted_photos, '^pending/[0-9a-f-]{36}[.]jpg$'));

alter table public.testimonials drop constraint if exists testimonials_photos_check;
alter table public.testimonials add constraint testimonials_photos_check
  check (public.ladyboss_valid_photo_paths(photos, '^customer/[0-9a-f]{32}[.]jpg$'));

-- Visitors may attach uploaded photo paths to a new review; they can never read
-- submitted_photos. The public page reads only the admin-approved photos.
grant insert (submitted_photos) on public.testimonials to anon;
grant select (photos) on public.testimonials to anon;

-- Private bucket for visitor uploads: JPEG only, 5 MB per file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-submissions', 'review-submissions', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

-- Visitors can only create new files (no reading, overwriting or deleting).
drop policy if exists visitor_upload_review_photos on storage.objects;
create policy visitor_upload_review_photos on storage.objects
  for insert to anon
  with check (bucket_id = 'review-submissions' and name ~ '^pending/[0-9a-f-]{36}[.]jpg$');

-- Admins manage all four buckets (replaces the 003 policy).
drop policy if exists admin_manage_ladyboss_files on storage.objects;
create policy admin_manage_ladyboss_files on storage.objects
  for all to authenticated
  using (
    bucket_id in ('testimonial-photos', 'site-media', 'job-resumes', 'review-submissions')
    and public.ladyboss_is_admin()
  )
  with check (
    bucket_id in ('testimonial-photos', 'site-media', 'job-resumes', 'review-submissions')
    and public.ladyboss_is_admin()
  );

commit;
