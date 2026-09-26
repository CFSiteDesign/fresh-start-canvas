-- UNI Advisors: walkthroughs (26 Sep 2026)
-- Remembers who has finished or dismissed each walkthrough, per person, so
-- "Don't show again" holds on every device.

alter table profiles add column tours_seen jsonb not null default '{}'::jsonb;

-- Users can't update their own profile row (roles live there), so this is the
-- one narrow door: it only ever touches tours_seen on the caller's own row.
create or replace function mark_tour_seen(tour text, seen boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if tour !~ '^[a-z-]{1,40}$' then
    raise exception 'bad tour name';
  end if;
  update profiles
  set tours_seen = case when seen then tours_seen || jsonb_build_object(tour, now()) else tours_seen - tour end
  where user_id = auth.uid();
end $$;

revoke all on function mark_tour_seen(text, boolean) from public;
grant execute on function mark_tour_seen(text, boolean) to authenticated;
