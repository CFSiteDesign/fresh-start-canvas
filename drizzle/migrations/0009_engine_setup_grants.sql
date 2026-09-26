grant select, insert, update, delete on public.engine_status to authenticated;
grant select, insert, update, delete on public.engine_requests to authenticated;
grant all on public.engine_status, public.engine_requests, public.engine_pairings to service_role;