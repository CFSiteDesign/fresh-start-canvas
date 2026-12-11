import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Empty, Panel, PanelHeader, toast } from "@/components/desk/kit";
import {
  BRING_EVERYONE_STORIES,
  bringEveryoneCaption,
  bringEveryoneFor,
  type BringEveryoneId,
} from "@/lib/bring-everyone";
import { saveFiles } from "@/lib/save-files";

// Bump the version when the images change, or phones keep the old ones.
const V = 2;
const src = (slug: string, id: BringEveryoneId) => `/ambassador/uni-trip/${slug}-${id}.jpg?v=${V}`;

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

/** "Bring everyone": three stories made for their uni trip, with the uni, route and price already on. */
export function BringEveryone({ trip, uni }: { trip: Trip | null; uni: string }) {
  const set = trip ? bringEveryoneFor(trip) : null;

  // Phones only open the share sheet straight from a tap, so the files are made up front.
  const [files, setFiles] = useState<Record<string, File>>({});
  const slug = set && trip ? trip.slug : null;
  useEffect(() => {
    if (!slug) return;
    let live = true;
    void Promise.all(
      BRING_EVERYONE_STORIES.map(async (s) => {
        const res = await fetch(src(slug, s.id));
        if (!res.ok) throw new Error(`No image for ${s.id}`);
        return [
          s.id,
          new File([await res.blob()], `mad-monkey-${slug}-${s.id}.jpg`, { type: "image/jpeg" }),
        ] as const;
      }),
    )
      .then((all) => {
        if (live) setFiles(Object.fromEntries(all));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [slug]);

  if (!trip || !set)
    return (
      <Panel tour="bring-everyone">
        <PanelHeader title="Bring everyone" />
        <Empty
          text="Your stories aren't ready yet"
          hint={
            trip
              ? `Three stories for ${uni}'s trip go here. Ask Ewan to get yours made.`
              : `Three stories for ${uni}'s trip appear here once it's on sale.`
          }
        />
      </Panel>
    );

  async function save(ids: BringEveryoneId[]) {
    const list = ids.flatMap((id) => files[id] ?? []);
    if (list.length < ids.length) {
      toast.error("Still loading. Try again in a second.");
      return;
    }
    await saveFiles(list);
  }

  const withHook = { ...trip, weeklyHook: trip.weekly.hook };
  return (
    <Panel tour="bring-everyone">
      <PanelHeader
        title="Bring everyone"
        tip="Made for you: your uni, trip, route and price are already on them. No dates, so they won't go out of date."
        right={
          <Btn size="sm" variant="primary" onClick={() => save(set.stories.map((s) => s.id))}>
            Save all {set.stories.length}
          </Btn>
        }
      />
      <div className="p-4 space-y-4">
        <p className="text-[13px] text-secondary">
          Three stories that get groups booking {trip.short}&apos;s trip together. Save one, post it
          to your story and add a link sticker with your trip link in the gap under the last line.
          Tag @madmonkeyhostels too, so Mad Monkey sees it.
        </p>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {set.stories.map((s) => (
            <div key={s.id} className="w-[148px] shrink-0 space-y-1.5">
              <img
                src={src(trip.slug, s.id)}
                alt={`${s.label} story`}
                loading="lazy"
                width={1080}
                height={1920}
                className="w-full h-auto rounded-lg border border-line"
              />
              <div className="text-[13px] font-medium text-ink">{s.label}</div>
              <div className="text-[12px] text-muted">{s.what}</div>
              <div className="flex gap-1.5">
                <Btn size="sm" onClick={() => save([s.id])}>
                  Save
                </Btn>
                <CopyBtn text={bringEveryoneCaption(s.id, withHook, set.flag)} label="Caption" />
              </div>
            </div>
          ))}
        </div>
        <CopyBtn text={trip.url} label="Copy my trip link" />
      </div>
    </Panel>
  );
}
