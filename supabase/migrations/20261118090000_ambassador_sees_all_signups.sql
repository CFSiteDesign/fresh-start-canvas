-- The ambassador portal's Crew page (18 Nov 2026) lets an ambassador say hi to every sign-up by name, so they need
-- the whole list, not the newest 50: Liverpool had 245. Same function as 20261101090000_ambassador_sees_instagram,
-- with the list raised to the newest 500. Still first names and Instagram handles only: WhatsApp numbers, emails and
-- surnames never leave here. The team can ask for any uni.

create or replace function ambassador_giveaway(uni uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  week_ago timestamptz := now() - interval '7 days';
begin
  if not (is_team() or uni = my_university_id()) then
    raise exception 'Not your uni.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total', (select count(*) from entrants where university_id = uni and entered_at is not null),
    'week', (select count(*) from entrants where university_id = uni and entered_at >= week_ago),
    'mates', (select count(*) from referrals r join entrants e on e.id = r.referee_id
              where r.kind = 'giveaway' and r.status = 'confirmed' and e.university_id = uni),
    'booked', (select count(*) from trip_bookings
               where university_id = uni and deposit_paid_at is not null and status = 'active'),
    'sources', coalesce((
      select jsonb_agg(jsonb_build_object('source', source, 'n', n) order by n desc)
      from (select source, count(*) as n from entrants
            where university_id = uni and entered_at is not null group by source) s), '[]'::jsonb),
    'leaders', coalesce((
      select jsonb_agg(jsonb_build_object('name', first_name, 'mates', n) order by n desc)
      from (select e.first_name, count(*) as n
            from referrals r join entrants e on e.id = r.referrer_id
            where r.kind = 'giveaway' and r.status = 'confirmed' and e.university_id = uni
            group by e.id, e.first_name order by n desc limit 10) l), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('name', first_name, 'instagram', instagram_handle, 'at', entered_at, 'source', source, 'booked', booked) order by entered_at desc)
      from (select e.first_name, e.instagram_handle, e.entered_at, e.source,
                   exists (select 1 from trip_bookings b where b.entrant_id = e.id
                           and b.deposit_paid_at is not null and b.status = 'active') as booked
            from entrants e
            where e.university_id = uni and e.entered_at is not null
            order by e.entered_at desc limit 500) r), '[]'::jsonb)
  );
end $$;

revoke execute on function ambassador_giveaway(uuid) from public, anon;
grant execute on function ambassador_giveaway(uuid) to authenticated;
