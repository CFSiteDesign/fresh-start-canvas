# The video library

The Marketing tab's Video library and the Story Studio's film photos come from Mad Monkey's brand films:
Cai's **Brand Films** folder on Drive (`1S22rKNApr67M-p5Q6Hq_PubHNAYcv5OZ`), made by and for Mad Monkey.
The list the portal and the Concierge read is `supabase/functions/_shared/portal/library.ts`.

## What's here

- `public/ambassador/library/clips`: 24 short clips, 9:16, silent (ambassadors add a trending sound in the app).
  Cut by `cut.mjs` from the moments in `clips.json`. A film that isn't portrait is cut to a full-height 9:16
  slice; `"pad": true` keeps the whole frame on a blurred copy instead (for words that run edge to edge).
- `public/ambassador/library/films`: the whole films with their own sound (`films.mjs`).
- `public/ambassador/library/edits`: our own edits, several films cut together with words on screen and an end
  card (`edits.mjs`, words drawn by `overlays.cjs`).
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

Needs ffmpeg (`brew install ffmpeg`) and Playwright with Chrome for the overlays. Encoding: H.264 high,
CRF 23 to 25, max 4 Mb/s, +faststart; every file stays under Cloudflare's 25 MiB limit.

Mark `drinks` on anything with alcohol in shot: US ambassadors don't see those by default.
