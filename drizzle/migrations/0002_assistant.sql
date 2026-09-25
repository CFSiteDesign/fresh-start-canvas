create type plan_status as enum ('proposed', 'confirmed', 'running', 'done', 'failed', 'discarded');

create table assistant_plans (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null default 'main',
  summary text not null,
  steps jsonb not null default '[]'::jsonb,
  status plan_status not null default 'proposed',
  result text,
  created_by uuid,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table assistant_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null default 'main',
  role text not null,
  body text not null,
  plan_id uuid references assistant_plans(id) on delete set null,
  created_by uuid,
  created_at timestamptz not null default now()
);

create index assistant_messages_thread_idx on assistant_messages (thread_id, created_at);

alter table ig_accounts alter column daily_cap set default 0;
update ig_accounts set daily_cap = 0;
insert into settings (key, value) values
  ('send_gap_min_seconds', '30'::jsonb),
  ('send_gap_max_seconds', '90'::jsonb)
on conflict (key) do nothing;

alter table assistant_plans enable row level security;
alter table assistant_messages enable row level security;
create policy "team all" on assistant_plans for all to authenticated using (true) with check (true);
create policy "team all" on assistant_messages for all to authenticated using (true) with check (true);
grant select, insert, update, delete on assistant_plans, assistant_messages to authenticated;
grant all on assistant_plans, assistant_messages to service_role;

alter publication supabase_realtime add table assistant_messages, assistant_plans;