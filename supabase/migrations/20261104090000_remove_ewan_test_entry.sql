-- Ewan's own test sign-up on Liverpool's giveaway page (2 Nov 2026, share code EWAN2K4) was counting as one of Eva's
-- sign-ups. Removed at Ewan's request, 4 Nov 2026. Nobody signed up on its link, so no one else's entries change; its
-- own entries go with it. It's left alone if it has since won a draw or booked the trip.
delete from entrants e
using universities u
where u.id = e.university_id
  and u.slug = 'liverpool'
  and e.referral_code = 'EWAN2K4'
  and e.first_name = 'Ewan'
  and not exists (select 1 from trip_bookings b where b.entrant_id = e.id)
  and not exists (select 1 from draws d where d.winner_id = e.id);
