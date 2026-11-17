import { useQuery } from "@tanstack/react-query";
import { PageHead } from "@/components/portal/amb";
import { useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { ConciergeChat } from "@/components/concierge/ConciergeChat";
import { Btn, Panel, Tag, cn } from "@/components/desk/kit";
import { RegionSwitch } from "@/components/portal/RegionSwitch";
import { uniShort, useMyUni, useRegion } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";
import { forRegion } from "@/lib/region";
import { startTour } from "@/lib/tours";
import { quickReplies } from "@/lib/quick-replies";
import { PLAYBOOKS as ALL, type Playbook } from "@/lib/sales";
import { tripApi } from "@/lib/student/api";
import { DEPOSIT_PENCE, gbp, itineraryFor, longDate } from "@/lib/student/shared";

const GROUPS: Playbook["group"][] = ["Master class", "Basics", "Trips", "Conversations"];
const COACH = "coach";
const QUICK = "quick";

const COACH_STARTERS = [
  [
    'they said: "sounds fun but idk"',
    "A vague first reply. The coach tells you whether to hold their hand or ask.",
  ],
  [
    'they said: "how much is it and is it safe?"',
    "Real questions. Answer first, then one gentle question.",
  ],
  [
    'they said: "I\'ll think about it"',
    "A soft maybe. The coach tells you what to send, or whether to wait.",
  ],
  ['they said: "ok I\'m in, how do I pay?"', "Ready to buy. The coach helps you close it cleanly."],
] as const;

/** Sales training: a master class, an AI deal coach, and playbooks with lines to say, all from confirmed facts. */
export function SellTab({ demo }: { demo?: boolean | undefined }) {
  const { region, setRegion, canSwitch } = useRegion(demo);
  const PLAYBOOKS = forRegion(ALL, region);
  const [open, setOpen] = useState<string>(COACH);
  const book = PLAYBOOKS.find((p) => p.id === open);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <PageHead
          eyebrow="Sell"
          title="Turn a maybe into a yes."
          sub="Learn how to sell Mad Monkey, then paste in what someone said and the coach reads the room for you."
        />
        {canSwitch && <RegionSwitch id="sell" region={region} onChange={setRegion} />}
      </div>
      <div className="grid grid-cols-1 min-[900px]:grid-cols-[260px_1fr] gap-5 items-start">
        <nav data-tour="sell-nav" className="space-y-4 min-[900px]:sticky min-[900px]:top-28">
          <div>
            <div className="px-2 pb-1 text-[11.5px] uppercase tracking-wide text-muted">AI</div>
            <button
              type="button"
              onClick={() => setOpen(COACH)}
              className={cn(
                "w-full text-left rounded-lg px-2.5 py-2 text-[13.5px] font-medium flex items-center justify-between gap-2",
                open === COACH ? "bg-ink text-white" : "text-ink bg-surface-2 hover:bg-surface-3",
              )}
            >
              Deal coach
              <span className="text-[10.5px] uppercase tracking-wide opacity-70">
                Ask it anything
              </span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(QUICK)}
              className={cn(
                "mt-1.5 w-full text-left rounded-lg px-2.5 py-2 text-[13.5px] font-medium flex items-center justify-between gap-2",
                open === QUICK ? "bg-ink text-white" : "text-ink bg-surface-2 hover:bg-surface-3",
              )}
            >
              Quick replies
              <span className="text-[10.5px] uppercase tracking-wide opacity-70">Copy, send</span>
            </button>
          </div>
          {GROUPS.map((g) => {
            const list = PLAYBOOKS.filter((p) => p.group === g);
            return list.length ? (
              <div key={g} data-tour={g === "Master class" ? "sell-lessons" : undefined}>
                <div className="px-2 pb-1 text-[11.5px] uppercase tracking-wide text-muted">
                  {g}
                </div>
                {list.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setOpen(p.id)}
                    className={cn(
                      "w-full text-left rounded-lg px-2.5 py-2 text-[13.5px]",
                      p.id === open ? "bg-ink text-white" : "text-ink hover:bg-surface-2",
                    )}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            ) : null;
          })}
        </nav>

        {open === QUICK ? (
          <QuickReplies demo={demo} onCoach={() => setOpen(COACH)} />
        ) : open === COACH || !book ? (
          <DealCoach demo={demo} onOpen={setOpen} />
        ) : (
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
              Stuck on a real message? Paste it into the{" "}
              <button type="button" onClick={() => setOpen(COACH)} className="underline">
                Deal coach
              </button>
              , or ask Ewan: tap your initial, top right.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** The questions students always ask, with an answer to copy, filled in from their uni's live trip and giveaway. */
function QuickReplies({ demo, onCoach }: { demo?: boolean | undefined; onCoach: () => void }) {
  const { uni } = useMyUni(demo);
  const pageQ = useQuery({
    queryKey: ["my-trip-page", uni?.slug],
    enabled: !!uni?.slug,
    queryFn: () => tripApi.page(uni!.slug!, null, null),
  });
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const short = uni ? uniShort(uni) : "your uni";
  const p = pageQ.data;
  const it = p?.trip ? itineraryFor({ destination: p.trip.destination, itinerary_key: p.trip.itinerary_key }) : null;
  const replies = quickReplies({
    uni: short,
    trip:
      p?.trip && p.spots && p.weekly
        ? {
            destination: p.trip.destination,
            days: p.trip.days,
            route: p.trip.route,
            price: gbp(p.trip.price_pence),
            deposit: gbp(DEPOSIT_PENCE),
            weeklyHook: p.weekly.hook,
            departs: longDate(new Date(`${p.trip.departs}T00:00:00Z`)),
            finalDate: longDate(new Date(p.trip.finalDate)),
            flights: p.trip.flights_included,
            left: p.spots.remaining,
            of: p.spots.tiles,
            sold: p.spots.sold,
            pitch: it?.pitch ?? null,
            included: it?.included ?? [],
            notIncluded: it?.notIncluded ?? [],
            url: `${origin}/trip/${p.trip.slug}`,
          }
        : null,
    giveaway: uni?.slug && uni.giveaway_live ? { url: `${origin}/win/${uni.slug}` } : null,
  });

  return (
    <div className="space-y-4 min-w-0">
      <div className="space-y-1">
        <h2 className="text-[22px] font-semibold leading-tight text-ink">Quick replies</h2>
        <p className="text-[14px] text-secondary">
          The questions students always ask, answered with {short}&apos;s live trip. Copy one, make it
          sound like you, send it.
        </p>
      </div>
      {uni?.slug && pageQ.isPending ? (
        <Panel>
          <div className="p-4 text-[13.5px] text-muted">Loading your trip…</div>
        </Panel>
      ) : !replies.length ? (
        <Panel>
          <div className="p-4 text-[13.5px] text-muted">
            These fill in from {short}&apos;s trip and giveaway, once they&apos;re live.
          </div>
        </Panel>
      ) : (
        replies.map((r) => (
          <Panel key={r.id}>
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14.5px] font-semibold text-ink">&ldquo;{r.q}&rdquo;</h3>
                <CopyBtn text={r.a} />
              </div>
              <p className="text-[14px] leading-[1.6] text-ink">{r.a}</p>
            </div>
          </Panel>
        ))
      )}
      <p className="text-[12.5px] text-muted">
        Something else, or a tricky one? Paste it into the{" "}
        <button type="button" onClick={onCoach} className="underline">
          Deal coach
        </button>
        . Refunds, changes and anything you&apos;re not sure of go to Ewan.
      </p>
    </div>
  );
}

/** Paste what a prospect said. The coach reads the room, says whether to hold their hand or close, and writes the reply. */
function DealCoach({ demo, onOpen }: { demo?: boolean | undefined; onOpen: (id: string) => void }) {
  const { uni } = useMyUni(demo);
  const { role } = useAuth();
  return (
    <div className="space-y-4 min-w-0">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h2 className="text-[22px] font-semibold leading-tight text-ink">Deal coach</h2>
          <Tag tone="violet" dot={false}>
            AI
          </Tag>
          <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => startTour("coach-deep-dive")}>
            Deep dive
          </Btn>
        </div>
        <p className="text-[14px] text-secondary">
          Not every message wants a closing reply. Paste what they said and the coach tells you
          where they are, whether to hold their hand or go for the close, and what to send. It uses
          the real facts, live prices and your trip.
        </p>
        <p className="text-[12.5px] text-muted">
          New here? Start with{" "}
          <button type="button" onClick={() => onOpen("mc-method")} className="underline">
            the Mad Monkey method
          </button>{" "}
          and{" "}
          <button type="button" onClick={() => onOpen("mc-read")} className="underline">
            reading the room
          </button>
          .
        </p>
      </div>
      <ConciergeChat
        mode="ambassador"
        coach
        starters={COACH_STARTERS}
        intro="Paste what they said"
        placeholder="Paste what they said or the whole chat, or add a screenshot. Add anything useful: who they are, what you've told them."
        testUniversity={role === "team" ? (uni?.name ?? undefined) : undefined}
      />
    </div>
  );
}
