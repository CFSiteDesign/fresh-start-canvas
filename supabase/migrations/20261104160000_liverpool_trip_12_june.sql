-- Liverpool's Indonesia trip moves two weeks earlier, from Saturday 26 June to Saturday 12 June 2027, at Eva's request
-- (4 Nov 2026). The Indonesia trip starts on Saturdays, so the 12th keeps every day of the plan where it was; the 11th
-- is a Friday and wouldn't. 12 days, so home on 23 June. Nobody had booked it yet. Left alone if the date has already
-- been changed on the desk.
update universities
set departure_date = '2027-06-12',
    return_date = '2027-06-23'
where slug = 'liverpool'
  and departure_date = '2027-06-26';
