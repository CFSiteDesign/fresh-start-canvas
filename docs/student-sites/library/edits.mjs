// Our own edits: the best moments of several films cut together, with words on screen and an end card.
// Silent, like the clips: the ambassador adds a trending sound in the app.
// Usage: node edits.mjs <brand dir>
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const FF = "/opt/homebrew/bin/ffmpeg";
const dir = process.argv[2];
const clip = (id) => join(dir, "out", "clips", `${id}.mp4`);
const png = (id) => join(dir, "overlays", `${id}.png`);

const EDITS = [
  {
    id: "edit-win-a-trip",
    cuts: [["sunset-backflip", 1.0, 1.5], ["vietnam-hook", 0.0, 2.0], ["ha-giang-ride", 1.0, 1.5], ["foam-and-lanterns", 0.0, 1.5], ["pool-day", 0.0, 1.0], ["fire-horse-pool", 3.4, 1.1], ["waterfall-lads", 0.5, 1.5]],
    words: [["win-hook", 0, 3.4], ["win-nights", 5.0, 7.0], ["win-term", 7.0, 10.1]],
    end: "win-end",
  },
  {
    id: "edit-uni-trip",
    cuts: [["pov-beach-run", 0.5, 1.5], ["vietnam-hook", 2.5, 2.0], ["indonesia-water", 0.5, 2.0], ["sunrise-run", 0.0, 1.5], ["boat-backflips", 0.0, 1.5], ["sunset-backflip", 3.5, 0.8]],
    words: [["trip-hook", 0, 3.4]],
    end: "trip-end",
  },
  {
    id: "edit-strangers-to-mates",
    cuts: [["waterfall-lads", 0.0, 2.0], ["ha-giang-ride", 3.0, 2.0], ["indonesia-paradise", 0.0, 2.0], ["foam-and-lanterns", 0.0, 1.0], ["sunset-backflip", 3.5, 0.8]],
    words: [["mates-hook1", 0, 2.0], ["mates-hook2", 4.0, 7.8]],
    end: "mates-end",
  },
];

for (const e of EDITS) {
  const args = ["-v", "error", "-y"];
  for (const [id, ss, t] of e.cuts) args.push("-ss", String(ss), "-t", String(t), "-i", clip(id));
  for (const [w] of e.words) args.push("-loop", "1", "-i", png(w));
  args.push("-loop", "1", "-t", "3", "-i", png(e.end));
  const n = e.cuts.length;
  const f = [];
  e.cuts.forEach((_, i) => f.push(`[${i}:v]setpts=PTS-STARTPTS,fps=25,setsar=1,format=yuv420p[s${i}]`));
  f.push(`${e.cuts.map((_, i) => `[s${i}]`).join("")}concat=n=${n}:v=1:a=0[m0]`);
  e.words.forEach(([, a, b], i) => {
    f.push(`[${n + i}:v]format=rgba,fade=in:st=${a}:d=0.2:alpha=1,fade=out:st=${(b - 0.2).toFixed(2)}:d=0.2:alpha=1[w${i}]`);
    f.push(`[m${i}][w${i}]overlay=0:0:shortest=1:enable='between(t,${a},${b})'[m${i + 1}]`);
  });
  const endIn = n + e.words.length;
  f.push(`[${endIn}:v]scale=1080:1920,fps=25,setsar=1,format=yuv420p,fade=in:st=0:d=0.25[end]`);
  f.push(`[m${e.words.length}][end]concat=n=2:v=1:a=0[out]`);
  const mp4 = join(dir, "out", "edits", `${e.id}.mp4`);
  execFileSync("mkdir", ["-p", join(dir, "out", "edits")]);
  execFileSync(FF, [...args, "-filter_complex", f.join(";"), "-map", "[out]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "23",
    "-maxrate", "4M", "-bufsize", "8M", "-profile:v", "high", "-movflags", "+faststart", mp4]);
  execFileSync(FF, ["-v", "error", "-y", "-ss", "0.8", "-i", mp4, "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "4", join(dir, "out", "edits", `${e.id}.jpg`)]);
  const dur = Number(execFileSync("/opt/homebrew/bin/ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString());
  const mb = (Number(execFileSync("stat", ["-f", "%z", mp4]).toString()) / 1048576).toFixed(1);
  console.log(`${e.id}: ${dur.toFixed(1)}s, ${mb} MB`);
}
