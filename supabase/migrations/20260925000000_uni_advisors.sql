-- UNI Advisors: core schema (25 Sep 2026)
-- Shared by the desk (authenticated users) and the engine (service role).

create extension if not exists pgcrypto;

-- Enums -------------------------------------------------------------------

create type prospect_stage as enum (
  'sourced', 'qualified', 'queued', 'sent', 'replied', 'interested',
  'applied', 'onboarded', 'active', 'declined', 'unreachable', 'opted_out'
);

create type fit_level as enum ('strong', 'good', 'possible', 'no');

create type dm_kind as enum ('opener', 'followup', 'reply');

create type dm_status as enum ('draft', 'approved', 'sending', 'sent', 'failed', 'cancelled');

create type job_kind as enum ('source', 'draft_openers', 'sync');

create type job_status as enum ('queued', 'running', 'done', 'failed', 'cancelled');

create type account_status as enum ('active', 'paused', 'cooldown', 'logged_out');

create type message_intent as enum ('interested', 'question', 'not_interested', 'other', 'needs_human');

-- Tables ------------------------------------------------------------------

create table universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text,
  country text not null,
  city text,
  ig_handles text[] not null default '{}',        -- uni + student union + society accounts to seed from
  hashtags text[] not null default '{}',          -- e.g. {unimelb, unimelblife}
  location_query text,                            -- text searched via fbsearch_places
  society_directory_url text,
  target_advisors int not null default 2,
  notes text,
  created_at timestamptz not null default now()
);

create table prospects (
  id uuid primary key default gen_random_uuid(),
  ig_username text not null unique,
  ig_user_id text,
  full_name text,
  bio text,
  followers int,
  following int,
  posts int,
  is_private boolean not null default false,
  is_verified boolean not null default false,
  profile_pic_url text,
  external_url text,
  university_id uuid references universities(id) on delete set null,
  source text,                                    -- hashtag | location | followers_of | search | manual | inbound
  source_detail text,                             -- the tag, the account, the query
  fit fit_level,
  fit_reason text,
  signals jsonb not null default '{}'::jsonb,     -- society role, travel posts, year etc
  stage prospect_stage not null default 'sourced',
  opt_out boolean not null default false,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index prospects_stage_idx on prospects (stage);
create index prospects_university_idx on prospects (university_id);
create index prospects_ig_user_id_idx on prospects (ig_user_id);

create table ig_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  status account_status not null default 'paused',
  status_reason text,
  cooldown_until timestamptz,
  daily_cap int not null default 40,
  sent_today int not null default 0,
  sent_today_date date,
  last_sent_at timestamptz,
  send_window_start time not null default '09:00',
  send_window_end time not null default '21:00',
  timezone text not null default 'Australia/Brisbane',
  warmup_started_at date,                         -- first automated send; drives the ramp
  last_seen_at timestamptz,                       -- engine heartbeat
  created_at timestamptz not null default now()
);

create table dm_queue (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references prospects(id) on delete cascade,
  kind dm_kind not null default 'opener',
  body text not null,
  status dm_status not null default 'draft',
  approved_by uuid,
  approved_at timestamptz,
  scheduled_after timestamptz,
  sent_at timestamptz,
  ig_thread_id text,
  ig_item_id text,
  error text,
  model text,
  created_at timestamptz not null default now()
);

create index dm_queue_status_idx on dm_queue (status, scheduled_after);
create index dm_queue_prospect_idx on dm_queue (prospect_id);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid references prospects(id) on delete set null,
  ig_thread_id text not null unique,
  ig_user_id text,
  ig_username text,
  last_message_at timestamptz,
  last_direction text,                            -- in | out
  unread boolean not null default false,
  intent message_intent,
  needs_human boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create index conversations_last_idx on conversations (last_message_at desc);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  ig_item_id text not null unique,
  direction text not null,                        -- in | out
  body text,
  item_type text,                                 -- text, media_share, link, etc
  sent_at timestamptz not null,
  intent message_intent,
  raw jsonb,
  created_at timestamptz not null default now()
);

create index messages_conversation_idx on messages (conversation_id, sent_at);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  kind job_kind not null,
  params jsonb not null default '{}'::jsonb,
  status job_status not null default 'queued',
  requested_by uuid,
  started_at timestamptz,
  finished_at timestamptz,
  summary text,
  log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index jobs_status_idx on jobs (status, created_at);

create table advisors (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid references prospects(id) on delete set null,
  university_id uuid references universities(id) on delete set null,
  name text not null,
  email text,
  phone text,
  ig_username text,
  creator_code text,                              -- Creator Hub code once onboarded
  status text not null default 'onboarding',      -- onboarding | active | paused | ended
  onboarded_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Defaults the desk can edit without a deploy.
insert into settings (key, value) values
  ('sender_name', '"Kyle"'::jsonb),
  ('auto_reply_safe', 'false'::jsonb),
  ('followup_after_days', '5'::jsonb),
  ('programme_brief', to_jsonb($$Mad Monkey Uni Advisors: rep Mad Monkey Hostels at your uni. You get 6 free hostel stays a month across 20+ locations in South East Asia, perks for your mates, and you keep 100% of the commission on bookings you bring in.$$::text)),
  ('programme_faq', to_jsonb($$Q: What do I actually have to do?
A: Be the Mad Monkey person at your uni. Share your code, bring your society or mates on trips, post when you travel with us.
Q: What do I get?
A: 6 free stays a month, perks, and 100% of the commission on bookings made with your code.
Q: How do I apply?
A: We send you a short application link. Takes two minutes.
Q: Is there a contract?
A: No lock-in. Stay as long as it works for you.$$::text)),
  ('ideal_profile', to_jsonb($$Current university student, 18 or over, public account, clearly active on campus (society committee, social sec, travel/snow/surf/outdoors society, sports club, student union, halls rep). Posts uni life and travel. Not already repping a hostel or travel brand. Not a business, meme page or influencer agency.$$::text));

-- updated_at trigger for prospects -----------------------------------------

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger prospects_updated_at before update on prospects
  for each row execute function set_updated_at();

-- RLS ---------------------------------------------------------------------
-- Internal tool: any logged-in team member can read and write everything.
-- The engine uses the service role and bypasses RLS.

alter table universities enable row level security;
alter table prospects enable row level security;
alter table ig_accounts enable row level security;
alter table dm_queue enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table jobs enable row level security;
alter table advisors enable row level security;
alter table settings enable row level security;

create policy "team all" on universities for all to authenticated using (true) with check (true);
create policy "team all" on prospects for all to authenticated using (true) with check (true);
create policy "team all" on ig_accounts for all to authenticated using (true) with check (true);
create policy "team all" on dm_queue for all to authenticated using (true) with check (true);
create policy "team all" on conversations for all to authenticated using (true) with check (true);
create policy "team all" on messages for all to authenticated using (true) with check (true);
create policy "team all" on jobs for all to authenticated using (true) with check (true);
create policy "team all" on advisors for all to authenticated using (true) with check (true);
create policy "team all" on settings for all to authenticated using (true) with check (true);

-- Realtime for the inbox and queue.
alter publication supabase_realtime add table messages, conversations, dm_queue, jobs, ig_accounts;
