-- Launch week doubles every entry, not just mates (Ewan, 1 Nov 2026). The entries made on launch day before the new
-- code went live get topped up, so nobody loses out by entering early. Safe to run twice: only rows still at the
-- normal value change. Mates were already worth 10 this week.

update entries set count = 2
  where source in ('entered', 'follow') and count = 1
    and created_at >= '2026-11-01 00:00:00+00' and created_at < '2026-11-08 00:00:00+00';

update entries set count = 6
  where source = 'story' and count = 3
    and created_at >= '2026-11-01 00:00:00+00' and created_at < '2026-11-08 00:00:00+00';
