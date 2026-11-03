-- The two test sign-ups from switching on the Gmail welcome email, 4 Nov 2026. Removed at Ewan's request:
--   * Ewan's own on Exeter's giveaway page (share code EWAN9QA), which was counting as one of Jack's sign-ups;
--   * "Welcomecheck" (welcome-check-20261104@example.com), made while the giveaway function was redeployed; its email
--     bounced.
-- Their own entries go with them. Either is left alone if it has since won a draw or booked the trip.
delete from entrants e
using universities u
where u.id = e.university_id
  and (
    (u.slug = 'exeter' and e.referral_code = 'EWAN9QA' and e.first_name = 'Ewan')
    or lower(e.email) = 'welcome-check-20261104@example.com'
  )
  and not exists (select 1 from trip_bookings b where b.entrant_id = e.id)
  and not exists (select 1 from draws d where d.winner_id = e.id);
