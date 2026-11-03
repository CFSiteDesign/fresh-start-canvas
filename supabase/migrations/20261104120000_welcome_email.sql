-- The automatic welcome email to each new giveaway sign-up (supabase/functions/_shared/student/welcome-email.ts):
-- when it went, so nobody gets it twice.
alter table entrants add column if not exists welcome_emailed_at timestamptz;
