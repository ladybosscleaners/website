-- 006: customers can attach an optional profile photo to a review.
--
-- Like the cleaning photos (005), it is uploaded to the PRIVATE bucket
-- review-submissions under pending/. It becomes the public review avatar only
-- when an admin clicks "Show photos on website" (copied to
-- testimonial-photos/admin/ and set as image_path/image_url). Safe to re-run.

alter table public.testimonials
  add column if not exists submitted_profile_photo text;

alter table public.testimonials drop constraint if exists testimonials_submitted_profile_photo_check;
alter table public.testimonials add constraint testimonials_submitted_profile_photo_check
  check (submitted_profile_photo is null or submitted_profile_photo ~ '^pending/[0-9a-f-]{36}[.]jpg$');

-- Visitors may attach the uploaded path to a new review but never read it back.
grant insert (submitted_profile_photo) on public.testimonials to anon;
