-- Places already taken without a booking, such as the trip ambassador's free place.
-- They count as booked, so a trip with 25 spots and one reserved shows 24 left.
alter table universities add column if not exists reserved_spots int not null default 0 check (reserved_spots >= 0);
