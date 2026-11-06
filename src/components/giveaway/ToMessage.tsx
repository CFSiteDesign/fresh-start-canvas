import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Avatar, Btn, Empty, Icon, Panel, Pending, Skeleton, Tag, toast } from "@/components/desk/kit";
import { timeAgo } from "@/lib/desk";
import { deskApi } from "@/lib/student/api";
import type { DeskEntrant } from "@/lib/student/shared";
import { contactLine, useWelcomeTrips, welcomeFor, welcomeLink, welcomeVia } from "./common";
import { Pager } from "./Pager";

/** Everyone who has entered and not had Ewan's welcome WhatsApp yet, oldest first. */
export function ToMessage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const listQ = useQuery({ queryKey: ["gw-entrants", "to-message", page], queryFn: () => deskApi.entrants({ to_message: true, page }), placeholderData: (prev) => prev });
  const list = listQ.data;
  const rows = list?.rows;
  // Marking the last few on a later page sent empties it: step back to the page before.
  useEffect(() => {
    if (list && !list.rows.length && list.page > 0) setPage(Math.max(0, Math.ceil(list.total / list.pageSize) - 1));
  }, [list]);
  // The welcome carries each person's uni trip, so it waits for the trips too.
  const { trips, query: tripsQ } = useWelcomeTrips();

  const mark = useMutation({
    mutationFn: ({ id, messaged }: { id: string; messaged: boolean }) => deskApi.messaged(id, messaged),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["gw-entrants"] });
      void queryClient.invalidateQueries({ queryKey: ["gw-unis"] });
    },
    onError: (e) => toast.error(e.message),
  });

  async function copy(e: DeskEntrant) {
    try {
      await navigator.clipboard.writeText(welcomeFor(e, trips ?? []));
      toast.success(`Copied. Paste it into ${welcomeVia(e) === "email" ? "an email" : "WhatsApp"} to ${e.name}.`);
    } catch {
      toast.error("Couldn't copy. Use the open button instead.");
    }
  }

  if (!rows || !trips) return <Pending query={[listQ, tripsQ]} boxed><ListSkeleton /></Pending>;
  if (!rows.length) return <Panel><Empty text="Nobody to message" hint="Everyone who has entered has had their welcome message. New entrants land here." /></Panel>;

  const first = rows[0]!;
  return (
    <div className="space-y-4">
      <Panel>
        <div className="p-4 space-y-2">
          <div className="text-[12.5px] text-secondary">The welcome message, with each person&apos;s own links and their uni&apos;s trip (with its day-by-day plan where there is one). Open WhatsApp (or Open email, for anyone who gave an email) sends it from your phone or computer; then mark it sent.</div>
          <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap rounded-xl sq bg-surface-2 p-3">{welcomeFor(first, trips)}</p>
        </div>
      </Panel>
      <Panel>
        <Pager list={list!} onPage={setPage} />
        {rows.map((e) => {
          const link = welcomeLink(e, trips);
          return (
            <div key={e.id} className="row flex-wrap py-2.5">
              <Avatar name={e.name} size={28} />
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] text-ink truncate"><span className="font-medium">{e.name}</span><span className="ml-2 text-secondary">{e.uni}</span></div>
                <div className="text-[12px] text-muted tabular-nums">{contactLine(e)} · entered {timeAgo(e.enteredAt)}{e.source ? ` · from ${e.source}` : ""}</div>
              </div>
              {e.mates > 0 && <Tag tone="gold" tip="Mates who entered on their link.">{e.mates} {e.mates === 1 ? "mate" : "mates"}</Tag>}
              <div className="flex items-center gap-2">
                <Btn size="sm" onClick={() => copy(e)} tip="Copies the message with their links."><Icon name="copy" className="w-3.5 h-3.5" />Copy</Btn>
                {link && <a href={link} target="_blank" rel="noreferrer" className="btn-base h-7 px-2.5 text-[12.5px] border-line-strong bg-surface text-ink hover:bg-surface-2">Open {welcomeVia(e)}<Icon name="external" className="w-3.5 h-3.5" /></a>}
                <Btn size="sm" variant="primary" disabled={mark.isPending} onClick={() => mark.mutate({ id: e.id, messaged: true }, { onSuccess: () => toast.success(`Marked as sent to ${e.name}.`) })} tip="Once you've sent it. Moves them off this list.">Mark as sent</Btn>
              </div>
            </div>
          );
        })}
        <Pager list={list!} onPage={setPage} />
      </Panel>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <Panel><div className="p-4 space-y-2"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-28 w-full rounded-xl" /></div></Panel>
      <Panel>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="row py-2.5">
            <Skeleton className="h-7 w-7 rounded-[10px] shrink-0" />
            <div className="flex-1 space-y-1.5"><Skeleton className="h-3 w-40" /><Skeleton className="h-2.5 w-56" /></div>
            <Skeleton className="h-7 w-64 rounded-md" />
          </div>
        ))}
      </Panel>
    </div>
  );
}
