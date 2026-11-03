// Each uni's trip plan: a two-page PDF of what they'll get up to, linked from the giveaway welcome message.
// Built from the same itineraries as the trip pages, so they never disagree. No dates or weekly prices: those move,
// so the PDF points to the trip page for them. The price, days and route are checked by tripPlanFor before a link goes out.
//
//   deno run --allow-read --allow-write make-plans.ts <work dir>        # writes one HTML page per uni
//   node print-plans.cjs <work dir> ../../../public/plans               # prints them to PDF
import { ITINERARIES } from "../../../supabase/functions/_shared/student/itineraries.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "../../../supabase/functions/_shared/student/money.ts";
import { TRIPS } from "../../../supabase/functions/_shared/portal/trip-videos.ts";

const here = decodeURIComponent(new URL(".", import.meta.url).pathname);
const pub = decodeURIComponent(new URL("../../../public/", import.meta.url).pathname);
const out = Deno.args[0];
if (!out) throw new Error("Usage: make-plans.ts <work dir>");
const cfg = JSON.parse(await Deno.readTextFile(`${here}plans.json`)) as {
  site: string;
  unis: Record<string, { uni: string; trip: string; ambassador: string; instagram: string | null; photo: string }>;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const base64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const logo = `data:image/png;base64,${base64(await Deno.readFile(`${pub}stories/logo-white.png`))}`;

const css = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0 }
body { font-family: Montserrat, Arial, sans-serif; color: #0a0a0a; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.page { width: 210mm; height: 297mm; position: relative; overflow: hidden; background: #f5efe2; page-break-after: always }
.hero { height: 98mm; position: relative; background: #0a0a0a center / cover no-repeat; color: #f5efe2 }
.hero::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,.55), rgba(10,10,10,.15) 40%, rgba(10,10,10,.85)) }
.hero > * { position: relative; z-index: 1 }
.logo { position: absolute; top: 11mm; left: 14mm; width: 34mm }
.hero .text { position: absolute; left: 14mm; right: 14mm; bottom: 10mm }
.eyebrow { display: inline-block; background: #ccff01; color: #0a0a0a; font-weight: 900; font-size: 9.5pt; letter-spacing: .04em; text-transform: uppercase; padding: 1.4mm 3mm }
h1 { font-weight: 900; font-size: 44pt; line-height: 1; text-transform: uppercase; margin-top: 3mm; letter-spacing: -.01em }
.route { font-weight: 700; font-size: 11pt; margin-top: 3mm }
.body { padding: 9mm 14mm 0 }
.pitch { font-size: 10.5pt; line-height: 1.5; font-weight: 500 }
h2 { font-weight: 900; font-size: 11pt; text-transform: uppercase; letter-spacing: .03em; margin: 7mm 0 3mm }
.chips { display: flex; flex-wrap: wrap; gap: 2mm }
.chips span { background: #0a0a0a; color: #f5efe2; font-weight: 700; font-size: 8.5pt; padding: 1.6mm 2.6mm }
.cols { display: grid; grid-template-columns: 1.35fr 1fr; gap: 8mm }
ul { padding: 0; list-style: none; display: grid; gap: 1.6mm; font-size: 9pt; line-height: 1.4; font-weight: 500 }
li { padding-left: 5mm; position: relative }
.in li::before { content: "✓"; position: absolute; left: 0; font-weight: 900 }
.out li::before { content: "–"; position: absolute; left: 0; font-weight: 900 }
.how { position: absolute; left: 14mm; right: 14mm; bottom: 12mm; background: #0a0a0a; color: #f5efe2; padding: 6mm 7mm; box-shadow: 2.4mm 2.4mm 0 #ccff01 }
.how .price { font-weight: 900; font-size: 20pt; line-height: 1 }
.how .price small { font-size: 10pt; font-weight: 700 }
.steps { display: grid; gap: 2mm; margin-top: 4mm; font-size: 10pt; font-weight: 600 }
.steps b { display: inline-grid; place-items: center; width: 6mm; height: 6mm; background: #ccff01; color: #0a0a0a; font-weight: 900; font-size: 9pt; margin-right: 2.5mm }
.link { margin-top: 4mm; font-size: 9pt; font-weight: 700; color: #ccff01 }
.days { padding: 12mm 14mm 0 }
.days h2 { margin-top: 0; font-size: 18pt }
.day { display: grid; grid-template-columns: 15mm 1fr; gap: 3mm; padding: 2.3mm 0; border-bottom: .3mm solid #d8d0bd }
.day .n { font-weight: 900; font-size: 9pt; text-transform: uppercase }
.day .place { font-weight: 800; font-size: 9.5pt }
.day .line { font-size: 9pt; line-height: 1.4; font-weight: 500; margin-top: .6mm }
.ask { position: absolute; left: 14mm; right: 14mm; bottom: 20mm; background: #ff01aa; color: #0a0a0a; padding: 5mm 6mm; font-weight: 800; font-size: 11pt; line-height: 1.35; box-shadow: 2.4mm 2.4mm 0 #0a0a0a }
.fine { position: absolute; left: 14mm; right: 14mm; bottom: 9mm; font-size: 7.5pt; font-weight: 600; color: #6b6555 }
`;

for (const [slug, u] of Object.entries(cfg.unis)) {
  const it = ITINERARIES[u.trip];
  const facts = TRIPS[u.trip];
  if (!it || !facts) throw new Error(`No itinerary or facts for ${u.trip}`);
  const photo = `data:image/jpeg;base64,${base64(await Deno.readFile(`${pub}${u.photo}`))}`;
  const link = `${cfg.site}/trip/${slug}`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800;900&display=swap"><style>${css}</style></head><body>
<section class="page">
  <div class="hero" style="background-image:url('${photo}')">
    <img class="logo" src="${logo}" alt="Mad Monkey">
    <div class="text">
      <span class="eyebrow">${esc(u.uni)} uni trip</span>
      <h1>${esc(u.trip)}.</h1>
      <div class="route">${facts.days} days · ${facts.route.map(esc).join(" → ")}</div>
    </div>
  </div>
  <div class="body">
    <p class="pitch">${esc(it.pitch)}</p>
    <h2>The big moments</h2>
    <div class="chips">${it.highlights.map((h) => `<span>${esc(h.name)}</span>`).join("")}</div>
    <div class="cols">
      <div><h2>What's in</h2><ul class="in">${it.included.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div><h2>Not included</h2><ul class="out">${it.notIncluded.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>
  </div>
  <div class="how">
    <div class="price">${gbp(facts.price_pence)} <small>for the whole trip</small></div>
    <div class="steps">
      <div><b>1</b>${gbp(DEPOSIT_PENCE)} holds your spot</div>
      <div><b>2</b>Pay the rest weekly or monthly</div>
      <div><b>3</b>Every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off. Most mates goes free.</div>
    </div>
    <div class="link">Dates, spots and today's weekly price: ${link}</div>
  </div>
</section>
<section class="page">
  <div class="days">
    <h2>Day by day</h2>
    ${it.days.map((d) => `<div class="day"><div class="n">Day ${d.day}</div><div><div class="place">${esc(d.place)}</div><div class="line">${esc(d.line)}</div></div></div>`).join("")}
  </div>
  <div class="ask">Questions? Message ${esc(u.ambassador)}, your ${esc(u.uni)} ambassador${u.instagram ? `, on Instagram: @${esc(u.instagram)}` : ""}.<br>Book your spot: ${link}</div>
  <div class="fine">Prices in pounds. Flights and travel insurance are not included. Full terms: ${cfg.site}/terms</div>
</section>
</body></html>`;
  await Deno.writeTextFile(`${out}/${slug}.html`, html);
  console.log(slug, u.trip, it.days.length, "days");
}
