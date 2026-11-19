// Each uni's trip info pack: a phone-shaped PDF with the whole trip spec (the trip at a glance, the big moments, every
// day, what's in, how booking and refunds work, good to know, a page for parents, and their ambassador with a QR code
// to book). Built from the same itineraries, prices and rules as the trip pages, so they never disagree. No dates and
// no weekly price, on purpose (Ewan, 6 Nov 2026): dates move and the weekly price climbs, so the pack points to the
// trip page for both, and one pack serves every uni on the same trip. tripPackFor checks the price, days and route
// before a pack is shown or sent.
//
//   deno run -A make-packs.ts <work dir>                     # writes one HTML page per uni, photos sized down beside it
//   node print-packs.cjs <work dir> ../../../public/packs   # prints them to PDF
import QRCode from "npm:qrcode@1.5.4";

import { ITINERARIES } from "../../../supabase/functions/_shared/student/itineraries.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "../../../supabase/functions/_shared/student/money.ts";
import { afterTripLine, LADDER } from "../../../supabase/functions/_shared/student/trip.ts";
import { TRIPS } from "../../../supabase/functions/_shared/portal/trip-videos.ts";

const here = decodeURIComponent(new URL(".", import.meta.url).pathname);
const pub = decodeURIComponent(new URL("../../../public/", import.meta.url).pathname);
const out = Deno.args[0];
if (!out) throw new Error("Usage: make-packs.ts <work dir>");
// group: who's going, when it isn't "<uni> students". askLine: the back page's line under "Ask <name>".
type Uni = { uni: string; trip: string; ambassador: string; instagram: string | null; group?: string; askLine?: string };
// sleep: the line under "What's in" for a trip whose nights aren't all at Mad Monkey (Vietnam's boat and homestays).
type Art = { headline: string; places: string; flyIn: string; flyOut: string; govuk: string; cover: string; trip: string; parents: string; know: string; back: string; sleep?: string };
const cfg = JSON.parse(await Deno.readTextFile(`${here}packs.json`)) as { site: string; unis: Record<string, Uni>; trips: Record<string, Art> };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Photos go in sized down, so the PDF stays light enough to open on a phone.
await Deno.mkdir(`${out}/img`, { recursive: true });
const sized = new Map<string, Promise<string>>();
function photo(src: string) {
  if (!sized.has(src)) sized.set(src, size(src, sized.size));
  return sized.get(src)!;
}
async function size(src: string, i: number) {
  const name = `img/${i}.jpg`;
  let from = `${pub}${src}`;
  if (src.startsWith("http")) {
    const r = await fetch(src);
    if (!r.ok) throw new Error(`${src}: ${r.status}`);
    from = `${out}/img/raw-${i}`;
    await Deno.writeFile(from, new Uint8Array(await r.arrayBuffer()));
  }
  const done = await new Deno.Command("sips", { args: ["-s", "format", "jpeg", "-s", "formatOptions", "70", "-Z", "1100", from, "--out", `${out}/${name}`], stdout: "null", stderr: "piped" }).output();
  if (!done.success) throw new Error(`sips failed on ${src}: ${new TextDecoder().decode(done.stderr)}`);
  return name;
}
const logo = "logo.png";
await Deno.copyFile(`${pub}stories/logo-white.png`, `${out}/${logo}`);

const burst = (word: string, line: string) => {
  const pts = Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 ? 62 : 75;
    const a = (i / 32) * Math.PI * 2;
    return `${(75 + r * Math.cos(a)).toFixed(1)},${(75 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return `<div class="burst"><svg viewBox="0 0 150 150"><polygon points="${pts}" fill="#ccff01"/></svg><div><b>${esc(word)}</b><span>${esc(line)}</span></div></div>`;
};
// The last few words of a headline get the lime band.
const marked = (s: string) => {
  const [a, b] = s.includes(", ") ? [s.slice(0, s.indexOf(", ") + 1), s.slice(s.indexOf(", ") + 2)] : ["", s];
  return `${esc(a)} <span class="mark">${esc(b)}</span>`;
};

const css = `
@page { size: 540px 960px; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: Montserrat, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.page { width: 540px; height: 960px; position: relative; overflow: hidden; break-after: page }
.ink { background: #0a0a0a; color: #f5efe2 } .bone { background: #f5efe2; color: #0a0a0a } .lime { background: #ccff01; color: #0a0a0a }
.d { font-weight: 900; text-transform: uppercase; letter-spacing: -.02em; line-height: .92 }
.eye { font-weight: 800; font-size: 11px; letter-spacing: .16em; text-transform: uppercase }
.mark { background: linear-gradient(transparent .15em, #ccff01 .15em 1.1em, transparent 1.1em); color: #0a0a0a; padding: 0 .12em; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.lime .mark { background: linear-gradient(transparent .15em, #0a0a0a .15em 1.1em, transparent 1.1em); color: #ccff01 }
.pad { padding: 40px 36px 0 }
h2.d { font-size: 40px; margin-top: 10px }
.foot { position: absolute; left: 36px; right: 36px; bottom: 20px; display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; opacity: .5 }
.photo { position: absolute; left: 0; right: 0; top: 0; background: #222 center / cover no-repeat }

/* Cover */
.cover .photo { height: 640px }
.cover .photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,.55), rgba(10,10,10,0) 30%, rgba(10,10,10,0) 55%, #0a0a0a) }
.logo { position: absolute; top: 32px; left: 36px; width: 118px; z-index: 2 }
.cover .what { position: absolute; top: 40px; right: 36px; z-index: 2; background: #ccff01; color: #0a0a0a; padding: 6px 9px }
.burst { position: absolute; width: 150px; height: 150px; transform: rotate(-9deg); z-index: 2 }
.burst svg { position: absolute; inset: 0 }
.burst div { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; color: #0a0a0a }
.burst b { font-family: Bungee, Montserrat, sans-serif; font-weight: 400; font-size: 19px; line-height: 1 }
.burst span { font-weight: 800; font-size: 11.5px; margin-top: 3px }
.cover .burst { top: 470px; right: 22px }
.cover .text { position: absolute; left: 36px; right: 36px; bottom: 108px; z-index: 2 }
.tag { display: inline-block; background: #ccff01; color: #0a0a0a; padding: 6px 9px }
.cover h1 { margin-top: 14px }
.cover .sub { margin-top: 14px; font-weight: 700; font-size: 17px; line-height: 1.35 }
.bar { position: absolute; left: 0; right: 0; bottom: 0; height: 70px; display: flex; align-items: center; justify-content: space-between; padding: 0 36px; background: #ccff01; color: #0a0a0a }
.bar .d { font-size: 21px }

/* The trip */
.trip .photo { height: 190px }
.trip .pad { padding-top: 222px }
.pitch { margin-top: 14px; font-size: 15px; line-height: 1.5; font-weight: 500 }
.spec { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 18px }
.spec div { border: 2.5px solid #0a0a0a; padding: 8px 9px 9px }
.spec .eye { font-size: 8.5px; letter-spacing: .12em; opacity: .65 }
.spec b { display: block; font-size: 14px; font-weight: 800; line-height: 1.2; margin-top: 3px }
.route { margin-top: 22px }
.stops { margin-top: 8px; position: relative }
.stops::before { content: ""; position: absolute; left: 9px; top: 22px; bottom: 22px; width: 3px; background: #0a0a0a }
.stop { position: relative; display: flex; align-items: baseline; gap: 10px; padding: 10px 0 10px 36px; font-size: 18px; font-weight: 800 }
.stop::before { content: ""; position: absolute; left: 0; top: 11px; width: 21px; height: 21px; border-radius: 50%; background: #ccff01; border: 3px solid #0a0a0a }
/* Six stops or more (Vietnam's seven): tighter, so the route stays on its page. */
.stops.tight::before { top: 17px; bottom: 17px }
.tight .stop { padding: 6px 0 6px 36px; font-size: 16px }
.tight .stop::before { top: 7px }
.stop span { font-weight: 500; font-size: 14px }

/* The big moments */
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 12px; margin-top: 22px }
.grid figure .img { height: 178px; background: #222 center / cover no-repeat }
.grid figcaption { margin-top: 7px; font-weight: 800; font-size: 12.5px; text-transform: uppercase; line-height: 1.2; letter-spacing: .01em }
.grid figcaption::before { content: ""; display: inline-block; width: 8px; height: 8px; background: #ccff01; margin-right: 6px; vertical-align: 1px }
/* A big moment with no photo yet (Vietnam's nights out): its name across a lime tile, like the trip page. */
.grid figure .img.tile { background: #ccff01; display: grid; place-content: center; padding: 0 14px; text-align: center }
.grid figure .img.tile span { color: #0a0a0a; font-weight: 900; font-size: 25px; line-height: .95; letter-spacing: -.02em; text-transform: uppercase }

/* Day by day */
.days { margin-top: 14px }
.day { display: grid; grid-template-columns: 70px 1fr; gap: 12px; padding: 11px 0; border-bottom: 1.5px solid #d8d0bd }
.day .n .eye { font-size: 9px }
.day .n .d { font-size: 34px; margin-top: 2px }
.day .n small { display: block; margin-top: 4px; font-size: 10.5px; font-weight: 700 }
.day .place { font-size: 15px; font-weight: 800 }
.day .line { font-size: 12.8px; line-height: 1.42; font-weight: 500; margin-top: 3px }
.chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px }
.chips span { font-size: 9.8px; font-weight: 700; padding: 3px 6px; background: #0a0a0a; color: #f5efe2 }
.chips .meal { background: #ccff01; color: #0a0a0a }
.chips .go { background: transparent; color: #0a0a0a; border: 1.5px solid #0a0a0a; padding: 1.5px 5px }
/* Five days or fewer to a page: bigger, so the page fills. */
.roomy .day { padding: 17px 0 }
.roomy .day .n .d { font-size: 40px }
.roomy .place { font-size: 17px }
.roomy .line { font-size: 14.5px }
.roomy .chips span { font-size: 11px; padding: 4px 7px }
.roomy .chips .go { padding: 2.5px 6px }

/* What's in */
.ins { margin-top: 24px; display: grid; gap: 15px }
.ins div { display: grid; grid-template-columns: 28px 1fr; gap: 12px; font-size: 16px; font-weight: 700; line-height: 1.35 }
.ins i { width: 28px; height: 28px; border-radius: 50%; background: #0a0a0a; color: #ccff01; display: grid; place-content: center; font-style: normal; font-weight: 900; font-size: 14px }
.outs { margin-top: 26px; background: #0a0a0a; color: #f5efe2; padding: 16px 18px }
.outs ul { margin-top: 9px; list-style: none; display: grid; gap: 6px; font-size: 14.5px; font-weight: 600 }
.outs li::before { content: "–  "; font-weight: 900; color: #ccff01 }
.sleep { margin-top: 20px; font-size: 15px; font-weight: 700; line-height: 1.4 }

/* Booking */
.price-sub { margin-top: 8px; font-size: 14px; font-weight: 600; opacity: .8 }
.steps { margin-top: 20px; display: grid; gap: 15px }
.step { display: grid; grid-template-columns: 34px 1fr; gap: 12px }
.step > b { width: 34px; height: 34px; background: #ccff01; color: #0a0a0a; display: grid; place-content: center; font-weight: 900; font-size: 17px }
.step h3 { font-size: 17px; font-weight: 900; text-transform: uppercase; letter-spacing: -.01em }
.step p { font-size: 14px; line-height: 1.45; font-weight: 500; margin-top: 3px; opacity: .9 }
.ladder { margin-top: 8px; display: grid; gap: 4px }
.ladder div { display: grid; grid-template-columns: 22px 1fr; gap: 8px; align-items: center; font-size: 13.5px; font-weight: 700 }
.ladder i { width: 22px; height: 22px; border-radius: 50%; background: #f5efe2; color: #0a0a0a; display: grid; place-content: center; font-style: normal; font-weight: 900; font-size: 11.5px }
.free { margin-top: 7px; font-weight: 900; text-transform: uppercase; font-size: 13px; color: #ccff01 }
.change { margin-top: 20px; border: 2.5px solid #f5efe2; padding: 13px 15px }
.change ul { margin-top: 8px; padding-left: 16px; display: grid; gap: 5px; font-size: 13px; line-height: 1.4; font-weight: 500 }

/* Good to know */
.strip { position: absolute; left: 36px; right: 36px; bottom: 52px; height: 220px; background: #222 center / cover no-repeat }
.qa { margin-top: 22px; display: grid; gap: 19px }
.qa h3 { font-size: 16.5px; font-weight: 900 }
.qa p { font-size: 14.3px; line-height: 1.48; font-weight: 500; margin-top: 3px }

/* Parents */
.parents .photo { height: 300px }
.parents .photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,0) 50%, #0a0a0a) }
.parents .pad { padding-top: 290px; position: relative }
.lead { margin-top: 14px; font-size: 15px; line-height: 1.5; font-weight: 600 }
.ticks { margin-top: 16px; display: grid; gap: 10px }
.ticks div { display: grid; grid-template-columns: 22px 1fr; gap: 10px; font-size: 13.5px; line-height: 1.42; font-weight: 600 }
.ticks i { width: 22px; height: 22px; background: #ccff01; color: #0a0a0a; display: grid; place-content: center; font-style: normal; font-weight: 900; font-size: 12px }
.who { margin-top: 18px; font-size: 10.5px; line-height: 1.5; font-weight: 600; opacity: .6 }

/* Back */
.back .photo { bottom: 0 }
.back .photo::after { content: ""; position: absolute; inset: 0; background: rgba(10,10,10,.72) }
.back .inner { position: absolute; inset: 0; z-index: 2; padding: 92px 36px 0; text-align: center }
.back h2.d { font-size: 58px }
.back .ask { margin: 16px auto 0; max-width: 400px; font-size: 16px; line-height: 1.45; font-weight: 600 }
.back .ig { display: inline-block; margin-top: 12px; background: #ccff01; color: #0a0a0a; font-weight: 900; font-size: 17px; padding: 7px 12px }
.qr { margin: 40px auto 0; width: 200px; background: #fff; padding: 14px }
.qr svg { display: block; width: 100%; height: auto }
.back .scan { margin-top: 14px }
.back .url { margin-top: 6px; font-size: 13px; font-weight: 700 }
.small { position: absolute; left: 36px; right: 36px; bottom: 88px; z-index: 2; font-size: 10px; line-height: 1.5; font-weight: 600; opacity: .6; text-align: center }
`;

for (const [slug, u] of Object.entries(cfg.unis)) {
  const it = ITINERARIES[u.trip];
  const facts = TRIPS[u.trip];
  const art = cfg.trips[u.trip];
  if (!it || !facts || !art) throw new Error(`No itinerary, facts or art for ${u.trip}`);
  const link = `${cfg.site}/trip/${slug}`;
  const group = u.group ?? `${u.uni} students`;
  const price = gbp(facts.price_pence);
  const meals = it.included.find((x) => /breakfast|lunch|dinner/i.test(x)) ?? "";
  const qr = await QRCode.toString(`https://${link}?src=pack`, { type: "svg", margin: 0, color: { dark: "#0a0a0a", light: "#ffffff" } });
  const brand = `${esc(u.uni)} × Mad Monkey`;
  const perPage = Math.ceil(it.days.length / Math.ceil(it.days.length / 7));
  const dayPages: (typeof it.days)[] = [];
  for (let i = 0; i < it.days.length; i += perPage) dayPages.push(it.days.slice(i, i + perPage));
  const total = 8 + dayPages.length;
  let n = 1;
  const foot = () => `<div class="foot"><span>${brand}</span><span>${++n} / ${total}</span></div>`;
  const titleSize = Math.min(84, Math.floor(468 / ((u.trip.length + 1) * 0.74)));

  const pages = [
    // 1. Cover
    `<section class="page ink cover">
  <div class="photo" style="background-image:url('${await photo(art.cover)}')"></div>
  <img class="logo" src="${logo}" alt="Mad Monkey">
  <span class="eye what">The info pack</span>
  ${burst(it.badge.word, it.badge.line)}
  <div class="text">
    <span class="eye tag">${brand}</span>
    <h1 class="d" style="font-size:${titleSize}px">${esc(u.trip)}.</h1>
    <div class="sub">${facts.days} days · ${esc(art.places)} · ${esc(facts.route[0]!)} to ${esc(facts.route.at(-1)!)}</div>
  </div>
  <div class="bar"><span class="d">${price} all in</span><span class="d">${gbp(DEPOSIT_PENCE)} holds your spot</span></div>
</section>`,
    // 2. The trip
    `<section class="page bone trip">
  <div class="photo" style="background-image:url('${await photo(art.trip)}')"></div>
  <div class="pad">
    <div class="eye">The trip</div>
    <h2 class="d">${marked(art.headline)}</h2>
    <p class="pitch">${esc(it.pitch)}</p>
    <div class="spec">
      <div><span class="eye">Fly into</span><b>${esc(art.flyIn.split(" (")[0]!)}</b></div>
      <div><span class="eye">Fly home from</span><b>${esc(art.flyOut.split(" (")[0]!)}</b></div>
      <div><span class="eye">Length</span><b>${facts.days} days</b></div>
      <div><span class="eye">Price</span><b>${price} all in</b></div>
      <div><span class="eye">Who's going</span><b>${esc(group)}</b></div>
      <div><span class="eye">How active</span><b>${esc(it.physical.split(".")[0]!)}</b></div>
    </div>
    <div class="route"><div class="eye">The route</div>
      <div class="stops${it.stops.length > 5 ? " tight" : ""}">${it.stops.map((s) => `<div class="stop">${esc(s.name)}<span>${s.nights} ${s.nights === 1 ? "night" : "nights"}</span></div>`).join("")}</div>
    </div>
  </div>
  ${foot()}
</section>`,
    // 3. The big moments
    `<section class="page ink">
  <div class="pad">
    <div class="eye">Highlights</div>
    <h2 class="d">The big <span class="mark">moments.</span></h2>
    <div class="grid">${(
      await Promise.all(
        // The first six, in the itinerary's order: a big moment with no photo yet gets a lime tile with its name.
        it.highlights.slice(0, 6).map(async (h) =>
          h.photo
            ? `<figure><div class="img" style="background-image:url('${await photo(h.photo)}')"></div><figcaption>${esc(h.name)}</figcaption></figure>`
            : `<figure><div class="img tile"><span>${esc(h.name)}</span></div><figcaption>In the price</figcaption></figure>`,
        ),
      )
    ).join("")}</div>
  </div>
  ${foot()}
</section>`,
    // 4+. Day by day, each day with its date
    ...dayPages.map(
      (days) => `<section class="page bone">
  <div class="pad">
    <div class="eye">Day by day</div>
    <h2 class="d" style="font-size:34px">Days ${days[0]!.day}–${days.at(-1)!.day}</h2>
    <div class="days${perPage <= 5 ? " roomy" : ""}">${days
      .map(
        (d) => `<div class="day"><div class="n"><div class="eye">Day</div><div class="d">${d.day}</div></div><div><div class="place">${esc(d.place)}</div><div class="line">${esc(d.line)}</div><div class="chips">${[
          ...(d.included ?? []).map((x) => `<span>${esc(x)}</span>`),
          ...(d.meals ?? []).map((x) => `<span class="meal">${esc(x)}</span>`),
          ...(d.transport ? [`<span class="go">${esc(d.transport)}</span>`] : []),
        ].join("")}</div></div></div>`,
      )
      .join("")}</div>
  </div>
  ${foot()}
</section>`,
    ),
    // What's in
    `<section class="page lime">
  <div class="pad">
    <div class="eye">What's in</div>
    <h2 class="d">All in means <span class="mark">all this.</span></h2>
    <div class="ins">${it.included.map((x) => `<div><i>✓</i><span>${esc(x)}</span></div>`).join("")}</div>
    <div class="outs"><div class="eye">Not included</div><ul>${it.notIncluded.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <p class="sleep">${esc(art.sleep ?? "Every night's at a Mad Monkey hostel, with the rest of your group.")}</p>
  </div>
  ${foot()}
</section>`,
    // Booking and refunds
    `<section class="page ink">
  <div class="pad">
    <div class="eye">Booking</div>
    <h2 class="d" style="font-size:54px">${price}. <span class="mark">All in.</span></h2>
    <p class="price-sub">For the whole trip, per person. Flights not included.</p>
    <div class="steps">
      <div class="step"><b>1</b><div><h3>${gbp(DEPOSIT_PENCE)} holds your spot</h3><p>Book on the trip page. From then the spot's yours.</p></div></div>
      <div class="step"><b>2</b><div><h3>Pay the rest weekly or monthly</h3><p>Small card payments, all done 30 days before you go. Your dates and today's weekly price are on the trip page.</p></div></div>
      <div class="step"><b>3</b><div><h3>Bring your mates</h3><p>Every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off. And you unlock these as they book:</p>
        <div class="ladder">${LADDER.map((r) => `<div><i>${r.mates}</i><span>${esc(r.you)}</span></div>`).join("")}</div>
        <div class="free">Whoever brings the most mates goes free.</div>
        <p style="margin-top:8px">Then keep going: everyone on the trip gets ${esc(afterTripLine())}.</p></div></div>
    </div>
    <div class="change"><div class="eye">If plans change</div><ul>
      <li>The ${gbp(DEPOSIT_PENCE)} deposit isn't refundable.</li>
      <li>Payments after it come back in full until you've paid 35% of your trip, as long as it's more than 30 days before you go.</li>
      <li>Can't go? Pass your spot to a mate for free, up to the day before.</li>
      <li>If Mad Monkey cancels, you get everything back.</li>
    </ul></div>
  </div>
  ${foot()}
</section>`,
    // Good to know
    `<section class="page bone">
  <div class="pad">
    <div class="eye">Before you go</div>
    <h2 class="d">Good to <span class="mark">know.</span></h2>
    <div class="qa">
      <div><h3>Are flights included?</h3><p>No, you book your own. Fly into ${esc(art.flyIn)} for day 1, and home from ${esc(art.flyOut)} on day ${it.days.length}, the last day. Your dates are on the trip page. Landing the night before? That night's free.</p></div>
      <div><h3>Do I need travel insurance?</h3><p>Yes. It isn't included, so get your own before you fly.</p></div>
      <div><h3>What about visas?</h3><p>Entry rules change, so check ${esc(art.govuk)} for your passport before you book flights.</p></div>
      <div><h3>How much spending money?</h3><p>${esc(meals)} are in, plus lots of free drinks. Budget for your other meals, drinks and anything extra.</p></div>
      <div><h3>What if my mates aren't going?</h3><p>Come anyway. You're travelling with ${esc(group)} and a Mad Monkey crew from day 1. Nobody stays a stranger for long.</p></div>
      <div><h3>How old do I need to be?</h3><p>18 on the day the trip leaves. You can book at 17.</p></div>
    </div>
  </div>
  <div class="strip" style="background-image:url('${await photo(art.know)}')"></div>
  ${foot()}
</section>`,
    // For parents
    `<section class="page ink parents">
  <div class="photo" style="background-image:url('${await photo(art.parents)}')"></div>
  <div class="pad">
    <div class="eye">For your parents</div>
    <h2 class="d">Who's <span class="mark">running it?</span></h2>
    <p class="lead">Mad Monkey has run hostels across Southeast Asia since 2011: 25+ hostels in 7 countries, rated 4.9/5 by 53,000+ travellers.</p>
    <div class="ticks">
      <div><i>✓</i><span>Every bed, boat and transfer is booked before anyone lands.</span></div>
      <div><i>✓</i><span>A local Mad Monkey crew is there 24/7, the whole way round.</span></div>
      <div><i>✓</i><span>Paid in small amounts over months, with clear refund rules.</span></div>
      <div><i>✓</i><span>Everyone's 18 or over, and the group travels together the whole way.</span></div>
    </div>
    <p class="who">Run by Mad Monkey Hostels, 10 Anson Road, #28-01 International Plaza, Singapore 079903. Full terms: ${esc(cfg.site)}/terms</p>
  </div>
  ${foot()}
</section>`,
    // Back: their ambassador and the QR code to book
    `<section class="page ink back">
  <div class="photo" style="background-image:url('${await photo(art.back)}')"></div>
  <div class="inner">
    <div class="eye">Questions?</div>
    <h2 class="d">Ask ${esc(u.ambassador)}.</h2>
    <p class="ask">${esc(u.askLine ?? `Your ${u.uni} ambassador. Message any time, about anything on the trip.`)}</p>
    ${u.instagram ? `<span class="ig">@${esc(u.instagram)}</span>` : ""}
    <div class="qr">${qr}</div>
    <div class="eye scan">Scan to book your spot</div>
    <div class="url">${esc(link)}</div>
  </div>
  <p class="small">Prices in pounds, per person. Flights and travel insurance are not included. Full terms: ${esc(cfg.site)}/terms</p>
  <div class="bar"><span class="d">${esc(u.trip)} · ${facts.days} days</span><span class="d">${gbp(DEPOSIT_PENCE)} holds it</span></div>
</section>`,
  ];

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(u.uni)} uni trip: the info pack</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bungee&family=Montserrat:wght@500;600;700;800;900&display=swap"><style>${css}</style></head><body>
${pages.join("\n")}
</body></html>`;
  await Deno.writeTextFile(`${out}/${slug}.html`, html);
  console.log(slug, u.trip, `${pages.length} pages`);
}
