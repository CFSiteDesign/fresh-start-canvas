alter table public.universities add column if not exists giveaway_opened_at timestamptz;
update public.universities set giveaway_opened_at = '2026-11-01T00:00:00Z'
where giveaway_live and giveaway_opened_at is null and slug in ('exeter', 'liverpool', 'loughborough', 'queens');
update public.universities set giveaway_opened_at = now()
where giveaway_live and giveaway_opened_at is null;

alter table entrants add column if not exists trip_emails_sent smallint not null default 0;
alter table entrants add column if not exists trip_emailed_at timestamptz;
alter table entrants add column if not exists trip_emails_off boolean not null default false;
create index if not exists entrants_trip_emails_due on entrants (trip_emailed_at, pack_emailed_at) where trip_emails_off = false and trip_emails_sent < 4;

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

alter table entrants add column if not exists trip_viewed_at timestamptz;
alter table trip_bookings add column if not exists nudged_at timestamptz;
alter table trip_bookings add column if not exists crew_emailed_at timestamptz;
drop index if exists entrants_trip_emails_due;
create index if not exists entrants_trip_emails_due on entrants (trip_emailed_at, pack_emailed_at) where trip_emails_off = false and trip_emails_sent < 5;
insert into settings (key, value) values ('trip_emails_live', 'false'::jsonb) on conflict (key) do nothing;