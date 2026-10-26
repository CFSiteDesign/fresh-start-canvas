# The announcement video

Owen's video for Mad Monkey (`MAD_MONKEY_ALLIN_INDO_v2.mov`, on Cai's Drive). Mad Monkey paid for it and owns it
(Cai, 26 Oct 2026), so ambassadors post it freely. The portal's Marketing tab serves three cuts from
`public/ambassador/videos/`:

| File | Shape | What it is |
| --- | --- | --- |
| `mad-monkey-ambassador-story.mp4` | 1080 × 1920 | "Officially a Mad Monkey ambassador" above the video: stories, Reels, TikTok |
| `mad-monkey-ambassador-post.mp4` | 1080 × 1350 | The same for a 4:5 feed post |
| `mad-monkey-trip-video.mp4` | 1080 × 778 | The video on its own, no words |

To remake them (new words, a new video):

1. Make `story.html` and `post.html` from `frame.html` by setting the body's class to `story` or `post`.
2. Render them to PNG with `render.cjs` (Playwright and Chrome: `node render.cjs <folder with the html>`).
3. Put the source video at `src/owen-allin-indo.mov` and the PNGs in `frames/`, then `bash encode.sh <that folder>`
   (needs ffmpeg). H.264 at about 3 Mbit/s keeps each file under 20 MB, which phones download quickly and the
   host accepts.
