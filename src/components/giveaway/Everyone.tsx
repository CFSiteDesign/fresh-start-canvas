import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Avatar, Btn, Empty, Field, Icon, Panel, PanelHeader, Pending, Skeleton, SkeletonRows, Tag, cn, toast } from "@/components/desk/kit";
import { shortDate, timeAgo } from "@/lib/desk";
import { deskApi } from "@/lib/student/api";
import { TRIP_EMAIL_STEPS, monthName, shortDate as dayMonth, termByKey, type DeskEntrant } from "@/lib/student/shared";
import { SOURCE_LABEL, contactLine, csv, download, linksFor, ukNumber, useGiveawayUnis, useWelcomeTrips, welcomeLink, welcomeVia } from "./common";
import { Pager } from "./Pager";

/** Everyone on the list: search, filter by uni, open someone to see their ledger and void what wasn't real. */
export function Everyone() {
  const unisQ = useGiveawayUnis();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [uni, setUni] = useState("");
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  // Search as they type, without a request per key.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const filter = { ...(uni ? { university_id: uni } : {}), ...(search ? { q: search } : {}), page };
  const listQ = useQuery({ queryKey: ["gw-entrants", "all", filter], queryFn: () => deskApi.entrants(filter), placeholderData: (prev) => prev });
  const list = listQ.data;

  async function exportCsv() {
    try {
      const all: DeskEntrant[] = [];
      for (let p = 0; p < 100; p++) {
        const got = await deskApi.entrants({ ...filter, page: p });
        all.push(...got.rows);
        if ((p + 1) * got.pageSize >= got.total) break;
      }
      const rows = [["First name", "WhatsApp", "Email", "Uni", "Came from", "Instagram", "Follows", "Entries this month", "Entries this term", "Mates", "Entered", "Messaged", "Share code"]];
      for (const e of all) rows.push([e.firstName ?? "", e.whatsapp ?? "", e.email ?? "", e.uni, e.source ?? "", e.instagram ?? "", e.follows ? "yes" : "", String(e.month), String(e.term), String(e.mates), e.enteredAt ?? "", e.messagedAt ?? "", e.shareCode ?? ""]);
      download(`giveaway-entrants-${new Date().toISOString().slice(0, 10)}.csv`, csv(rows), "text/csv");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't build the CSV.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative w-full sm:w-72">
          <Icon name="search" className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input className="input pl-8" placeholder="Name, number, @instagram or code" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search entrants" />
        </div>
        <select className="input w-auto" value={uni} onChange={(e) => (setUni(e.target.value), setPage(0))} aria-label="Uni">
          <option value="">Every uni</option>
          {unisQ.data?.map((u) => <option key={u.id} value={u.id}>{u.short}</option>)}
        </select>
        <Btn className="ml-auto" onClick={exportCsv} disabled={!list?.total} tip="Everyone matching the search and uni, as a spreadsheet.">Download CSV</Btn>
      </div>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 items-start">
        <Panel>
          {!list ? (
            <Pending query={listQ}><SkeletonRows rows={8} /></Pending>
          ) : !list.rows.length ? (
            <Empty text={search || uni ? "Nobody matches" : "Nobody has entered yet"} hint={search || uni ? undefined : "Share a uni's link or put a poster up. Entrants land here."} />
          ) : (
            <>
              <Pager list={list} onPage={setPage} />
              {list.rows.map((e) => (
                <button key={e.id} type="button" onClick={() => setPicked(e.id)} aria-pressed={picked === e.id} className={cn("row py-2.5", picked === e.id && "bg-surface-2")}>
                  <Avatar name={e.name} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] text-ink truncate"><span className="font-medium">{e.name}</span><span className="ml-2 text-secondary">{e.uni}</span></div>
                    <div className="text-[12px] text-muted tabular-nums truncate">{contactLine(e)}{e.instagram ? ` · @${e.instagram}` : ""} · {timeAgo(e.enteredAt)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[13px] font-semibold tabular-nums text-ink">{e.term}</div>
                    <div className="text-[11px] text-muted">this term</div>
                  </div>
                  {!e.messagedAt && <Tag tone="gold" dot>New</Tag>}
                </button>
              ))}
              <Pager list={list} onPage={setPage} />
            </>
          )}
        </Panel>
        {picked ? <Detail id={picked} /> : <Panel className="hidden min-[900px]:block"><Empty text="Pick someone" hint="Their entries, the mates on their link, and anything to void." /></Panel>}
      </div>
    </div>
  );
}

function Detail({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["gw-entrant", id], queryFn: () => deskApi.entrant(id) });
  const d = q.data;
  const { trips } = useWelcomeTrips();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["gw-entrant", id] });
    void queryClient.invalidateQueries({ queryKey: ["gw-entrants"] });
  };
  const voidEntry = useMutation({ mutationFn: (entryId: string) => deskApi.voidEntry(entryId), onSuccess: () => (toast.success("Voided. Their totals are recounted."), refresh()), onError: (e) => toast.error(e.message) });
  const voidMate = useMutation({ mutationFn: (referralId: string) => deskApi.voidReferral(referralId), onSuccess: () => (toast.success("Voided, and the 5 entries it paid with it."), refresh()), onError: (e) => toast.error(e.message) });
  const mark = useMutation({ mutationFn: (messaged: boolean) => deskApi.messaged(id, messaged), onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const tripEmails = useMutation({
    mutationFn: (on: boolean) => deskApi.tripEmails(id, on),
    onSuccess: (_r, on) => (toast.success(on ? "Trip emails back on." : "No more trip emails to them."), refresh()),
    onError: (e) => toast.error(e.message),
  });

  if (!d) return <Panel><Pending query={q}><div className="p-4 space-y-3" aria-busy><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-56" /><Skeleton className="h-40 w-full rounded-xl" /></div></Pending></Panel>;
  if (!d.entrant) return <Panel><Empty text="They're not on the list any more" /></Panel>;
  const e = d.entrant;
  // Until the trips are in, the button waits, so the welcome never goes without its trip lines.
  const link = trips ? welcomeLink(e, trips) : null;

  async function copyLink(url: string, what: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`Copied ${what}.`);
    } catch {
      toast.error("Couldn't copy.");
    }
  }

  return (
    <Panel>
      <PanelHeader title={e.name} right={e.messagedAt ? <Tag tone="success">Messaged {shortDate(e.messagedAt)}</Tag> : <Tag tone="gold">Not messaged</Tag>} />
      <div className="p-4 space-y-5">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Field label="WhatsApp" value={ukNumber(e.whatsapp) || "none"} mono />
          <Field label="Email" value={e.email || "none"} mono />
          <Field label="Uni" value={e.uni} />
          <Field label="Entered" value={e.enteredAt ? shortDate(e.enteredAt) : "not yet"} />
          <Field label="Came from" value={e.source ?? "direct"} />
          <Field label="Welcome email" value={e.emailedAt ? `sent ${shortDate(e.emailedAt)}` : "not sent"} />
          <Field label="Trip info pack email" value={e.packEmailedAt ? `sent ${shortDate(e.packEmailedAt)}` : "not sent"} />
          <Field label="Trip emails" value={e.tripEmails.off ? `stopped after ${e.tripEmails.sent} of ${TRIP_EMAIL_STEPS}` : `${e.tripEmails.sent} of ${TRIP_EMAIL_STEPS} sent`} />
          <Field label="Instagram" value={e.instagram ? `@${e.instagram}${e.follows ? ", says they follow" : ""}` : "not added"} />
          <Field label="Share code" value={e.shareCode ?? ""} mono />
        </div>
        <div className="flex gap-2 flex-wrap">
          {link && <a href={link} target="_blank" rel="noreferrer" className="btn-base h-7 px-2.5 text-[12.5px] border-line-strong bg-surface text-ink hover:bg-surface-2">{welcomeVia(e) === "email" ? "Email them" : "WhatsApp them"}<Icon name="external" className="w-3.5 h-3.5" /></a>}
          <Btn size="sm" onClick={() => copyLink(linksFor(e).me, "their private page link")} tip="Their own entries page. Private: only send it to them.">Their page link</Btn>
          <Btn size="sm" variant="ghost" disabled={mark.isPending} onClick={() => mark.mutate(!e.messagedAt)}>{e.messagedAt ? "Mark not messaged" : "Mark as messaged"}</Btn>
          <Btn size="sm" variant="ghost" disabled={tripEmails.isPending} onClick={() => tripEmails.mutate(e.tripEmails.off)} tip='For a "no thanks" reply: no more trip emails to them.'>{e.tripEmails.off ? "Restart trip emails" : "Stop trip emails"}</Btn>
        </div>

        <div>
          <div className="section-title">Entries</div>
          <div className="section-sub">Standing ones count in every draw; the rest in the month and term they were earned. Void anything that wasn&apos;t real.</div>
          <div className="mt-2 rounded-xl sq border border-line overflow-hidden">
            {d.ledger!.map((x) => (
              <div key={x.id} className={cn("flex items-center gap-3 px-3 min-h-[40px] border-b border-line last:border-b-0 text-[13px]", x.voided && "opacity-50 line-through")}>
                <span className="w-9 font-semibold tabular-nums text-ink">+{x.count}</span>
                <span className="flex-1 min-w-0 truncate text-ink">{SOURCE_LABEL[x.source] ?? x.source}</span>
                <span className="text-[12px] text-muted whitespace-nowrap hidden sm:inline">{x.source === "entered" || x.source === "follow" ? "every draw" : `${monthName(x.month)} · ${termByKey(x.term).label.split(" ")[0]}`}</span>
                <span className="text-[12px] text-muted tabular-nums w-12 text-right whitespace-nowrap">{dayMonth(new Date(x.at))}</span>
                {!x.voided && x.source !== "entered" ? (
                  <Btn size="sm" variant="ghost" disabled={voidEntry.isPending} onClick={() => confirm("Void this entry? It stops counting in every draw.") && voidEntry.mutate(x.id)}>Void</Btn>
                ) : (
                  <span className="w-[52px]" />
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="section-title">Mates on their link</div>
          {!d.mates!.length ? (
            <div className="section-sub">Nobody yet.</div>
          ) : (
            <div className="mt-2 rounded-xl sq border border-line overflow-hidden">
              {d.mates!.map((m) => (
                <div key={m.referralId} className={cn("flex items-center gap-3 px-3 min-h-[40px] border-b border-line last:border-b-0 text-[13px]", m.status === "voided" && "opacity-50 line-through")}>
                  <span className="flex-1 min-w-0 truncate text-ink">{m.name}</span>
                  <span className="text-[12px] text-muted tabular-nums whitespace-nowrap">{ukNumber(m.whatsapp)}</span>
                  <span className="text-[12px] text-muted tabular-nums w-12 text-right whitespace-nowrap">{dayMonth(new Date(m.at))}</span>
                  {m.status !== "voided" ? (
                    <Btn size="sm" variant="ghost" disabled={voidMate.isPending} onClick={() => confirm(`Void ${m.name}? ${e.name} loses the 5 entries.`) && voidMate.mutate(m.referralId)}>Void</Btn>
                  ) : (
                    <span className="w-[52px]" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        {d.sentBy && <div className="text-[12.5px] text-secondary">Came in on {d.sentBy.name}&apos;s link.</div>}
      </div>
    </Panel>
  );
}
