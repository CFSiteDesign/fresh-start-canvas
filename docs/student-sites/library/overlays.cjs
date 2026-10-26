// Text overlays and end cards for the mixed edits, drawn as 1080 x 1920 PNGs in the brand's type.
const { chromium } = require(process.env.HOME + "/collective-partnerships-desk/node_modules/playwright");
const out = process.argv[2];
const LOGO = `data:image/png;base64,${require("fs").readFileSync(process.argv[3]).toString("base64")}`;
const FONT = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bungee&family=Montserrat:wght@600;700;800;900&display=swap">`;
const base = `*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:Montserrat,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{position:absolute;left:72px;right:72px;display:flex;flex-direction:column;align-items:flex-start;gap:10px}
.l{font-weight:900;font-size:104px;line-height:1;text-transform:uppercase;letter-spacing:-0.01em;color:#f5efe2;text-shadow:0 6px 0 #0a0a0a,0 0 40px rgba(0,0,0,.55)}
.h{background:#ccff01;color:#0a0a0a;padding:6px 22px 2px;text-shadow:none;box-shadow:10px 10px 0 #0a0a0a}
.p{background:#ff01aa;color:#0a0a0a;padding:6px 22px 2px;text-shadow:none;box-shadow:10px 10px 0 #0a0a0a}
.y{background:#ffc000;color:#0a0a0a;padding:6px 22px 2px;text-shadow:none;box-shadow:10px 10px 0 #0a0a0a}`;
const hook = (lines, top = 260) => `<html><head>${FONT}<style>${base}</style></head><body><div class="wrap" style="top:${top}px">${lines.map(([t, c]) => `<div class="l ${c ?? ""}">${t}</div>`).join("")}</div></body></html>`;
const rays = `background:#0a0a0a;background-image:repeating-conic-gradient(from -90deg at 50% 112%,#161616 0deg 7deg,#0a0a0a 7deg 14deg)`;
const end = ({ eyebrow, lines, sub, fine }) => `<html><head>${FONT}<style>${base}
body{${rays}}
.logo{position:absolute;left:72px;top:72px;width:300px}
.ad{position:absolute;right:72px;top:84px;background:#f5efe2;color:#0a0a0a;font-weight:800;font-size:28px;padding:10px 18px}
.eye{font-weight:900;font-size:40px;text-transform:uppercase;background:#00fef3;color:#0a0a0a;padding:10px 22px;box-shadow:8px 8px 0 #000}
.big{font-weight:900;font-size:128px;line-height:1;text-transform:uppercase;color:#f5efe2}
.big .h{display:inline-block;margin-top:14px;white-space:nowrap}
.sub{font-weight:800;font-size:54px;color:#f5efe2;margin-top:30px}
.cta{position:absolute;left:72px;right:72px;bottom:200px;background:#f5efe2;border:6px solid #0a0a0a;box-shadow:14px 14px 0 #ccff01;padding:40px 36px;font-weight:900;font-size:66px;text-transform:uppercase;color:#0a0a0a}
.fine{position:absolute;left:72px;right:72px;bottom:72px;font-weight:600;font-size:27px;line-height:1.35;color:#b9b3a4}
</style></head><body><img class="logo" src="${LOGO}"><div class="ad">#AD · MAD MONKEY AMBASSADOR</div>
<div class="wrap" style="top:560px">${eyebrow ? `<div class="eye">${eyebrow}</div>` : ""}<div class="big">${lines.map(([t, c]) => (c ? `<span class="${c}">${t}</span>` : `${t}<br>`)).join("")}</div><div class="sub">${sub}</div></div>
<div class="cta">Link in my bio</div>${fine ? `<div class="fine">${fine}</div>` : ""}</body></html>`;

const FINE = "Free to enter, no purchase necessary. 18+ students at participating UK unis. This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.";
const PAGES = {
  "win-hook": hook([["Students can"], ["win a free", "h"], ["trip.", "h"]]),
  "win-nights": hook([["7 free nights"], ["every month.", "p"]], 1180),
  "win-term": hook([["A free trip"], ["every term.", "y"]], 1180),
  "win-end": end({ eyebrow: "Free to enter", lines: [["Win a"], ["free trip.", "h"]], sub: "Takes 10 seconds.", fine: FINE }),
  "trip-hook": hook([["POV: you said"], ["yes to the", "h"], ["uni trip.", "h"]]),
  "trip-end": end({ eyebrow: "Our uni trip", lines: [["Southeast"], ["Asia.", "h"]], sub: "£50 holds your spot.", fine: "" }),
  "mates-hook1": hook([["Day 1:"], ["strangers.", "p"]]),
  "mates-hook2": hook([["Day 3:"], ["best mates.", "h"]]),
  "mates-end": end({ eyebrow: "Mad Monkey trips", lines: [["See the world"], ["with mates.", "h"]], sub: "A crew of about 20, zero planning.", fine: "" }),
};

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [name, html] of Object.entries(PAGES)) {
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${name}.png`, omitBackground: !name.endsWith("-end") });
    console.log(name);
  }
  await browser.close();
})();
