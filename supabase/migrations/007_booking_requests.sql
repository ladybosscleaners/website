-- 007: real booking requests from the homepage "Book a cleaning" form.
--
-- Visitors (anon) may only INSERT a new request (no reading back, no status or
-- admin notes). Active admins read and manage everything from /admin/.
-- Run once in the Supabase SQL Editor. Safe to re-run.

begin;

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  service text not null check (service in (
    'Standard house cleaning', 'Recurring house cleaning', 'Deep cleaning',
    'Move in/out cleaning', 'Commercial Cleaning', 'Post-Construction Cleaning'
  )),
  customer_name text not null check (length(btrim(customer_name)) between 1 and 120),
  email text not null check (
    length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ),
  phone text not null check (length(btrim(phone)) between 7 and 30),
  address text not null check (length(btrim(address)) between 3 and 300),
  area_sqft integer check (area_sqft between 1 and 1000000),
  bedrooms integer check (bedrooms between 0 and 100),
  bathrooms integer check (bathrooms between 0 and 100),
  notes text check (length(notes) <= 3000),
  terms_consent boolean not null default false,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'booked', 'completed', 'cancelled')),
  admin_notes text check (length(admin_notes) <= 3000),
  created_at timestamptz not null default now()
);

alter table public.booking_requests enable row level security;
revoke all on public.booking_requests from public, anon, authenticated;

-- Visitors: insert only these columns.
grant insert (service, customer_name, email, phone, address, area_sqft, bedrooms,
              bathrooms, notes, terms_consent)
  on public.booking_requests to anon;
drop policy if exists new_booking_requests on public.booking_requests;
create policy new_booking_requests on public.booking_requests
  for insert to anon
  with check (status = 'new' and terms_consent and admin_notes is null);

-- Admins: full management.
grant select, insert, update, delete on public.booking_requests to authenticated;
drop policy if exists admin_manage_bookings on public.booking_requests;
create policy admin_manage_bookings on public.booking_requests
  for all to authenticated
  using (public.ladyboss_is_admin()) with check (public.ladyboss_is_admin());

create index if not exists booking_requests_created_idx
  on public.booking_requests (created_at desc);

commit;
