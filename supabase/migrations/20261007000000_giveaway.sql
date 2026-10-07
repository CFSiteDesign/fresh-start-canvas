-- The giveaway: entrants, the entries ledger, referrals and draws.
-- Students never read these tables. The `giveaway` edge function does
-- everything for them with the service role; the desk goes through
-- `giveaway-admin`. Team members may also read and write them directly.

-- Each uni's public link name (/win/exeter) and whether its giveaway is open.
alter table universities add column if not exists slug text unique;
alter table universities add column if not exists giveaway_live boolean not null default false;

create table entrants (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,                        -- the private part of their "my entries" link
  university_id uuid not null references universities(id) on delete restrict,
  first_name text,
  last_name text,                                     -- only from a trip booking
  whatsapp text unique,                               -- +447..., one entry per number
  instagram_handle text unique,                       -- optional, added after entering
  declared_follow boolean not null default false,
  follow_verified boolean not null default false,     -- checked by hand for winners
  whatsapp_consent boolean not null default false,
  over18 boolean not null default false,
  source text,                                        -- which poster or story they came from (?src=)
  referral_code text unique,                          -- their share code, pegged to their name: JACK7F2
  referred_by uuid references entrants(id) on delete set null,
  entered_at timestamptz,                             -- in the draws from here
  messaged_at timestamptz,                            -- when Ewan sent them the welcome WhatsApp
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index entrants_university on entrants (university_id, created_at desc);
create index entrants_ip on entrants (ip, created_at);
create index entrants_to_message on entrants (created_at) where messaged_at is null;

create table referrals (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('giveaway', 'trip')),
  referrer_id uuid not null references entrants(id) on delete cascade,
  referee_id uuid not null references entrants(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'voided')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (kind, referee_id)
);
create index referrals_referrer on referrals (referrer_id);

-- A ledger, not a running total: every entry has a source and can be voided.
-- "entered" and "follow" are standing entries: they count in every draw.
-- "referral" and "story" are earned: they count in the month and term they were earned.
create table entries (
  id uuid primary key default gen_random_uuid(),
  entrant_id uuid not null references entrants(id) on delete cascade,
  source text not null check (source in ('entered', 'follow', 'referral', 'story')),
  count int not null check (count > 0),
  draw_month text not null,                           -- "2026-10"
  term text not null,                                 -- "2026-autumn"
  referral_id uuid references referrals(id) on delete set null,
  voided_at timestamptz,
  created_at timestamptz not null default now()
);
create index entries_entrant on entries (entrant_id);
create index entries_referral on entries (referral_id) where referral_id is not null;
create index entries_leaders on entries (term, source) where voided_at is null;

create table draws (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('monthly', 'termly')),   -- 7 free nights | free trip
  period text not null,                                        -- "2026-10" or "2026-autumn"
  university_id uuid references universities(id) on delete set null, -- null: one draw across every uni
  prize text not null,
  seed text not null,
  snapshot jsonb not null,                                     -- [{id, name, entries}]: who was in the hat
  total_entries int not null,
  winner_id uuid not null references entrants(id) on delete restrict,
  status text not null default 'drawn' check (status in ('drawn', 'confirmed', 'voided')),
  confirmed_at timestamptz,
  note text,                                                   -- why a go was voided
  drawn_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
-- One live go at each draw; voided goes stay on record.
create unique index draws_one_live on draws (kind, period, coalesce(university_id, '00000000-0000-0000-0000-000000000000'::uuid)) where status <> 'voided';

-- Top of the table: most mates brought in at a uni this term.
create or replace function giveaway_leaders(uni uuid, term_key text, lim int default 10)
returns table (entrant_id uuid, mates bigint)
language sql stable security definer set search_path = public as $$
  select e.entrant_id, count(*) as mates
  from entries e join entrants p on p.id = e.entrant_id
  where e.source = 'referral' and e.term = term_key and e.voided_at is null and p.university_id = uni
  group by e.entrant_id
  order by mates desc, min(e.created_at) asc
  limit lim
$$;

-- The desk's per-uni numbers. Giveaway entrants only: trip-only bookers have no entered_at.
create or replace function giveaway_uni_counts(since timestamptz)
returns table (university_id uuid, entrants bigint, this_week bigint, to_message bigint)
language sql stable security definer set search_path = public as $$
  select university_id, count(*), count(*) filter (where entered_at >= since), count(*) filter (where messaged_at is null)
  from entrants where entered_at is not null group by university_id
$$;

-- Which posters and stories bring people in.
create or replace function giveaway_source_counts(uni uuid default null)
returns table (source text, entrants bigint)
language sql stable security definer set search_path = public as $$
  select source, count(*) from entrants where entered_at is not null and (uni is null or university_id = uni) group by source order by 2 desc
$$;

revoke execute on function giveaway_leaders(uuid, text, int) from public, anon, authenticated;
revoke execute on function giveaway_uni_counts(timestamptz) from public, anon, authenticated;
revoke execute on function giveaway_source_counts(uuid) from public, anon, authenticated;
grant execute on function giveaway_leaders(uuid, text, int) to service_role;
grant execute on function giveaway_uni_counts(timestamptz) to service_role;
grant execute on function giveaway_source_counts(uuid) to service_role;

alter table entrants enable row level security;
alter table referrals enable row level security;
alter table entries enable row level security;
alter table draws enable row level security;

create policy "team all" on entrants for all to authenticated using (is_team()) with check (is_team());
create policy "team all" on referrals for all to authenticated using (is_team()) with check (is_team());
create policy "team all" on entries for all to authenticated using (is_team()) with check (is_team());
create policy "team all" on draws for all to authenticated using (is_team()) with check (is_team());

grant select, insert, update, delete on entrants, referrals, entries, draws to authenticated;
grant all on entrants, referrals, entries, draws to service_role;
