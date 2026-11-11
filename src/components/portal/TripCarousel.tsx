import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Empty, Panel, PanelHeader, Tag, cn } from "@/components/desk/kit";
import { canSaveToPhone, download, fileSlug, saveFiles } from "@/lib/save-files";
import { CAROUSELS, carouselOfTheWeek, tripCarouselsFor, type CarouselId } from "@/lib/trip-carousels";
import { zip } from "@/lib/zip";

type Trip = {
  slug: string;
  short: string;
  destination: string;
  days: number;
  price_pence: number;
  route: string[];
  flights_included: boolean;
  url: string;
};

/** This week's trip carousel: ready-made slides that sell the trip (why, adventure, nightlife, the plan, how it works). */
export function TripCarousel({ trip, uni }: { trip: Trip | null; uni: string }) {
  const thisWeek = carouselOfTheWeek();
  const [picked, setPicked] = useState<CarouselId>(thisWeek.id);
  const set = trip ? tripCarouselsFor(trip) : null;
  const slides = set?.slides(picked) ?? [];
  const key = slides.join("|");

  // The slides are fetched when a carousel is picked, so Save opens the share sheet straight away (a phone needs that).
  const [files, setFiles] = useState<File[] | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    setFiles(null);
    Promise.all(
      key.split("|").map((src, i) =>
        fetch(src)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
          .then((b) => new File([b], `mad-monkey-${fileSlug(picked)}-${i + 1}.jpg`, { type: "image/jpeg" })),
      ),
    )
      .then((f) => live && setFiles(f))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [key, picked]);

  if (!trip || !set)
    return (
      <Panel tour="trip-carousel">
        <PanelHeader title="This week's trip post" />
        <Empty
          text="Your trip posts aren't ready yet"
          hint={
            trip
              ? `Carousels about ${uni}'s trip go here, a new one every week. Ask Ewan to get yours made.`
              : `Carousels about ${uni}'s trip appear here once it's on sale.`
          }
        />
      </Panel>
    );

  const toPhone = !!files && canSaveToPhone(files);
  async function save() {
    if (!files) return;
    if (toPhone) return void saveFiles(files);
    const entries = await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
    download(zip(entries), `mad-monkey-${fileSlug(trip!.destination)}-${picked}.zip`);
  }
  const caption = set.caption(picked, trip.short, trip.url);
  const current = CAROUSELS.find((c) => c.id === picked)!;

  return (
    <Panel tour="trip-carousel">
      <PanelHeader
        title="This week's trip post"
        right={<Tag tone="success">New every Monday</Tag>}
        tip="Made for your trip: no dates or weekly price on the slides, so they don't go out of date. Your uni and link are in the caption."
      />
      <div className="p-4 space-y-4">
        <p className="text-[13.5px] leading-[1.55] text-secondary">
          A carousel that sells the {trip.destination} trip. Post this week&apos;s, or any of the others
          if you&apos;ve not posted them yet.
        </p>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Trip carousels">
          {CAROUSELS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={picked === c.id}
              onClick={() => setPicked(c.id)}
              className={cn(
                "rounded-full border px-3 h-8 text-[12.5px] font-medium",
                picked === c.id ? "bg-ink text-white border-ink" : "border-line-strong text-ink hover:bg-surface-2",
              )}
            >
              {c.title}
              {c.id === thisWeek.id && <span className={cn("ml-1.5", picked === c.id ? "text-white/70" : "text-muted")}>· this week</span>}
            </button>
          ))}
        </div>
        <div className="flex gap-3 overflow-x-auto pb-1 snap-x" aria-label={`${current.title}: ${slides.length} slides`}>
          {slides.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`${current.title}, slide ${i + 1} of ${slides.length}`}
              loading="lazy"
              className="w-[180px] shrink-0 snap-start rounded-lg sq aspect-[4/5] object-cover bg-surface-2"
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Btn variant="primary" onClick={() => void save()} disabled={!files}>
            {!files ? "Getting it ready…" : toPhone ? `Save all ${slides.length} slides` : `Download the ${slides.length} slides`}
          </Btn>
          <span className="text-[12.5px] text-muted">{current.blurb}</span>
        </div>
        <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-secondary">Caption</span>
            <CopyBtn text={caption} />
          </div>
          <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap break-words">{caption}</p>
        </div>
        <ol className="list-decimal pl-5 space-y-1 text-[13px] leading-[1.5] text-secondary">
          <li>{toPhone ? "Tap Save, then Save Images." : "Download the slides and get them onto your phone."}</li>
          <li>On Instagram, make a new post and pick all the slides in order (a photo carousel on TikTok works too).</li>
          <li>Paste the caption, and make sure your trip link is in your bio.</li>
        </ol>
      </div>
    </Panel>
  );
}
