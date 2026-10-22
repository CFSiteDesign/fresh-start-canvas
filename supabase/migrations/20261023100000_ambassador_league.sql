-- The ambassador league: every ambassador can see how they and the others are doing.
-- Only first names, the uni, and counts leave here. No surnames, contacts or entrant details.
-- Score = sign-ups this month + 10 for every trip deposit paid at their uni (one ambassador per uni).
-- `me` lets the team view the league as one ambassador; anyone else is always themselves.

create or replace function ambassador_league(me uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := greatest(date_trunc('month', now() at time zone 'Europe/London') at time zone 'Europe/London', timestamptz '2026-11-01 00:00:00+00');
  mine uuid;
begin
  if not (is_team() or my_advisor_id() is not null) then
    raise exception 'Ambassadors and the team only.' using errcode = '42501';
  end if;
  mine := case when is_team() and me is not null then me else my_advisor_id() end;

  return coalesce((
    select jsonb_agg(to_jsonb(r) order by r.score desc, r.deposits desc, r.name)
    from (
      select
        split_part(a.name, ' ', 1) as name,
        coalesce(u.short_name, u.name, '') as uni,
        (a.id = mine) as mine,
        coalesce(s.signups_month, 0) as signups_month,
        coalesce(s.signups_total, 0) as signups_total,
        coalesce(s.mates, 0) as mates,
        coalesce(b.deposits, 0) as deposits,
        coalesce(s.signups_month, 0) + 10 * coalesce(b.deposits, 0) as score
      from advisors a
      left join universities u on u.id = a.university_id
      left join lateral (
        select
          count(*) filter (where e.entered_at >= since) as signups_month,
          count(*) as signups_total,
          count(*) filter (where e.referred_by is not null) as mates
        from entrants e
        where e.university_id = a.university_id and e.entered_at is not null
      ) s on true
      left join lateral (
        select count(*) as deposits
        from trip_bookings t
        where t.university_id = a.university_id and t.deposit_paid_at is not null and t.status = 'active'
      ) b on true
      where a.status in ('onboarding', 'active')
        and a.university_id is not null
        and a.name !~* '\(test\)'
    ) r
  ), '[]'::jsonb);
end $$;

revoke execute on function ambassador_league(uuid) from public, anon;
grant execute on function ambassador_league(uuid) to authenticated;
