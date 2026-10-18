-- Ewan's answer to a question the Concierge escalated. Shown to the ambassador on My leads,
-- and (when he ticks "Teach the Concierge") added to the Concierge's facts.
alter table leads add column if not exists answer text;
alter table leads add column if not exists answered_at timestamptz;
