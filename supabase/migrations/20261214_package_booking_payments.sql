-- Link Fawaterk/manual payments to private-lesson package bookings.
alter table public.payments
  add column if not exists private_lesson_booking_id uuid
  references public.private_lesson_bookings(id) on delete set null;

alter table public.manual_payment_requests
  add column if not exists private_lesson_booking_id uuid
  references public.private_lesson_bookings(id) on delete set null;

-- Allow kind='package' if a kind check constraint exists.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.manual_payment_requests'::regclass
      and contype = 'c' and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.manual_payment_requests drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.manual_payment_requests
  add constraint manual_payment_requests_kind_check
  check (kind in ('course','book','package'));
