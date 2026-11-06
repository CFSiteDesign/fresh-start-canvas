-- The trip info pack email to giveaway sign-ups (supabase/functions/_shared/student/pack-email.ts): when it went, so
-- nobody gets it twice. The hourly trip-pack-email job picks the next few people without one.
alter table entrants add column if not exists pack_emailed_at timestamptz;
create index if not exists entrants_pack_due on entrants (entered_at) where pack_emailed_at is null and email is not null;
