-- Uni trip payments through the ALL IN booking site's Stripe (Charlie and Ewan,
-- 21 Oct 2026). No second Stripe account: trip, trip-charge and trip-admin call
-- ALL IN's uni-trip-pay, and ALL IN relays paid sessions to trip-payment-relay
-- (which replaces trip-stripe-webhook). Both use integration_keys 'allin_ambassador_code'.
--
-- The desk's Refund now sends the money back to the card, so the booking keeps
-- what actually went back and who cancelled ("student": the terms' schedule,
-- "mad_monkey": everything).
alter table public.trip_bookings add column if not exists refunded_pence integer not null default 0 check (refunded_pence >= 0);
alter table public.trip_bookings add column if not exists refund_reason text check (refund_reason in ('student', 'mad_monkey'));
