-- The uni trips' home dates were a day early. Mad Monkey's "12 days" is 12 nights, so the day-by-day plan runs to day
-- 13, the flight home (Cambodia: 14 days, day 15). The Concierge tells ambassadors this date. Corrected at Ewan's
-- request, 6 Nov 2026; the desk now works it out the same way. Each is left alone if its start date has moved since.
update universities set return_date = '2027-06-24' where slug = 'liverpool' and departure_date = '2027-06-12';
update universities set return_date = '2027-07-08' where slug = 'loughborough' and departure_date = '2027-06-26';
update universities set return_date = '2027-07-01' where slug in ('exeter', 'ambers-crew') and departure_date = '2027-06-17';
