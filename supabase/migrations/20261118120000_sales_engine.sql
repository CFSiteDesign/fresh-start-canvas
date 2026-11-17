-- The sales engine (supabase/functions/_shared/student/trip-emails.ts, Ewan 18 Nov 2026).
-- Five trip emails to each giveaway sign-up now, not four. When someone last opened their uni's trip page as
-- themselves, for the desk's sales board. Two one-off emails per booking: the nudge when it stops before the deposit,
-- and "you're in, now get your crew" once it clears. Nothing from the sales engine sends until the desk switches
-- trip_emails_live on.
alter table entrants add column if not exists trip_viewed_at timestamptz;
alter table trip_bookings add column if not exists nudged_at timestamptz;
alter table trip_bookings add column if not exists crew_emailed_at timestamptz;

drop index if exists entrants_trip_emails_due;
create index if not exists entrants_trip_emails_due on entrants (trip_emailed_at, pack_emailed_at) where trip_emails_off = false and trip_emails_sent < 5;

insert into settings (key, value) values ('trip_emails_live', 'false'::jsonb) on conflict (key) do nothing;
