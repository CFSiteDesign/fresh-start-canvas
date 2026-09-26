-- Engine setup from the desk (26 Sep 2026).
-- Ewan sets the engine up on the Engine page instead of editing files on his Mac:
--   1. the page makes a one-time code, and one Terminal command installs the engine with it (engine_pairings);
--   2. the proxy and 3. the Instagram login are typed in the desk, encrypted in the browser to the engine's
--      own key, and handed to the engine as setup requests (engine_requests);
--   4. Start sending sets the account active, as before.
-- The engine reports what it is and how it's set up in engine_status, so the desk can show each step.

-- One-time install codes. Only the engine-pair function reads or writes these (service role), so no policies.
create table if not exists engine_pairings (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes',
  used_at timestamptz,
  machine text
);
alter table engine_pairings enable row level security;

-- One row: the engine on Ewan's Mac, as it last reported itself.
create table if not exists engine_status (
  id int primary key default 1 check (id = 1),
  machine text,
  version text,
  -- The engine's public key (RSA, SPKI, base64). The desk encrypts the proxy and the Instagram login with it,
  -- so only the engine can read them.
  public_key text,
  paired_at timestamptz,
  last_seen_at timestamptz,
  -- host:port only, never the proxy's username or password.
  proxy_label text,
  proxy_ip text,
  proxy_place text,
  proxy_checked_at timestamptz,
  ig_username text,
  ig_connected_at timestamptz
);
alter table engine_status enable row level security;
drop policy if exists "team reads engine status" on engine_status;
create policy "team reads engine status" on engine_status for select using (is_team());
drop policy if exists "team writes engine status" on engine_status;
create policy "team writes engine status" on engine_status for all using (is_team()) with check (is_team());

-- Setup steps the desk hands to the engine.
create table if not exists engine_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('proxy', 'ig_login')),
  status text not null default 'pending' check (status in ('pending', 'working', 'needs_code', 'done', 'failed')),
  -- Encrypted to the engine's key. Wiped as soon as the engine has used it.
  payload text,
  -- The code Instagram sent, when it asks for one. Encrypted the same way, wiped once used.
  code text,
  result jsonb not null default '{}'::jsonb,
  message text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table engine_requests enable row level security;
drop policy if exists "team all engine requests" on engine_requests;
create policy "team all engine requests" on engine_requests for all using (is_team()) with check (is_team());
create index if not exists engine_requests_open on engine_requests (created_at) where status in ('pending', 'working', 'needs_code');

-- The desk follows each step live.
alter publication supabase_realtime add table engine_status, engine_requests;
