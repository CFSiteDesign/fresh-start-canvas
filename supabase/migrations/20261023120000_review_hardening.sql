-- Review hardening (23 Oct 2026).
--
-- 1. A new login is only ever "team" when it was made as team. Team logins come from team-access and
--    admin-login, which both set app_metadata.role = 'team'. Anything else (an invite from a dashboard, or
--    sign-up if it were ever switched on) lands as an ambassador with no ambassador record: it can't see
--    the desk, the Concierge refuses it, and RLS shows it nothing. Before, the fallback was "team".
-- 2. Ambassadors can no longer edit their own Concierge threads directly. The app never did; the
--    Concierge function (service role) is what writes threads.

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
