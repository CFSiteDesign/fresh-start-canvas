// The Story Studio's drawing engine: Mad Monkey poster graphics made in the browser.
// Brand tokens, fonts (Montserrat + Bungee), hard shadows, rays and starbursts are the
// design package's (design.madmonkeyhostels.com, the student sites). Photos are Mad
// Monkey's own, kept in /public/stories so a canvas can be saved as a PNG.

import QRCode from "qrcode";

export const BRAND = {
  ink: "#0a0a0a",
  bone: "#f5efe2",
  paper: "#ffffff",
  lime: "#ccff01",
  orange: "#ff6600",
  yellow: "#ffc000",
  pink: "#ff01aa",
  cyan: "#00fef3",
} as const;
export type Accent = "lime" | "orange" | "yellow" | "pink" | "cyan";
export const ACCENTS: Accent[] = ["lime", "pink", "cyan", "yellow", "orange"];
export type Format = "story" | "post";
export const SIZE: Record<Format, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1350 },
};

export type Photo = { id: string; src: string; dest: string; label: string; drinks: boolean };
/** Mad Monkey's own photos. `drinks` marks ones with alcohol in shot: the studio hides them for US ambassadors by default. */
export const PHOTOS: Photo[] = [
  {
    id: "cambodia-kohrong",
    src: "/stories/cambodia-kohrong.jpg",
    dest: "Cambodia",
    label: "Koh Rong beach run",
    drinks: false,
  },
  {
    id: "cambodia-pubcrawl",
    src: "/stories/cambodia-pubcrawl.jpg",
    dest: "Cambodia",
    label: "The Siem Reap crew",
    drinks: true,
  },
  {
    id: "cambodia-2",
    src: "/stories/cambodia-2.jpg",
    dest: "Cambodia",
    label: "Pub Street, Siem Reap",
    drinks: true,
  },
  {
    id: "indonesia-gili",
    src: "/stories/indonesia-gili.jpg",
    dest: "Indonesia",
    label: "Gili T beach swing",
    drinks: false,
  },
  {
    id: "indonesia-boat",
    src: "/stories/indonesia-boat.jpg",
    dest: "Indonesia",
    label: "Boat day, Gili T",
    drinks: true,
  },
  {
    id: "indonesia-2",
    src: "/stories/indonesia-2.jpg",
    dest: "Indonesia",
    label: "Cheers on the boat",
    drinks: true,
  },
  {
    id: "indonesia-night",
    src: "/stories/indonesia-night.jpg",
    dest: "Indonesia",
    label: "Night out on Gili T",
    drinks: true,
  },
  {
    id: "vietnam-hero",
    src: "/stories/vietnam-hero.jpg",
    dest: "Vietnam",
    label: "The Ha Giang Loop",
    drinks: false,
  },
  {
    id: "thailand-bangkok",
    src: "/stories/thailand-bangkok.jpg",
    dest: "Thailand",
    label: "Pool party, Bangkok",
    drinks: true,
  },
  {
    id: "laos-vangvieng",
    src: "/stories/laos-vangvieng.jpg",
    dest: "Laos",
    label: "Pool volleyball, Vang Vieng",
    drinks: false,
  },
  {
    id: "volleyball",
    src: "/stories/volleyball.jpg",
    dest: "Any",
    label: "Sunset volleyball",
    drinks: false,
  },
];
export const photoFor = (dest: string | null | undefined, avoidDrinks = false): Photo => {
  const pool = PHOTOS.filter((p) => !(avoidDrinks && p.drinks));
  return pool.find((p) => p.dest === dest) ?? pool.find((p) => p.dest === "Any") ?? PHOTOS[0]!;
};

type Line = { text: string; hl?: boolean };
export type Block =
  | { t: "eyebrow"; text: string }
  | { t: "headline"; lines: Line[]; size?: number }
  | { t: "big"; value: string; label?: string; sub?: string }
  | { t: "photo"; id: string; caption?: string; tilt?: number }
  | { t: "photos2"; a: string; b: string; la: string; lb: string }
  | { t: "rows"; rows: [string, string][] }
  | { t: "chips"; items: string[] }
  | { t: "tiles"; filled: number; total: number; label: string }
  | { t: "ladder"; rungs: [string, string][] }
  | { t: "quote"; text: string; by: string }
  | { t: "text"; text: string; size?: number }
  | { t: "ticker"; text: string }
  | { t: "fine"; text: string };

export type Poster = {
  accent: Accent;
  format: Format;
  blocks: Block[];
  /** The starburst on the photo's corner. */
  burst?: { text: string; sub?: string };
  footer: { cta: string; sub?: string; qr?: string };
  handle?: string;
  /** "#ad Mad Monkey ambassador": on by default, because promotion has to be labelled. */
  ad: boolean;
};

// Fonts ----------------------------------------------------------------------

let fontsReady: Promise<void> | null = null;
export function ensureFonts(): Promise<void> {
  if (fontsReady) return fontsReady;
  fontsReady = new Promise((resolve) => {
    const done = () => {
      Promise.all(
        [
          "900 80px Montserrat",
          "800 40px Montserrat",
          "700 40px Montserrat",
          "400 80px Bungee",
        ].map((f) => document.fonts.load(f)),
      )
        .then(() => resolve())
        .catch(() => resolve());
    };
    if (document.getElementById("mm-story-fonts")) return done();
    const link = document.createElement("link");
    link.id = "mm-story-fonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Bungee&family=Montserrat:wght@400;500;600;700;800;900&display=swap";
    link.onload = done;
    link.onerror = () => resolve();
    document.head.append(link);
  });
  return fontsReady;
}

const images = new Map<string, Promise<HTMLImageElement>>();
function load(src: string): Promise<HTMLImageElement> {
  let p = images.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Couldn't load ${src}`));
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}
async function qrImage(value: string): Promise<HTMLImageElement> {
  const url = await QRCode.toDataURL(value, {
    margin: 1,
    width: 360,
    errorCorrectionLevel: "M",
    color: { dark: BRAND.ink, light: BRAND.paper },
  });
  return load(url);
}

// Drawing helpers -----------------------------------------------------------

type Ctx = CanvasRenderingContext2D;
const MONT = (w: number, px: number) =>
  `${w} ${Math.round(px)}px Montserrat, system-ui, sans-serif`;
const BUNGEE = (px: number) => `400 ${Math.round(px)}px Bungee, Montserrat, sans-serif`;

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

function hardBox(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  shadow: string,
  border = 6,
  off = 12,
) {
  ctx.fillStyle = shadow;
  ctx.fillRect(x + off, y + off, w, h);
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + border, y + border, w - border * 2, h - border * 2);
}

function cover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.width, h / img.height);
  const sw = w / r;
  const sh = h / r;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}

function rays(ctx: Ctx, w: number, h: number) {
  ctx.fillStyle = BRAND.ink;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#161616";
  const cx = w / 2;
  const cy = h * 1.12;
  const R = Math.hypot(w, h) * 1.4;
  for (let a = 0; a < 360; a += 14) {
    const a0 = ((a - 90) * Math.PI) / 180;
    const a1 = ((a + 7 - 90) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + R * Math.cos(a0), cy + R * Math.sin(a0));
    ctx.lineTo(cx + R * Math.cos(a1), cy + R * Math.sin(a1));
    ctx.closePath();
    ctx.fill();
  }
}

function burst(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  color: string,
  text: string,
  sub: string | undefined,
  rot = -10,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rot * Math.PI) / 180);
  const pts = 20;
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.82;
      const a = (i * Math.PI) / pts;
      ctx.lineTo(rad * Math.cos(a), rad * Math.sin(a));
    }
    ctx.closePath();
  };
  ctx.translate(8, 8);
  path();
  ctx.fillStyle = BRAND.ink;
  ctx.fill();
  ctx.translate(-8, -8);
  path();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = BRAND.ink;
  ctx.stroke();
  ctx.fillStyle = BRAND.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = r * 0.62;
  ctx.font = BUNGEE(size);
  while (ctx.measureText(text).width > r * 1.5 && size > 20) {
    size -= 2;
    ctx.font = BUNGEE(size);
  }
  ctx.fillText(text, 0, sub ? -r * 0.1 : 0);
  if (sub) {
    ctx.font = MONT(900, r * 0.2);
    ctx.fillText(sub.toUpperCase(), 0, r * 0.38);
  }
  ctx.restore();
}

// Layout ----------------------------------------------------------------------

type Measured = { h: number; flex?: boolean; draw: (x: number, y: number, h: number) => void };

/** Draws a poster onto `canvas`. Resolves when it's done; photos and fonts are awaited first. */
export async function renderPoster(canvas: HTMLCanvasElement, p: Poster): Promise<void> {
  await ensureFonts();
  const { w: W, h: H } = SIZE[p.format];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const accent = BRAND[p.accent];
  const M = 72;
  const innerW = W - M * 2;

  const need = new Set<string>();
  for (const b of p.blocks) {
    if (b.t === "photo") need.add(b.id);
    if (b.t === "photos2") [b.a, b.b].forEach((i) => need.add(i));
  }
  const [logo, qr, ...photoImgs] = await Promise.all([
    load("/stories/logo-white.png").catch(() => null),
    p.footer.qr ? qrImage(p.footer.qr).catch(() => null) : Promise.resolve(null),
    ...[...need].map((id) => load(PHOTOS.find((x) => x.id === id)?.src ?? "").catch(() => null)),
  ]);
  const photoById = new Map(
    [...need].map((id, i) => [id, photoImgs[i] as HTMLImageElement | null]),
  );

  rays(ctx, W, H);

  // Header: logo left, the #ad label right.
  const headerH = 120;
  if (logo) ctx.drawImage(logo, M, 56, 230, (230 * logo.height) / logo.width);
  if (p.ad) {
    ctx.font = MONT(800, 26);
    const tag = "#AD · MAD MONKEY AMBASSADOR";
    const tw = ctx.measureText(tag).width + 36;
    ctx.fillStyle = BRAND.bone;
    ctx.fillRect(W - M - tw, 62, tw, 48);
    ctx.fillStyle = BRAND.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, W - M - tw + 18, 87);
  }

  // Footer.
  const footH = qr ? 250 : 190;
  const footY = H - 64 - footH;
  hardBox(ctx, M, footY, innerW, footH, BRAND.bone, accent);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const textW = innerW - 48 - (qr ? 220 : 0);
  ctx.fillStyle = BRAND.ink;
  let ctaSize = 62;
  ctx.font = MONT(900, ctaSize);
  while (ctx.measureText(p.footer.cta.toUpperCase()).width > textW && ctaSize > 30) {
    ctaSize -= 2;
    ctx.font = MONT(900, ctaSize);
  }
  ctx.fillText(
    p.footer.cta.toUpperCase(),
    M + 36,
    footY + footH / 2 + (p.footer.sub ? -6 : ctaSize * 0.35),
  );
  if (p.footer.sub) {
    ctx.font = MONT(700, 30);
    wrap(ctx, p.footer.sub, textW)
      .slice(0, 2)
      .forEach((l, i) => ctx.fillText(l, M + 36, footY + footH / 2 + 38 + i * 38));
  }
  if (qr) ctx.drawImage(qr, W - M - 36 - 170 - 4, footY + (footH - 178) / 2, 178, 178);
  if (p.handle) {
    ctx.font = MONT(800, 30);
    ctx.fillStyle = BRAND.bone;
    ctx.textAlign = "right";
    ctx.fillText(p.handle.startsWith("@") ? p.handle : `@${p.handle}`, W - M, footY - 22);
    ctx.textAlign = "left";
  }

  // Blocks: measure at a scale that leaves the photo room, then draw top to bottom.
  const top = headerH + 36;
  const bottom = footY - (p.handle ? 64 : 40);
  const avail = bottom - top;
  const gap = (s: number) => 28 * s;

  const build = (s: number): Measured[] =>
    p.blocks.map((b): Measured => {
      switch (b.t) {
        case "eyebrow": {
          ctx.font = MONT(900, 34 * s);
          const tw = ctx.measureText(b.text.toUpperCase()).width + 44;
          return {
            h: 62 * s,
            draw: (x, y) => {
              ctx.fillStyle = BRAND.ink;
              ctx.fillRect(x + 8, y + 8, tw, 62 * s);
              ctx.fillStyle = accent;
              ctx.fillRect(x, y, tw, 62 * s);
              ctx.fillStyle = BRAND.ink;
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.font = MONT(900, 34 * s);
              ctx.fillText(b.text.toUpperCase(), x + 22, y + 32 * s);
            },
          };
        }
        case "headline": {
          let size = (b.size ?? 118) * s;
          ctx.font = MONT(900, size);
          const widest = Math.max(
            ...b.lines.map((l) => ctx.measureText(l.text.toUpperCase()).width + (l.hl ? 36 : 0)),
          );
          if (widest > innerW) size *= innerW / widest;
          const lh = size * 1.02;
          return {
            h: lh * b.lines.length + 8,
            draw: (x, y) => {
              ctx.font = MONT(900, size);
              ctx.textBaseline = "top";
              ctx.textAlign = "left";
              b.lines.forEach((l, i) => {
                const t = l.text.toUpperCase();
                const tw = ctx.measureText(t).width;
                const ly = y + i * lh;
                if (l.hl) {
                  ctx.fillStyle = accent;
                  ctx.fillRect(x - 6, ly + size * 0.04, tw + 30, size * 0.98);
                  ctx.fillStyle = BRAND.ink;
                  ctx.fillText(t, x + 8, ly + size * 0.06);
                } else {
                  ctx.fillStyle = BRAND.bone;
                  ctx.fillText(t, x, ly + size * 0.06);
                }
              });
            },
          };
        }
        case "big": {
          let size = 300 * s;
          ctx.font = BUNGEE(size);
          while (ctx.measureText(b.value).width > innerW && size > 60) {
            size -= 8;
            ctx.font = BUNGEE(size);
          }
          const labelH = b.label ? 60 * s : 0;
          const subH = b.sub ? 54 * s : 0;
          return {
            h: size * 1.02 + labelH + subH,
            draw: (x, y) => {
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              if (b.label) {
                ctx.font = MONT(900, 38 * s);
                ctx.fillStyle = BRAND.bone;
                ctx.fillText(b.label.toUpperCase(), x, y);
              }
              ctx.font = BUNGEE(size);
              ctx.fillStyle = BRAND.ink;
              ctx.fillText(b.value, x + 10, y + labelH + 10);
              ctx.fillStyle = accent;
              ctx.fillText(b.value, x, y + labelH);
              if (b.sub) {
                ctx.font = MONT(800, 38 * s);
                ctx.fillStyle = BRAND.bone;
                ctx.fillText(b.sub, x, y + labelH + size * 1.02 + 6);
              }
            },
          };
        }
        case "photo":
          return {
            h: 0,
            flex: true,
            draw: (x, y, h) => {
              const img = photoById.get(b.id);
              const cap = b.caption ? 66 : 0;
              const fx = x + 6;
              const fw = innerW - 24;
              ctx.save();
              ctx.translate(fx + fw / 2, y + h / 2);
              ctx.rotate(((b.tilt ?? 0) * Math.PI) / 180);
              ctx.translate(-fw / 2, -h / 2);
              ctx.fillStyle = accent;
              ctx.fillRect(12, 12, fw, h);
              ctx.fillStyle = BRAND.paper;
              ctx.fillRect(0, 0, fw, h);
              if (img) cover(ctx, img, 14, 14, fw - 28, h - 28 - cap);
              if (b.caption) {
                ctx.fillStyle = BRAND.ink;
                ctx.font = MONT(800, 28);
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(b.caption.toUpperCase(), fw / 2, h - 14 - cap / 2 + 4);
              }
              ctx.restore();
            },
          };
        case "photos2":
          return {
            h: 0,
            flex: true,
            draw: (x, y, h) => {
              const pw = (innerW - 40) / 2;
              [
                { id: b.a, label: b.la, px: x },
                { id: b.b, label: b.lb, px: x + pw + 40 },
              ].forEach((p2, i) => {
                const img = photoById.get(p2.id);
                ctx.fillStyle = i ? BRAND.pink : accent;
                ctx.fillRect(p2.px + 10, y + 10, pw, h);
                ctx.fillStyle = BRAND.paper;
                ctx.fillRect(p2.px, y, pw, h);
                if (img) cover(ctx, img, p2.px + 12, y + 12, pw - 24, h - 24 - 70);
                ctx.fillStyle = BRAND.ink;
                ctx.font = MONT(900, 34);
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(p2.label.toUpperCase(), p2.px + pw / 2, y + h - 40);
              });
              burst(ctx, x + innerW / 2, y + h / 2 - 20, 84, BRAND.yellow, "OR", undefined, 8);
            },
          };
        case "rows": {
          const rh = 88 * s;
          return {
            h: b.rows.length * (rh + 18 * s),
            draw: (x, y) => {
              b.rows.forEach(([label, value], i) => {
                const ry = y + i * (rh + 18 * s);
                hardBox(ctx, x, ry, innerW - 12, rh, BRAND.bone, accent, 5, 8);
                ctx.textBaseline = "middle";
                ctx.textAlign = "left";
                ctx.fillStyle = "#5b5648";
                ctx.font = MONT(800, 26 * s);
                ctx.fillText(label.toUpperCase(), x + 30, ry + rh / 2);
                ctx.fillStyle = BRAND.ink;
                let fs = 40 * s;
                ctx.font = MONT(900, fs);
                const room =
                  innerW - 12 - 60 - ctx.measureText(label.toUpperCase()).width * 0.9 - 40;
                while (ctx.measureText(value).width > room && fs > 22) {
                  fs -= 2;
                  ctx.font = MONT(900, fs);
                }
                ctx.textAlign = "right";
                ctx.fillText(value, x + innerW - 12 - 30, ry + rh / 2);
              });
            },
          };
        }
        case "chips":
          return {
            h: 70 * s,
            draw: (x, y) => {
              let cx = x;
              ctx.font = MONT(800, 30 * s);
              ctx.textBaseline = "middle";
              ctx.textAlign = "left";
              for (const c of b.items) {
                const tw = ctx.measureText(c.toUpperCase()).width + 44;
                if (cx + tw > x + innerW) break;
                ctx.fillStyle = BRAND.bone;
                ctx.beginPath();
                ctx.roundRect(cx, y, tw, 56 * s, 28);
                ctx.fill();
                ctx.fillStyle = BRAND.ink;
                ctx.fillText(c.toUpperCase(), cx + 22, y + 29 * s);
                cx += tw + 14;
              }
            },
          };
        case "tiles": {
          const cols = Math.min(10, b.total);
          const tile = (innerW - 12 - (cols - 1) * 12) / cols;
          const rowsN = Math.ceil(b.total / cols);
          const labelH = 56 * s;
          return {
            h: labelH + rowsN * (tile + 12) - 12,
            draw: (x, y) => {
              ctx.font = MONT(900, 36 * s);
              ctx.fillStyle = BRAND.bone;
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText(b.label.toUpperCase(), x, y);
              for (let i = 0; i < b.total; i++) {
                const tx = x + (i % cols) * (tile + 12);
                const ty = y + labelH + Math.floor(i / cols) * (tile + 12);
                const taken = i < b.total - b.filled;
                ctx.fillStyle = taken ? "#2a2a2a" : accent;
                ctx.fillRect(tx, ty, tile, tile);
                if (!taken) {
                  ctx.strokeStyle = BRAND.ink;
                  ctx.lineWidth = 4;
                  ctx.strokeRect(tx + 2, ty + 2, tile - 4, tile - 4);
                }
              }
            },
          };
        }
        case "ladder": {
          const rh = 96 * s;
          return {
            h: b.rungs.length * (rh + 16 * s),
            draw: (x, y) => {
              b.rungs.forEach(([n, perk], i) => {
                const ry = y + i * (rh + 16 * s);
                hardBox(ctx, x, ry, innerW - 12, rh, BRAND.bone, accent, 5, 8);
                ctx.fillStyle = BRAND.ink;
                ctx.beginPath();
                ctx.arc(x + 20 + rh / 2 - 10, ry + rh / 2, rh / 2 - 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.font = BUNGEE(44 * s);
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(n, x + 20 + rh / 2 - 10, ry + rh / 2 + 3);
                ctx.fillStyle = BRAND.ink;
                let fs = 36 * s;
                ctx.font = MONT(900, fs);
                const room = innerW - 12 - rh - 50;
                while (ctx.measureText(perk.toUpperCase()).width > room && fs > 20) {
                  fs -= 2;
                  ctx.font = MONT(900, fs);
                }
                ctx.textAlign = "left";
                ctx.fillText(perk.toUpperCase(), x + rh + 18, ry + rh / 2);
              });
            },
          };
        }
        case "quote": {
          let fs = 62 * s;
          ctx.font = MONT(800, fs);
          let lines = wrap(ctx, b.text, innerW - 20);
          while (lines.length > 6 && fs > 34) {
            fs -= 4;
            ctx.font = MONT(800, fs);
            lines = wrap(ctx, b.text, innerW - 20);
          }
          return {
            h: 130 * s + lines.length * fs * 1.22 + 70 * s,
            draw: (x, y) => {
              ctx.font = BUNGEE(220 * s);
              ctx.fillStyle = accent;
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText("“", x - 6, y - 40 * s);
              ctx.font = MONT(800, fs);
              ctx.fillStyle = BRAND.bone;
              lines.forEach((l, i) => ctx.fillText(l, x + 6, y + 110 * s + i * fs * 1.22));
              ctx.font = MONT(900, 34 * s);
              ctx.fillStyle = accent;
              ctx.fillText(b.by.toUpperCase(), x + 6, y + 120 * s + lines.length * fs * 1.22);
            },
          };
        }
        case "text": {
          const fs = (b.size ?? 44) * s;
          ctx.font = MONT(700, fs);
          const lines = wrap(ctx, b.text, innerW - 12);
          return {
            h: lines.length * fs * 1.32,
            draw: (x, y) => {
              ctx.font = MONT(700, fs);
              ctx.fillStyle = BRAND.bone;
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              lines.forEach((l, i) => ctx.fillText(l, x, y + i * fs * 1.32));
            },
          };
        }
        case "ticker":
          return {
            h: 76 * s,
            draw: (x, y) => {
              ctx.save();
              ctx.fillStyle = accent;
              ctx.fillRect(-20, y, W + 40, 76 * s);
              ctx.fillStyle = BRAND.ink;
              ctx.font = MONT(900, 36 * s);
              ctx.textBaseline = "middle";
              ctx.textAlign = "left";
              const unit = `${b.text.toUpperCase()}   ●   `;
              const uw = ctx.measureText(unit).width;
              for (let tx = 20; tx < W; tx += uw) ctx.fillText(unit, tx, y + 40 * s);
              ctx.restore();
            },
          };
        case "fine": {
          ctx.font = MONT(600, 25);
          const lines = wrap(ctx, b.text, innerW);
          return {
            h: lines.length * 34,
            draw: (x, y) => {
              ctx.font = MONT(600, 25);
              ctx.fillStyle = "#b9b3a4";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              lines.forEach((l, i) => ctx.fillText(l, x, y + i * 34));
            },
          };
        }
      }
    });

  const minPhoto = p.format === "story" ? 420 : 300;
  let scale = 1;
  let items = build(scale);
  const total = (its: Measured[], s: number) =>
    its.reduce((n, i) => n + i.h, 0) + gap(s) * Math.max(0, its.length - 1);
  for (const s of [1, 0.92, 0.84, 0.76, 0.68]) {
    scale = s;
    items = build(s);
    const flexN = items.filter((i) => i.flex).length;
    const rest = avail - total(items, s);
    if (flexN === 0 || rest / flexN >= minPhoto) break;
  }
  const flexN = items.filter((i) => i.flex).length;
  const flexH = flexN ? Math.max(minPhoto * 0.7, (avail - total(items, scale)) / flexN) : 0;
  const used = total(items, scale) + flexH * flexN;
  let y = top + Math.max(0, (avail - used) / (flexN ? 1 : 2));
  let photoTop: number | null = null;
  for (const it of items) {
    const h = it.flex ? flexH : it.h;
    if (it.flex && photoTop === null) photoTop = y;
    it.draw(M, y, h);
    y += h + gap(scale);
  }
  if (p.burst && photoTop !== null)
    burst(
      ctx,
      W - M - 90,
      photoTop + 40,
      150,
      p.accent === "pink" ? BRAND.yellow : BRAND.pink,
      p.burst.text,
      p.burst.sub,
    );
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Couldn't make the image"))),
      "image/png",
    ),
  );
}
