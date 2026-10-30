// The words for the "How the trip works" videos: one transparent 1080 x 1920 PNG per element.
// Usage: node explainer-layers.cjs <work dir> public/stories/logo-white.png <uni slug>
const { chromium } = require(process.env.HOME + "/collective-partnerships-desk/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const [dir, logoFile, key] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "explainer.json")));
const u = data.unis[key];
const t = data.trips[u.trip];
const LOGO = `data:image/png;base64,${fs.readFileSync(logoFile).toString("base64")}`;

const css = `
*{margin:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;background:transparent;font-family:Montserrat,sans-serif;-webkit-font-smoothing:antialiased}
:root{--black:#0a0a0a;--cream:#f5efe2;--lime:#ccff01;--pink:#ff01aa;--yellow:#ffc000;--cyan:#00fef3;--ray:#161616}
.f{position:absolute;inset:0;width:1080px;height:1920px;overflow:hidden;container-type:inline-size;color:var(--cream)}
.shade{position:absolute;inset:0 0 45% 0;background:linear-gradient(180deg,rgba(0,0,0,.55),rgba(0,0,0,0))}
.scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.5),rgba(0,0,0,.28) 55%,rgba(0,0,0,.55))}
.ad{position:absolute;top:9.6%;right:4%;background:var(--cream);color:var(--black);font-weight:800;font-size:3cqw;line-height:1;padding:1.1cqw 1.7cqw;white-space:nowrap}
.w{position:absolute;left:6.6cqw;right:5cqw;top:13.8%;display:flex;flex-direction:column;align-items:flex-start;gap:1cqw}
.l{font-weight:900;font-size:9.4cqw;line-height:1.02;text-transform:uppercase;letter-spacing:-.01em;text-shadow:0 .6cqw 0 var(--black),0 0 4cqw rgba(0,0,0,.45);white-space:nowrap}
.m{font-size:7.5cqw}
.h,.p,.y,.c{color:var(--black);text-shadow:none;padding:.6cqw 2cqw .2cqw;box-shadow:.95cqw .95cqw 0 var(--black)}
.h{background:var(--lime)}.p{background:var(--pink)}.y{background:var(--yellow)}.c{background:var(--cyan)}
.low{top:auto;bottom:21%}
.fine{position:absolute;left:6.6cqw;right:6.6cqw;bottom:19%;background:rgba(10,10,10,.82);font-weight:700;font-size:3.5cqw;line-height:1.3;padding:1.4cqw 2cqw}
.stops{display:flex;flex-direction:column;gap:5cqw;align-self:stretch}
.stop{display:flex;flex-direction:column;align-items:flex-start;gap:1.1cqw}
.stop b{font-weight:900;font-size:6.6cqw;line-height:1;text-transform:uppercase;background:var(--lime);color:var(--black);padding:.8cqw 1.8cqw .5cqw;box-shadow:.8cqw .8cqw 0 var(--black);white-space:nowrap}
.stop span{font-weight:700;font-size:5.2cqw;line-height:1.15;background:rgba(10,10,10,.8);padding:.8cqw 1.8cqw}
.steps{display:flex;flex-direction:column;gap:2cqw;align-self:stretch;margin-top:2.4cqw}
.step{display:flex;align-items:center;gap:2.4cqw;background:var(--cream);color:var(--black);font-weight:800;font-size:5.1cqw;line-height:1.1;padding:2.2cqw 2.4cqw;box-shadow:.95cqw .95cqw 0 var(--black)}
.step i{flex:none;font-style:normal;font-weight:900;width:7.4cqw;height:7.4cqw;display:grid;place-items:center;background:var(--black);color:var(--lime);font-size:4.6cqw;line-height:1}
.end{position:absolute;inset:0;background-color:var(--black);background-image:repeating-conic-gradient(from -90deg at 50% 112%,var(--ray) 0deg 7deg,var(--black) 7deg 14deg)}
.end .logo{position:absolute;left:6.6cqw;top:9.2%;width:25cqw;height:auto}
.end .w{top:27%;gap:1.6cqw}
.end .sub{font-weight:800;font-size:5cqw;line-height:1.2;margin-top:2.6cqw}
.end .cta{position:absolute;left:6.6cqw;right:6.6cqw;bottom:19%;background:var(--cream);color:var(--black);font-weight:900;font-size:7cqw;line-height:1;text-align:center;text-transform:uppercase;padding:3.6cqw 2cqw;box-shadow:1.3cqw 1.3cqw 0 var(--lime)}
`;
const end = (name, cta) => `<div class="end" data-l="${name}"><img class="logo" src="${LOGO}"><span class="ad">#AD · MAD MONKEY AMBASSADOR</span>
  <div class="w"><span class="l m c" style="font-size:5.4cqw">${u.own} trip</span><span class="l h">${t.country}.</span><span class="sub">£50 holds your spot.</span></div>
  <div class="cta">${cta}</div></div>`;
const html = `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&display=swap"><style>${css}</style></head><body><div class="f">
  <div class="shade" data-l="shade"></div>
  <div class="scrim" data-l="scrim"></div>
  <span class="ad" data-l="ad">#AD · MAD MONKEY AMBASSADOR</span>
  <div class="w" data-l="hook"><span class="l" data-fit>${u.uni} is</span><span class="l h">going to</span><span class="l h">${t.country}.</span></div>
  <div class="w low" data-l="coming"><span class="l p">You coming?</span></div>
  <div class="w"><span class="l" data-l="l1">${t.days} days.</span><span class="l" data-l="l2">${t.stops.length} stops.</span><span class="l m h" data-l="l3">Zero planning.</span></div>
  <div class="w"><div class="stops">${t.stops.map(([s, what], i) => `<div class="stop" data-l="s${i + 1}"><b>${s}</b><span>${what}</span></div>`).join("")}</div></div>
  <div class="w"><span class="l m" data-l="b1">Beds.</span><span class="l m" data-l="b2">Transport.</span><span class="l m h" data-l="b3">Every activity.</span><span class="l m y" data-l="b4">24/7 local crew.</span></div>
  <div class="fine" data-l="fine">Not included: ${t.notIncluded}.</div>
  <div class="w"><span class="l m c" style="font-size:6.4cqw" data-l="head">£${t.price}. How it works.</span>
    <div class="steps"><div class="step" data-l="st1"><i>1</i>£50 holds your spot</div><div class="step" data-l="st2"><i>2</i>Pay the rest weekly</div><div class="step" data-l="st3"><i>3</i>Your mates get £15 off</div></div></div>
  <div class="w low" data-l="free"><span class="l m p" style="font-size:6cqw">Most mates goes free</span></div>
  ${end("end-story", "Tap the link")}
  ${end("end-bio", "Link in my bio")}
</div></body></html>`;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const out = path.join(dir, "layers", key);
  fs.mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  // A long uni name shrinks until it fits the frame.
  await page.evaluate(() => {
    document.querySelectorAll("[data-fit]").forEach((e) => {
      let cqw = 9.4;
      while (e.getBoundingClientRect().width > 948 && cqw > 5) {
        cqw -= 0.1;
        e.style.fontSize = `${cqw}cqw`;
      }
    });
  });
  const names = await page.$$eval("[data-l]", (els) => els.map((e) => e.dataset.l));
  for (const n of names) {
    await page.evaluate((name) => {
      document.querySelectorAll("[data-l]").forEach((e) => (e.style.visibility = e.dataset.l === name ? "visible" : "hidden"));
    }, n);
    await page.screenshot({ path: path.join(out, `${n}.png`), omitBackground: true });
  }
  await browser.close();
  console.log(key, names.length, "layers");
})();
