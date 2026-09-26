-- UNI Advisors: auto-generated ambassador codes (26 Sep 2026)
-- Each ambassador gets a code registered on the ALL IN booking site as a
-- creator tracking code, so their bookings are credited to them.

-- Keys for other Mad Monkey systems. No policies: only the service role
-- (edge functions) can read them. Values are set outside git.
create table integration_keys (
  name text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table integration_keys enable row level security;
grant all on integration_keys to service_role;

-- none: no code yet · live: registered on the booking site · failed: couldn't register · off: switched off
alter table advisors add column code_status text not null default 'none'
  check (code_status in ('none', 'live', 'failed', 'off'));
alter table advisors add column code_registered_at timestamptz;
