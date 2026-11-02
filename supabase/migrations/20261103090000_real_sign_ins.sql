-- The desk's Last active only ever counted Concierge messages, so an ambassador who signed in and used the portal
-- still read "never" (Eva, 3 Nov 2026). The team can now see each ambassador's real last sign-in, which the login
-- system already records, and the portal notes each visit, because people stay signed in for weeks at a time.

alter table advisors add column if not exists last_portal_at timestamptz;

-- At most once every ten minutes per ambassador, however often the portal is opened.
create or replace function touch_portal_visit() returns void
language sql security definer set search_path = public as $$
  update advisors set last_portal_at = now()
  where id = my_advisor_id()
    and (last_portal_at is null or last_portal_at < now() - interval '10 minutes');
$$;
revoke all on function touch_portal_visit() from public, anon;
grant execute on function touch_portal_visit() to authenticated;

-- Team only: anyone else gets no rows.
create or replace function ambassador_sign_ins()
returns table (advisor_id uuid, last_sign_in_at timestamptz, last_portal_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, u.last_sign_in_at, a.last_portal_at
  from advisors a
  left join auth.users u on u.id = a.user_id
  where is_team();
$$;
revoke all on function ambassador_sign_ins() from public, anon;
grant execute on function ambassador_sign_ins() to authenticated;
