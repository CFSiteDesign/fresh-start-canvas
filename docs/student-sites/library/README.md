# The video library

The Marketing tab's Video library and the Story Studio's film photos come from Mad Monkey's brand films:
Cai's **Brand Films** folder on Drive (`1S22rKNApr67M-p5Q6Hq_PubHNAYcv5OZ`), made by and for Mad Monkey.
The list the portal and the Concierge read is `supabase/functions/_shared/portal/library.ts`.

## What's here

- `public/ambassador/library/clips`: 24 short clips, 9:16, silent (ambassadors add a trending sound in the app).
  Cut by `cut.mjs` from the moments in `clips.json`. A film that isn't portrait is cut to a full-height 9:16
  slice; `"pad": true` keeps the whole frame on a blurred copy instead (for words that run edge to edge).
- `public/ambassador/library/films`: the whole films with their own sound (`films.mjs`).
- Activity shorts (in `clips` too): several films' best moments cut together by what's happening, and Today's short,
  one a day (`shorts/`, see its README).
- `public/ambassador/library/edits`: our own edits, several films cut together with words on screen and an end
  card (`edits.mjs`, words drawn by `overlays.cjs`).
- `public/ambassador/trip`: "How the trip works" on the Marketing tab, one set per uni: `<slug>-story` (ends on Tap the
  link) and `<slug>-bio` (ends on Link in my bio). Words on screen, no sound, no dates (`explainer.mjs`,
  words drawn by `explainer-layers.cjs`, each uni's and trip's details in `explainer.json`).
- `public/stories/film`: 31 stills for the Story Studio and the giveaway stories, from the frames in `stills.json`.

## The films used

| File on Drive | Used as |
| --- | --- |
| Copy of MADMONKEY_ALLIN_9X16_V2.mov | `allin-film` |
| Copy of MADMONKEY_ALLIN_9X16_NOTEXT_V2.mov | `allin-film-clean`, clips |
| Copy of MADMONKEY_ALLIN_VIETNAM_NOTEXT_V3.mov | clips, stills |
| MAD_MONKEY_ALLIN_INDO_v2 (1).mov | `indonesia-film` (4:5), clips, stills |
| MAD MONKEY 9x16 (final).mov | the BRB and countries clips only (the rest is an old Sept to Nov offer) |
| Brand Level Films: HA-GIANG-LOOP, NOISES, MAD MONKEYYYYYY, CHECK IN, MMPLO-002-9_16, SDACH_WELLNESS, BEERTOWER_WASHUP | clips, stills, `check-in-film`, `koh-sdach-film`, `mad-monkey-film` |

## Redoing it

Put the films in `<dir>/src` under the names in `clips.json`, then:

```bash
node cut.mjs <dir> clips.json        # clips + posters + review strips
node films.mjs <dir>                 # full films
node overlays.cjs <dir>/overlays public/stories/logo-white.png
node edits.mjs <dir>                 # edits (needs the clips and overlays)
```

To make a uni's "How the trip works" videos, add it to `explainer.json` and to `TRIP_VIDEOS` in
`supabase/functions/_shared/portal/trip-videos.ts`, then:

```bash
node explainer.mjs <dir> <dir>/src public base cambodia       # once per country: the footage
node explainer-layers.cjs <dir> public/stories/logo-white.png <slug>
node explainer.mjs <dir> <dir>/src public final <slug> story  # and again with bio
```

`base vietnam` is cut from the library clips and Mad Monkey's own photos, so it doesn't need the brand films (pass any
folder as the film dir). A trip with five stops (Vietnam) gets five stop timings in the route; the others have four.

Then copy `<dir>/out/<slug>-*` into `public/ambassador/trip`. A trip's days, route and price are on the video, so if they
change on the desk the portal hides that video until it's remade with the new details in `trip-videos.ts` and `explainer.json`.

Needs ffmpeg (`brew install ffmpeg`) and Playwright with Chrome for the overlays. Encoding: H.264 high,
CRF 23 to 25, max 4 Mb/s, +faststart; every file stays under Cloudflare's 25 MiB limit.

Mark `drinks` on anything with alcohol in shot: US ambassadors don't see those by default.
