-- Refunds stop once a student has paid 35% of their uni trip, deposit included (Ewan, 26 Oct 2026), and an
-- ambassador's commission on a booking is paid from then (or 30 days before departure at the latest).
-- Ambassadors can't read payments, so this hands their Earnings tab, for their own bookings only, how much
-- each student has paid and the price the 35% is worked out on (the trip price less a mate's discount).
-- The team can pass an ambassador's id to see what they see.

create or replace function ambassador_commissions(advisor uuid default null)
returns table (
  id uuid,
  amount_usd int,
  status text,
  earned_at timestamptz,
  paid_at timestamptz,
  paid_pence bigint,
  price_pence int
)
language sql stable security definer set search_path = public as $$
  select
    c.id,
    c.amount_usd,
    c.status,
    c.earned_at,
    c.paid_at,
    coalesce((
      select sum(p.amount_pence)
      from trip_payments p
      where p.booking_id = c.booking_id and p.status = 'paid' and p.paid_at is not null
    ), 0)::bigint as paid_pence,
    (b.total_pence - b.friend_discount_pence) as price_pence
  from trip_commissions c
  join trip_bookings b on b.id = c.booking_id
  where c.advisor_id = case when advisor is not null and is_team() then advisor else my_advisor_id() end
  order by c.earned_at desc
$$;

revoke execute on function ambassador_commissions(uuid) from public, anon;
grant execute on function ambassador_commissions(uuid) to authenticated;
