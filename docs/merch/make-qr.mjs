// QR codes for the sticker sheet and the merch. Run from the repo root:
//   node docs/merch/make-qr.mjs                       (current site address)
//   SITE=https://your-new-domain.com node docs/merch/make-qr.mjs   (once the domain is live)
// Writes an SVG (for the printer) and a 1200px PNG (for anyone who needs a picture) for each code into docs/merch/qr/.
// ?src= tags each code, so the desk's Giveaway page shows which sticker or item a sign-up came from.
import QRCode from "qrcode";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITE = (process.env.SITE ?? "https://all-in-concierge.lovable.app").replace(/\/$/, "");
const OUT = new URL("./qr/", import.meta.url);
mkdirSync(OUT, { recursive: true });

// Stickers go to the giveaway's front door, where students pick their uni: one sticker works at every uni,
// including unis that go live after printing.
const STICKERS = ["win", "thailand", "laos", "vietnam", "cambodia", "bali"];
// Hand-outs that aren't tied to one uni land there too.
const HANDOUTS = ["tote", "table-tent", "beer-pong", "cards"];
// Kit an ambassador wears or carries points at their own uni.
const UNIS = (process.env.UNIS ?? "exeter,loughborough").split(",").map((s) => s.trim()).filter(Boolean);

const codes = [
  ...STICKERS.map((s) => [`sticker-${s}`, `${SITE}/win?src=sticker-${s}`]),
  ["sticker-top-banana", "https://madmonkeyhostels.com/all-in-trips?utm_source=uni-ambassadors&utm_medium=sticker&utm_campaign=top-banana"],
  ...HANDOUTS.map((s) => [s, `${SITE}/win?src=${s}`]),
  ...UNIS.flatMap((u) => [
    [`hoodie-${u}`, `${SITE}/win/${u}?src=hoodie`],
    [`crew-card-${u}`, `${SITE}/win/${u}?src=crew-card`],
    [`flag-${u}`, `${SITE}/win/${u}?src=flag`],
    [`trip-tee-${u}`, `${SITE}/trip/${u}`],
  ]),
];

// Q-level error correction: a scuffed or curved sticker still scans. Two-square white border built in.
const opts = { errorCorrectionLevel: "Q", margin: 2, color: { dark: "#0a0a0a", light: "#ffffff" } };
const index = [];
for (const [name, url] of codes) {
  writeFileSync(new URL(`${name}.svg`, OUT), await QRCode.toString(url, { ...opts, type: "svg" }));
  await QRCode.toFile(fileURLToPath(new URL(`${name}.png`, OUT)), url, { ...opts, width: 1200 });
  index.push(`| ${name} | ${url} |`);
}
writeFileSync(
  new URL("README.md", OUT),
  `# QR codes\n\nMade by \`node docs/merch/make-qr.mjs\` for ${SITE}. Print the SVGs; keep at least 2 cm across and the white border on.\n\n| File | Goes to |\n|---|---|\n${index.join("\n")}\n`,
);
console.log(`${codes.length} codes for ${SITE}`);
