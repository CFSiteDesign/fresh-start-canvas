-- This week's trends for ambassadors (the Content ideas tab and the Concierge). The team drafts a list on the
-- desk, checks it and publishes it; each publish is a new row, so the latest is what ambassadors see and the
-- old ones stay as a record. Everyone signed in can read them; only the team writes.

create table if not exists content_trends (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null default '[]'::jsonb,
  published_at timestamptz not null default now(),
  published_by uuid references auth.users(id) on delete set null
);
create index if not exists content_trends_latest on content_trends (published_at desc);

alter table content_trends enable row level security;
create policy "signed in reads trends" on content_trends for select to authenticated using (true);
create policy "team writes trends" on content_trends for all to authenticated using (is_team()) with check (is_team());

grant select, insert, update, delete on content_trends to authenticated;
grant all on content_trends to service_role;
