// The trip reels on the Marketing tab: a nightlife reel and an adventure reel for each trip, about 15 silent seconds
// (they add a trending sound in the app), one shot per moment with its name on screen, then a lime end card. Same for
// every uni going to the same place: no uni names, dates or weekly prices. Every moment is on the trip's day-by-day plan.
// Footage: the library clips (public/ambassador/library/clips) and the trip's photos, slowly zoomed.
// A creator ambassador (not at a uni, bringing their own mates and followers, like Amber's Crew) gets the same reels
// with the uni words swapped (WORDS below): run it again with --creator.
//
// Usage: node reels.mjs <work dir> <public dir>             # writes public/ambassador/reels/<trip>-<kind>.mp4 and .jpg
//        node reels.mjs <work dir> <public dir> --creator   # writes public/ambassador/reels/<trip>-creator-<kind>.mp4 and .jpg
// Add --only=vietnam (or a comma list) to make just those trips' reels, so a new trip leaves the others alone.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + "/collective-partnerships-desk/node_modules/playwright");
const FF = "/opt/homebrew/bin/ffmpeg";
const FP = "/opt/homebrew/bin/ffprobe";
const args = process.argv.slice(2);
const creator = args.includes("--creator");
const only = args.find((a) => a.startsWith("--only="))?.slice("--only=".length).split(",");
const [dir, pub] = args.filter((a) => !a.startsWith("--"));
if (!dir || !pub) throw new Error("Usage: node reels.mjs <work dir> <public dir> [--creator] [--only=trip,trip]");
// The only words on the reels that say uni, and what a creator's reels say instead (--creator).
const WORDS = creator ? { tag: "trip", bar: "Mad Monkey trips" } : { tag: "uni trip", bar: "Uni trips" };

const CDN = "https://madmonkey-wp.sgp1.cdn.digitaloceanspaces.com";
const ASSETS = "https://madmonkeyhostels.com/all-in-trips/assets";
// The facts on the end card, as in TRIPS (supabase/functions/_shared/portal/trip-videos.ts).
const FACTS = {
  indonesia: { name: "Indonesia", days: 12, price: "£395" },
  cambodia: { name: "Cambodia", days: 14, price: "£365" },
  vietnam: { name: "Vietnam", days: 14, price: "£495" },
};

const clip = (id, from, dur, label) => ({ clip: `ambassador/library/clips/${id}.mp4`, from, dur, label });
// x: where the 9:16 slice sits across a landscape photo, 0 left to 1 right (the middle by default).
const photo = (img, dur, label, x = 0.5) => ({ img, dur, label, x });

const REELS = {
  "indonesia-nightlife": [
    { ...clip("fire-horse-pool", 0.1, 1.4, null), hook: "What the nights look like" },
    clip("indonesia-paradise", 0.1, 0.9, null),
    photo("stories/indonesia-boat.jpg", 1.9, "The boat party"),
    photo(`${ASSETS}/hl-foam-party-Dj1CtWwE.jpg`, 1.9, "Foam party + live DJ"),
    clip("karaoke-night", 0.1, 2.0, "Karaoke night"),
    photo(`${ASSETS}/i7-hl-mexican-DwQ8o51y.jpg`, 1.8, "Family dinners"),
    clip("sunset-backflip", 3.0, 1.3, "Sunset sessions"),
  ],
  "indonesia-adventure": [
    { ...clip("indonesia-paradise", 1.6, 1.6, null), hook: "Not just a party trip" },
    photo(`${ASSETS}/hl-mt-batur-DISzDskn.jpg`, 1.9, "Sunrise volcano hike"),
    photo(`${ASSETS}/hl-snorkeling-Bwm7Bfwr.jpg`, 1.8, "Snorkel with manta rays"),
    clip("sunset-backflip", 1.5, 1.3, "Snorkel the Gilis"),
    photo(`${ASSETS}/hl-nusa-penida-CfIETXkg.jpg`, 1.8, "Island hopping"),
    photo(`${ASSETS}/hl-surf-camp-GxUsBC-o.jpg`, 1.9, "3 days of surf camp"),
    clip("indonesia-water", 3.2, 0.9, null),
  ],
  "cambodia-nightlife": [
    { ...photo(`${CDN}/tours/PJDUEJ/1788355593509-2.jpg`, 2.2, null), hook: "What the nights look like" },
    photo("stories/cambodia-pubcrawl.jpg", 1.9, "The Siem Reap pub crawl"),
    photo("stories/film/boat-day.jpg", 1.8, "Koh Rong boat party"),
    photo(`${CDN}/tours/P8AZJ0/1785981805804-3.JPEG`, 1.9, "Nestival: jungle rave till sunrise"),
    photo(`${ASSETS}/kh-hl-fireshow-Luw36gVt.jpg`, 1.8, "Beach fireshows"),
    photo("stories/film/cheers.jpg", 1.8, "BBQ + pool party"),
  ],
  "cambodia-adventure": [
    { ...clip("pov-beach-run", 0.2, 2.2, null), hook: "Not just a party trip" },
    photo(`${ASSETS}/kh-hl-angkor-DCgzjoKR.jpg`, 2.0, "Angkor Wat at sunrise"),
    photo(`${ASSETS}/kh-hl-floating-B0OfZikr.jpg`, 1.8, "Floating village"),
    clip("sunrise-run", 0.1, 1.6, "Wellness challenge"),
    photo("stories/film/koh-sdach-pier.jpg", 1.8, "E-bike loop at sunset"),
    photo(`${ASSETS}/preview-kh-hero-Dpe96RL9.jpg`, 1.9, "Your own private beach"),
  ],
  // Vietnam: the library's Vietnam and Ha Giang film clips, and Mad Monkey's own photos (destinations/11 is Mad Monkey
  // Hoi An, destinations/14 Mad Monkey Hanoi; tours/PZAZFL the Ha Giang Loop, PWNXMY the Hoi An bike tour, PFTSF6 the basket boats).
  // The foam is Mad Monkey Hoi An's pool party; the river at sunset is Hoi An's, with its long bridge.
  "vietnam-nightlife": [
    { ...photo(`${CDN}/destinations/11/1788858294413-1.jpg`, 2.2, null, 0.42), hook: "What the nights look like" },
    clip("vietnam-hook", 4.48, 0.5, null),
    photo(`${CDN}/destinations/14/1790053579378-1.png`, 1.9, "The Hanoi pub crawl", 0.55),
    clip("ha-giang-dinner", 1.4, 1.9, "Homestay dinner + drinks"),
    clip("foam-and-lanterns", 0.1, 1.9, "Sunset pool party"),
    clip("vietnam-boat-sunset", 2.4, 1.9, "Sunset river cruise"),
  ],
  "vietnam-adventure": [
    { ...clip("vietnam-hook", 0.04, 1.8, null), hook: "Not just a party trip" },
    clip("ha-giang-ride", 1.28, 1.7, "4 days on the Ha Giang Loop"),
    photo(`${ASSETS}/vn-hl-ma-pi-leng-C36iXTeT.jpg`, 1.8, "The Ma Pi Leng Pass", 0.72),
    photo(`${CDN}/tours/PZAZFL/1794036385602-9.jpeg`, 1.7, "Secret waterfalls", 0.45),
    photo(`${ASSETS}/vn-hl-ninh-binh-CtKX7S5H.jpg`, 1.7, "Ninh Binh by sampan boat"),
    photo(`${CDN}/tours/PWNXMY/1788754509627-2.jpg`, 1.7, "Cycling round Hoi An", 0.42),
    photo(`${CDN}/tours/PFTSF6/1765872741426-2.jpg`, 1.8, "Basket boats + a cooking class", 0.6),
  ],
};
const END = 3;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const secs = (f) => Number(execFileSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
const hq = ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-pix_fmt", "yuv420p", "-r", "25"];

mkdirSync(join(dir, "img"), { recursive: true });
const fetched = new Map();
async function local(src) {
  if (!src.startsWith("http")) return join(pub, src);
  if (!fetched.has(src)) {
    const f = join(dir, "img", `${fetched.size}.jpg`);
    const r = await fetch(src);
    if (!r.ok) throw new Error(`${src}: ${r.status}`);
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    fetched.set(src, f);
  }
  return fetched.get(src);
}

// The words, drawn once as see-through PNGs at 1080x1920.
const css = `
* { box-sizing: border-box; margin: 0 } body { width: 540px; height: 960px; position: relative; overflow: hidden; background: transparent; font-family: Montserrat, Arial, sans-serif }
.d { font-weight: 900; text-transform: uppercase; letter-spacing: -.02em; line-height: .92 }
.mark { background: linear-gradient(transparent .15em, #ccff01 .15em 1.1em, transparent 1.1em); color: #0a0a0a; padding: 0 .12em; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,.45), rgba(10,10,10,0) 22%, rgba(10,10,10,0) 55%, rgba(10,10,10,.75)) }
.top { position: absolute; top: 34px; left: 28px; right: 28px; display: flex; justify-content: space-between; align-items: center }
.top img { width: 104px } .top span { color: #f5efe2; font-weight: 800; font-size: 13px; letter-spacing: .1em; opacity: .85 }
.tag { position: absolute; left: 28px; bottom: 236px; background: #ccff01; color: #0a0a0a; font-weight: 800; font-size: 13px; letter-spacing: .14em; text-transform: uppercase; padding: 6px 9px }
.label { position: absolute; left: 28px; right: 28px; bottom: 120px; color: #f5efe2; font-size: 50px }
.hook { position: absolute; left: 28px; right: 28px; top: 50%; transform: translateY(-50%); color: #f5efe2; font-size: 76px }
.end { position: absolute; inset: 0; background: #ccff01; color: #0a0a0a }
.end .in { position: absolute; left: 36px; right: 36px; top: 210px }
.end .big { font-size: 92px }
.end .trip { margin-top: 26px; font-weight: 800; font-size: 21px; text-transform: uppercase }
.end .link { margin-top: 30px; display: inline-block; background: #0a0a0a; color: #ccff01; font-weight: 900; font-size: 24px; padding: 15px 19px; text-transform: uppercase }
.end .small { margin-top: 16px; font-weight: 600; font-size: 16px }
.end .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 120px; background: #0a0a0a; display: flex; align-items: center; justify-content: space-between; padding: 0 36px }
.end .bar img { width: 120px } .end .bar span { color: #f5efe2; font-weight: 800; font-size: 13px; letter-spacing: .16em; text-transform: uppercase }
`;
const page = (body) =>
  `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;800;900&display=swap"><style>${css}</style></head><body>${body}</body></html>`;
const logo = join(pub, "stories/logo-white.png");
const chrome = (trip) => `<div class="shade"></div><div class="top"><img src="file://${logo}"><span>#ad</span></div>`;

async function layers(browser, key, shots) {
  const trip = FACTS[key.split("-")[0]];
  const p = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const out = [];
  const draw = async (name, body) => {
    const f = join(dir, "layers", key, `${name}.png`);
    mkdirSync(join(dir, "layers", key), { recursive: true });
    writeFileSync(join(dir, "layers", key, `${name}.html`), page(body));
    await p.goto(`file://${join(dir, "layers", key, `${name}.html`)}`, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: f, omitBackground: true });
    return f;
  };
  for (const [i, s] of shots.entries()) {
    const words = s.hook
      ? `<div class="d hook">${esc(s.hook).replace(/(party|nights)/i, '<span class="mark">$1</span>')}</div><div class="tag" style="bottom:120px">${esc(trip.name)} ${WORDS.tag}</div>`
      : s.label
        ? `<div class="tag">${esc(trip.name)} ${WORDS.tag}</div><div class="d label"><span class="mark">${esc(s.label)}</span></div>`
        : "";
    out.push(await draw(String(i), chrome(trip) + words));
  }
  out.push(
    await draw(
      "end",
      `<div class="end"><div class="in"><div class="d big">£50 holds your spot</div><div class="trip">${esc(trip.name)} · ${trip.days} days · ${trip.price} all in</div><div class="link">Link in my bio →</div><p class="small">Pay the rest weekly. Flights not included.</p></div><div class="bar"><img src="file://${logo}"><span>${WORDS.bar} · #ad</span></div></div>`,
    ),
  );
  await p.close();
  return out;
}

async function shot(s, layer, out) {
  const fr = Math.round(s.dur * 25);
  const words = `[1:v]format=rgba,fade=in:st=0.12:d=0.18:alpha=1[w];[v][w]overlay=0:0:shortest=1,format=yuv420p[o]`;
  if (s.img) {
    const vf = `scale=-2:5760:flags=lanczos,crop=3240:5760:(iw-3240)*${s.x ?? 0.5}:0,zoompan=z='1+0.07*on/${fr}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=${fr}:s=1080x1920:fps=25,scale=in_range=pc:out_range=tv,setsar=1`;
    execFileSync(FF, ["-v", "error", "-y", "-i", await local(s.img), "-loop", "1", "-framerate", "25", "-i", layer, "-filter_complex", `[0:v]${vf}[v];${words}`, "-map", "[o]", "-frames:v", String(fr), "-color_range", "tv", ...hq, out]);
  } else {
    execFileSync(FF, ["-v", "error", "-y", "-ss", String(s.from), "-t", String(s.dur + 0.2), "-i", join(pub, s.clip), "-loop", "1", "-framerate", "25", "-i", layer, "-filter_complex", `[0:v]scale=1080:1920,setpts=PTS-STARTPTS,fps=25,tpad=stop_mode=clone:stop_duration=1,setsar=1[v];${words}`, "-map", "[o]", "-frames:v", String(fr), ...hq, out]);
  }
}

const browser = await chromium.launch({ channel: "chrome" });
mkdirSync(join(pub, "ambassador", "reels"), { recursive: true });
for (const [reel, shots] of Object.entries(REELS)) {
  if (only && !only.includes(reel.split("-")[0])) continue;
  const key = creator ? reel.replace("-", "-creator-") : reel; // cambodia-nightlife → cambodia-creator-nightlife
  const L = await layers(browser, key, shots);
  mkdirSync(join(dir, "shots", key), { recursive: true });
  const list = [];
  for (const [i, s] of shots.entries()) {
    const f = join(dir, "shots", key, `${String(i).padStart(2, "0")}.mp4`);
    await shot(s, L[i], f);
    list.push(`file '${f}'`);
  }
  const end = join(dir, "shots", key, "99.mp4");
  execFileSync(FF, ["-v", "error", "-y", "-loop", "1", "-framerate", "25", "-i", L.at(-1), "-vf", "scale=1080:1920,format=yuv420p,fade=in:st=0:d=0.2", "-frames:v", String(END * 25), ...hq, end]);
  list.push(`file '${end}'`);
  writeFileSync(join(dir, "shots", `${key}.txt`), list.join("\n"));
  const mp4 = join(pub, "ambassador", "reels", `${key}.mp4`);
  execFileSync(FF, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "shots", `${key}.txt`), "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "23",
    "-maxrate", "4M", "-bufsize", "8M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", "25", "-movflags", "+faststart", mp4]);
  execFileSync(FF, ["-v", "error", "-y", "-ss", "0.9", "-i", mp4, "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "4", mp4.replace(/\.mp4$/, ".jpg")]);
  console.log(key, `${secs(mp4).toFixed(1)}s`, `${(statSync(mp4).size / 1048576).toFixed(1)} MB`);
}
await browser.close();
