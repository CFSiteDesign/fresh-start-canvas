import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Empty, Panel, PanelHeader, Segmented } from "@/components/desk/kit";
import { canSaveToPhone, saveFiles } from "@/lib/save-files";
import { REELS, tripReelsFor, type ReelKind } from "@/lib/trip-carousels";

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

/** The trip reels: the nightlife and the adventure side, 15 seconds each, for Reels and TikTok. */
export function TripReels({ trip, uni }: { trip: Trip | null; uni: string }) {
  const [kind, setKind] = useState<ReelKind>("nightlife");
  const reels = trip ? tripReelsFor(trip) : null;
  const src = reels?.file(kind) ?? null;
  const name = trip ? `mad-monkey-${trip.destination.toLowerCase()}-${kind}-reel.mp4` : "";

  // The file's fetched when it's picked, so tapping Save opens the share sheet straight away (a phone needs that).
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (!src) return;
    let live = true;
    setFile(null);
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => live && setFile(new File([b], name, { type: "video/mp4" })))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [src, name]);

  if (!trip || !reels || !src)
    return (
      <Panel tour="trip-reels">
        <PanelHeader title="Trip reels" />
        <Empty
          text="Your trip reels aren't ready yet"
          hint={trip ? `Reels about ${uni}'s trip go here. Ask Ewan to get yours made.` : `Reels about ${uni}'s trip appear here once it's on sale.`}
        />
      </Panel>
    );

  const toPhone = !!file && canSaveToPhone([file]);
  const caption = reels.caption(kind, trip.short, trip.url);

  return (
    <Panel tour="trip-reels">
      <PanelHeader
        title="Trip reels"
        tip="Made for your trip: no dates or weekly price in them, so they don't go out of date. Your uni and link are in the caption."
      />
      <div className="p-4 space-y-4">
        <p className="text-[13.5px] leading-[1.55] text-secondary">
          15 seconds of the {trip.destination} trip for Reels and TikTok. Post one between your carousels.
        </p>
        <Segmented id="trip-reel-kind" value={kind} onChange={setKind} options={REELS.map((r) => ({ value: r.kind, label: r.title }))} />
        <div className="grid grid-cols-1 min-[700px]:grid-cols-[minmax(0,240px)_1fr] gap-5 items-start">
          <video
            key={src}
            src={src}
            poster={reels.poster(kind)}
            controls
            muted
            playsInline
            preload="metadata"
            className="w-full max-w-[240px] mx-auto rounded-xl sq bg-black aspect-[9/16]"
          />
          <div className="space-y-4 min-w-0">
            <Btn variant="primary" onClick={() => file && void saveFiles([file])} disabled={!file}>
              {!file ? "Getting it ready…" : toPhone ? "Share or save" : "Save video"}
            </Btn>
            <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-secondary">Caption</span>
                <CopyBtn text={caption} />
              </div>
              <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap break-words">{caption}</p>
            </div>
            <ol className="list-decimal pl-5 space-y-1 text-[13px] leading-[1.5] text-secondary">
              <li>{toPhone ? "Tap Share or save, then Save Video." : "Save it to your phone."}</li>
              <li>Open Instagram Reels or TikTok and pick it from your camera roll.</li>
              <li>Add a trending sound: it has none, on purpose.</li>
              <li>Paste the caption, and make sure your trip link is in your bio.</li>
            </ol>
          </div>
        </div>
      </div>
    </Panel>
  );
}
