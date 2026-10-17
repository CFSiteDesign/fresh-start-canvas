-- Ambassadors can see their own uni (name, trip details) but never change it.
create or replace function my_university_id() returns uuid
language sql stable security definer set search_path = public as $$
  select university_id from advisors where id = my_advisor_id()
$$;
revoke execute on function my_university_id() from public, anon;
grant execute on function my_university_id() to authenticated;

drop policy if exists "ambassador reads own uni" on universities;
create policy "ambassador reads own uni" on universities for select to authenticated using (id = my_university_id());