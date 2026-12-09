-- 004: reviews typed in by an admin (source = 'admin') may leave the customer
-- email blank. Reviews submitted by visitors (source stays 'customer'; anon
-- cannot set source) still need a valid email address. Safe to re-run.

begin;

alter table public.testimonials drop constraint if exists testimonials_customer_email_check;
alter table public.testimonials add constraint testimonials_customer_email_check check (
  (source = 'admin' and customer_email = '')
  or (
    length(customer_email) <= 254
    and customer_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  )
);

commit;
