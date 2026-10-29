import { useEffect, useMemo, useRef, useState } from "react";

import { Btn, Panel, Tag, cn } from "@/components/desk/kit";
import { DesignThumb, useReady, type IdeaLike } from "@/components/portal/ReadyToPost";
import { libraryFile, libraryPoster } from "@/lib/library";
import type { StudioData } from "@/lib/story-templates";

// Skipped ideas stay skipped in this browser until they start again. Wrapped: storage can be blocked.
const SKIPPED = "mm-skipped";
function loadSkipped(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SKIPPED) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function saveSkipped(v: string[]) {
  try {
    localStorage.setItem(SKIPPED, JSON.stringify(v));
  } catch {
    // keeps working for this visit
  }
}

const FAR = 110;
type Decision = { id: string; saved: boolean };

/** One idea at a time: swipe right (or tap Save) to keep it, left to skip. Each comes ready to post. */
export function SwipeIdeas({
  deck,
  saved,
  onSave,
  onUnsave,
  onOpen,
  onSeeSaved,
  data,
}: {
  /** Every idea and story set they can do, best first. */
  deck: IdeaLike[];
  saved: string[];
  onSave: (id: string) => void;
  onUnsave: (id: string) => void;
  onOpen: (id: string) => void;
  onSeeSaved: () => void;
  data: StudioData | null;
}) {
  const [skipped, setSkipped] = useState<string[]>([]);
  useEffect(() => setSkipped(loadSkipped()), []);
  const [history, setHistory] = useState<Decision[]>([]);
  // What's left, in the deck's order: an undo puts the card back on top, because everything before it is decided.
  const left = useMemo(
    () => deck.filter((i) => !saved.includes(i.id) && !skipped.includes(i.id)),
    [deck, saved, skipped],
  );
  const card = left[0] ?? null;
  const next = left[1] ?? null;

  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  function decide(save: boolean) {
    if (!card || leaving) return;
    setLeaving(save ? "right" : "left");
    const id = card.id;
    setTimeout(() => {
      if (save) onSave(id);
      else {
        const s = [...skipped, id];
        setSkipped(s);
        saveSkipped(s);
      }
      setHistory((h) => [...h, { id, saved: save }]);
      setLeaving(null);
      setDx(0);
    }, 220);
  }
  function undo() {
    const last = history.at(-1);
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    if (last.saved) onUnsave(last.id);
    else {
      const s = skipped.filter((x) => x !== last.id);
      setSkipped(s);
      saveSkipped(s);
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable))
        return;
      if (e.key === "ArrowRight") decide(true);
      else if (e.key === "ArrowLeft") decide(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const total = deck.length;
  const seen = total - left.length;

  if (!card)
    return (
      <Panel>
        <div className="p-8 text-center space-y-3">
          <div className="text-[28px]" aria-hidden>
            🎉
          </div>
          <p className="text-[16px] font-semibold text-ink">That&apos;s every idea</p>
          <p className="text-[13.5px] text-secondary">
            You saved {saved.length}. Your saved ones are under Ideas, Saved.
          </p>
          <div className="flex justify-center gap-2 flex-wrap">
            <Btn variant="primary" onClick={onSeeSaved}>
              See saved
            </Btn>
            <Btn
              onClick={() => {
                setSkipped([]);
                saveSkipped([]);
                setHistory([]);
              }}
            >
              Go again
            </Btn>
          </div>
        </div>
      </Panel>
    );

  const tilt = leaving ? 0 : dx / 18;
  const x = leaving === "right" ? 600 : leaving === "left" ? -600 : dx;

  return (
    <div className="max-w-[440px] mx-auto space-y-3">
      <div className="flex items-center justify-between text-[12.5px] text-muted">
        <span>
          {seen + 1} of {total}
        </span>
        <span>Swipe right to save, left to skip</span>
      </div>
      <div className="relative">
        {next && (
          <div
            className="absolute inset-0 overflow-hidden rounded-2xl scale-[0.96] translate-y-2 opacity-70 pointer-events-none"
            aria-hidden
          >
            <Card idea={next} data={data} live={false} />
          </div>
        )}
        <div
          className="relative touch-pan-y select-none"
          style={{
            transform: `translateX(${x}px) rotate(${tilt}deg)`,
            transition: start.current ? "none" : "transform 220ms ease-out",
          }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button, a")) return;
            start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          }}
          onPointerMove={(e) => {
            if (!start.current || start.current.id !== e.pointerId) return;
            const mx = e.clientX - start.current.x;
            if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(e.clientY - start.current.y)) {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setDx(mx);
            }
          }}
          onPointerUp={() => {
            if (!start.current) return;
            start.current = null;
            if (dx > FAR) decide(true);
            else if (dx < -FAR) decide(false);
            else setDx(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDx(0);
          }}
        >
          <Card idea={card} data={data} live />
          {dx > 30 && (
            <span className="absolute left-5 top-5 rotate-[-12deg] rounded-lg border-[3px] border-success px-3 py-1 text-[20px] font-extrabold text-success bg-surface/80">
              SAVE
            </span>
          )}
          {dx < -30 && (
            <span className="absolute right-5 top-5 rotate-[12deg] rounded-lg border-[3px] border-danger px-3 py-1 text-[20px] font-extrabold text-danger bg-surface/80">
              SKIP
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => decide(false)}
          aria-label="Skip"
          className="h-14 w-14 rounded-full border border-line-strong bg-surface text-[22px] text-danger shadow-sm hover:bg-surface-2"
        >
          ✕
        </button>
        <Btn onClick={() => onOpen(card.id)}>Open it</Btn>
        <button
          type="button"
          onClick={() => decide(true)}
          aria-label="Save"
          className="h-14 w-14 rounded-full bg-ink text-[22px] text-white shadow-sm hover:opacity-90"
        >
          ♥
        </button>
      </div>
      <div className="flex justify-center">
        <button
          type="button"
          onClick={undo}
          disabled={!history.length}
          className="text-[12.5px] text-secondary hover:text-ink disabled:opacity-40"
        >
          ↶ Undo
        </button>
      </div>
    </div>
  );
}

function Card({ idea, data, live }: { idea: IdeaLike; data: StudioData | null; live: boolean }) {
  const ready = useReady(live ? idea : null, data);
  const story = "frames" in idea;
  const kind = story
    ? `Story set · ${idea.frames.length} frames`
    : idea.media === "video"
      ? "TikTok / Reel"
      : idea.media === "carousel"
        ? "Carousel"
        : "Photo post";
  const why = story ? idea.goal : idea.why_it_works;
  const first = story ? idea.frames[0]?.text : idea.hooks[0];
  return (
    <div
      className={cn(
        "rounded-2xl sq border bg-surface p-4 space-y-3 shadow-sm",
        idea.is_pick ? "border-gold" : "border-line",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] uppercase tracking-wide text-muted">{kind}</span>
        <div className="flex gap-1 flex-wrap justify-end">
          {idea.for.map((f) => (
            <Tag key={f} tone="violet" dot={false}>
              {f}
            </Tag>
          ))}
        </div>
      </div>
      <p className="text-[19px] font-semibold leading-snug text-ink">{idea.name}</p>
      <p className="text-[13.5px] leading-[1.55] text-secondary line-clamp-3">{why}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="aspect-[9/16] overflow-hidden rounded-xl sq bg-ink relative">
          {ready && live ? (
            <video
              key={ready.video.id}
              src={libraryFile(ready.video)}
              poster={libraryPoster(ready.video)}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              className="h-full w-full object-cover pointer-events-none"
            />
          ) : (
            <span className="block h-full w-full skeleton" />
          )}
          <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10.5px] font-medium text-white">
            Video
          </span>
        </div>
        <div className="aspect-[9/16] overflow-hidden rounded-xl sq bg-ink relative">
          {ready?.design ? (
            <DesignThumb poster={ready.design.poster} className="pointer-events-none" />
          ) : (
            <span className="block h-full w-full skeleton" />
          )}
          <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10.5px] font-medium text-white">
            Design
          </span>
        </div>
      </div>
      {first && (
        <p className="text-[13.5px] leading-snug text-ink">
          <span className="text-muted">{story ? "First frame: " : "Open with: "}</span>“{first}”
        </p>
      )}
    </div>
  );
}
