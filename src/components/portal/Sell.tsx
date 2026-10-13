import { useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Headline, Panel, cn } from "@/components/desk/kit";
import { RegionSwitch } from "@/components/portal/RegionSwitch";
import { useRegion } from "@/components/portal/useMyUni";
import { forRegion } from "@/lib/region";
import { PLAYBOOKS as ALL, type Playbook } from "@/lib/sales";

const GROUPS: Playbook["group"][] = ["Basics", "Trips", "Conversations"];

/** Sales training: short playbooks with lines to say, all from confirmed facts. */
export function SellTab({ demo }: { demo?: boolean | undefined }) {
  const { region, setRegion, canSwitch } = useRegion(demo);
  const PLAYBOOKS = forRegion(ALL, region);
  const [open, setOpen] = useState<string>(PLAYBOOKS[0]!.id);
  const book = PLAYBOOKS.find((p) => p.id === open) ?? PLAYBOOKS[0]!;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline
          title="Sell"
          sub="How to talk about Mad Monkey, how to sell each trip, and how to close. Lines you can say as they are."
        />
        {canSwitch && <RegionSwitch id="sell" region={region} onChange={setRegion} />}
      </div>
      <div className="grid grid-cols-1 min-[900px]:grid-cols-[260px_1fr] gap-5 items-start">
        <nav className="space-y-4 min-[900px]:sticky min-[900px]:top-28">
          {GROUPS.map((g) => (
            <div key={g}>
              <div className="px-2 pb-1 text-[11.5px] uppercase tracking-wide text-muted">{g}</div>
              {PLAYBOOKS.filter((p) => p.group === g).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setOpen(p.id)}
                  className={cn(
                    "w-full text-left rounded-lg px-2.5 py-2 text-[13.5px]",
                    p.id === book.id ? "bg-ink text-white" : "text-ink hover:bg-surface-2",
                  )}
                >
                  {p.title}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="space-y-4">
          <div>
            <h2 className="text-[22px] font-semibold leading-tight text-ink">{book.title}</h2>
            <p className="text-[14px] text-secondary">{book.sub}</p>
          </div>
          {book.sections.map((s) => (
            <Panel key={s.heading}>
              <div className="p-4 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-ink">{s.heading}</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[14px] leading-[1.55] text-ink">
                  {s.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
                {s.say && (
                  <div className="rounded-xl sq bg-surface-2 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-secondary">
                        Say it like this
                      </span>
                      <CopyBtn text={s.say} />
                    </div>
                    <p className="text-[14px] leading-[1.6] text-ink">{s.say}</p>
                  </div>
                )}
              </div>
            </Panel>
          ))}
          <p className="text-[12.5px] text-muted">
            Stuck on a question? Paste it into the Concierge, or use Ask Ewan at the top.
          </p>
        </div>
      </div>
    </div>
  );
}
