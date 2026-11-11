-- Stacey (NTU) was added as an ambassador twice on 11 Nov 2026. Her real record is STACEYTRENT, which has her login.
-- The duplicate, STACEYNTU, is removed at Ewan's request. Only while it still has no login and nothing of its own
-- (no Concierge chats, leads or bookings), so the real record is never touched.
delete from advisors a
where a.creator_code = 'STACEYNTU'
  and a.user_id is null
  and not exists (select 1 from concierge_threads t where t.advisor_id = a.id)
  and not exists (select 1 from leads l where l.advisor_id = a.id)
  and not exists (select 1 from universities u where u.trip_ambassador_id = a.id);
