import { useEffect, useState, type ReactNode } from "react";

import { GOOD_TIMES_FILM, goodTime } from "@/lib/good-times";

// The Christmas Trip Giveaway's pages (Ewan, 11 Dec 2026: "more footage and photographical evidence of people having a
// good time rather than just like displaying the trip"): Mad Monkey's own film of real people up top, and their photos
// in a camera roll further down. No drinks in shot and nothing from Thailand (good-times.ts).

/** Plays the film unless the phone asks for less motion; then it's the still. */
function useMotionOk() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const q = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    setOk(!q?.matches);
  }, []);
  return ok;
}

/** The film, silent and on a loop, filling its box. */
export function GoodTimesFilm({ className = "" }: { className?: string }) {
  const motion = useMotionOk();
  return motion ? (
    <video
      className={`h-full w-full object-cover ${className}`}
      src={GOOD_TIMES_FILM.src}
      poster={GOOD_TIMES_FILM.poster}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden
    />
  ) : (
    <img
      className={`h-full w-full object-cover ${className}`}
      src={GOOD_TIMES_FILM.poster}
      alt=""
      aria-hidden
    />
  );
}

/** The top of the giveaway page at Christmas: the film full-bleed, the hook over it, and one button to the form. */
export function ChristmasHero({
  header,
  notes,
  sleeps,
  drawn,
  line,
}: {
  header: ReactNode;
  /** The "your mate sent you" and "you're already in" bubbles. */
  notes?: ReactNode;
  sleeps: number;
  /** "Christmas Day". */
  drawn: string;
  line: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-mm-ink">
      <div className="absolute inset-0 -z-10">
        <GoodTimesFilm />
      </div>
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-black/60 via-black/5 to-black/90" />
      <div className="mx-auto flex min-h-[86svh] max-w-md flex-col px-4 pb-12">
        {header}
        {notes}
        <div className="mt-auto pt-24">
          <p className="mm-bubble bg-mm-lime text-sm">
            🎄 {sleeps} {sleeps === 1 ? "sleep" : "sleeps"} · drawn {drawn}
          </p>
          <h1 className="mm-display mm-hero mt-6 [text-shadow:0_2px_24px_rgba(0,0,0,0.45)]">
            Win a whole <span className="mm-mark">holiday</span> for Christmas.
          </h1>
          <p className="mt-4 text-lg font-semibold leading-snug [text-shadow:0_1px_12px_rgba(0,0,0,0.6)]">
            {line}
          </p>
          <a href="#enter" className="mm-btn mm-btn-lime mt-7 w-full text-lg">
            Enter free →
          </a>
        </div>
      </div>
    </section>
  );
}

const ROLL = [
  "crew-laughing",
  "jump-in",
  "loop-flag",
  "surf-camp-laugh",
  "sunset-backflip",
  "waterfall-crew",
  "surf-first",
  "river-dive",
  "volleyball-spike",
] as const;

/** Nine real moments, three across, like someone's camera roll. */
export function CameraRoll({ title, sub }: { title: ReactNode; sub: ReactNode }) {
  return (
    <div>
      <h2 className="mm-display text-[2.6rem]">{title}</h2>
      <p className="mt-2 font-medium">{sub}</p>
      <ul className="mt-6 grid grid-cols-3 gap-1.5">
        {ROLL.map((id, i) => {
          const g = goodTime(id);
          return (
            <li
              key={id}
              className={`relative overflow-hidden bg-mm-ink ${i === 0 ? "col-span-2 row-span-2" : ""}`}
            >
              <img
                src={g.small}
                alt=""
                loading="lazy"
                className="aspect-[9/16] h-full w-full object-cover"
              />
              {g.where && (
                <span className="absolute bottom-1.5 left-1.5 max-w-[90%] truncate rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-mm-ink">
                  📍 {g.where.split(",")[0]}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** On someone's own page at Christmas: they're in, the countdown, and the film of what they could win. */
export function ChristmasIn({
  sleeps,
  drawn,
  mates,
  refund,
}: {
  sleeps: number;
  drawn: string;
  mates: number;
  refund: string;
}) {
  return (
    <section className="mt-8 overflow-hidden border-3 border-mm-ink bg-mm-ink">
      <div className="relative aspect-[4/5]">
        <GoodTimesFilm />
        <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-black/85" />
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="mm-bubble bg-mm-lime text-sm">
            🎄 {sleeps} {sleeps === 1 ? "sleep" : "sleeps"} · drawn {drawn}
          </p>
          <p className="mm-display mt-3 text-4xl [text-shadow:0_2px_18px_rgba(0,0,0,0.5)]">
            You&apos;re in the Christmas Trip Giveaway.
          </p>
          <p className="mt-2 text-sm font-semibold [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]">
            Any Mad Monkey trip you like. Every mate who enters on your link is {mates} more
            entries. {refund}
          </p>
        </div>
      </div>
    </section>
  );
}
