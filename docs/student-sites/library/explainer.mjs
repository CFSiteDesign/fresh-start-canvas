// "How the trip works" on the Marketing tab: what the trip is and how booking works, in 24 silent seconds with words
// on screen. One footage track per country (base), then each uni's words on top (explainer-layers.cjs draws them).
// Usage: node explainer.mjs <work dir> <brand film dir> <public dir> base cambodia|indonesia|vietnam
//        node explainer.mjs <work dir> <brand film dir> <public dir> final <uni slug> story|bio
// Vietnam's footage is all from the library clips and Mad Monkey's photos, so it doesn't need the brand films.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FF = "/opt/homebrew/bin/ffmpeg";
const FP = "/opt/homebrew/bin/ffprobe";
const [dir, films, pub, cmd, a, b, ...rest] = process.argv.slice(2);
const A = "allin-916-notext.mov"; // 9:16, no words
const I = "allin-indo.mov"; // landscape, words on some shots: only the clean ones are used
const M = "madmonkeyyy.mov"; // landscape
const S = "sdach-wellness.mov"; // 9:16
const B = "beertower.mov"; // 9:16

const film = (src, from, to, dur, x = 0.5) => ({ src, from, to, dur, x });
// A library clip (public/ambassador/library/clips/<id>.mp4), cut the same way as a film.
const clip = (id, from, to, dur, x = 0.5) => ({ src: id, lib: true, from, to, dur, x });
// x: where the 9:16 slice sits across the photo, 0 left to 1 right. A photo can be a public path or a web address.
const photo = (img, dur, zoom = 0.08, x = 0.5) => ({ img, dur, zoom, x });
const CDN = "https://madmonkey-wp.sgp1.cdn.digitaloceanspaces.com";
const ASSETS = "https://madmonkeyhostels.com/all-in-trips/assets";

const BASES = {
  cambodia: [
    // The hook: 3s. A real Koh Rong photo, then running into the sea on "You coming?"
    photo("stories/cambodia-kohrong.jpg", 1.4, 0.05),
    film(B, 0.8, 1.5, 0.7),
    film(B, 2.05, 2.95, 0.9),
    // The trip: 3s
    film(S, 0.96, 1.96, 3.0),
    // The route: 6s
    film(S, 0.0, 0.96, 6.0),
    // What's in: 4s
    photo("stories/volleyball.jpg", 4.0),
    // How it works: 5s
    photo("stories/film/sunset-water.jpg", 5.0),
  ],
  indonesia: [
    // The hook: 3s
    film(A, 17.56, 17.88, 0.8),
    film(A, 17.24, 17.56, 0.8),
    film(A, 20.04, 20.52, 0.6),
    film(I, 32.08, 32.52, 0.8),
    // The trip: 3s
    film(M, 13.88, 14.4, 1.04),
    film(M, 14.4, 14.88, 0.96),
    film(M, 14.88, 15.36, 1.0),
    // The route: 6s, a shot for each stop as its name appears
    film(I, 35.76, 36.32, 1.5),
    film(A, 17.88, 18.28, 0.7),
    film(A, 18.28, 18.72, 0.7),
    film(A, 2.32, 2.56, 1.4),
    film(M, 13.36, 13.88, 1.7),
    // What's in: 4s
    film(M, 9.6, 10.92, 2.0),
    film(M, 11.4, 11.92, 1.0),
    film(M, 12.36, 12.84, 1.0),
    // How it works: 5s
    film(M, 15.36, 16.16, 5.0),
  ],
  vietnam: [
    // The hook: 3s. The river dive from the Vietnam film, then the Ha Giang crew waving behind the flag on "You coming?"
    clip("vietnam-hook", 0.0, 2.44, 1.6),
    clip("ha-giang-crew", 0.0, 1.44, 1.4),
    // The trip: 3s. Riding the Loop: the crew on the bikes, the Mad Monkey helmets, the road from above
    clip("ha-giang-ride", 1.24, 2.12, 1.0),
    clip("ha-giang-ride", 2.12, 3.04, 1.0),
    clip("crew-on-the-water", 0.56, 1.08, 1.0),
    // The route: 6s, a shot for each stop as its name appears (STOPS below)
    photo(`${ASSETS}/vn-hl-train-street-DDOXuq_k.jpg`, 1.2),
    photo(`${CDN}/tours/PLL5BE/1793866192358-1.jpg`, 1.16),
    clip("vietnam-hook", 2.48, 3.44, 1.16),
    photo(`${ASSETS}/vn-hl-ninh-binh-CtKX7S5H.jpg`, 1.16),
    photo(`${CDN}/tours/PFVH6M/rz-c9d9ed419d9aa750.jpg`, 1.32),
    // What's in: 4s. The long-table dinner on the Loop, then a packed night at Mad Monkey Hoi An (dark, so the words read)
    clip("ha-giang-dinner", 1.3, 3.8, 2.0),
    photo(`${CDN}/destinations/11/1788858294413-1.jpg`, 2.0, 0.06, 0.42),
    // How it works: 5s. A rider on the Loop
    photo(`${CDN}/tours/PZAZFL/1794036383591-3.jpeg`, 5.0, 0.06),
  ],
};
// When each stop's name comes up in the route (6 to 12s): Cambodia and Indonesia have four, Vietnam five.
const STOPS = { 4: [6.05, 7.5, 8.9, 10.3], 5: [6.05, 7.2, 8.36, 9.52, 10.68] };
// "You coming?" lands on the cut in each hook.
const COMING = { cambodia: 1.4, indonesia: 1.6, vietnam: 1.6 };

const DATA = JSON.parse(readFileSync(new URL("./explainer.json", import.meta.url), "utf8"));
const UNIS = DATA.unis;
const probe = (f) => JSON.parse(execFileSync(FP, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", f]).toString()).streams[0];
const secs = (f) => Number(execFileSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
const hq = ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-pix_fmt", "yuv420p", "-r", "25"];

// A photo from the web, downloaded once into the work dir.
function remote(url) {
  const f = join(dir, "img", url.split("/").pop());
  if (!existsSync(f)) {
    mkdirSync(join(dir, "img"), { recursive: true });
    execFileSync("curl", ["-sfL", "-o", f, url]);
  }
  return f;
}

function shot(s, out) {
  const fr = Math.round(s.dur * 25);
  if (s.img) {
    const f = s.img.startsWith("http") ? remote(s.img) : join(pub, s.img);
    const vf = `scale=-2:5760:flags=lanczos,crop=3240:5760:(iw-3240)*${s.x}:0,zoompan=z='1+${s.zoom}*on/${fr}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=${fr}:s=1080x1920:fps=25`;
    execFileSync(FF, ["-v", "error", "-y", "-i", f, "-vf", `${vf},scale=in_range=pc:out_range=tv,setsar=1,format=yuv420p`, "-frames:v", String(fr), "-color_range", "tv", ...hq, out]);
    return;
  }
  const f = s.lib ? join(pub, "ambassador", "library", "clips", `${s.src}.mp4`) : join(films, s.src);
  const { width, height } = probe(f);
  // Stay inside the shot: a frame in from each cut.
  const from = s.from + 0.04;
  const len = s.to - s.from - 0.08;
  const fit = height > width ? "scale=1080:1920:flags=lanczos" : `crop=ih*9/16:ih:(iw-ih*9/16)*${s.x}:0,scale=1080:1920:flags=lanczos,unsharp=5:5:0.4`;
  // minterpolate drops the tail of a shot, so stretch a little past the slot, then cut to it exactly.
  const speed = (s.dur + 0.12) / Math.max(len - 0.04, 0.04);
  const slow = speed > 1.03;
  const vf = slow ? `${fit},setpts=${speed.toFixed(3)}*(PTS-STARTPTS),minterpolate=fps=25:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none` : `${fit},setpts=PTS-STARTPTS`;
  execFileSync(FF, ["-v", "error", "-y", "-ss", String(from), "-t", String(len), "-i", f, "-vf", `${vf},tpad=stop_mode=clone:stop_duration=1,fps=25,setsar=1,format=yuv420p`, "-frames:v", String(fr), ...hq, out]);
}

function base(key, only) {
  const shots = BASES[key];
  mkdirSync(join(dir, "bases", key), { recursive: true });
  const list = shots.map((s, i) => {
    const out = join(dir, "bases", key, `${String(i).padStart(2, "0")}.mp4`);
    if (!only || only.includes(i)) shot(s, out);
    console.log(key, i, s.src ?? s.img, secs(out).toFixed(2));
    return `file '${out}'`;
  });
  const txt = join(dir, "bases", `${key}.txt`);
  writeFileSync(txt, list.join("\n"));
  const out = join(dir, "bases", `${key}.mp4`);
  execFileSync(FF, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", txt, "-c", "copy", out]);
  console.log(key, "base", secs(out).toFixed(2));
}

function final(key, cta) {
  const u = UNIS[key];
  const L = join(dir, "layers", key);
  const coming = COMING[u.trip];
  const n = DATA.trips[u.trip].stops.length;
  const at = STOPS[n];
  if (!at) throw new Error(`No stop timings for ${n} stops`);
  // name, from, to, fade in, slide up
  const T = [
    ["shade", 0, 21, 0, false], ["scrim", 6, 12, 0.2, false], ["ad", 0, 21, 0, false],
    ["hook", 0, 3, 0, false], ["coming", coming, 3, 0.12, true],
    ["l1", 3, 6, 0.12, true], ["l2", 3.6, 6, 0.12, true], ["l3", 4.2, 6, 0.12, true],
    ...at.map((from, i) => [`s${i + 1}`, from, 12, 0.14, true]),
    ["b1", 12, 16, 0.12, true], ["b2", 12.5, 16, 0.12, true], ["b3", 13, 16, 0.12, true], ["b4", 13.5, 16, 0.12, true], ["fine", 12, 16, 0.12, false],
    ["head", 16, 21, 0.12, true], ["st1", 16.5, 21, 0.12, true], ["st2", 17.4, 21, 0.12, true], ["st3", 18.3, 21, 0.12, true], ["free", 19.4, 21, 0.12, true],
    [`end-${cta}`, 21, 24, 0.2, false],
  ];
  const args = ["-v", "error", "-y", "-i", join(dir, "bases", `${u.trip}.mp4`)];
  for (const [n] of T) args.push("-loop", "1", "-framerate", "25", "-t", "24", "-i", join(L, `${n}.png`));
  const f = ["[0:v]tpad=stop_mode=clone:stop_duration=3[m0]"];
  T.forEach(([, from, to, fade, slide], i) => {
    const y = slide ? `'if(lt(t-${from},0.16),(1-(t-${from})/0.16)*24,0)'` : "0";
    const fx = fade ? `,fade=in:st=${from}:d=${fade}:alpha=1` : "";
    f.push(`[${i + 1}:v]format=rgba${fx}[w${i}]`);
    f.push(`[m${i}][w${i}]overlay=0:${y}:shortest=1:enable='between(t,${from},${to - 0.001})'[m${i + 1}]`);
  });
  mkdirSync(join(dir, "out"), { recursive: true });
  const mp4 = join(dir, "out", `${key}-${cta}.mp4`);
  execFileSync(FF, [...args, "-filter_complex", f.join(";"), "-map", `[m${T.length}]`, "-t", "24", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "24",
    "-maxrate", "4M", "-bufsize", "8M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", "25", "-movflags", "+faststart", mp4]);
  execFileSync(FF, ["-v", "error", "-y", "-ss", "2.2", "-i", mp4, "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "4", join(dir, "out", `${key}-${cta}.jpg`)]);
  const mb = (Number(execFileSync("stat", ["-f", "%z", mp4]).toString()) / 1048576).toFixed(1);
  console.log(`${key} ${cta}: ${secs(mp4).toFixed(1)}s, ${mb} MB`);
}

if (cmd === "base") base(a, b ? [b, ...rest].map(Number) : undefined);
if (cmd === "final") final(a, b);
