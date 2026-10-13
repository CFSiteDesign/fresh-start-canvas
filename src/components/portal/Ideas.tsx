import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Headline, Panel, PanelHeader, Segmented, Tag, cn } from "@/components/desk/kit";
import { RegionSwitch } from "@/components/portal/RegionSwitch";
import { useRegion } from "@/components/portal/useMyUni";
import { CONTENT_IDEAS as ALL, type ContentIdea, type IdeaFor } from "@/lib/content-ideas";
import { forRegion } from "@/lib/region";

// Saved and posted live in this browser only, like a bookmark. Wrapped: storage can be blocked.
const KEY = "mm-ideas";
type Marks = { saved: string[]; posted: string[] };
function load(): Marks {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Marks | null;
    return v && Array.isArray(v.saved) && Array.isArray(v.posted) ? v : { saved: [], posted: [] };
  } catch {
    return { saved: [], posted: [] };
  }
}
function save(m: Marks) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    // keeps working for this visit
  }
}

type Filter = "all" | IdeaFor | "saved";
const KINDS: IdeaFor[] = ["Giveaway", "Uni trip", "Competition", "Any trip"];

/** TikTok and Reels ideas in Early's card format: the hook, why it works, how to make it, and a caption to copy. */
export function IdeasTab({ demo }: { demo?: boolean | undefined }) {
  const { region, setRegion, canSwitch } = useRegion(demo);
  const CONTENT_IDEAS = forRegion(ALL, region);
  // Only the kinds this region's ideas actually have.
  const FILTERS: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    ...KINDS.filter((k) => CONTENT_IDEAS.some((i) => i.for.includes(k))).map((k) => ({
      value: k as Filter,
      label: k,
    })),
    { value: "saved", label: "Saved" },
  ];
  const [marks, setMarks] = useState<Marks>({ saved: [], posted: [] });
  useEffect(() => setMarks(load()), []);
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);

  function toggle(list: keyof Marks, id: string) {
    const next = {
      ...marks,
      [list]: marks[list].includes(id) ? marks[list].filter((x) => x !== id) : [...marks[list], id],
    };
    setMarks(next);
    save(next);
  }

  const idea = CONTENT_IDEAS.find((i) => i.id === open);
  if (idea) return <Detail t={idea} marks={marks} toggle={toggle} back={() => setOpen(null)} />;

  const shown = CONTENT_IDEAS.filter((i) =>
    filter === "all"
      ? true
      : filter === "saved"
        ? marks.saved.includes(i.id)
        : i.for.includes(filter),
  );

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline
          title="Content ideas"
          sub="TikToks and Reels that work for students, written for Mad Monkey. Pick one, make it today."
        />
        <div className="flex items-center gap-2 flex-wrap">
          {canSwitch && (
            <RegionSwitch
              id="ideas"
              region={region}
              onChange={(r) => {
                setRegion(r);
                setFilter("all");
              }}
            />
          )}
          <Segmented id="ideas" value={filter} onChange={setFilter} options={FILTERS} />
        </div>
      </div>
      <p className="text-[13px] text-muted">
        The first second decides everything, so each idea has three hooks to try. You don&apos;t
        need a big account: post often, and post the day an idea clicks.
      </p>
      {!shown.length ? (
        <Panel>
          <div className="p-6 text-center text-[13.5px] text-muted">
            Nothing saved yet. Tap Save on an idea to keep it here.
          </div>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((t) => (
            <Card key={t.id} t={t} marks={marks} toggle={toggle} onOpen={() => setOpen(t.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function Card({
  t,
  marks,
  toggle,
  onOpen,
}: {
  t: ContentIdea;
  marks: Marks;
  toggle: (l: keyof Marks, id: string) => void;
  onOpen: () => void;
}) {
  const saved = marks.saved.includes(t.id);
  const posted = marks.posted.includes(t.id);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => !(e.target as HTMLElement).closest("[data-act]") && onOpen()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      className={cn(
        "rounded-xl sq border bg-surface p-4 flex flex-col gap-3 cursor-pointer hover:border-ink/30 transition-colors",
        t.is_pick ? "border-gold" : "border-line",
      )}
    >
      {t.is_pick && (
        <span className="self-start text-[11px] font-semibold uppercase tracking-wide text-gold-ink">
          ⚡ If you only make one today
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] uppercase tracking-wide text-muted">{t.kind}</span>
        <div className="flex gap-1">
          {t.for.map((f) => (
            <Tag key={f} tone="violet" dot={false}>
              {f}
            </Tag>
          ))}
        </div>
      </div>
      <p className="text-[16px] font-semibold leading-snug text-ink">{t.name}</p>
      <div className="flex flex-wrap gap-1.5">
        {t.effort_tags.map((e) => (
          <span
            key={e}
            className="text-[11.5px] rounded-full bg-surface-2 px-2 h-6 inline-flex items-center text-secondary"
          >
            {e}
          </span>
        ))}
      </div>
      <div className="mt-auto flex gap-2 pt-1" data-act>
        <Btn
          size="sm"
          variant={saved ? "primary" : "outline"}
          onClick={() => toggle("saved", t.id)}
        >
          {saved ? "Saved" : "Save"}
        </Btn>
        <Btn size="sm" variant="ghost" onClick={() => toggle("posted", t.id)}>
          {posted ? "Posted ✓" : "Mark posted"}
        </Btn>
      </div>
    </div>
  );
}

function Detail({
  t,
  marks,
  toggle,
  back,
}: {
  t: ContentIdea;
  marks: Marks;
  toggle: (l: keyof Marks, id: string) => void;
  back: () => void;
}) {
  const saved = marks.saved.includes(t.id);
  const posted = marks.posted.includes(t.id);
  return (
    <div className="space-y-5 max-w-[760px]">
      <button type="button" onClick={back} className="text-[13px] text-secondary hover:text-ink">
        ← All ideas
      </button>
      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11.5px] uppercase tracking-wide text-muted">{t.kind}</span>
          {t.for.map((f) => (
            <Tag key={f} tone="violet" dot={false}>
              {f}
            </Tag>
          ))}
          {t.effort_tags.map((e) => (
            <Tag key={e} tone="muted" dot={false}>
              {e}
            </Tag>
          ))}
        </div>
        <h2 className="text-[24px] font-semibold leading-tight text-ink">{t.name}</h2>
        <p className="text-[14px] leading-[1.6] text-secondary">{t.why_it_works}</p>
      </div>

      <Panel>
        <PanelHeader title="Hooks to try" tip="Say or show one of these in the first second." />
        <div className="divide-y divide-line">
          {t.hooks.map((h) => (
            <div key={h} className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[14px] text-ink">{h}</span>
              <CopyBtn text={h} />
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="How to make it" />
        <ol className="p-4 space-y-3">
          {t.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-[14px] leading-[1.55] text-ink">
              <span className="w-6 h-6 shrink-0 rounded-full bg-ink text-white text-[12px] font-semibold grid place-items-center">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Panel>
          <PanelHeader title="Caption" right={<CopyBtn text={t.caption} />} />
          <p className="p-4 text-[13.5px] leading-[1.6] text-ink">{t.caption}</p>
        </Panel>
        <Panel>
          <PanelHeader title="Hashtags" right={<CopyBtn text={t.hashtags} />} />
          <p className="p-4 text-[13.5px] leading-[1.6] text-violet">{t.hashtags}</p>
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="Angle it" />
        <div className="divide-y divide-line">
          {t.angles.map((a) => (
            <div key={a.niche} className="px-4 py-3">
              <div className="text-[12px] font-semibold text-secondary">{a.niche}</div>
              <div className="text-[14px] text-ink">{a.how}</div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="flex gap-2">
        <Btn variant={saved ? "primary" : "outline"} onClick={() => toggle("saved", t.id)}>
          {saved ? "Saved" : "Save"}
        </Btn>
        <Btn variant="ghost" onClick={() => toggle("posted", t.id)}>
          {posted ? "Posted ✓" : "Mark posted"}
        </Btn>
      </div>
    </div>
  );
}
