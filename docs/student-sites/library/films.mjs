// The whole brand films, ready to post with their own sound: 9:16 for stories and reels, 4:5 for the feed.
// Usage: node films.mjs <brand dir>
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const FF = "/opt/homebrew/bin/ffmpeg";
const dir = process.argv[2];
const out = join(dir, "out", "films");
mkdirSync(out, { recursive: true });

const FILMS = [
  { id: "allin-film", src: "allin-916-text.mov", fit: "scale=1080:1920:flags=lanczos" },
  { id: "allin-film-clean", src: "allin-916-notext.mov", fit: "scale=1080:1920:flags=lanczos" },
  { id: "check-in-film", src: "check-in.mp4", fit: "scale=1080:1920:flags=lanczos" },
  { id: "koh-sdach-film", src: "sdach-wellness.mov", fit: "scale=1080:1920:flags=lanczos" },
  // 1440 x 1080: a full-height 9:16 slice from the middle.
  { id: "mad-monkey-film", src: "madmonkeyyy.mov", fit: "crop=608:1080:416:0,scale=1080:1920:flags=lanczos" },
  // 1500 x 1080 with words in the middle: a 4:5 slice keeps them, for the feed.
  { id: "indonesia-film", src: "allin-indo.mov", fit: "crop=864:1080:318:0,scale=1080:1350:flags=lanczos", poster: 0.62 },
];

for (const f of FILMS) {
  const mp4 = join(out, `${f.id}.mp4`);
  execFileSync(FF, ["-v", "error", "-y", "-i", join(dir, "src", f.src), "-vf", `${f.fit},setsar=1,fps=25,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "3.5M", "-bufsize", "7M", "-profile:v", "high",
    "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", mp4]);
  const dur = Number(execFileSync("/opt/homebrew/bin/ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString());
  execFileSync(FF, ["-v", "error", "-y", "-ss", String(+(dur * (f.poster ?? 0.3)).toFixed(2)), "-i", mp4, "-frames:v", "1",
    "-vf", f.id === "indonesia-film" ? "scale=540:675" : "scale=540:960", "-q:v", "4", join(out, `${f.id}.jpg`)]);
  const mb = (Number(execFileSync("stat", ["-f", "%z", mp4]).toString()) / 1048576).toFixed(1);
  console.log(`${f.id}: ${dur.toFixed(1)}s, ${mb} MB`);
}
