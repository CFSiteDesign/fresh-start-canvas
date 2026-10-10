-- Ambassadors can see their own uni (name, trip details) but never change it.
-- Until now only the team could read universities, so the portal couldn't show
-- an ambassador their uni or their uni's trip. Read only: the team's "team all"
-- policy is still the only one that allows insert, update or delete.

create or replace function my_university_id() returns uuid
language sql stable security definer set search_path = public as $$
  select university_id from advisors where id = my_advisor_id()
$$;
revoke execute on function my_university_id() from public, anon;
grant execute on function my_university_id() to authenticated;

drop policy if exists "ambassador reads own uni" on universities;
create policy "ambassador reads own uni" on universities for select to authenticated using (id = my_university_id());
