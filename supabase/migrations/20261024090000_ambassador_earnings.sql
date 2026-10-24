-- Ambassador earnings (24 Oct 2026).
-- Every booking carries $50 of commission in total, split between Ewan and the ambassador under their agreement.
-- This is the ambassador's share (0 to 1), set by the team on the Ambassadors page. Ambassadors can already read
-- their own advisors row, so their Earnings tab can show their own money; while it's empty, the tab shows
-- bookings without amounts. Commission rows themselves (trip_commissions) are unchanged: amount_usd stays the total.

alter table advisors add column if not exists commission_share numeric
  check (commission_share is null or (commission_share >= 0 and commission_share <= 1));
