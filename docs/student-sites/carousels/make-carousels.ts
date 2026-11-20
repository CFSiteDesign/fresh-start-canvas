// The trip carousels: five Instagram carousels per trip (why this trip, the adventure side, the nightlife, the plan,
// how it works), one a week on the Marketing tab (src/components/portal/TripCarousel.tsx). One set per destination,
// shared by every uni going there, so no uni names, dates or weekly prices on the slides; the caption carries the
// uni and the link. Every line is from the trip's day-by-day plan (supabase/functions/_shared/student/itineraries.ts).
// The price, days and route on the slides are checked against the live trip by tripCarouselsFor before they show.
// A creator ambassador (not at a uni, bringing their own mates and followers, like Amber's Crew) gets the same slides
// with the uni words swapped (WORDS below), in public/ambassador/carousels/<trip>-creator. Give that run its own work dir.
//
//   deno run -A make-carousels.ts <work dir>                                   # one HTML page per carousel, photos sized
//   node print-carousels.cjs <work dir> ../../../public/ambassador/carousels   # each slide to a 1080x1350 JPEG
//
//   deno run -A make-carousels.ts <creator work dir> --creator                 # the creator's: <trip>-creator-<id>.html
//   node print-carousels.cjs <creator work dir> ../../../public/ambassador/carousels   # to <trip>-creator/<id>-<n>.jpg
//
// Add --only=Vietnam (or a comma list) to make just those trips' pages, so a new trip leaves the others' slides alone.

import { CAROUSELS, type CarouselId } from "../../../supabase/functions/_shared/portal/trip-carousels.ts";
import { TRIPS } from "../../../supabase/functions/_shared/portal/trip-videos.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "../../../supabase/functions/_shared/student/money.ts";

const pub = decodeURIComponent(new URL("../../../public/", import.meta.url).pathname);
const creator = Deno.args.includes("--creator");
const only = Deno.args.find((a) => a.startsWith("--only="))?.slice("--only=".length).split(",");
const out = Deno.args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("Usage: make-carousels.ts <work dir> [--creator] [--only=Trip,Trip]");

const CDN = "https://madmonkey-wp.sgp1.cdn.digitaloceanspaces.com";
const ASSETS = "https://madmonkeyhostels.com/all-in-trips/assets";

type Slide =
  | { kind: "cover"; photo: string; eyebrow: string; title: string; sub?: string }
  | { kind: "photo"; photo: string; n?: string; tag?: string; title: string; body: string }
  | { kind: "text"; bg: "ink" | "lime" | "bone"; big: string; title: string; body: string | string[] }
  | { kind: "cta" };

// The only words on the slides that say uni, and what a creator's slides say instead (--creator).
const WORDS = creator
  ? {
    why: "5 reasons this is *the* trip",
    crew: "Your crew",
    crewBody: "You go with a crew of people up for the same summer, and a Mad Monkey crew is there 24/7.",
    mostMates: "Whoever brings the most mates on the trip gets their trip free.",
    bar: "Mad Monkey trips",
  }
  : {
    why: "5 reasons this is *the* uni trip",
    crew: "Your uni crew",
    crewBody: "You go with people from your uni, and a Mad Monkey crew is there 24/7.",
    mostMates: "Whoever brings the most mates at your uni gets their trip free.",
    bar: "Uni trips",
  };

// *word* gets the lime band.
const W = (n: number) => `${n} ${n === 1 ? "mate" : "mates"}`;
const weekly = { kind: "photo" as const, title: "Pay it off weekly", body: `${gbp(DEPOSIT_PENCE)} holds your spot. The rest goes in small weekly or monthly payments.` };
const crew = { kind: "photo" as const, title: WORDS.crew, body: WORDS.crewBody };
const how = (cover: string): Slide[] => [
  { kind: "cover", photo: cover, eyebrow: "It's easy", title: "How to get on *the trip*" },
  { kind: "text", bg: "lime", big: gbp(DEPOSIT_PENCE), title: "Holds your spot", body: "Book on the trip page. From then, the spot's yours." },
  { kind: "text", bg: "ink", big: "Weekly", title: "Pay the rest bit by bit", body: "Small weekly or monthly payments, all done 30 days before you go." },
  { kind: "text", bg: "bone", big: gbp(FRIEND_DISCOUNT_PENCE), title: "Off for every mate", body: `Every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off. Bring ${W(4)} and you get £60 off too.` },
  { kind: "text", bg: "ink", big: "Free", title: "Most mates goes free", body: WORDS.mostMates },
  { kind: "cta" },
];

const SLIDES: Record<"Indonesia" | "Cambodia" | "Vietnam", Record<CarouselId, Slide[]>> = {
  Indonesia: {
    why: [
      { kind: "cover", photo: "stories/film/sunset-backflip.jpg", eyebrow: "Indonesia · 12 days", title: WORDS.why },
      { kind: "photo", photo: "stories/indonesia-gili.jpg", n: "1", title: "Zero planning", body: "Every bed, boat and transfer is booked before you land. You just turn up." },
      { ...crew, photo: `${CDN}/tours/PSX1UK/1780404760900-3.JPG`, n: "2" },
      { kind: "photo", photo: `${ASSETS}/hl-foam-party-Dj1CtWwE.jpg`, n: "3", title: "Nights out and adventures", body: "A boat party and a foam party, then a sunrise volcano hike and three days of surf camp." },
      { kind: "photo", photo: "stories/film/coast.jpg", n: "4", title: "4 islands in 12 days", body: "Uluwatu, Nusa Lembongan, Gili T and Lombok, all in one trip." },
      { ...weekly, photo: "stories/film/pool-day.jpg", n: "5" },
      { kind: "cta" },
    ],
    adventure: [
      { kind: "cover", photo: "stories/film/volcano-sunset.jpg", eyebrow: "Indonesia · the adventure side", title: "Not just a *party* trip" },
      { kind: "photo", photo: `${ASSETS}/hl-mt-batur-DISzDskn.jpg`, tag: "Day 2", title: "Sunrise on a volcano", body: "A very early start for the Mt Batur sunrise trek. Then sauna, hot tub and ice bath to recover." },
      { kind: "photo", photo: `${ASSETS}/hl-snorkeling-Bwm7Bfwr.jpg`, tag: "Day 4", title: "Swim with manta rays", body: "Out early to snorkel with manta rays off Nusa Penida." },
      { kind: "photo", photo: `${ASSETS}/hl-nusa-penida-CfIETXkg.jpg`, tag: "Day 5", title: "Island hopping", body: "A full day round the cliffs of Nusa Penida." },
      { kind: "photo", photo: "stories/film/underwater.jpg", tag: "Day 9", title: "Snorkel the Gilis", body: "The Monkey See, Monkey Do snorkelling trip, then the boat over to Lombok." },
      { kind: "photo", photo: `${ASSETS}/hl-surf-camp-GxUsBC-o.jpg`, tag: "Days 10 to 12", title: "Three days of surf camp", body: "In the water by 9, video analysis of your form, then back out again." },
      { kind: "cta" },
    ],
    nightlife: [
      { kind: "cover", photo: "stories/film/boat-party.jpg", eyebrow: "Indonesia · after dark", title: "What the *nights* look like" },
      { kind: "photo", photo: "stories/indonesia-boat.jpg", tag: "Day 8", title: "The Mad Monkey boat party", body: "2 till 6 on the water. Swim, dance, then unlimited BBQ and drinks after." },
      { kind: "photo", photo: `${ASSETS}/hl-foam-party-Dj1CtWwE.jpg`, tag: "Day 7", title: "Foam party", body: "With a live DJ, on the island with no cars." },
      { kind: "photo", photo: `${ASSETS}/i7-hl-mexican-DwQ8o51y.jpg`, tag: "Day 6", title: "Mexican family dinner", body: "Dinner and drinks with the whole crew on your first night on Gili T." },
      { kind: "photo", photo: "stories/indonesia-night.jpg", tag: "Day 5", title: "Karaoke night", body: "Back at the hostel after a full day island hopping." },
      { kind: "photo", photo: "stories/film/sea-sunset.jpg", tag: "Day 1", title: "Welcome sunset", body: "Your first night: a sunset session at Panorama Point." },
      { kind: "cta" },
    ],
    route: [
      { kind: "cover", photo: "stories/film/coast.jpg", eyebrow: "Indonesia · 12 days", title: "Here's *the plan*", sub: "Uluwatu → Nusa Lembongan → Gili T → Kuta Lombok" },
      { kind: "photo", photo: `${ASSETS}/hl-mt-batur-DISzDskn.jpg`, tag: "2 nights", title: "Uluwatu", body: "Welcome sunset at Panorama Point, the Mt Batur sunrise trek, then sauna and ice baths." },
      { kind: "photo", photo: `${ASSETS}/hl-nusa-penida-CfIETXkg.jpg`, tag: "3 nights", title: "Nusa Lembongan", body: "Manta rays, a full day island hopping round Nusa Penida, and karaoke night." },
      { kind: "photo", photo: "stories/indonesia-gili.jpg", tag: "3 nights", title: "Gili Trawangan", body: "The island with no cars. Foam party, the boat party and unlimited BBQ." },
      { kind: "photo", photo: `${ASSETS}/hl-surf-camp-GxUsBC-o.jpg`, tag: "4 nights", title: "Kuta Lombok", body: "Three days of surf camp, and the last nights with the crew." },
      {
        kind: "text",
        bg: "bone",
        big: "All in",
        title: "What's included",
        body: ["Dorm beds at Mad Monkey, every night", "Every transfer and fast boat", "Every activity on the plan, surf camp too", "4 breakfasts, 5 lunches, 5 dinners", "Lots of free drinks", "A 24/7 local crew"],
      },
      { kind: "cta" },
    ],
    how: how("stories/volleyball.jpg"),
  },
  Cambodia: {
    why: [
      { kind: "cover", photo: "stories/cambodia-kohrong.jpg", eyebrow: "Cambodia · 14 days", title: WORDS.why },
      { kind: "photo", photo: `${ASSETS}/preview-kh-hero-Dpe96RL9.jpg`, n: "1", title: "Zero planning", body: "Every bed, bus and ferry is booked before you land. You just turn up." },
      { ...crew, photo: `${CDN}/tours/PJDUEJ/1788355594683-3.jpg`, n: "2" },
      { kind: "photo", photo: `${ASSETS}/kh-hl-fireshow-Luw36gVt.jpg`, n: "3", title: "Nights out and adventures", body: "A boat party and a jungle rave, then Angkor Wat at sunrise and island hopping." },
      { kind: "photo", photo: `${ASSETS}/kh-hl-angkor-DCgzjoKR.jpg`, n: "4", title: "City to islands in 14 days", body: "Phnom Penh, Siem Reap, Koh Rong and Koh Sdach, all in one trip." },
      { ...weekly, photo: "stories/film/koh-sdach-sunrise.jpg", n: "5" },
      { kind: "cta" },
    ],
    adventure: [
      { kind: "cover", photo: "stories/film/koh-sdach-sunrise.jpg", eyebrow: "Cambodia · the adventure side", title: "Not just a *party* trip" },
      { kind: "photo", photo: `${ASSETS}/kh-hl-angkor-DCgzjoKR.jpg`, tag: "Day 7", title: "Angkor Wat at sunrise", body: "With a guide, before the overnight sleeper bus south." },
      { kind: "photo", photo: `${ASSETS}/kh-hl-floating-B0OfZikr.jpg`, tag: "Day 6", title: "Floating village", body: "A tour of a village built on Tonle Sap lake." },
      { kind: "photo", photo: "stories/film/pov-sea.jpg", tag: "Day 11", title: "Kayaks and paddleboards", body: "A slow day on Koh Rong, with free kayaks and paddleboards." },
      { kind: "photo", photo: "stories/film/koh-sdach-pier.jpg", tag: "Day 12", title: "E-bike island loop", body: "Ride round Koh Sdach at sunset." },
      { kind: "photo", photo: `${ASSETS}/preview-kh-hero-Dpe96RL9.jpg`, tag: "Days 13 and 14", title: "Sunset cruises", body: "Island hopping by boat, and your own private beach on Koh Sdach." },
      { kind: "cta" },
    ],
    nightlife: [
      { kind: "cover", photo: "stories/film/boat-party.jpg", eyebrow: "Cambodia · after dark", title: "What the *nights* look like" },
      { kind: "photo", photo: `${CDN}/tours/PJDUEJ/1788355593509-2.jpg`, tag: "Day 5", title: "The Siem Reap pub crawl", body: "A pool day, then the legendary messy pub crawl." },
      { kind: "photo", photo: "stories/film/boat-day.jpg", tag: "Day 9", title: "Koh Rong boat party", body: "A volleyball tournament, the boat party, then a Caribbean dinner feast." },
      { kind: "photo", photo: `${CDN}/tours/P8AZJ0/1785981805804-3.JPEG`, tag: "Day 10", title: "Nestival", body: "Bottomless brunch with a live DJ, then a beach and jungle rave till sunrise. Ticket included." },
      { kind: "photo", photo: "stories/film/cheers.jpg", tag: "Day 3", title: "BBQ and pool party", body: "At the hostel in Phnom Penh." },
      { kind: "photo", photo: `${ASSETS}/kh-hl-fireshow-Luw36gVt.jpg`, tag: "Day 8", title: "Beach fireshow", body: "Beach olympics, free-flow drinks and a fireshow on your first night on Koh Rong." },
      { kind: "cta" },
    ],
    route: [
      { kind: "cover", photo: `${ASSETS}/preview-kh-hero-Dpe96RL9.jpg`, eyebrow: "Cambodia · 14 days", title: "Here's *the plan*", sub: "Phnom Penh → Siem Reap → Koh Rong → Koh Sdach" },
      { kind: "photo", photo: "stories/film/cheers.jpg", tag: "3 nights", title: "Phnom Penh", body: "A welcome Khmer family dinner, the S21 and Killing Fields tour, a sunset river cruise, and a BBQ pool party." },
      { kind: "photo", photo: `${ASSETS}/kh-hl-angkor-DCgzjoKR.jpg`, tag: "3 nights", title: "Siem Reap", body: "Pizza night, the pub crawl, the floating village and Angkor Wat at sunrise." },
      { kind: "text", bg: "ink", big: "1 night", title: "The sleeper bus", body: "An overnight VIP sleeper bus south to the coast." },
      { kind: "photo", photo: "stories/cambodia-kohrong.jpg", tag: "4 nights", title: "Koh Rong", body: "Beach olympics, the boat party, Nestival, then a Sunday roast to recover." },
      { kind: "photo", photo: "stories/film/koh-sdach-sunrise.jpg", tag: "3 nights", title: "Koh Sdach", body: "The e-bike island loop, sunset cruises, a pub quiz and a final pizza night." },
      {
        kind: "text",
        bg: "bone",
        big: "All in",
        title: "What's included",
        body: ["Dorm beds at Mad Monkey, every night", "Every bus, the sleeper bus and the ferries", "Every activity on the plan, Nestival too", "1 breakfast, 3 lunches, 5 dinners", "Lots of free drinks", "A 24/7 local crew"],
      },
      { kind: "cta" },
    ],
    how: how("stories/film/palms.jpg"),
  },
  // Photos: Mad Monkey's own. Tours/PZAZFL is the Ha Giang Loop tour, PFVH6M the Hoi An sunset river cruise, PFTSF6
  // the Hoi An cooking class and basket boats, PWNXMY the Hoi An bike tour, PLL5BE the Ha Long Bay trip (the same bay
  // of limestone islands as Lan Ha Bay, next door); destinations/14 is Mad Monkey Hanoi and destinations/11 Mad Monkey
  // Hoi An (the foam pool party is its Sunset Pool Party). There's no White Party photo yet, so it gets a word slide.
  Vietnam: {
    why: [
      { kind: "cover", photo: `${CDN}/tours/PZAZFL/1794036385539-8.jpeg`, eyebrow: "Vietnam · 14 days", title: WORDS.why },
      { kind: "photo", photo: `${ASSETS}/vn-hl-old-quarter-D_bEvgZ9.jpg`, n: "1", title: "Zero planning", body: "Every bed, boat, bus and transfer is booked before you land. You just turn up." },
      { ...crew, photo: `${CDN}/tours/PZAZFL/1794036385243-6.png`, n: "2" },
      { kind: "photo", photo: `${CDN}/destinations/11/1793169217719-1.png`, n: "3", title: "Nights out and adventures", body: "A boat party, the White Party and a pool party, then four days riding the Ha Giang Loop." },
      { kind: "photo", photo: `${CDN}/tours/PFVH6M/rz-2e6f6cf07227199a.jpg`, n: "4", title: "5 stops in 14 days", body: "Hanoi, Lan Ha Bay, the Ha Giang Loop, Ninh Binh and Hoi An, all in one trip." },
      { ...weekly, photo: `${CDN}/tours/PZAZFL/1794036383290-1.jpeg`, n: "5" },
      { kind: "cta" },
    ],
    adventure: [
      { kind: "cover", photo: `${CDN}/tours/PZAZFL/1794036383591-3.jpeg`, eyebrow: "Vietnam · the adventure side", title: "Not just a *party* trip" },
      { kind: "photo", photo: `${ASSETS}/vn-hl-ma-pi-leng-C36iXTeT.jpg`, tag: "Day 7", title: "The Ma Pi Leng Pass", body: "The day everyone talks about on the Ha Giang Loop, with the Nho Que River far below." },
      { kind: "photo", photo: `${CDN}/tours/PZAZFL/1794036385602-9.jpeg`, tag: "Day 9", title: "Secret waterfalls", body: "The last stretch of the Loop: jungle passes and hidden waterfalls, then back to Hanoi." },
      { kind: "photo", photo: `${CDN}/tours/PLL5BE/1793866192570-3.jpg`, tag: "Day 4", title: "Kayaking the lagoons", body: "Out in kayaks round the hidden lagoons of Lan Ha Bay, the morning after the boat party." },
      { kind: "photo", photo: `${ASSETS}/vn-hl-ninh-binh-CtKX7S5H.jpg`, tag: "Day 10", title: "Ninh Binh by sampan boat", body: "Through the caves of Tam Coc by boat, then the VIP sleeper bus south to Hoi An." },
      { kind: "photo", photo: `${CDN}/tours/PFTSF6/1765872741426-2.jpg`, tag: "Day 13", title: "Basket boats", body: "Basket boats in the coconut mangroves outside Hoi An, then a cooking class." },
      { kind: "cta" },
    ],
    nightlife: [
      { kind: "cover", photo: `${CDN}/destinations/11/1788858294413-1.jpg`, eyebrow: "Vietnam · after dark", title: "What the *nights* look like" },
      { kind: "photo", photo: `${CDN}/destinations/14/1790053579378-1.png`, tag: "Day 1", title: "Welcome to Hanoi", body: "Welcome drinks with the crew, a street food and bia hoi night, then free karaoke and a pub crawl." },
      { kind: "photo", photo: `${CDN}/tours/PLL5BE/1793866192735-5.jpg`, tag: "Day 3", title: "A night on the boat", body: "Swimming, tubing and volleyball on Lan Ha Bay, then a sunset boat party on board." },
      { kind: "text", bg: "ink", big: "2 hours", title: "The White Party", body: "Back in Hanoi the night after the boat: free-flow beer and live DJs." },
      { kind: "photo", photo: "stories/film/long-table.jpg", tag: "Day 8", title: "Homestay dinner and drinks", body: "Up in the mountains on the Ha Giang Loop, round the table with your homestay hosts." },
      { kind: "photo", photo: `${CDN}/destinations/11/1793169217719-1.png`, tag: "Day 11", title: "Sunset Pool Party", body: "From 4pm at Mad Monkey Hoi An: free beer, cocktails and an all-you-can-eat BBQ." },
      { kind: "cta" },
    ],
    route: [
      { kind: "cover", photo: "stories/vietnam-hero.jpg", eyebrow: "Vietnam · 14 days", title: "Here's *the plan*", sub: "Hanoi → Lan Ha Bay → Ha Giang → Ninh Binh → Hoi An" },
      { kind: "photo", photo: `${ASSETS}/vn-hl-train-street-DDOXuq_k.jpg`, tag: "4 nights", title: "Hanoi", body: "Your base between trips: street food and bia hoi, Train Street, the White Party and a pub crawl." },
      { kind: "photo", photo: `${CDN}/tours/PLL5BE/1793866192358-1.jpg`, tag: "1 night", title: "Lan Ha Bay", body: "A night on the boat: swimming, tubing and a sunset boat party, then kayaking round hidden lagoons." },
      { kind: "photo", photo: `${CDN}/tours/PZAZFL/1794036385539-8.jpeg`, tag: "4 nights", title: "The Ha Giang Loop", body: "Four days in the mountains: the Ma Pi Leng Pass, hidden waterfalls and three nights in homestays." },
      { kind: "photo", photo: `${ASSETS}/vn-hl-ninh-binh-CtKX7S5H.jpg`, tag: "Day trip", title: "Ninh Binh", body: "A sampan boat through the caves of Tam Coc, then the VIP sleeper bus overnight to Hoi An." },
      { kind: "photo", photo: `${CDN}/tours/PFVH6M/rz-2e6f6cf07227199a.jpg`, tag: "3 nights", title: "Hoi An", body: "The Sunset Pool Party, cycling and lanterns, basket boats, a cooking class and a sunset river cruise." },
      {
        kind: "text",
        bg: "bone",
        big: "All in",
        title: "What's included",
        body: ["Dorm beds at Mad Monkey, a night on the boat and 3 homestays", "Every transfer, boat and the sleeper bus", "Every activity on the plan, the Loop too", "11 breakfasts, 7 lunches, 5 dinners", "Lots of free drinks", "A 24/7 local crew"],
      },
      { kind: "cta" },
    ],
    how: how(`${CDN}/tours/PWNXMY/1788754509520-1.jpg`),
  },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const mark = (s: string) => esc(s).replace(/\*(.+?)\*/g, '<span class="mark">$1</span>');

// Photos go in sized down, so the slides render fast and stay light.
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
  const done = await new Deno.Command("sips", { args: ["-s", "format", "jpeg", "-s", "formatOptions", "85", "-Z", "1400", from, "--out", `${out}/${name}`], stdout: "null", stderr: "piped" }).output();
  if (!done.success) throw new Error(`sips failed on ${src}: ${new TextDecoder().decode(done.stderr)}`);
  return name;
}
await Deno.copyFile(`${pub}stories/logo-white.png`, `${out}/logo.png`);

const css = `
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: Montserrat, Arial, sans-serif; background: #333 }
.slide { width: 540px; height: 675px; position: relative; overflow: hidden; margin-bottom: 10px }
.ink { background: #0a0a0a; color: #f5efe2 } .bone { background: #f5efe2; color: #0a0a0a } .lime { background: #ccff01; color: #0a0a0a }
.d { font-weight: 900; text-transform: uppercase; letter-spacing: -.02em; line-height: .92 }
.eye { font-weight: 800; font-size: 11px; letter-spacing: .16em; text-transform: uppercase }
.mark { background: linear-gradient(transparent .15em, #ccff01 .15em 1.1em, transparent 1.1em); color: #0a0a0a; padding: 0 .12em; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.photo { position: absolute; left: 0; right: 0; top: 0; background: #222 center / cover no-repeat }
.logo { position: absolute; top: 26px; left: 30px; width: 104px; z-index: 2 }
.count { position: absolute; top: 30px; right: 30px; z-index: 2; font-weight: 800; font-size: 12px; letter-spacing: .12em; padding: 5px 9px; background: rgba(10,10,10,.6); color: #f5efe2 }

.cover .photo { bottom: 0 }
.cover .photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,.5), rgba(10,10,10,0) 28%, rgba(10,10,10,0) 45%, rgba(10,10,10,.92)) }
.cover .text { position: absolute; left: 30px; right: 104px; bottom: 40px; z-index: 2; color: #f5efe2 }
.tag { display: inline-block; background: #ccff01; color: #0a0a0a; padding: 6px 9px }
.cover h1 { margin-top: 14px; font-size: 56px }
.cover .sub { margin-top: 14px; font-weight: 700; font-size: 16px; line-height: 1.4 }
.swipe { position: absolute; right: 30px; bottom: 44px; z-index: 3; width: 58px; height: 58px; border-radius: 50%; background: #ccff01; color: #0a0a0a; display: grid; place-content: center; font-weight: 900; font-size: 26px }

.pic .photo { height: 405px }
.pic .chip { position: absolute; left: 30px; top: 375px; z-index: 2; display: flex; gap: 8px }
.pic .chip span { font-weight: 900; font-size: 15px; padding: 9px 12px; background: #ccff01; color: #0a0a0a; text-transform: uppercase; letter-spacing: .02em }
.pic .chip .n { background: #0a0a0a; color: #ccff01; min-width: 42px; text-align: center }
.pic .body { position: absolute; left: 30px; right: 30px; top: 442px }
.pic h2 { font-size: 38px }
.pic p { margin-top: 14px; font-size: 19.5px; line-height: 1.45; font-weight: 600 }

.txt .inner { position: absolute; left: 36px; right: 36px; top: 50%; transform: translateY(-55%) }
.txt .big { font-size: 118px; white-space: nowrap }
.txt h2 { margin-top: 18px; font-size: 38px }
.txt p { margin-top: 16px; font-size: 20px; line-height: 1.45; font-weight: 600 }
.txt ul { margin-top: 18px; list-style: none; display: grid; gap: 10px; font-size: 18px; font-weight: 700; line-height: 1.3 }
.txt li { display: grid; grid-template-columns: 26px 1fr; gap: 10px }
.txt li::before { content: "✓"; width: 26px; height: 26px; border-radius: 50%; background: #0a0a0a; color: #ccff01; display: grid; place-content: center; font-size: 14px; font-weight: 900 }
.txt.ink li::before { background: #ccff01; color: #0a0a0a }
.txt .inner.list { top: 50% }
.txt .inner.list .big { font-size: 76px }
.txt .mm { position: absolute; left: 36px; bottom: 30px; font-weight: 800; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; opacity: .55 }

.cta .inner { position: absolute; left: 36px; right: 36px; top: 70px }
.cta .big { font-size: 88px }
.cta .trip { margin-top: 26px; font-weight: 800; font-size: 20px; text-transform: uppercase; letter-spacing: .01em }
.cta .link { margin-top: 28px; display: inline-block; background: #0a0a0a; color: #ccff01; font-weight: 900; font-size: 22px; padding: 14px 18px; text-transform: uppercase }
.cta .small { margin-top: 16px; font-weight: 600; font-size: 15px }
.cta .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 92px; background: #0a0a0a; display: flex; align-items: center; justify-content: space-between; padding: 0 36px }
.cta .bar img { width: 112px }
.cta .bar span { color: #f5efe2; font-weight: 800; font-size: 12px; letter-spacing: .16em; text-transform: uppercase }
`;

for (const [trip, sets] of Object.entries(SLIDES) as [keyof typeof SLIDES, Record<CarouselId, Slide[]>][]) {
  if (only && !only.includes(trip)) continue;
  const facts = TRIPS[trip];
  if (!facts) throw new Error(`No facts for ${trip}`);
  for (const c of CAROUSELS) {
    const slides = sets[c.id];
    const total = slides.length;
    const html: string[] = [];
    for (const [i, s] of slides.entries()) {
      const count = `<div class="count">${i + 1} / ${total}</div>`;
      if (s.kind === "cover") {
        html.push(`<section class="slide ink cover"><div class="photo" style="background-image:url('${await photo(s.photo)}')"></div><img class="logo" src="logo.png" alt="">${count}
<div class="text"><span class="eye tag">${esc(s.eyebrow)}</span><h1 class="d">${mark(s.title)}</h1>${s.sub ? `<div class="sub">${esc(s.sub)}</div>` : ""}</div><div class="swipe">→</div></section>`);
      } else if (s.kind === "photo") {
        html.push(`<section class="slide bone pic"><div class="photo" style="background-image:url('${await photo(s.photo)}')"></div>${count}
<div class="chip">${s.n ? `<span class="n">${esc(s.n)}</span>` : ""}${s.tag ? `<span>${esc(s.tag)}</span>` : ""}</div>
<div class="body"><h2 class="d">${mark(s.title)}</h2><p>${esc(s.body)}</p></div></section>`);
      } else if (s.kind === "text") {
        const list = Array.isArray(s.body);
        const fit = list ? 76 : Math.min(118, Math.floor(468 / (s.big.length * 0.74)));
        html.push(`<section class="slide ${s.bg} txt">${count}<div class="inner${list ? " list" : ""}"><div class="d big" style="font-size:${fit}px">${esc(s.big)}</div><h2 class="d">${mark(s.title)}</h2>${
          list ? `<ul>${(s.body as string[]).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul>` : `<p>${esc(s.body as string)}</p>`
        }</div><div class="mm">Mad Monkey · ${esc(trip)}</div></section>`);
      } else {
        html.push(`<section class="slide lime cta">${count}<div class="inner"><div class="d big">${gbp(DEPOSIT_PENCE)} holds your spot</div>
<div class="trip">${esc(trip)} · ${facts.days} days · ${gbp(facts.price_pence)} all in</div>
<div class="link">Link in my bio →</div><p class="small">Pay the rest weekly. Flights not included.</p></div>
<div class="bar"><img src="logo.png" alt="Mad Monkey"><span>${esc(WORDS.bar)}</span></div></section>`);
      }
    }
    const name = `${trip.toLowerCase()}${creator ? "-creator" : ""}-${c.id}`;
    await Deno.writeTextFile(
      `${out}/${name}.html`,
      `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800;900&display=swap"><style>${css}</style></head><body>${html.join("\n")}</body></html>`,
    );
    console.log(name, `${total} slides`);
  }
}
