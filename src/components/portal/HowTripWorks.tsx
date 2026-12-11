import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Empty, Panel, PanelHeader, Segmented } from "@/components/desk/kit";
import { TAG_STEP } from "@/lib/good-times";
import { canSaveToPhone, saveFiles } from "@/lib/save-files";
import { tripVideoCaption, tripVideoFor, type TripVideoKind } from "@/lib/trip-videos";

const KINDS: { value: TripVideoKind; label: string; shape: string }[] = [
  { value: "story", label: "Instagram story", shape: 'Full screen. Ends on "Tap the link".' },
  { value: "bio", label: "TikTok and Reels", shape: 'Full screen. Ends on "Link in my bio".' },
];

type Trip = {
  slug: string;
  short: string;
  destination: string;
  days: number;
  price_pence: number;
  route: string[];
  flights_included: boolean;
  url: string;
  weekly: { hook: string };
};

/** "How the trip works": a short video that explains their trip and how booking works, with their uni's name in. */
export function HowTripWorks({ trip, uni }: { trip: Trip | null; uni: string }) {
  const [kind, setKind] = useState<TripVideoKind>("story");
  const video = trip ? tripVideoFor(trip) : null;
  const src = video?.file(kind) ?? null;
  const name = trip ? `mad-monkey-${trip.slug}-how-the-trip-works-${kind}.mp4` : "";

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

  if (!trip || !video || !src)
    return (
      <Panel tour="how-trip-works">
        <PanelHeader title="How the trip works" />
        <Empty
          text="Your video isn't ready yet"
          hint={
            trip
              ? `A short video explaining ${uni}'s trip goes here. Ask Ewan to get yours made.`
              : `A short video explaining ${uni}'s trip appears here once it's on sale.`
          }
        />
      </Panel>
    );

  const toPhone = !!file && canSaveToPhone([file]);
  function save() {
    if (file) void saveFiles([file]);
  }
  const caption = tripVideoCaption({ ...trip, weeklyHook: trip.weekly.hook }, video.flag);
  const picked = KINDS.find((k) => k.value === kind)!;
  const steps =
    kind === "story"
      ? [
          toPhone ? "Tap Share or save, then Save Video." : "Save it to your phone.",
          "Open your Instagram story and pick it from your camera roll.",
          "Add a trending sound.",
          'Add the link sticker with your trip link, and put it where the video says "Tap the link".',
          TAG_STEP,
        ]
      : [
          toPhone ? "Tap Share or save, then Save Video." : "Save it to your phone.",
          "Open TikTok or Instagram Reels and pick it from your camera roll.",
          "Add a trending sound.",
          "Paste the caption, and put your trip link in your bio.",
        ];

  return (
    <Panel tour="how-trip-works">
      <PanelHeader
        title="How the trip works"
        tip="Made for you: your uni's name, trip, route and price are already in. There are no dates in it, so it won't go out of date."
      />
      <div className="p-4 space-y-4">
        <p className="text-[13.5px] leading-[1.55] text-secondary">
          A 24-second video that explains {trip.short}&apos;s trip to {trip.destination} and how
          booking works. It&apos;s the answer to &quot;how does it work?&quot;, so post it early and
          pin it if you can.
        </p>
        <Segmented
          id="how-trip-works-kind"
          value={kind}
          onChange={setKind}
          options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
        />
        <div className="grid grid-cols-1 min-[700px]:grid-cols-[minmax(0,260px)_1fr] gap-5 items-start">
          <video
            key={src}
            src={src}
            poster={video.poster(kind)}
            controls
            muted
            playsInline
            preload="metadata"
            className="w-full max-w-[260px] mx-auto rounded-xl sq bg-black aspect-[9/16]"
          />
          <div className="space-y-4 min-w-0">
            <div>
              <div className="text-[15px] font-semibold text-ink">{picked.label}</div>
              <div className="text-[12.5px] text-muted">
                {picked.shape} No sound: you add one in the app.
              </div>
            </div>
            <Btn variant="primary" onClick={save} disabled={!file}>
              {!file ? "Getting it ready…" : toPhone ? "Share or save" : "Save video"}
            </Btn>
            {kind === "story" ? (
              <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-secondary">
                    Your link for the sticker
                  </span>
                  <CopyBtn text={trip.url} />
                </div>
                <p className="text-[13.5px] leading-[1.6] text-ink break-all">{trip.url}</p>
              </div>
            ) : (
              <>
                <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-secondary">Caption</span>
                    <CopyBtn text={caption} />
                  </div>
                  <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">
                    {caption}
                  </p>
                </div>
                <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-secondary">
                      Your link for your bio
                    </span>
                    <CopyBtn text={trip.url} />
                  </div>
                  <p className="text-[13.5px] leading-[1.6] text-ink break-all">{trip.url}</p>
                </div>
              </>
            )}
            <ol className="list-decimal pl-5 space-y-1 text-[13px] leading-[1.5] text-secondary">
              {steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Panel>
  );
}
