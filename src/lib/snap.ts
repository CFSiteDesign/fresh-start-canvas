// The snap look (Ewan, 11 Dec 2026: "more footage and photographical evidence of people having a good time rather than
// just like displaying the trip ... what the story templates have is just a bunch of writing and stuff over the top of
// the photos"). Real people having a good time fill the story, and the words are a few Instagram-style stickers, the
// way a student would post it themselves: one photo full-bleed, a photo dump of prints, or a camera-roll grid. The
// bottom of the story is left clear for the link sticker. Drawn on the phone, like the rest (slap.ts).

import type { SlapSpec } from "@/lib/slap";
import { loadImage } from "@/lib/story-art";

const W = 1080;
const H = 1920;
const LOGO = "/stories/logo-white.png";
const AMBER = "#FFB238";
const CANOPY = "#0E2B26";
const SANS = (px: number, weight = 700) =>
  `${weight} ${Math.round(px)}px "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif`;

export type SnapSticker = {
  text: string;
  /** white: Instagram's classic text sticker. black: its dark one. amber: Mad Monkey's. count: a big `value`, `text`
   *  above it and `sub` under it. where: a location sticker. */
  style: "white" | "black" | "amber" | "count" | "where";
  /** The sticker's centre, as a share of the story's width and height. */
  x: number;
  y: number;
  /** Degrees, clockwise. */
  tilt?: number;
  /** The text's size in pixels. */
  size?: number;
  /** count: the big number, and the words under it. */
  value?: string;
  sub?: string;
};

export type Snap = {
  /** full: one photo over the whole story. dump: three or four prints over a blur of the first. grid: six, 2 by 3. */
  layout: "full" | "dump" | "grid";
  photos: string[];
  /** Per photo, where the crop sits: 0 keeps the top, 1 the bottom. */
  focus?: number[];
  stickers: SnapSticker[];
};

type Ctx = CanvasRenderingContext2D;
const rad = (deg: number) => (deg * Math.PI) / 180;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrap(ctx: Ctx, text: string, max: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > max) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** `img` cropped to fill the box at (x, y), `focus` 0 keeping its top and 1 its bottom. */
function fill(
  ctx: Ctx,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focus = 0.45,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * focus, dw, dh);
  ctx.restore();
}

/** A soft blur of the photo for the photo dump's background: drawn tiny, then stretched back up. Works on every
 *  phone, where canvas filters don't. */
function blurred(ctx: Ctx, img: HTMLImageElement) {
  const small = document.createElement("canvas");
  small.width = 27;
  small.height = 48;
  const s = small.getContext("2d")!;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const k = Math.max(27 / iw, 48 / ih);
  s.drawImage(img, (27 - iw * k) / 2, (48 - ih * k) / 2, iw * k, ih * k);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, W, H);
  ctx.fillStyle = "rgba(8,20,18,0.42)";
  ctx.fillRect(0, 0, W, H);
}

/** A print: white border, a deeper one at the bottom, a soft shadow, at a slight angle. */
function print(
  ctx: Ctx,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  w: number,
  h: number,
  tilt: number,
  focus?: number,
) {
  const b = 20;
  const foot = 64;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad(tilt));
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = "#fbfaf6";
  ctx.fillRect(-w / 2 - b, -h / 2 - b, w + b * 2, h + b + foot);
  ctx.shadowColor = "transparent";
  fill(ctx, img, -w / 2, -h / 2, w, h, focus);
  ctx.restore();
}

function textSticker(ctx: Ctx, st: SnapSticker) {
  const px = st.size ?? 56;
  ctx.font = SANS(px, 700);
  const lines = wrap(ctx, st.text, 860);
  const lh = px * 1.24;
  const padX = px * 0.44;
  const padY = px * 0.2;
  const [bg, fg] =
    st.style === "black"
      ? ["rgba(17,17,17,0.9)", "#ffffff"]
      : st.style === "amber"
        ? [AMBER, CANOPY]
        : ["#ffffff", "#111111"];
  const top = -(lines.length * lh) / 2;
  ctx.fillStyle = bg;
  lines.forEach((l, i) => {
    const w = ctx.measureText(l).width;
    roundRect(ctx, -w / 2 - padX, top + i * lh - padY, w + padX * 2, lh + padY * 2, px * 0.32);
    ctx.fill();
  });
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, 0, top + i * lh + lh / 2 + px * 0.04));
}

/** Instagram's location sticker: a white pill, the place in capitals in a warm gradient. */
function whereSticker(ctx: Ctx, st: SnapSticker) {
  const px = st.size ?? 34;
  const text = `📍 ${st.text.toUpperCase()}`;
  ctx.font = SANS(px, 800);
  const w = ctx.measureText(text).width + px * 1.3;
  const h = px * 1.9;
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, -w / 2, -h / 2, w, h, h * 0.28);
  ctx.fill();
  ctx.shadowColor = "transparent";
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, "#c2185b");
  g.addColorStop(1, "#f57c00");
  ctx.fillStyle = g;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, px * 0.06);
}

/** A big number on a white card, like Instagram's countdown: "THE CHRISTMAS TRIP GIVEAWAY", "14", "sleeps to go". */
function countSticker(ctx: Ctx, st: SnapSticker) {
  const big = st.size ?? 210;
  const cw = 600;
  const ch = big * 1.62;
  ctx.shadowColor = "rgba(0,0,0,0.28)";
  ctx.shadowBlur = 30;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, -cw / 2, -ch / 2, cw, ch, 44);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const label = st.text.toUpperCase();
  ctx.font = SANS(28, 800);
  ctx.fillStyle = "#6b6b6b";
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = "3px";
  ctx.fillText(label, 0, -ch / 2 + 64);
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = "0px";
  const g = ctx.createLinearGradient(-cw / 3, 0, cw / 3, 0);
  g.addColorStop(0, "#c2185b");
  g.addColorStop(1, "#f57c00");
  ctx.fillStyle = g;
  ctx.font = SANS(big, 800);
  ctx.fillText(st.value ?? "", 0, -ch / 2 + 64 + big * 0.98);
  ctx.font = SANS(40, 700);
  ctx.fillStyle = "#111111";
  ctx.fillText(st.sub ?? "", 0, ch / 2 - 46);
}

function sticker(ctx: Ctx, st: SnapSticker) {
  ctx.save();
  ctx.translate(st.x * W, st.y * H);
  ctx.rotate(rad(st.tilt ?? 0));
  if (st.style === "where") whereSticker(ctx, st);
  else if (st.style === "count") countSticker(ctx, st);
  else textSticker(ctx, st);
  ctx.restore();
}

/** Where the prints sit in a photo dump: centre, size and angle, for three and for four. */
const PRINTS: Record<number, [number, number, number, number, number][]> = {
  3: [
    [380, 640, 520, 650, -6],
    [710, 980, 520, 650, 5],
    [400, 1330, 520, 650, -3],
  ],
  4: [
    [330, 620, 440, 550, -7],
    [760, 760, 440, 550, 6],
    [340, 1190, 440, 550, 4],
    [750, 1340, 440, 550, -5],
  ],
};

export async function drawSnap(canvas: HTMLCanvasElement, spec: SlapSpec): Promise<void> {
  const s = spec.snap;
  if (!s) throw new Error("No photos for the story");
  const [logo, ...imgs] = await Promise.all([
    loadImage(LOGO),
    ...s.photos.map((p) => loadImage(p)),
  ]);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0b0b0b";
  ctx.fillRect(0, 0, W, H);
  const focus = (i: number) => s.focus?.[i] ?? 0.45;

  if (s.layout === "full") fill(ctx, imgs[0]!, 0, 0, W, H, focus(0));
  else if (s.layout === "grid") {
    const gap = 10;
    const cw = (W - gap) / 2;
    const chh = (H - gap * 2) / 3;
    imgs
      .slice(0, 6)
      .forEach((img, i) =>
        fill(ctx, img, (i % 2) * (cw + gap), Math.floor(i / 2) * (chh + gap), cw, chh, focus(i)),
      );
  } else {
    blurred(ctx, imgs[0]!);
    const spots = PRINTS[imgs.length >= 4 ? 4 : 3]!;
    spots.forEach(([x, y, w, h, t], i) => imgs[i] && print(ctx, imgs[i]!, x, y, w, h, t, focus(i)));
  }

  // A light shade at the top so the logo and the #ad line read on any photo.
  const top = ctx.createLinearGradient(0, 0, 0, 300);
  top.addColorStop(0, "rgba(0,0,0,0.42)");
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 300);
  const lw = 170;
  const lh = (lw * (logo.naturalHeight || logo.height)) / (logo.naturalWidth || logo.width);
  ctx.drawImage(logo, 56, 84, lw, lh);
  ctx.font = SANS(26, 700);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 10;
  ctx.fillText("#ad · @madmonkeyhostels", W - 56, 84 + lh / 2);
  ctx.shadowColor = "transparent";

  for (const st of s.stickers) sticker(ctx, st);

  if (spec.fine) {
    ctx.font = SANS(22, 600);
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 8;
    ctx.fillText(spec.fine, W / 2, H - 34);
    ctx.shadowColor = "transparent";
  }
}
