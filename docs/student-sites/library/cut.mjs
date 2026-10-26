// Cuts the brand films into silent 9:16 mini clips with a poster frame each, plus a review strip.
// Usage: node cut.mjs <brand dir> <clips.json> [id ...]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const FF = "/opt/homebrew/bin/ffmpeg";
const FP = "/opt/homebrew/bin/ffprobe";
const [dir, list, ...only] = process.argv.slice(2);
const clips = JSON.parse(readFileSync(list, "utf8")).filter((c) => !only.length || only.includes(c.id));
const out = join(dir, "out", "clips");
const review = join(dir, "review");
mkdirSync(out, { recursive: true });
mkdirSync(review, { recursive: true });

const size = (file) => {
  const s = execFileSync(FP, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file]).toString().trim();
  const [w, h] = s.split("\n")[0].split(",").map(Number);
  return { w, h };
};

/** The 9:16 window: the whole frame when it's already portrait, else a full-height slice centred on x (0 to 1). */
function crop({ w, h }, x = 0.5) {
  if (w / h <= 9 / 16 + 0.01) return `scale=1080:1920:flags=lanczos`;
  const cw = Math.round((h * 9) / 16 / 2) * 2;
  const cx = Math.round(Math.max(0, Math.min(w - cw, (w - cw) * x)));
  return `crop=${cw}:${h}:${cx}:0,scale=1080:1920:flags=lanczos`;
}

for (const c of clips) {
  const src = join(dir, "src", c.src);
  const dur = +(c.to - c.from).toFixed(2);
  // "pad": the whole frame, centred on a blurred copy of itself, for clips whose words run edge to edge.
  const fit = c.pad
    ? `split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:2,eq=brightness=-0.08[bg];[b]scale=1080:-2[fg];[bg][fg]overlay=0:(H-h)/2`
    : crop(size(src), c.x);
  const vf = `${fit},setsar=1,fps=25,format=yuv420p`;
  const mp4 = join(out, `${c.id}.mp4`);
  execFileSync(FF, ["-v", "error", "-y", "-ss", String(c.from), "-t", String(dur), "-i", src, "-an", "-vf", vf,
    "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-maxrate", "4M", "-bufsize", "8M", "-profile:v", "high",
    "-movflags", "+faststart", mp4]);
  // The poster: a frame a third of the way in, where the clip has got going.
  execFileSync(FF, ["-v", "error", "-y", "-ss", String(+(dur * (c.poster ?? 0.35)).toFixed(2)), "-i", mp4, "-frames:v", "1",
    "-vf", "scale=540:960", "-q:v", "4", join(out, `${c.id}.jpg`)]);
  // Four frames side by side, for checking the crop.
  execFileSync(FF, ["-v", "error", "-y", "-i", mp4, "-vf", `fps=${(4 / dur).toFixed(3)},scale=180:320,tile=4x1:padding=2`, "-frames:v", "1",
    join(review, `${c.id}.jpg`)]);
  const kb = Math.round(Number(execFileSync("stat", ["-f", "%z", mp4]).toString()) / 1024);
  console.log(`${c.id}: ${dur}s, ${kb} KB`);
}
if (!existsSync(out)) process.exit(1);
