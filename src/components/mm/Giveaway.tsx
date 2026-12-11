import { PHOTOS, TRIPS } from "@/lib/student/prizes";
import { christmasTrip, doubleWeek, drawMonth, entryValue, FIRST_DRAW_MONTH, inLaunchWeek, nextDraws, type Unlock } from "@/lib/student/shared";
import { Starburst } from "./Starburst";

/** A tilted lime band of scrolling copy. Full-bleed: put it outside the page column. */
export function Ticker({ items }: { items: string[] }) {
  const run = items.flatMap((t, i) => [
    <span key={`t${i}`}>{t}</span>,
    <span key={`d${i}`} aria-hidden className="text-mm-pink">●</span>,
  ]);
  return (
    <div className="relative z-10 -my-3 -rotate-2 border-y-3 border-mm-ink bg-mm-lime py-3 text-mm-ink" aria-label={items.join(". ")}>
      <div className="overflow-hidden">
        <div className="mm-marquee mm-display gap-5 text-2xl whitespace-nowrap" aria-hidden>
          {/* Two copies so the loop is seamless. */}
          <span className="flex gap-5 pr-5">{run}</span>
          <span className="flex gap-5 pr-5">{run}</span>
        </div>
      </div>
    </div>
  );
}

/** The hero photo, polaroid style, with the termly prize carried on a starburst. On a creator's page (Amber's) the
 *  same three draws a year read "3 times a year": her crew aren't students, so "term" means nothing to them. */
export function HeroPhoto({ creator = false }: { creator?: boolean } = {}) {
  // The Christmas Trip Giveaway, 3 to 24 December, drawn on Christmas Day: the same prize, as a holiday for Christmas.
  const xmas = christmasTrip();
  return (
    <div className="relative mx-auto mt-2 w-[88%] max-w-sm">
      <figure className="mm-polaroid rotate-3">
        <img src={PHOTOS.volleyball.src} alt={PHOTOS.volleyball.alt} className="aspect-[4/3] w-full object-cover" />
        <figcaption className="mt-2 text-center text-xs font-bold tracking-wide text-mm-ink uppercase">
          {xmas ? "This could be your Christmas present" : creator ? "This could be your next trip" : "This could be your term break"}
        </figcaption>
      </figure>
      <div className="mm-wobble absolute -top-10 -left-5">
        <Starburst size={128} rotate={0} bg="bg-mm-pink">
          <span className="font-mm-sticker text-3xl leading-none normal-case">WIN</span>
          <span className="mt-1 block text-[11px] leading-tight">
            {xmas ? "a holiday" : "a free trip"}
            <br />
            {xmas ? "for Christmas" : creator ? "3 times a year" : "every term"}
          </span>
        </Starburst>
      </div>
    </div>
  );
}

/** Two ways to win: the monthly 7 nights and the termly trip ("3 times a year" on a creator's page). */
export function PrizeDuo({ creator = false }: { creator?: boolean } = {}) {
  const draws = nextDraws();
  const xmas = christmasTrip();
  return (
    <div>
      <h2 className="mm-display text-[2.6rem]">Two ways to win.</h2>
      <span className="mm-bubble mt-3 bg-mm-lime text-sm">one entry, both draws</span>
      <div className="mt-6 space-y-6">
        <section className="mm-tile bg-mm-pink p-5 text-mm-ink">
          <p className="mm-eyebrow">Every month</p>
          <p className="mm-display mt-2 text-5xl">7 free nights.</p>
          <p className="mt-2 font-semibold">At Mad Monkey. A new winner every month.</p>
          {drawMonth() === FIRST_DRAW_MONTH && <p className="mt-2 inline-block bg-mm-lime px-3 py-1 text-sm font-black uppercase">November: take a mate. 7 nights for two.</p>}
          <p className="mt-4 inline-block bg-mm-ink px-3 py-1.5 text-sm font-black text-mm-pink uppercase">Next draw {draws.monthDate}</p>
        </section>
        {xmas ? (
          <section className="mm-tile bg-mm-cyan p-5 text-mm-ink">
            <p className="mm-eyebrow">For Christmas 🎄</p>
            <p className="mm-display mt-2 text-5xl">A whole holiday.</p>
            <p className="mt-2 font-semibold">Any Mad Monkey trip you like. {xmas.refund}</p>
            <p className="mt-4 inline-block bg-mm-ink px-3 py-1.5 text-sm font-black text-mm-cyan uppercase">Drawn {xmas.drawn}</p>
          </section>
        ) : (
          <section className="mm-tile bg-mm-cyan p-5 text-mm-ink">
            <p className="mm-eyebrow">{creator ? "3 times a year" : "Every term"}</p>
            <p className="mm-display mt-2 text-5xl">A free trip. Any trip.</p>
            <p className="mt-2 font-semibold">Pick any Mad Monkey trip. Yes, any.</p>
            <p className="mt-4 inline-block bg-mm-ink px-3 py-1.5 text-sm font-black text-mm-cyan uppercase">Next draw {draws.termDate}</p>
          </section>
        )}
      </div>
    </div>
  );
}

const TRIP_COLOURS = ["bg-mm-yellow", "bg-mm-cyan", "bg-mm-lime", "bg-mm-pink"];

/** Every trip the termly winner can pick, as swipeable property-style cards. */
export function TripCarousel() {
  return (
    <div>
      <h2 className="mm-display text-[2.6rem]">Win any of these.</h2>
      <p className="mt-2 font-medium">Swipe. Pick the one you&apos;d go on.</p>
      <ul className="mm-no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pt-1 pb-6">
        {TRIPS.map((t, i) => (
          <li key={t.name} className="w-64 shrink-0 snap-start">
            <article className="h-full border-3 border-mm-ink bg-mm-paper text-mm-ink shadow-[8px_8px_0_0_#ccff01]">
              <div className="relative h-40 overflow-hidden border-b-3 border-mm-ink">
                <img src={PHOTOS[t.photo].src} alt={PHOTOS[t.photo].alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <span className={`mm-display absolute bottom-0 left-0 border-t-3 border-r-3 border-mm-ink px-3 py-1 text-xl ${TRIP_COLOURS[i % TRIP_COLOURS.length]}`}>
                  {t.days ? `${t.days} days` : "New for 2027"}
                </span>
              </div>
              <div className="p-4">
                <p className="mm-display text-3xl">{t.name}</p>
                <p className="mt-2 text-sm font-medium">{t.route ?? "Route dropping soon."}</p>
              </div>
            </article>
          </li>
        ))}
      </ul>
      <p className="text-sm font-medium opacity-80">Flights and insurance not included. Everything on the ground is.</p>
    </div>
  );
}

const STACK = [
  { source: "entered", what: "Get in", how: "Your name, your WhatsApp and your email. That's it.", bg: "bg-mm-lime" },
  { source: "referral", what: "Every mate", how: "Who gets in on your link. No limit.", bg: "bg-mm-pink" },
  { source: "follow", what: "Follow us", how: "Tick the box when you enter. We check the winner.", bg: "bg-mm-cyan" },
  { source: "story", what: "Every week", how: "Share our post to your story.", bg: "bg-mm-lime" },
] as const;

/** How to stack up entries, as four loud tiles. `opened`: when this giveaway opened, so its double week shows. */
export function StackEntries({ opened = null }: { opened?: string | null } = {}) {
  const week = doubleWeek(opened);
  return (
    <div>
      <h2 className="mm-display text-[2.6rem]">Stack your entries.</h2>
      <p className="mt-2 font-medium">
        More entries, more chances. Every one counts in both draws.
        {week && !inLaunchWeek() ? ` Double week: everything counts double until ${week.label}.` : ""}
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-4">
        {STACK.map((s) => (
          <li key={s.what} className={`${s.bg} min-w-0 border-3 border-mm-ink p-4 break-words text-mm-ink shadow-[6px_6px_0_0_#f5efe2]`}>
            <p className="mm-display text-5xl">+{entryValue(s.source, undefined, opened)}</p>
            {inLaunchWeek() ? <p className="mt-1 text-xs font-black uppercase">Launch week: double</p> : week && <p className="mt-1 text-xs font-black uppercase">Double week</p>}
            <p className="mt-2 font-black uppercase leading-tight">{s.what}</p>
            <p className="mt-1 text-sm font-medium leading-snug">{s.how}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Unlock your uni": 10 new sign-ups on a giveaway page in a month and it gets its own winner (giveaway.ts OWN_DRAW_AT).
 *  `mine`: on their own entries page, where their share link is how the meter moves. */
export function UnlockMeter({ unlock, name, creator = false, mine = false }: { unlock: Unlock; name: string; creator?: boolean; mine?: boolean }) {
  const who = creator ? `${name}'s crew` : name;
  const its = creator ? "their" : "its";
  const pct = Math.min(100, Math.round((unlock.signups / unlock.needed) * 100));
  const more = (n: number) => `${n} more sign-up${n === 1 ? "" : "s"}`;
  return (
    <div className="border-3 border-mm-ink bg-mm-lime p-4 text-mm-ink shadow-[6px_6px_0_0_#f5efe2]">
      <p className="mm-eyebrow">{unlock.unlocked ? `Unlocked 🔓 ${unlock.monthName}` : `Unlock ${who} · ${unlock.monthName}`}</p>
      <p className="mm-display mt-1 text-4xl leading-none">
        {unlock.unlocked ? `${who} has ${its} own winner` : `${unlock.signups} of ${unlock.needed}`}
      </p>
      <div
        className="mt-3 h-4 border-3 border-mm-ink bg-mm-bone"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={unlock.needed}
        aria-valuenow={Math.min(unlock.signups, unlock.needed)}
        aria-label={`${who}: ${unlock.signups} of ${unlock.needed} sign-ups this month`}
      >
        <div className="h-full bg-mm-ink" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-3 text-sm font-semibold leading-snug">
        {unlock.unlocked
          ? `${unlock.signups} signed up in ${unlock.monthName}, so ${who} gets ${its} own 7 free nights winner, picked only from ${who}. Everyone's in the big draw too.`
          : mine
            ? `${more(unlock.left)} in ${unlock.monthName} and ${who} gets ${its} own 7 free nights winner, picked only from ${who}. Get your mates in on your link.`
            : `${more(unlock.left)} in ${unlock.monthName} and ${who} gets ${its} own 7 free nights winner, picked only from ${who}.`}
      </p>
    </div>
  );
}
