-- The trip emails to giveaway sign-ups (supabase/functions/_shared/student/trip-emails.ts): four short notes from Ewan
-- pushing their uni's trip, 4 to 5 days apart after the info pack. How many have gone and when the last one did, and a
-- switch for anyone who replies "no thanks" (or books).
alter table entrants add column if not exists trip_emails_sent smallint not null default 0;
alter table entrants add column if not exists trip_emailed_at timestamptz;
alter table entrants add column if not exists trip_emails_off boolean not null default false;
create index if not exists entrants_trip_emails_due on entrants (trip_emailed_at, pack_emailed_at) where trip_emails_off = false and trip_emails_sent < 4;
