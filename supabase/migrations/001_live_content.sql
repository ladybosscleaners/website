begin;
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (length(btrim(customer_name)) between 1 and 100),
  customer_email text not null check (length(customer_email) <= 254 and customer_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  display_name text not null default '',
  service_type text not null check (length(btrim(service_type)) between 1 and 80),
  rating integer not null check (rating between 1 and 5),
  review text not null check (length(btrim(review)) between 1 and 1500),
  review_consent boolean not null,
  photo_consent boolean not null default false,
  image_path text check (image_path ~ '^/testimonials/photos/[a-zA-Z0-9_-]+[.](jpg|jpeg|png|webp)$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table public.job_listings (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  status text not null default 'draft' check (status in ('draft','example','open','closed','filled')),
  location text not null, description text not null,
  requirements jsonb not null default '[]' check (jsonb_typeof(requirements) = 'array'),
  employment text, experience text,
  sort_order integer not null default 0
);
create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_name text not null check (length(btrim(applicant_name)) between 1 and 120),
  email text not null check (length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  phone text not null check (length(phone) between 7 and 40),
  position text references public.job_listings(id),
  application_data jsonb not null check (jsonb_typeof(application_data) = 'object' and octet_length(application_data::text) <= 7000),
  privacy_consent boolean not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
alter table public.testimonials enable row level security;
alter table public.job_listings enable row level security;
alter table public.job_applications enable row level security;
revoke all on public.testimonials,public.job_listings,public.job_applications from public,anon,authenticated;
grant select (display_name,service_type,rating,review,photo_consent,image_path,created_at) on public.testimonials to anon;
grant insert (customer_name,customer_email,service_type,rating,review,review_consent) on public.testimonials to anon;
grant select on public.job_listings to anon;
grant insert (applicant_name,email,phone,position,application_data,privacy_consent) on public.job_applications to anon;
create policy approved_reviews on public.testimonials for select to anon
  using (status = 'approved' and review_consent and length(btrim(display_name)) > 0);
create policy pending_reviews on public.testimonials for insert to anon
  with check (status = 'pending' and review_consent and not photo_consent and image_path is null);
create policy published_jobs on public.job_listings for select to anon using (status <> 'draft');
create policy new_applications on public.job_applications for insert to anon
  with check (status = 'new' and privacy_consent and (position is null or exists (
    select 1 from public.job_listings j where j.id = position and j.status = 'open'
  )));
alter table public.testimonials add constraint testimonial_photo_consent check (image_path is null or photo_consent);
insert into public.job_listings (id,title,status,location,description,requirements,sort_order)
select
  job->>'id', job->>'title', job->>'status', job->>'location',
  job->>'description', job->'requirements', ordering
from jsonb_array_elements($jobs$
[{"id":"residential-cleaning","title":"Residential Cleaning Specialist","status":"example","location":"Chicago, IL & surrounding suburbs","description":"Help maintain clean, orderly homes with consistent attention to detail.","requirements":["Clean living areas, kitchens and bathrooms.","Reset rooms with care for clients’ belongings.","Check finished rooms for missed details."]},{"id":"commercial-cleaning","title":"Commercial Cleaning Specialist","status":"example","location":"Chicago, IL & surrounding suburbs","description":"Care for offices and shared areas so they’re ready for the people who use them.","requirements":["Clean offices, reception areas and shared spaces.","Follow site instructions for sanitation and floor care.","Communicate any issues with the site contact."]},{"id":"post-construction-cleaning","title":"Post-Construction Cleaning Specialist","status":"example","location":"Chicago, IL & surrounding suburbs","description":"Help prepare newly renovated or constructed properties for use.","requirements":["Remove fine dust and cleaning-safe residue.","Detail floors, fixtures and completed surfaces.","Check that cleaned spaces are ready for handoff."]},{"id":"cleaning-team-supervisor","title":"Cleaning Team Supervisor","status":"example","location":"Chicago, IL & surrounding suburbs","description":"Coordinate cleaning assignments and support consistent work across a site.","requirements":["Coordinate assignments and keep the team informed.","Inspect completed work for quality.","Help resolve day-to-day issues on the job."]}]
$jobs$::jsonb) with ordinality as seed(job, ordering);
commit;
