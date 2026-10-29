-- Posting streaks (Content ideas tab): one row for each thing an ambassador ticks off as posted, on the day they
-- posted it (their own phone's date). Kept on the database, not the browser, because a portal added to an iPhone's
-- home screen keeps its own storage, apart from Safari's: the streak has to follow them. An ambassador reads, adds
-- and removes their own rows, and only for today (a day either side, for time zones), so a streak can't be
-- back-filled. The team reads everyone's.

create table if not exists ambassador_posts (
  id uuid primary key default gen_random_uuid(),
  advisor_id uuid not null default my_advisor_id() references advisors(id) on delete cascade,
  posted_on date not null,
  item text not null default '',
  created_at timestamptz not null default now(),
  unique (advisor_id, posted_on, item)
);
create index if not exists ambassador_posts_by_advisor on ambassador_posts (advisor_id, posted_on desc);

alter table ambassador_posts enable row level security;
create policy "ambassador reads own posts" on ambassador_posts for select to authenticated
  using (advisor_id = my_advisor_id() or is_team());
create policy "ambassador logs own posts today" on ambassador_posts for insert to authenticated
  with check (advisor_id = my_advisor_id() and posted_on between current_date - 1 and current_date + 1);
create policy "ambassador unticks own posts today" on ambassador_posts for delete to authenticated
  using (advisor_id = my_advisor_id() and posted_on between current_date - 1 and current_date + 1);

grant select, insert, delete on ambassador_posts to authenticated;
grant all on ambassador_posts to service_role;
