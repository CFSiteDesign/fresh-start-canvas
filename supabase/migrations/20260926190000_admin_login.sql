-- UNI Advisors: password-only admin sign in (26 Sep 2026)
-- /admin asks only for a password, checked by the admin-login function against
-- the ADMIN_PASSWORD secret (set in Lovable, never in git). Every attempt is
-- logged here so repeated guesses get locked out. Service role only.

create table admin_login_attempts (
  id bigserial primary key,
  ip text,
  ok boolean not null,
  at timestamptz not null default now()
);

create index admin_login_attempts_at_idx on admin_login_attempts (at desc);
create index admin_login_attempts_ip_idx on admin_login_attempts (ip, at desc);

alter table admin_login_attempts enable row level security;
grant all on admin_login_attempts to service_role;
grant usage, select on sequence admin_login_attempts_id_seq to service_role;
