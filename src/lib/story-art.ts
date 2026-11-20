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
  // Stills from Mad Monkey's brand films (the Marketing tab's video library).
  ...(
    [
      ["sunset-backflip", "Indonesia", "Sunset backflip", false],
      ["waterfall-lads", "Indonesia", "Waterfall lads", false],
      ["boat-sax", "Indonesia", "Sax on the boat", false],
      ["volcano-sunset", "Indonesia", "Volcano sunset", false],
      ["underwater", "Indonesia", "Underwater statues", false],
      ["beach-volleyball", "Indonesia", "Beach volleyball", false],
      ["pool-day", "Indonesia", "Pool day", false],
      ["waterfall-crew", "Indonesia", "Waterfall crew", false],
      ["coast", "Indonesia", "Island from above", false],
      ["flag-crew", "Vietnam", "The crew at the top", false],
      ["river-jump", "Vietnam", "River jump", false],
      ["cave", "Vietnam", "Cave climb", false],
      ["foam-party", "Vietnam", "Foam party", false],
      ["ha-giang-mountains", "Vietnam", "Ha Giang mountains", false],
      ["ha-giang-selfie", "Vietnam", "Made it to Ha Giang", false],
      ["long-table", "Vietnam", "Long-table dinner", true],
      ["helmet", "Vietnam", "Mad Monkey helmets", false],
      ["koh-sdach-pier", "Cambodia", "Sunset pier, Koh Sdach", false],
      ["koh-sdach-sunrise", "Cambodia", "Sunrise run, Koh Sdach", false],
      ["pov-sea", "Cambodia", "Straight into the sea", false],
      ["beer-tower", "Cambodia", "Beer tower on the beach", true],
      ["sea-float", "Philippines", "Floating in the sea", false],
      ["palms", "Any", "Palm trees", false],
      ["boat-day", "Any", "Boat day", false],
      ["sea-sunset", "Any", "Sunset boats", false],
      ["cheers", "Any", "Cheers to the crew", true],
      ["burger", "Any", "Hostel food", false],
      ["boat-party", "Any", "Boat party", false],
      ["hostel-dog", "Any", "The hostel dog", false],
      ["sunset-water", "Any", "Sunset on the water", false],
      ["check-in", "Any", "Check-in", false],
    ] as const
  ).map(([id, dest, label, drinks]) => ({
    id: `film-${id}`,
    src: `/stories/film/${id}.jpg`,
    dest,
    label,
    drinks,
  })),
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
  | { t: "photos2"; a: string; b: string; la: string; lb: string; mid?: string }
  | { t: "rows"; rows: [string, string][] }
  | { t: "chips"; items: string[] }
  | { t: "tiles"; filled: number; total: number; label: string }
  | { t: "ladder"; rungs: [string, string][] }
  | { t: "quote"; text: string; by: string }
  | { t: "text"; text: string; size?: number }
  | { t: "ticker"; text: string }
  | { t: "fine"; text: string }
  // The giveaway stories' looks: a Notes app page, a group chat, a search bar, a boarding pass,
  // a checklist, a leaderboard, a photo grid, a receipt, a calendar and an entries meter.
  | { t: "note"; title: string; lines: string[] }
  | { t: "chat"; title?: string; msgs: { me?: boolean; text: string }[] }
  | { t: "search"; q: string; results: string[] }
  | { t: "ticket"; from: [string, string]; to: [string, string]; rows: [string, string][] }
  | { t: "checks"; items: { text: string; done?: boolean }[] }
  | { t: "bars"; rows: { label: string; value: number; me?: boolean }[] }
  | { t: "grid4"; ids: string[]; labels: string[] }
  | { t: "receipt"; title: string; rows: [string, string][]; total: [string, string] }
  | { t: "calendar"; year: number; month: number; mark: number; label: string }
  | { t: "meter"; steps: [string, number][] };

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
/** The same image cache, for the other drawing code (slap.ts). */
export const loadImage = load;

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
const MONO = (w: number, px: number) =>
  `${w} ${Math.round(px)}px "Courier New", Courier, ui-monospace, monospace`;

/** A rounded card with a hard shadow: the phone-screen looks (notes, chats, search). */
function softCard(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  shadow: string,
  off = 12,
) {
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.roundRect(x + off, y + off, w, h, r);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function magnifier(ctx: Ctx, cx: number, cy: number, r: number, color: string, lw: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.72, cy + r * 0.72);
  ctx.lineTo(cx + r * 1.55, cy + r * 1.55);
  ctx.stroke();
  ctx.lineCap = "butt";
}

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
    if (b.t === "grid4") b.ids.forEach((i) => need.add(i));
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
              burst(ctx, x + innerW / 2, y + h / 2 - 20, 84, BRAND.yellow, b.mid ?? "OR", undefined, 8);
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
                let ns = 44 * s;
                ctx.font = BUNGEE(ns);
                while (ctx.measureText(n).width > rh - 48 && ns > 18) {
                  ns -= 2;
                  ctx.font = BUNGEE(ns);
                }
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
        case "note": {
          const w = innerW - 12;
          const pad = 46 * s;
          const ts = 54 * s;
          const ls = 38 * s;
          const bar = 56 * s;
          ctx.font = MONT(900, ts);
          const title = wrap(ctx, b.title, w - pad * 2);
          ctx.font = MONT(700, ls);
          const items = b.lines.map((l) => wrap(ctx, l, w - pad * 2 - 44 * s));
          const n = items.reduce((a, x) => a + x.length, 0);
          const h =
            pad +
            bar +
            title.length * ts * 1.14 +
            22 * s +
            n * ls * 1.36 +
            Math.max(0, items.length - 1) * 10 * s +
            pad;
          return {
            h,
            draw: (x, y) => {
              softCard(ctx, x, y, w, h, 30, "#fffdf5", accent);
              ctx.textBaseline = "top";
              ctx.textAlign = "left";
              ctx.font = MONT(700, 30 * s);
              ctx.fillStyle = "#d39e00";
              ctx.fillText("‹ Notes", x + pad - 10, y + pad - 8);
              ctx.textAlign = "right";
              ctx.fillText("Done", x + w - pad, y + pad - 8);
              ctx.textAlign = "left";
              let cy = y + pad + bar;
              ctx.fillStyle = BRAND.ink;
              ctx.font = MONT(900, ts);
              for (const l of title) {
                ctx.fillText(l, x + pad, cy);
                cy += ts * 1.14;
              }
              cy += 22 * s;
              ctx.font = MONT(700, ls);
              for (const lines of items) {
                ctx.fillText("•", x + pad, cy);
                for (const l of lines) {
                  ctx.fillText(l, x + pad + 44 * s, cy);
                  cy += ls * 1.36;
                }
                cy += 10 * s;
              }
            },
          };
        }
        case "chat": {
          const w = innerW - 12;
          const pad = 34 * s;
          const fs = 38 * s;
          const maxB = w * 0.76;
          ctx.font = MONT(600, fs);
          const msgs = b.msgs.map((m) => {
            const lines = wrap(ctx, m.text, maxB - 52 * s);
            const bw = Math.min(
              maxB,
              Math.max(...lines.map((l) => ctx.measureText(l).width)) + 52 * s,
            );
            return { me: !!m.me, lines, bw, bh: lines.length * fs * 1.28 + 34 * s };
          });
          const head = b.title ? 116 * s : 0;
          const h =
            pad +
            head +
            msgs.reduce((a, m) => a + m.bh, 0) +
            Math.max(0, msgs.length - 1) * 14 * s +
            pad;
          return {
            h,
            draw: (x, y) => {
              softCard(ctx, x, y, w, h, 34, BRAND.paper, accent);
              if (b.title) {
                const cx = x + w / 2;
                ctx.fillStyle = "#d1d1d6";
                ctx.beginPath();
                ctx.arc(cx, y + pad + 26 * s, 26 * s, 0, Math.PI * 2);
                ctx.fill();
                ctx.font = MONT(700, 26 * s);
                ctx.fillStyle = "#8e8e93";
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillText(b.title, cx, y + pad + 62 * s);
                ctx.fillStyle = "#e5e5ea";
                ctx.fillRect(x + 24, y + pad + head - 16 * s, w - 48, 2);
              }
              let cy = y + pad + head;
              ctx.font = MONT(600, fs);
              ctx.textBaseline = "top";
              ctx.textAlign = "left";
              for (const m of msgs) {
                const bx = m.me ? x + w - pad - m.bw : x + pad;
                ctx.fillStyle = m.me ? "#0a84ff" : "#e9e9eb";
                ctx.beginPath();
                ctx.roundRect(bx, cy, m.bw, m.bh, 36 * s);
                ctx.fill();
                ctx.fillStyle = m.me ? BRAND.paper : BRAND.ink;
                m.lines.forEach((l, i) =>
                  ctx.fillText(l, bx + 26 * s, cy + 17 * s + i * fs * 1.28),
                );
                cy += m.bh + 14 * s;
              }
            },
          };
        }
        case "search": {
          const w = innerW - 12;
          const bar = 112 * s;
          const row = 78 * s;
          const list = b.results.length ? 18 * s + b.results.length * row + 14 * s : 0;
          const h = bar + list;
          return {
            h,
            draw: (x, y) => {
              softCard(ctx, x, y, w, h, Math.min(bar / 2, 56 * s), BRAND.paper, accent);
              magnifier(ctx, x + 56 * s, y + bar / 2 - 4 * s, 17 * s, "#5f6368", 5 * s);
              let qs = 38 * s;
              ctx.font = MONT(600, qs);
              const room = w - 130 * s - 40 * s;
              while (ctx.measureText(b.q).width > room && qs > 22) {
                qs -= 1;
                ctx.font = MONT(600, qs);
              }
              ctx.fillStyle = "#202124";
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillText(b.q, x + 104 * s, y + bar / 2);
              const end = x + 104 * s + ctx.measureText(b.q).width + 8 * s;
              ctx.fillStyle = "#1a73e8";
              ctx.fillRect(end, y + bar / 2 - qs * 0.62, 4 * s, qs * 1.24);
              if (!b.results.length) return;
              ctx.fillStyle = "#e8eaed";
              ctx.fillRect(x + 30 * s, y + bar, w - 60 * s, 2);
              ctx.font = MONT(600, 32 * s);
              b.results.forEach((r, i) => {
                const ry = y + bar + 18 * s + i * row + row / 2;
                magnifier(ctx, x + 56 * s, ry - 3 * s, 12 * s, "#9aa0a6", 4 * s);
                ctx.fillStyle = "#3c4043";
                let rs = 32 * s;
                ctx.font = MONT(600, rs);
                while (ctx.measureText(r).width > w - 150 * s && rs > 20) {
                  rs -= 1;
                  ctx.font = MONT(600, rs);
                }
                ctx.fillText(r, x + 104 * s, ry);
              });
            },
          };
        }
        case "ticket": {
          const w = innerW - 12;
          const head = 70 * s;
          const codes = 200 * s;
          const rowH = 96 * s;
          const rowsN = Math.ceil(b.rows.length / 2);
          const stub = 120 * s;
          const h = head + codes + rowsN * rowH + 30 * s + stub;
          return {
            h,
            draw: (x, y) => {
              hardBox(ctx, x, y, w, h, BRAND.bone, accent);
              ctx.fillStyle = BRAND.ink;
              ctx.fillRect(x + 6, y + 6, w - 12, head);
              ctx.textBaseline = "middle";
              ctx.textAlign = "left";
              ctx.font = MONT(900, 30 * s);
              ctx.fillStyle = accent;
              ctx.fillText("BOARDING PASS", x + 34 * s, y + 6 + head / 2);
              ctx.textAlign = "right";
              ctx.fillStyle = BRAND.bone;
              ctx.fillText("MAD MONKEY", x + w - 34 * s, y + 6 + head / 2);
              // The two codes, with a dashed flight path between them.
              const cy = y + head + 30 * s;
              const half = (w - 68 * s) / 2 - 70 * s;
              const code = (text: string) => {
                let fs = 112 * s;
                ctx.font = BUNGEE(fs);
                while (ctx.measureText(text).width > half && fs > 40) {
                  fs -= 4;
                  ctx.font = BUNGEE(fs);
                }
                return fs;
              };
              ctx.fillStyle = BRAND.ink;
              ctx.textBaseline = "top";
              ctx.textAlign = "left";
              const fa = code(b.from[0]);
              ctx.fillText(b.from[0], x + 34 * s, cy + (112 * s - fa) / 2);
              ctx.textAlign = "right";
              const fb = code(b.to[0]);
              ctx.fillText(b.to[0], x + w - 34 * s, cy + (112 * s - fb) / 2);
              ctx.font = MONT(800, 26 * s);
              ctx.fillStyle = "#5b5648";
              ctx.textAlign = "left";
              ctx.fillText(b.from[1].toUpperCase(), x + 34 * s, cy + 128 * s);
              ctx.textAlign = "right";
              ctx.fillText(b.to[1].toUpperCase(), x + w - 34 * s, cy + 128 * s);
              ctx.strokeStyle = BRAND.ink;
              ctx.lineWidth = 5 * s;
              ctx.setLineDash([14 * s, 12 * s]);
              ctx.beginPath();
              ctx.moveTo(x + w / 2 - 62 * s, cy + 56 * s);
              ctx.lineTo(x + w / 2 + 48 * s, cy + 56 * s);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = BRAND.ink;
              ctx.beginPath();
              ctx.moveTo(x + w / 2 + 70 * s, cy + 56 * s);
              ctx.lineTo(x + w / 2 + 40 * s, cy + 38 * s);
              ctx.lineTo(x + w / 2 + 40 * s, cy + 74 * s);
              ctx.closePath();
              ctx.fill();
              // Two columns of details.
              const ry0 = y + head + codes;
              b.rows.forEach(([label, value], i) => {
                const col = i % 2;
                const rx = x + 34 * s + col * ((w - 68 * s) / 2);
                const ry = ry0 + Math.floor(i / 2) * rowH;
                ctx.textAlign = "left";
                ctx.textBaseline = "top";
                ctx.font = MONT(800, 24 * s);
                ctx.fillStyle = "#5b5648";
                ctx.fillText(label.toUpperCase(), rx, ry);
                let vs = 38 * s;
                ctx.font = MONT(900, vs);
                while (ctx.measureText(value).width > (w - 68 * s) / 2 - 24 * s && vs > 20) {
                  vs -= 2;
                  ctx.font = MONT(900, vs);
                }
                ctx.fillStyle = BRAND.ink;
                ctx.fillText(value, rx, ry + 32 * s);
              });
              // The tear line, with notches, then a barcode stub.
              const ty = y + h - stub - 10 * s;
              ctx.strokeStyle = "#5b5648";
              ctx.lineWidth = 3;
              ctx.setLineDash([10, 10]);
              ctx.beginPath();
              ctx.moveTo(x + 40, ty);
              ctx.lineTo(x + w - 40, ty);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = BRAND.ink;
              for (const nx of [x, x + w]) {
                ctx.beginPath();
                ctx.arc(nx, ty, 22 * s, 0, Math.PI * 2);
                ctx.fill();
              }
              let bx = x + 40 * s;
              let seed = [...(b.from[0] + b.to[0])].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
              while (bx < x + w - 40 * s) {
                seed = (seed * 1103515245 + 12345) & 0x7fffffff;
                const bw = 3 + (seed % 4) * 3;
                ctx.fillRect(bx, ty + 26 * s, bw, stub - 44 * s);
                bx += bw + 4 + ((seed >> 3) % 3) * 3;
              }
            },
          };
        }
        case "checks": {
          const rh = 94 * s;
          const g = 16 * s;
          return {
            h: b.items.length * (rh + g) - g,
            draw: (x, y) => {
              b.items.forEach((it, i) => {
                const ry = y + i * (rh + g);
                hardBox(ctx, x, ry, innerW - 12, rh, BRAND.bone, accent, 5, 8);
                const bs = rh - 40 * s;
                const bx = x + 26 * s;
                const by = ry + (rh - bs) / 2;
                ctx.fillStyle = it.done ? accent : BRAND.paper;
                ctx.fillRect(bx, by, bs, bs);
                ctx.strokeStyle = BRAND.ink;
                ctx.lineWidth = 5;
                ctx.strokeRect(bx, by, bs, bs);
                if (it.done) {
                  ctx.lineWidth = 8 * s;
                  ctx.lineCap = "round";
                  ctx.beginPath();
                  ctx.moveTo(bx + bs * 0.2, by + bs * 0.52);
                  ctx.lineTo(bx + bs * 0.42, by + bs * 0.74);
                  ctx.lineTo(bx + bs * 0.8, by + bs * 0.28);
                  ctx.stroke();
                  ctx.lineCap = "butt";
                }
                let fs = 36 * s;
                ctx.font = MONT(800, fs);
                const room = innerW - 12 - bs - 80 * s;
                while (ctx.measureText(it.text).width > room && fs > 20) {
                  fs -= 1;
                  ctx.font = MONT(800, fs);
                }
                ctx.fillStyle = BRAND.ink;
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillText(it.text, bx + bs + 28 * s, ry + rh / 2 + 2);
              });
            },
          };
        }
        case "bars": {
          const rh = 86 * s;
          const g = 16 * s;
          const most = Math.max(1, ...b.rows.map((r) => r.value));
          return {
            h: b.rows.length * (rh + g) - g,
            draw: (x, y) => {
              const labelW = 420 * s;
              const valueW = 110 * s;
              const track = innerW - 12 - labelW - valueW;
              b.rows.forEach((r, i) => {
                const ry = y + i * (rh + g);
                ctx.fillStyle = r.me ? accent : BRAND.bone;
                ctx.beginPath();
                ctx.arc(x + 34 * s, ry + rh / 2, 30 * s, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = BRAND.ink;
                ctx.font = BUNGEE(32 * s);
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(String(i + 1), x + 34 * s, ry + rh / 2 + 2);
                let fs = 36 * s;
                ctx.font = MONT(900, fs);
                const label = r.label.toUpperCase();
                while (ctx.measureText(label).width > labelW - 100 * s && fs > 22) {
                  fs -= 1;
                  ctx.font = MONT(900, fs);
                }
                ctx.textAlign = "left";
                ctx.fillStyle = r.me ? accent : BRAND.bone;
                ctx.fillText(label, x + 84 * s, ry + rh / 2 + 2);
                const bw = Math.max(18 * s, track * (r.value / most));
                ctx.fillStyle = BRAND.ink;
                ctx.fillRect(x + labelW + 8, ry + 18 * s + 8, bw, rh - 36 * s);
                ctx.fillStyle = r.me ? accent : "#4a4a4a";
                ctx.fillRect(x + labelW, ry + 18 * s, bw, rh - 36 * s);
                ctx.font = BUNGEE(38 * s);
                ctx.fillStyle = BRAND.bone;
                ctx.fillText(String(r.value), x + labelW + bw + 18 * s, ry + rh / 2 + 3);
              });
            },
          };
        }
        case "grid4":
          return {
            h: 0,
            flex: true,
            draw: (x, y, h) => {
              const g = 26;
              const gw = (innerW - 12 - g) / 2;
              const gh = (h - g) / 2;
              b.ids.slice(0, 4).forEach((id, i) => {
                const px = x + (i % 2) * (gw + g);
                const py = y + Math.floor(i / 2) * (gh + g);
                ctx.fillStyle = accent;
                ctx.fillRect(px + 10, py + 10, gw, gh);
                ctx.fillStyle = BRAND.paper;
                ctx.fillRect(px, py, gw, gh);
                const img = photoById.get(id);
                if (img) cover(ctx, img, px + 10, py + 10, gw - 20, gh - 20);
                const label = (b.labels[i] ?? "").toUpperCase();
                if (!label) return;
                ctx.font = MONT(900, 30);
                const tw = Math.min(gw - 40, ctx.measureText(label).width + 32);
                ctx.fillStyle = BRAND.ink;
                ctx.fillRect(px + 22, py + gh - 22 - 52, tw, 52);
                ctx.fillStyle = BRAND.bone;
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillText(label, px + 38, py + gh - 22 - 25, tw - 32);
              });
            },
          };
        case "receipt": {
          const w = Math.min(innerW - 12, 800 * s);
          const fs = 33 * s;
          const lh = fs * 1.62;
          const top = 150 * s;
          const h = 40 * s + top + b.rows.length * lh + 40 * s + lh * 1.4 + 80 * s;
          return {
            h: h + 20 * s,
            draw: (x0, y) => {
              const x = x0 + (innerW - 12 - w) / 2;
              const edge = (ox: number, oy: number) => {
                ctx.beginPath();
                ctx.moveTo(ox, oy);
                ctx.lineTo(ox + w, oy);
                const teeth = 18;
                const tw = w / teeth;
                ctx.lineTo(ox + w, oy + h);
                for (let i = teeth; i > 0; i--) {
                  ctx.lineTo(ox + (i - 0.5) * tw, oy + h - 18 * s);
                  ctx.lineTo(ox + (i - 1) * tw, oy + h);
                }
                ctx.closePath();
              };
              ctx.fillStyle = accent;
              edge(x + 12, y + 12);
              ctx.fill();
              ctx.fillStyle = "#fbfaf6";
              edge(x, y);
              ctx.fill();
              ctx.fillStyle = BRAND.ink;
              ctx.textAlign = "center";
              ctx.textBaseline = "top";
              ctx.font = MONO(700, 46 * s);
              ctx.fillText(b.title.toUpperCase(), x + w / 2, y + 40 * s);
              ctx.font = MONO(400, 26 * s);
              ctx.fillText("* * * * * * * * * * * *", x + w / 2, y + 100 * s);
              const left = x + 46 * s;
              const right = x + w - 46 * s;
              let cy = y + 40 * s + top;
              ctx.font = MONO(400, fs);
              for (const [label, value] of b.rows) {
                ctx.textAlign = "left";
                ctx.fillText(label, left, cy, right - left - 190 * s);
                ctx.textAlign = "right";
                ctx.fillText(value, right, cy);
                cy += lh;
              }
              ctx.strokeStyle = BRAND.ink;
              ctx.lineWidth = 3;
              ctx.setLineDash([9, 9]);
              ctx.beginPath();
              ctx.moveTo(left, cy + 10 * s);
              ctx.lineTo(right, cy + 10 * s);
              ctx.stroke();
              ctx.setLineDash([]);
              cy += 40 * s;
              ctx.font = MONO(700, fs * 1.25);
              ctx.textAlign = "left";
              ctx.fillText(b.total[0], left, cy);
              ctx.textAlign = "right";
              ctx.fillText(b.total[1], right, cy);
            },
          };
        }
        case "calendar": {
          const w = innerW - 12;
          const first = new Date(Date.UTC(b.year, b.month - 1, 1)).getUTCDay();
          const offset = (first + 6) % 7;
          const days = new Date(Date.UTC(b.year, b.month, 0)).getUTCDate();
          const rowsN = Math.ceil((offset + days) / 7);
          const cell = (w - 60 * s) / 7;
          const cellH = Math.min(cell, 86 * s);
          const head = 104 * s;
          const wk = 52 * s;
          const h = 26 * s + head + wk + rowsN * cellH + 30 * s;
          return {
            h,
            draw: (x, y) => {
              hardBox(ctx, x, y, w, h, BRAND.bone, accent);
              const month = new Date(Date.UTC(b.year, b.month - 1, 15))
                .toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" })
                .toUpperCase();
              ctx.fillStyle = BRAND.ink;
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.font = MONT(900, 52 * s);
              ctx.fillText(`${month} ${b.year}`, x + 34 * s, y + 26 * s + head / 2);
              ctx.font = MONT(900, 26 * s);
              const tag = b.label.toUpperCase();
              const tw = ctx.measureText(tag).width + 32 * s;
              ctx.fillStyle = accent;
              ctx.fillRect(x + w - 34 * s - tw, y + 26 * s + head / 2 - 24 * s, tw, 48 * s);
              ctx.fillStyle = BRAND.ink;
              ctx.fillText(tag, x + w - 34 * s - tw + 16 * s, y + 26 * s + head / 2 + 1);
              const gx = x + 30 * s;
              const gy = y + 26 * s + head;
              ctx.textAlign = "center";
              ctx.font = MONT(800, 26 * s);
              ctx.fillStyle = "#5b5648";
              ["M", "T", "W", "T", "F", "S", "S"].forEach((d, i) =>
                ctx.fillText(d, gx + cell * i + cell / 2, gy + wk / 2),
              );
              for (let d = 1; d <= days; d++) {
                const i = offset + d - 1;
                const cx = gx + (i % 7) * cell + cell / 2;
                const cy = gy + wk + Math.floor(i / 7) * cellH + cellH / 2;
                if (d === b.mark) {
                  ctx.fillStyle = BRAND.ink;
                  ctx.beginPath();
                  ctx.arc(cx + 5, cy + 5, cellH * 0.46, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = accent;
                  ctx.beginPath();
                  ctx.arc(cx, cy, cellH * 0.46, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.strokeStyle = BRAND.ink;
                  ctx.lineWidth = 4;
                  ctx.stroke();
                }
                ctx.fillStyle = BRAND.ink;
                ctx.font = d === b.mark ? BUNGEE(34 * s) : MONT(700, 32 * s);
                ctx.fillText(String(d), cx, cy + 2);
              }
            },
          };
        }
        case "meter": {
          const h = 250 * s;
          return {
            h,
            draw: (x, y) => {
              const n = b.steps.length;
              const x0 = x + 60 * s;
              const x1 = x + innerW - 12 - 60 * s;
              const ty = y + 104 * s;
              ctx.fillStyle = accent;
              ctx.beginPath();
              ctx.roundRect(x0 - 30 * s, ty - 22 * s, x1 - x0 + 60 * s, 44 * s, 22 * s);
              ctx.fill();
              b.steps.forEach(([label, value], i) => {
                const cx = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
                ctx.fillStyle = BRAND.ink;
                ctx.beginPath();
                ctx.arc(cx, ty, 34 * s, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = BRAND.bone;
                ctx.lineWidth = 5;
                ctx.stroke();
                ctx.fillStyle = accent;
                ctx.font = BUNGEE(28 * s);
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(String(value), cx, ty + 2);
                ctx.fillStyle = BRAND.bone;
                ctx.font = MONT(800, 26 * s);
                ctx.textBaseline = "top";
                wrap(ctx, label.toUpperCase(), (x1 - x0) / Math.max(1, n - 1) + 20 * s)
                  .slice(0, 2)
                  .forEach((l, k) => ctx.fillText(l, cx, ty + 52 * s + k * 32 * s));
              });
              ctx.fillStyle = BRAND.bone;
              ctx.font = MONT(900, 34 * s);
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText("YOUR ENTRIES", x, y);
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

let thumbCanvas: HTMLCanvasElement | null = null;
let thumbQueue: Promise<unknown> = Promise.resolve();
/** A small JPEG of a poster, for a gallery. One at a time on one canvas, so forty designs don't hold forty full-size canvases. */
export function posterThumb(p: Poster, width = 270): Promise<string> {
  const job = thumbQueue.then(async () => {
    thumbCanvas ??= document.createElement("canvas");
    await renderPoster(thumbCanvas, p);
    const { w, h } = SIZE[p.format];
    // Halve it first, then shrink to size: one big step blurs the type.
    const mid = document.createElement("canvas");
    mid.width = w / 2;
    mid.height = h / 2;
    const m = mid.getContext("2d")!;
    m.imageSmoothingQuality = "high";
    m.drawImage(thumbCanvas, 0, 0, mid.width, mid.height);
    const small = document.createElement("canvas");
    small.width = width;
    small.height = Math.round((width * h) / w);
    const c = small.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(mid, 0, 0, small.width, small.height);
    return small.toDataURL("image/jpeg", 0.82);
  });
  thumbQueue = job.catch(() => undefined);
  return job;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Couldn't make the image"))),
      "image/png",
    ),
  );
}
