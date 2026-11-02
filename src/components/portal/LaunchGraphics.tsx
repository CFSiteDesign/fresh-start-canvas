import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader, toast } from "@/components/desk/kit";
import { LAUNCH_GRAPHICS } from "@/lib/giveaway-story-info";
import { saveFiles } from "@/lib/save-files";

// Bump the version when the images change, or phones keep the old ones.
const src = (id: string) => `/ambassador/launch-week/${id}.jpg?v=2`;

/** Ewan's launch week graphics: finished images with no uni on them, so all they add is a link sticker. */
export function LaunchGraphics({ link }: { link: string }) {
  // Phones only open the share sheet straight from a tap, so the files are made up front.
  const [files, setFiles] = useState<Record<string, File>>({});
  useEffect(() => {
    let live = true;
    void Promise.all(
      LAUNCH_GRAPHICS.map(async (g) => {
        const res = await fetch(src(g.id));
        if (!res.ok) throw new Error(`No image for ${g.id}`);
        return [g.id, new File([await res.blob()], `mad-monkey-${g.id}.jpg`, { type: "image/jpeg" })] as const;
      }),
    )
      .then((all) => {
        if (live) setFiles(Object.fromEntries(all));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function save(ids: string[]) {
    const list = ids.flatMap((id) => files[id] ?? []);
    if (list.length < ids.length) {
      toast.error("Still loading. Try again in a second.");
      return;
    }
    await saveFiles(list);
  }

  return (
    <Panel>
      <PanelHeader
        title="Launch week graphics"
        tip="From Ewan, for 1 to 7 November."
        right={
          <Btn size="sm" variant="primary" onClick={() => save(LAUNCH_GRAPHICS.map((g) => g.id))}>
            Save all {LAUNCH_GRAPHICS.length}
          </Btn>
        }
      />
      <div className="p-4 space-y-4">
        <p className="text-[13px] text-secondary">
          Ready to post. Save one, post it to your story and add a link sticker with your giveaway
          link in the gap under "Tap the link and get in".
        </p>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {LAUNCH_GRAPHICS.map((g) => (
            <div key={g.id} className="w-[148px] shrink-0 space-y-1.5">
              <img
                src={src(g.id)}
                alt={`${g.label} story`}
                loading="lazy"
                width={1080}
                height={1920}
                className="w-full h-auto rounded-lg border border-line"
              />
              <div className="text-[13px] font-medium text-ink">{g.label}</div>
              <div className="text-[12px] text-muted">{g.when}</div>
              <Btn size="sm" onClick={() => save([g.id])}>
                Save
              </Btn>
            </div>
          ))}
        </div>
        <CopyBtn text={link} label="Copy my giveaway link" />
      </div>
    </Panel>
  );
}
