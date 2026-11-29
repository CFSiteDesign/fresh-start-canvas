// The launch week look, drawn in the browser (Ewan, 20 Nov 2026: "make the content on this page for the ambassadors
// next level"). The same design as the stories he loved ("those double entries ... absolutely slap") and the Bring
// everyone set (docs/student-sites/library/bring-everyone.py): sunburst rays, the photo band with its slanted foot, the
// logo badge, a starburst, the tilted tape, two big tilted lines with a hard shadow, a pill, bone rows, and the call to
// action above the gap left for the link sticker. Drawn here rather than made ahead, so every story carries the
// ambassador's own trip, today's price and today's spots, and their own photo can go in it.

import { BRAND, ensureFonts, loadImage } from "@/lib/story-art";

export const SLAP_W = 1080;
export const SLAP_H = 1920;
const BAND_TOP = 96;
const BAND_H = 619;
const LOGO = "/stories/logo-white.png";

export type SlapTheme = "purple" | "teal" | "orange" | "magenta" | "gold" | "xmas";

/** The five looks from the launch week set: the rays and shadow colour, and the colour for the tape, burst and words. */
const THEMES: Record<
  SlapTheme,
  { ray: string; shadow: string; accent: string; tape: string; burst: string; cta: string }
> = {
  purple: {
    ray: "#1d0a2e",
    shadow: "#7a00b8",
    accent: BRAND.lime,
    tape: BRAND.pink,
    burst: BRAND.lime,
    cta: BRAND.lime,
  },
  teal: {
    ray: "#00302e",
    shadow: "#00807a",
    accent: BRAND.cyan,
    tape: BRAND.cyan,
    burst: BRAND.pink,
    cta: BRAND.cyan,
  },
  orange: {
    ray: "#3a1500",
    shadow: "#b84700",
    accent: BRAND.orange,
    tape: BRAND.orange,
    burst: BRAND.orange,
    cta: BRAND.orange,
  },
  magenta: {
    ray: "#3a0026",
    shadow: "#a3006d",
    accent: BRAND.pink,
    tape: BRAND.yellow,
    burst: BRAND.yellow,
    cta: BRAND.yellow,
  },
  gold: {
    ray: "#2e2400",
    shadow: "#a37a00",
    accent: BRAND.yellow,
    tape: BRAND.yellow,
    burst: BRAND.yellow,
    cta: BRAND.yellow,
  },
  // Christmas (Ewan, 30 Nov 2026): pine rays, a red shadow, gold words.
  xmas: {
    ray: "#04240f",
    shadow: "#c8102e",
    accent: BRAND.yellow,
    tape: BRAND.lime,
    burst: BRAND.yellow,
    cta: BRAND.yellow,
  },
};

export type SlapSpec = {
  theme: SlapTheme;
  /** The photo for the band at the top: a path on this site, or an object URL for their own photo. */
  photo: string;
  /** Where the crop sits: 0 keeps the top of the photo, 1 the bottom. */
  focus?: number;
  /** The tape's parts, with a star between each. */
  tape: string[];
  /** The starburst's words, a line each ("DAY\n8"), and the most size they get. */
  burst: string;
  burstSize?: number;
  /** The two big lines: the first in the look's colour, the second in bone. Each shrinks to fit from `size`. */
  head: [SlapLine, SlapLine];
  pill?: string;
  rows?: string[];
  /** Room left empty for an Instagram sticker (a poll, a quiz, a question box), in pixels. */
  gap?: number;
  cta: string;
  fine?: string;
};
export type SlapLine = { text: string; size?: number };

type Ctx = CanvasRenderingContext2D;
const MONT = (px: number, weight = 900) =>
  `${weight} ${Math.round(px)}px Montserrat, system-ui, sans-serif`;
const BUNGEE = (px: number) => `400 ${Math.round(px)}px Bungee, Montserrat, sans-serif`;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Tight tracking where the browser can (letterSpacing); elsewhere the fitting below makes room for it. */
function track(ctx: Ctx, em: number, px: number) {
  if ("letterSpacing" in ctx)
    (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${(em * px).toFixed(1)}px`;
}

/** The biggest size, from `start` down, at which `text` fits in `max` pixels. Leaves the font set. */
function fit(
  ctx: Ctx,
  text: string,
  font: (px: number) => string,
  start: number,
  max: number,
  min = 18,
  em = 0,
) {
  let px = start;
  for (;;) {
    ctx.font = font(px);
    track(ctx, em, px);
    if (ctx.measureText(text).width <= max || px <= min) return px;
    px -= 2;
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Lines of `text` no wider than `max`, word by word. */
function wrap(ctx: Ctx, text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function rays(ctx: Ctx, colour: string) {
  // repeating-conic-gradient(from 0deg at 50% 46%, ink 0 7deg, ray 7deg 14deg): the CSS starts at twelve o'clock.
  const cx = SLAP_W / 2;
  const cy = SLAP_H * 0.46;
  ctx.fillStyle = colour;
  for (let d = 7; d < 360; d += 14) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 2600, rad(d - 90), rad(d + 7 - 90));
    ctx.closePath();
    ctx.fill();
  }
}

function band(ctx: Ctx, img: HTMLImageElement, focus: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, BAND_TOP);
  ctx.lineTo(SLAP_W, BAND_TOP);
  ctx.lineTo(SLAP_W, BAND_TOP + BAND_H * 0.9);
  ctx.lineTo(0, BAND_TOP + BAND_H);
  ctx.closePath();
  ctx.clip();
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const want = SLAP_W / BAND_H;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (iw / ih > want) {
    sw = ih * want;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / want;
    sy = (ih - sh) * Math.min(1, Math.max(0, focus));
  }
  // The same lift the made-ahead stories get (colour 1.25, contrast 1.08). Browsers without canvas filters skip it.
  ctx.filter = "saturate(1.25) contrast(1.08)";
  ctx.drawImage(img, sx, sy, sw, sh, 0, BAND_TOP, SLAP_W, BAND_H);
  ctx.filter = "none";
  ctx.restore();
  const fade = ctx.createLinearGradient(0, BAND_TOP, 0, BAND_TOP + 150);
  fade.addColorStop(0, BRAND.ink);
  fade.addColorStop(1, "rgba(10,10,10,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, BAND_TOP, SLAP_W, 150);
}

function badge(ctx: Ctx, logo: HTMLImageElement) {
  const lw = 270;
  const lh = (lw * (logo.naturalHeight || logo.height)) / (logo.naturalWidth || logo.width);
  const bw = lw + 36;
  const bh = lh + 20;
  ctx.save();
  ctx.translate(40 + bw / 2, 206 + bh / 2);
  ctx.rotate(rad(-3));
  ctx.fillStyle = BRAND.pink;
  ctx.fillRect(-bw / 2 + 7, -bh / 2 + 7, bw, bh);
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
  ctx.drawImage(logo, -bw / 2 + 14, -bh / 2 + 10, lw, lh);
  ctx.restore();
}

/** "#AD · MAD MONKEY AMBASSADOR": promotion has to be labelled, so every story carries it. */
function adLabel(ctx: Ctx) {
  const text = "#AD · MAD MONKEY AMBASSADOR";
  ctx.font = MONT(25);
  track(ctx, 0.02, 25);
  const w = ctx.measureText(text).width + 32;
  const h = 46;
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(SLAP_W - 40 - w, 150, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, SLAP_W - 40 - w + 16, 150 + h / 2 + 1);
}

function burst(ctx: Ctx, colour: string, text: string, size: number) {
  ctx.save();
  ctx.translate(868, 486);
  ctx.rotate(rad(9));
  ctx.beginPath();
  const n = 16;
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? 150 : 194;
    const a = (Math.PI * i) / n;
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.strokeStyle = BRAND.ink;
  ctx.stroke();
  ctx.rotate(rad(-3));
  const lines = text.split("\n");
  // Fit the widest line inside the star's middle.
  let px = size;
  for (;;) {
    ctx.font = BUNGEE(px);
    track(ctx, 0, px);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if ((widest <= 250 && lines.length * px * 0.92 <= 250) || px <= 30) break;
    px -= 2;
  }
  ctx.fillStyle = BRAND.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lh = px * 0.92;
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * lh + px * 0.06));
  ctx.restore();
}

function tape(ctx: Ctx, colour: string, parts: string[]) {
  ctx.save();
  ctx.translate(SLAP_W / 2, 703);
  ctx.rotate(rad(-2.6));
  ctx.fillStyle = colour;
  ctx.fillRect(-580, -35, 1160, 70);
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(-580, -35, 1160, 5);
  ctx.fillRect(-580, 30, 1160, 5);
  const words = parts.flatMap((p, i) => (i ? ["★", p.toUpperCase()] : [p.toUpperCase()]));
  const gap = 24;
  let px = 35;
  let widths: number[] = [];
  for (;;) {
    ctx.font = MONT(px);
    track(ctx, 0, px);
    widths = words.map((w) => ctx.measureText(w).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    if (total <= 1040 || px <= 18) break;
    px -= 1;
  }
  const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let x = -total / 2;
  ctx.fillStyle = BRAND.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  words.forEach((w, i) => {
    ctx.fillText(w, x, 2);
    x += widths[i]! + gap;
  });
  ctx.restore();
}

/** The two big lines. Returns how tall they are. */
function head(
  ctx: Ctx,
  lines: [SlapLine, SlapLine],
  colours: [string, string],
  shadow: string,
  top: number,
) {
  const sizes = lines.map((l) =>
    fit(ctx, l.text.toUpperCase(), (px) => MONT(px), l.size ?? 240, 1000, 60, -0.035),
  );
  const total = sizes.reduce((a, s) => a + s * 0.85, 0);
  ctx.save();
  ctx.translate(SLAP_W / 2, top + total / 2);
  ctx.rotate(rad(-2.6));
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let y = -total / 2;
  lines.forEach((l, i) => {
    const px = sizes[i]!;
    ctx.font = MONT(px);
    track(ctx, -0.035, px);
    const base = y + px * 0.775;
    const text = l.text.toUpperCase();
    ctx.fillStyle = shadow;
    ctx.fillText(text, 8, base + 8);
    ctx.fillStyle = colours[i]!;
    ctx.fillText(text, 0, base);
    y += px * 0.85;
  });
  ctx.restore();
  return total;
}

/** The bone pill under the headline. Returns its height. */
function pill(ctx: Ctx, text: string, top: number) {
  const upper = text.toUpperCase();
  const px = fit(ctx, upper, (p) => MONT(p), 44, 810, 24, -0.015);
  const w = ctx.measureText(upper).width + 90;
  const h = Math.round(px * 1.22) + 34;
  ctx.save();
  ctx.translate(SLAP_W / 2, top + h / 2);
  ctx.rotate(rad(1.4));
  roundRect(ctx, -w / 2 + 7, -h / 2 + 7, w, h, h / 2);
  ctx.fillStyle = BRAND.pink;
  ctx.fill();
  roundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = BRAND.ink;
  ctx.fill();
  roundRect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, (h - 10) / 2);
  ctx.fillStyle = BRAND.bone;
  ctx.fill();
  ctx.fillStyle = BRAND.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = MONT(px);
  track(ctx, -0.015, px);
  ctx.fillText(upper, 0, 2);
  ctx.restore();
  return h;
}

/** A bone row with a hard shadow. Returns its height. One line while it reads big enough; a long one goes onto two
 *  lines rather than shrinking to something nobody can read on a phone. */
function row(ctx: Ctx, text: string, top: number) {
  const upper = text.toUpperCase();
  let px = fit(ctx, upper, (p) => MONT(p), 40, 902, 34, -0.015);
  let lines = [upper];
  if (ctx.measureText(upper).width > 902) {
    for (px = 36; ; px -= 2) {
      ctx.font = MONT(px);
      track(ctx, -0.015, px);
      lines = wrap(ctx, upper, 902);
      if ((lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= 902)) || px <= 24)
        break;
    }
  }
  const lh = Math.round(px * 1.22);
  const h = lh * lines.length + 42;
  ctx.fillStyle = "#000000";
  ctx.fillRect(60 + 7, top + 7, 960, h);
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(60, top, 960, h);
  ctx.fillStyle = BRAND.bone;
  ctx.fillRect(65, top + 5, 950, h - 10);
  ctx.fillStyle = BRAND.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = MONT(px);
  track(ctx, -0.015, px);
  lines.forEach((l, i) => ctx.fillText(l, 89, top + 21 + lh * i + lh / 2 + 2));
  return h;
}

/** Draws a story on `canvas` (1080 × 1920). */
export async function drawSlap(canvas: HTMLCanvasElement, spec: SlapSpec): Promise<void> {
  await ensureFonts();
  const [photo, logo] = await Promise.all([loadImage(spec.photo), loadImage(LOGO)]);
  const t = THEMES[spec.theme];
  canvas.width = SLAP_W;
  canvas.height = SLAP_H;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "left";
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(0, 0, SLAP_W, SLAP_H);
  rays(ctx, t.ray);
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(0, 0, SLAP_W, BAND_TOP + 1);
  band(ctx, photo, spec.focus ?? 0.4);
  badge(ctx, logo);
  adLabel(ctx);
  burst(ctx, t.burst, spec.burst, spec.burstSize ?? 110);
  tape(ctx, t.tape, spec.tape);

  let y = 742;
  y += head(ctx, spec.head, [t.accent, BRAND.bone], t.shadow, y) + 30;
  if (spec.pill) y += pill(ctx, spec.pill, y) + 30;
  for (const r of spec.rows ?? []) y += row(ctx, r, y) + 16;
  if (spec.gap) y += spec.gap;

  // The call to action, then the gap under it where the link sticker goes, then the small print.
  const ctaTop = Math.max(1600, y + 10);
  const cta = spec.cta.toUpperCase();
  const px = fit(ctx, cta, (p) => MONT(p), 42, 1000, 26, -0.01);
  ctx.fillStyle = t.cta;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = MONT(px);
  track(ctx, -0.01, px);
  ctx.fillText(cta, SLAP_W / 2, ctaTop);
  if (spec.fine) {
    // The price in full and what's not included: big enough to read on a phone, and above the reply bar.
    ctx.font = MONT(30, 700);
    track(ctx, 0, 30);
    const lines = wrap(ctx, spec.fine, 960);
    ctx.fillStyle = "rgba(245,239,226,0.9)";
    lines.forEach((l, i) => ctx.fillText(l, SLAP_W / 2, Math.max(ctaTop + 80, 1688) + i * 38));
  }
}

let canvas: HTMLCanvasElement | null = null;
let queue: Promise<unknown> = Promise.resolve();
const made = new Map<string, Promise<Blob>>();

/** A finished story as a JPEG: made one at a time on one canvas, and kept, so a page of stories holds one canvas. */
export function slapImage(spec: SlapSpec): Promise<Blob> {
  const key = JSON.stringify(spec);
  let p = made.get(key);
  if (!p) {
    p = queue.then(async () => {
      canvas ??= document.createElement("canvas");
      await drawSlap(canvas, spec);
      return new Promise<Blob>((resolve, reject) =>
        canvas!.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Couldn't make the story"))),
          "image/jpeg",
          0.92,
        ),
      );
    });
    queue = p.catch(() => undefined);
    made.set(key, p);
    p.catch(() => made.delete(key));
  }
  return p;
}
