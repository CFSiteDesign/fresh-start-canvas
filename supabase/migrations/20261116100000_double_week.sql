-- Every new ambassador's giveaway gets a double first week (Ewan, 16 Nov 2026): every entry counts double from the
-- moment it opens until the end of the UK day a week later (dates.ts doubleWeek). This is when each one first opened;
-- the desk sets it the first time a giveaway is switched on, and reopening one doesn't start another week.
alter table public.universities add column if not exists giveaway_opened_at timestamptz;

-- The first four opened on 1 November and had launch week (1 to 7 November).
update public.universities set giveaway_opened_at = '2026-11-01T00:00:00Z'
where giveaway_live and giveaway_opened_at is null and slug in ('exeter', 'liverpool', 'loughborough', 'queens');

-- The ones opened since, with nobody in yet (NTU on 11 November, Nottingham on 16 November), start theirs now.
update public.universities set giveaway_opened_at = now()
where giveaway_live and giveaway_opened_at is null;
