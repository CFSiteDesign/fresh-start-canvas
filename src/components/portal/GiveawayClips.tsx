import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { cn, toast } from "@/components/desk/kit";
import { MM_INSTAGRAM } from "@/lib/good-times";
import { LIBRARY, libraryFile, libraryPoster, type LibraryItem } from "@/lib/library";

// Clips for the Christmas Trip Giveaway (Ewan, 11 Dec 2026: "more footage ... of people having a good time"): Mad
// Monkey's own footage of real people, no words on it, and a few words to add in Instagram. Every one goes up with
// the giveaway link and tags Mad Monkey (Kyle Kenny: "make sure all the content is tagging our pages so I can view").

// Each one watched frame by frame (11 Dec 2026): nothing to drink in shot, so they're fine for every ambassador.
const CLIPS: { id: string; words: string }[] = [
  { id: "edit-christmas-good-times", words: "win this for christmas 🎁" },
  { id: "jump-in", words: "me on christmas day if i win 🎁" },
  { id: "surf-camp-day", words: "dear santa, this please 🎅" },
  { id: "ha-giang-crew", words: "POV: you won the christmas trip giveaway" },
  { id: "waterfall-lads", words: "christmas list: this 🎁" },
];

export function GiveawayClips({ win }: { win: string }) {
  const items = CLIPS.flatMap((c) => {
    const item = LIBRARY.find((i) => i.id === c.id);
    return item && !item.drinks ? [{ item, words: c.words }] : [];
  });
  const [open, setOpen] = useState(items[0]?.item.id ?? "");
  const pick = items.find((i) => i.item.id === open) ?? items[0];
  if (!pick) return null;
  return (
    <div className="space-y-3">
      <div className="amb-eyebrow text-[#0B6B60]">Clips · real people, no words on them</div>
      <div className="grid grid-cols-5 gap-2 max-w-[480px]">
        {items.map(({ item }) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOpen(item.id)}
            aria-pressed={item.id === pick.item.id}
            aria-label={item.title}
            className={cn(
              "relative block overflow-hidden rounded-lg bg-ink aspect-[9/16] border-2",
              item.id === pick.item.id
                ? "border-ink ring-2 ring-[var(--amb-amber)]"
                : "border-transparent",
            )}
          >
            <img
              src={libraryPoster(item)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-[10px] tabular-nums text-white">
              {item.seconds}s
            </span>
          </button>
        ))}
      </div>
      <ClipDetail item={pick.item} words={pick.words} win={win} />
    </div>
  );
}

function ClipDetail({ item, words, win }: { item: LibraryItem; words: string; win: string }) {
  // Fetched when it's picked, so Save opens the share sheet straight away (a phone needs that).
  const src = libraryFile(item);
  const name = `mad-monkey-${item.id}.mp4`;
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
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
  const canShare =
    !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });
  function save() {
    if (file && canShare) {
      navigator.share({ files: [file], title: "Mad Monkey" }).catch(() => undefined);
      return;
    }
    const a = Object.assign(document.createElement("a"), {
      href: file ? URL.createObjectURL(file) : src,
      download: name,
    });
    document.body.append(a);
    a.click();
    a.remove();
    if (file) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    else toast("Downloading the video…");
  }
  const steps = [
    canShare ? "Tap Share or save, then Save Video." : "Save it to your phone.",
    "Post it to your story and add a trending sound.",
    "Add the words below in a text box.",
    "Add a link sticker with your giveaway link.",
    `Tag ${MM_INSTAGRAM} so Mad Monkey sees it.`,
  ];
  return (
    <div className="grid grid-cols-1 min-[640px]:grid-cols-[200px_1fr] gap-4 items-start rounded-2xl bg-[#F3F1EA] p-4">
      <video
        key={src}
        src={src}
        poster={libraryPoster(item)}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className="w-full max-w-[200px] mx-auto rounded-xl bg-black aspect-[9/16]"
      />
      <div className="space-y-3 min-w-0">
        <div>
          <div className="text-[15px] font-semibold text-ink">{item.title}</div>
          <div className="text-[12.5px] text-muted">
            {item.seconds} seconds · no sound, add one in the app
          </div>
        </div>
        <button type="button" className="amb-btn amb-btn-canopy amb-btn-sm" onClick={save}>
          {canShare ? "Share or save" : "Save video"}
        </button>
        <div className="rounded-xl bg-white p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-secondary">Words to add</span>
            <CopyBtn text={words} />
          </div>
          <p className="text-[14px] font-semibold text-ink">{words}</p>
        </div>
        <div className="rounded-xl bg-white p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-secondary">Your giveaway link</span>
            <CopyBtn text={win} />
          </div>
          <p className="text-[13px] text-ink break-all">{win}</p>
        </div>
        <ol className="list-decimal pl-5 space-y-1 text-[13.5px] leading-[1.5] text-ink">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
