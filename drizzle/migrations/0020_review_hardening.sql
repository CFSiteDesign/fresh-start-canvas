create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (user_id, role, advisor_id)
  values (
    new.id,
    case when new.raw_app_meta_data->>'role' = 'team' then 'team' else 'ambassador' end,
    nullif(new.raw_app_meta_data->>'advisor_id', '')::uuid
  )
  on conflict (user_id) do nothing;
  return new;
end $$;

drop policy if exists "ambassador updates own threads" on concierge_threads;