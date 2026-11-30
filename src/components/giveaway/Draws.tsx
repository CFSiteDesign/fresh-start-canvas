import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";

import { Btn, Empty, Icon, Labelled, Panel, PanelHeader, Pending, Segmented, Skeleton, SkeletonRows, Tag, cn, toast } from "@/components/desk/kit";
import { shortDate } from "@/lib/desk";
import { deskApi } from "@/lib/student/api";
import {
  TERMS,
  drawMonth,
  monthLabel,
  periodEnd,
  periodLabel,
  previousMonth,
  termFor,
  emailLink,
  winnerMessage,
  ambassadorWinnerMessage,
  whatsappLink,
  type DeskDraw,
  type DrawKind,
} from "@/lib/student/shared";
import { contactLine, csv, download, useGiveawayUnis } from "./common";
import { copyText, whatsappShare } from "@/components/portal/amb";

const KIND_LABEL: Record<DrawKind, string> = { monthly: "7 free nights", termly: "Free trip" };

function monthOptions() {
  const out: string[] = [];
  let m = drawMonth();
  for (let i = 0; i < 7; i++) {
    out.push(m);
    m = previousMonth(m);
  }
  return out;
}

/** The month or term that's due: one that has finished, or ends today. */
function defaultPeriod(kind: DrawKind) {
  const now = new Date();
  if (kind === "monthly") {
    const m = drawMonth(now);
    return periodEnd("monthly", m).getTime() - now.getTime() < 86_400_000 ? m : previousMonth(m);
  }
  const current = termFor(now);
  if (periodEnd("termly", current.key).getTime() - now.getTime() < 86_400_000) return current.key;
  const i = TERMS.findIndex((t) => t.key === current.key);
  return (i > 0 ? TERMS[i - 1]! : current).key;
}

export function Draws() {
  const queryClient = useQueryClient();
  const unisQ = useGiveawayUnis();
  const drawsQ = useQuery({ queryKey: ["gw-draws"], queryFn: async () => (await deskApi.draws()).draws });
  const [kind, setKind] = useState<DrawKind>("monthly");
  const [period, setPeriod] = useState(() => defaultPeriod("monthly"));
  const [uni, setUni] = useState("");
  // The draw being revealed on screen. The winner is decided before the names start moving.
  const [reveal, setReveal] = useState<DeskDraw | null>(null);

  useEffect(() => setPeriod(defaultPeriod(kind)), [kind]);
  const unfinished = periodEnd(kind, period).getTime() > Date.now();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["gw-draws"] });
    void queryClient.invalidateQueries({ queryKey: ["gw-entrants"] });
  };
  const run = useMutation({
    mutationFn: () => deskApi.draw(kind, period, uni || null),
    onSuccess: (r) => (setReveal(r.draw), refresh()),
    onError: (e) => toast.error(e.message),
  });
  const confirmWin = useMutation({ mutationFn: (id: string) => deskApi.confirm(id), onSuccess: () => (toast.success("Confirmed. Announce them."), refresh()), onError: (e) => toast.error(e.message) });
  const again = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => deskApi.redraw(id, note),
    onSuccess: (r) => (setReveal(r.draw), refresh()),
    onError: (e) => toast.error(e.message),
  });
  const prove = useMutation({
    mutationFn: (id: string) => deskApi.prove(id),
    onSuccess: (r) => (r.same ? toast.success("Re-ran it from the saved list and seed: same winner.") : toast.error("Re-running it picked someone else. Tell TheoroX.")),
    onError: (e) => toast.error(e.message),
  });

  async function snapshotCsv(d: DeskDraw) {
    try {
      const r = await deskApi.prove(d.id);
      const rows = [["Name", "Entries", "Winner"], ...r.snapshot.map((s) => [s.name, String(s.entries), s.id === r.winnerId ? "yes" : ""])];
      rows.push([], ["Seed", r.seed], ["Total entries", String(d.totalEntries)]);
      download(`draw-${d.kind}-${d.period}-${d.uni.toLowerCase().replace(/\s+/g, "-")}.csv`, csv(rows), "text/csv");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't build the CSV.");
    }
  }

  function redraw(d: DeskDraw) {
    const note = prompt(`Why doesn't ${d.winner.name} check out? (No reply, doesn't follow, story shares not real…)`, "No reply on WhatsApp");
    if (note !== null) again.mutate({ id: d.id, note });
  }

  // The draw on screen stays out of the lists below until it's closed, so they don't give the winner away.
  const draws = drawsQ.data?.filter((d) => d.id !== reveal?.id);
  const waiting = draws?.filter((d) => d.status === "drawn") ?? [];
  const live = unisQ.data?.filter((u) => u.live) ?? [];

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHeader title="Run a draw" tip="Everyone in by the end of the period, weighted by their entries. The list and the random seed are saved, so it can be re-run and proved." />
        <div className="p-4 grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_auto] gap-4 items-end">
          <Labelled label="Prize">
            <Segmented id="draw-kind" value={kind} onChange={setKind} options={[{ value: "monthly", label: "7 free nights" }, { value: "termly", label: "Free trip" }]} />
          </Labelled>
          <Labelled label={kind === "monthly" ? "Month" : "Term"}>
            <select className="input" value={period} onChange={(e) => setPeriod(e.target.value)}>
              {kind === "monthly"
                ? monthOptions().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)
                : TERMS.map((t) => <option key={t.key} value={t.key}>{periodLabel("termly", t.key)}</option>)}
            </select>
          </Labelled>
          <Labelled label="Who's in">
            <select className="input" value={uni} onChange={(e) => setUni(e.target.value)}>
              <option value="">Every uni, one winner</option>
              {live.map((u) => <option key={u.id} value={u.id}>{u.short} only</option>)}
            </select>
          </Labelled>
          <Btn variant="primary" disabled={run.isPending || !!reveal} onClick={() => (!unfinished || confirm(`${periodLabel(kind, period)} hasn't finished. Anyone who enters after now won't be in this draw. Draw anyway?`)) && run.mutate()}>
            <Icon name="spark" />{run.isPending ? "Drawing..." : "Draw a winner"}
          </Btn>
          {unfinished && <div className="md:col-span-4 text-[12.5px] text-warning">{periodLabel(kind, period)} is still running. The draw is normally done on its last day.</div>}
        </div>
      </Panel>

      {reveal && (
        <Reveal key={reveal.id} draw={reveal} onClose={() => setReveal(null)}>
          <WinnerActions draw={reveal} busy={confirmWin.isPending || again.isPending} onConfirm={() => confirmWin.mutate(reveal.id, { onSuccess: () => setReveal(null) })} onRedraw={() => redraw(reveal)} />
        </Reveal>
      )}

      {waiting.map((d) => (
        <Panel key={d.id}>
          <PanelHeader title={`Waiting on a check: ${periodLabel(d.kind, d.period)}, ${d.uni}`} right={<Tag tone="gold">{KIND_LABEL[d.kind]}</Tag>} />
          <div className="p-4 space-y-3">
            <WinnerLine draw={d} />
            <WinnerActions draw={d} busy={confirmWin.isPending || again.isPending} onConfirm={() => confirmWin.mutate(d.id)} onRedraw={() => redraw(d)} />
          </div>
        </Panel>
      ))}

      <Panel>
        <PanelHeader title="Every draw" tip="Voided goes stay on record with the reason, so the history is complete." />
        {!draws ? (
          <Pending query={drawsQ}><SkeletonRows rows={4} /></Pending>
        ) : !draws.length && !reveal ? (
          <Empty text="No draws yet" hint="The 7 free nights are drawn on the last day of each month, the free trip on the last day of term." />
        ) : (
          draws.map((d) => (
            <div key={d.id} className={cn("row flex-wrap py-2.5", d.status === "voided" && "opacity-60")}>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] text-ink truncate">
                  <span className="font-medium">{d.winner.name}</span>
                  <span className="ml-2 text-secondary">{KIND_LABEL[d.kind]}, {periodLabel(d.kind, d.period)}, {d.uni}</span>
                </div>
                <div className="text-[12px] text-muted tabular-nums">
                  {d.winner.entries} of {d.totalEntries} entries · {d.people} people · drawn {shortDate(d.at)}{d.note ? ` · ${d.note}` : ""}
                </div>
              </div>
              {d.status === "confirmed" && (
                <>
                  <a
                    href={whatsappShare(forAmbassador(d))}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2"
                    title="Who won and what to post, ready in WhatsApp: pick the ambassador's chat. Send it once the winner has said yes to their name being shared."
                  >
                    WhatsApp the ambassador
                    <Icon name="external" className="w-3.5 h-3.5" />
                  </a>
                  <Btn size="sm" variant="ghost" onClick={() => void copyForAmbassador(d)} tip="The same message, copied.">
                    Copy
                  </Btn>
                </>
              )}
              <Tag tone={d.status === "confirmed" ? "success" : d.status === "voided" ? "neutral" : "gold"}>{d.status === "drawn" ? "Checking" : d.status === "confirmed" ? "Confirmed" : "Voided"}</Tag>
              <Btn size="sm" variant="ghost" disabled={prove.isPending} onClick={() => prove.mutate(d.id)} tip="Re-runs the draw from the saved list and seed. It must land on the same person.">Prove it</Btn>
              <Btn size="sm" variant="ghost" onClick={() => snapshotCsv(d)} tip="Who was in the hat, with their entries, and the seed.">CSV</Btn>
            </div>
          ))
        )}
      </Panel>
    </div>
  );
}

/** Copies the message for the winner's ambassador: their first name, their Instagram and what to post. */
function forAmbassador(d: DeskDraw) {
  const link = `${window.location.origin}/win${d.winner.uniSlug ? `/${d.winner.uniSlug}` : ""}`;
  return ambassadorWinnerMessage(d, d.winner, link);
}

async function copyForAmbassador(d: DeskDraw) {
  if (await copyText(forAmbassador(d)))
    toast.success(`Copied. Send it to ${d.winner.uni ? `${d.winner.uni}'s ambassador` : "the ambassador"} on WhatsApp.`);
  else toast.error("Couldn't copy. Try again.");
}

function WinnerLine({ draw }: { draw: DeskDraw }) {
  const chance = draw.totalEntries ? Math.round((draw.winner.entries / draw.totalEntries) * 1000) / 10 : 0;
  return (
    <div className="text-[13.5px] text-ink">
      <span className="font-semibold">{draw.winner.name}</span>
      <span className="text-secondary"> · {draw.winner.uni} · {contactLine(draw.winner)}{draw.winner.instagram ? ` · @${draw.winner.instagram}` : ""}</span>
      <div className="text-[12.5px] text-muted mt-0.5">{draw.winner.entries} of {draw.totalEntries} entries in the hat ({chance}% chance), from {draw.people} people.</div>
    </div>
  );
}

function WinnerActions({ draw, busy, onConfirm, onRedraw }: { draw: DeskDraw; busy: boolean; onConfirm: () => void; onRedraw: () => void }) {
  const text = winnerMessage(draw.winner, draw.prize);
  const link = draw.winner.whatsapp ? whatsappLink(draw.winner.whatsapp, text) : draw.winner.email ? emailLink(draw.winner.email, "You've won the Mad Monkey giveaway 🎉", text) : null;
  return (
    <div className="space-y-2">
      <div className="text-[12.5px] text-secondary">Before announcing: they reply{draw.winner.instagram ? `, @${draw.winner.instagram} follows @madmonkeyhostels, and their story shares show in Mad Monkey's mentions` : ""}.</div>
      <div className="flex gap-2 flex-wrap">
        {link && <a href={link} target="_blank" rel="noreferrer" className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2">{draw.winner.whatsapp ? "WhatsApp the winner" : "Email the winner"}<Icon name="external" className="w-3.5 h-3.5" /></a>}
        <Btn variant="primary" disabled={busy} onClick={onConfirm} tip="They checked out. Marks the draw confirmed.">They check out</Btn>
        <Btn disabled={busy} onClick={onRedraw} tip="Voids this go, keeps it on record, and draws again without them.">Redraw</Btn>
      </div>
    </div>
  );
}

/** Names flick past and slow down until they land on the winner, who was picked before it started. */
function Reveal({ draw, onClose, children }: { draw: DeskDraw; onClose: () => void; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const names = useMemo(() => {
    const pool = draw.names.filter((n) => n !== draw.winner.name);
    return pool.length ? pool : ["…"];
  }, [draw]);
  const [shown, setShown] = useState(reduce ? draw.winner.name : names[0]!);
  const [done, setDone] = useState(!!reduce);

  useEffect(() => {
    if (reduce) return;
    let i = 0;
    let delay = 45;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      i += 1;
      delay *= 1.12;
      if (delay > 420) {
        setShown(draw.winner.name);
        setDone(true);
        return;
      }
      setShown(names[i % names.length]!);
      timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    return () => clearTimeout(timer);
  }, [draw, names, reduce]);

  return (
    <Panel>
      <PanelHeader title={`${KIND_LABEL[draw.kind]}: ${periodLabel(draw.kind, draw.period)}, ${draw.uni}`} right={<Btn size="sm" variant="ghost" onClick={onClose}>Close</Btn>} />
      <div className="p-6 text-center">
        <div className="text-[12px] text-muted">{draw.people} people · {draw.totalEntries} entries in the hat</div>
        <motion.div
          key={done ? "won" : "rolling"}
          initial={done && !reduce ? { scale: 0.8, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 18 }}
          className={cn("mt-3 text-[34px] font-semibold tracking-[-0.02em] tabular-nums", done ? "text-ink" : "text-muted")}
          aria-live="polite"
        >
          {shown}
        </motion.div>
        {done ? <div className="mt-1 text-[13px] text-secondary">wins {draw.prize.charAt(0).toLowerCase()}{draw.prize.slice(1)}</div> : <Skeleton className="mx-auto mt-2 h-3 w-40" />}
      </div>
      {done && (
        <div className="border-t border-line p-4 space-y-3">
          <WinnerLine draw={draw} />
          {children}
        </div>
      )}
    </Panel>
  );
}
