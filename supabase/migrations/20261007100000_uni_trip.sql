-- The uni trip: each university's end-of-year trip, bookings, payment
-- schedules and the ambassador's commission. Students never read these
-- tables: the `trip` edge function does everything for them, Stripe talks to
-- `trip-stripe-webhook`, the daily `trip-charge` job takes instalments, and the
-- desk goes through `trip-admin`.

-- Every uni runs its own trip: destination, dates, price and caps are per uni.
alter table universities add column if not exists destination text;
alter table universities add column if not exists itinerary_key text;           -- blank: use the destination's itinerary
alter table universities add column if not exists route text;                   -- comma separated stops
alter table universities add column if not exists trip_days int;
alter table universities add column if not exists departure_date date;
alter table universities add column if not exists return_date date;
alter table universities add column if not exists price_pence int;
alter table universities add column if not exists soft_cap int not null default 30;
alter table universities add column if not exists hard_cap int not null default 40;
alter table universities add column if not exists hard_cap_released boolean not null default false;
alter table universities add column if not exists flights_included boolean not null default false;
alter table universities add column if not exists trip_live boolean not null default false;
alter table universities add column if not exists trip_ambassador_id uuid references advisors(id) on delete set null;

-- A booking needs an email for the ticket; giveaway entrants only give a number.
alter table entrants add column if not exists email text;
alter table entrants add column if not exists email_normalised text;
create index if not exists entrants_email on entrants (email_normalised);

create table trip_bookings (
  id uuid primary key default gen_random_uuid(),
  entrant_id uuid not null references entrants(id) on delete restrict,
  university_id uuid not null references universities(id) on delete restrict,
  plan text not null check (plan in ('full', 'monthly', 'weekly')),
  total_pence int not null,
  friend_discount_pence int not null default 0,                -- £15 when a mate's link brought them
  referrer_discount_pence int not null default 0,              -- the ladder's cash rung
  status text not null default 'pending' check (status in ('pending', 'active', 'refunded')),
  deposit_paid_at timestamptz,                                 -- the spot is theirs from here
  stripe_customer_id text,
  stripe_payment_method_id text,                               -- the card saved at checkout, charged for instalments
  stripe_checkout_session_id text,
  referred_by_booking_id uuid references trip_bookings(id) on delete set null,
  created_at timestamptz not null default now()
);
create index trip_bookings_uni on trip_bookings (university_id, deposit_paid_at);
create index trip_bookings_entrant on trip_bookings (entrant_id);

create table trip_payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references trip_bookings(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'instalment')),
  amount_pence int not null,
  due_date timestamptz not null,
  paid_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'paid', 'late', 'cancelled')),
  stripe_payment_intent_id text,
  attempts int not null default 0,
  last_error text,
  created_at timestamptz not null default now()
);
create index trip_payments_booking on trip_payments (booking_id);
create index trip_payments_due on trip_payments (due_date) where paid_at is null and status in ('scheduled', 'late');

-- The uni's trip ambassador earns on every booking at their uni (Charlie, 7 Oct 2026: $50, as a 12-day ALL IN trip).
create table trip_commissions (
  id uuid primary key default gen_random_uuid(),
  advisor_id uuid not null references advisors(id) on delete cascade,
  booking_id uuid not null unique references trip_bookings(id) on delete cascade,
  university_id uuid not null references universities(id) on delete cascade,
  amount_usd int not null,
  status text not null default 'earned' check (status in ('earned', 'voided', 'paid')),
  earned_at timestamptz not null default now(),
  voided_at timestamptz,
  paid_at timestamptz
);
create index trip_commissions_advisor on trip_commissions (advisor_id);

-- Who has brought the most mates at a uni: confirmed trip referrals. The top spot goes free.
create or replace function trip_leaders(uni uuid, lim int default 10)
returns table (entrant_id uuid, mates bigint)
language sql stable security definer set search_path = public as $$
  select r.referrer_id, count(*) as mates
  from referrals r join entrants p on p.id = r.referrer_id
  where r.kind = 'trip' and r.status = 'confirmed' and p.university_id = uni
  group by r.referrer_id
  order by mates desc, min(r.confirmed_at) asc
  limit lim
$$;
revoke execute on function trip_leaders(uuid, int) from public, anon, authenticated;
grant execute on function trip_leaders(uuid, int) to service_role;

alter table trip_bookings enable row level security;
alter table trip_payments enable row level security;
alter table trip_commissions enable row level security;

create policy "team all" on trip_bookings for all to authenticated using (is_team()) with check (is_team());
create policy "team all" on trip_payments for all to authenticated using (is_team()) with check (is_team());
create policy "team all" on trip_commissions for all to authenticated using (is_team()) with check (is_team());
-- Ambassadors see what they've earned in their portal.
create policy "ambassador reads own commission" on trip_commissions for select to authenticated using (advisor_id = my_advisor_id());

grant select, insert, update, delete on trip_bookings, trip_payments, trip_commissions to authenticated;
grant all on trip_bookings, trip_payments, trip_commissions to service_role;
