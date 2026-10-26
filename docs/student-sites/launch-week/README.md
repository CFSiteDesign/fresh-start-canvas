# Launch week PDF

`../Mad-Monkey-Launch-Week.pdf`: the giveaway's launch week (Thursday 29 October to Saturday 7 November 2026), day by day,
for Ewan. The days, the words and the group messages come from the portal's own plan
(`supabase/functions/_shared/portal/launch.ts`), filled in for Exeter as the example, so the PDF matches the portal.

To remake it after the plan changes, from this folder:

1. `deno run --no-lock data.ts > days.json`
2. `python3 build.py` (writes `launch-week.html`)
3. `node print.cjs "$PWD/launch-week.html" "$PWD/../Mad-Monkey-Launch-Week.pdf"` (Playwright and Chrome; it reports any page that runs over)

The pictures in `img/` are stills from the announcement videos, the A4 poster, the Exeter giveaway page on a phone, and two
portal screenshots.
