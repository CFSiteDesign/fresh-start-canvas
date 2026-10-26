# Launch week PDF, for ambassadors

`../Mad-Monkey-Launch-Week.pdf`, three A4 pages: the cover, their week (one job a day, Thursday 29 October to
Saturday 7 November 2026), and what they get (the bonus ladder, the race to 20, the perks). The jobs follow the portal's
plan in `supabase/functions/_shared/portal/launch.ts`; the bonuses are Ewan and Callum's (26 Oct 2026).

To remake it after a change, edit `launch.html`, then from this folder:
`node print.cjs "$PWD/launch.html" "$PWD/../Mad-Monkey-Launch-Week.pdf"` (Playwright and Chrome; it reports any page that runs over).

Photos in `img/` are Mad Monkey's own (the Trip Builder gallery), plus a still from the announcement video, the A4 poster
and the Exeter giveaway page on a phone.
