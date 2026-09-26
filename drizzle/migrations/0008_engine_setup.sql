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

create table if not exists engine_status (
  id int primary key default 1 check (id = 1),
  machine text,
  version text,
  public_key text,
  paired_at timestamptz,
  last_seen_at timestamptz,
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

create table if not exists engine_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('proxy', 'ig_login')),
  status text not null default 'pending' check (status in ('pending', 'working', 'needs_code', 'done', 'failed')),
  payload text,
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

alter publication supabase_realtime add table engine_status, engine_requests;