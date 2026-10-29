-- What Ewan is pushing ambassadors to post (Marketing tab's carousel): a Story Studio design or a video from the
-- library, a note on why, who it's for (everyone, or one trip destination) and the dates it runs. Each ambassador
-- sees it filled in with their own uni, link and trip. Everyone signed in reads them; only the team writes.

create table if not exists marketing_pushes (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('design', 'video')),
  item text not null,
  title text not null,
  note text not null default '',
  destination text,
  starts_on date not null default current_date,
  ends_on date,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists marketing_pushes_live on marketing_pushes (starts_on, ends_on);

alter table marketing_pushes enable row level security;
create policy "signed in reads pushes" on marketing_pushes for select to authenticated using (true);
create policy "team writes pushes" on marketing_pushes for all to authenticated using (is_team()) with check (is_team());

grant select, insert, update, delete on marketing_pushes to authenticated;
grant all on marketing_pushes to service_role;
