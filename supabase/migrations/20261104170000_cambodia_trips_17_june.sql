-- Exeter's and Amber's Crew's Cambodia trips move from Sunday 20 June to Thursday 17 June 2027, at Ewan's request
-- (4 Nov 2026). The Cambodia trip starts on Thursdays: from a Sunday start, day 11's Sunday roast landed on a Wednesday.
-- 14 days, so home on 30 June. Nobody had paid for either yet. Each is left alone if its date has already been changed
-- on the desk.
update universities
set departure_date = '2027-06-17',
    return_date = '2027-06-30'
where slug in ('exeter', 'ambers-crew')
  and departure_date = '2027-06-20';
