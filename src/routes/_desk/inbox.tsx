import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Headline, Icon, Panel, PanelHeader, Pending, Segmented, Skeleton, SkeletonBubbles, SkeletonRows, Tag, cn, toast } from "@/components/desk/kit";
import { INTENT_LABEL, INTENT_TONE, shortDate, timeAgo, type Conversation, type Message, type Prospect, type QueueItem } from "@/lib/desk";
import { useAuth } from "@/lib/auth";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/inbox")({
  component: Inbox,
});

type Thread = Conversation & { prospects: Pick<Prospect, "full_name" | "profile_pic_url" | "fit_reason" | "stage"> | null };

const FILTERS = [
  ["all", "Everything", "Every conversation the account has had."],
  ["unread", "Unread", "Replies nobody has opened yet."],
  ["interested", "Interested", "They want in. Send the application link."],
  ["human", "Needs a human", "Complaints, money, press or anything odd."],
] as const;
type Filter = (typeof FILTERS)[number][0];

function Inbox() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  useLiveTables(["conversations", "messages", "dm_queue"], [["threads"], ["thread"], ["reply-draft"]]);

  const threadsQ = useQuery({
    queryKey: ["threads", filter],
    queryFn: async () => {
      let q = supabase.from("conversations").select("*, prospects(full_name, profile_pic_url, fit_reason, stage)").eq("archived", false).order("last_message_at", { ascending: false, nullsFirst: false }).limit(200);
      if (filter === "unread") q = q.eq("unread", true);
      if (filter === "human") q = q.eq("needs_human", true);
      if (filter === "interested") q = q.eq("intent", "interested");
      const { data, error } = await q;
      if (error) throw error;
      return data as Thread[];
    },
  });
  const threads = threadsQ.data;

  const current = threads?.find((t) => t.id === selected) ?? null;

  const messagesQ = useQuery({
    queryKey: ["thread", selected],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("*").eq("conversation_id", selected!).order("sent_at");
      if (error) throw error;
      return data as Message[];
    },
  });
  const messages = messagesQ.data;

  const pendingQ = useQuery({
    queryKey: ["reply-draft", current?.ig_thread_id],
    enabled: !!current,
    queryFn: async () => {
      const { data, error } = await supabase.from("dm_queue").select("*").eq("kind", "reply").eq("ig_thread_id", current!.ig_thread_id).in("status", ["draft", "approved", "sending"]).order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      return (data?.[0] as QueueItem | undefined) ?? null;
    },
  });
  // Undefined while loading, null when there's no draft for this thread.
  const pending = pendingQ.data;

  useEffect(() => {
    setDraft(pending?.status === "draft" ? pending.body : "");
  }, [pending?.id, pending?.status, pending?.body]);

  useEffect(() => {
    if (current?.unread) {
      supabase.from("conversations").update({ unread: false }).eq("id", current.id).then(() => queryClient.invalidateQueries({ queryKey: ["threads"] }));
    }
  }, [current?.id, current?.unread, queryClient]);

  const send = useMutation({
    mutationFn: async () => {
      if (!current) return;
      const body = draft.trim();
      if (!body) throw new Error("Write something first.");
      if (pending?.status === "draft") {
        const { error } = await supabase.from("dm_queue").update({ body, status: "approved", approved_at: new Date().toISOString(), approved_by: session?.user.id ?? null }).eq("id", pending.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("dm_queue").insert({ prospect_id: current.prospect_id, kind: "reply", body, status: "approved", approved_at: new Date().toISOString(), approved_by: session?.user.id ?? null, ig_thread_id: current.ig_thread_id, model: "human" } as never);
        if (error) throw error;
      }
      await supabase.from("conversations").update({ needs_human: false }).eq("id", current.id);
    },
    onSuccess: () => {
      toast.success("Approved. The engine sends it in the next slot.");
      setDraft("");
      queryClient.invalidateQueries({ queryKey: ["reply-draft"] });
      queryClient.invalidateQueries({ queryKey: ["threads"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const discard = useMutation({
    mutationFn: async () => {
      if (!pending) return;
      const { error } = await supabase.from("dm_queue").update({ status: "cancelled" }).eq("id", pending.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["reply-draft"] }),
  });

  const flag = useMutation({
    mutationFn: async (needs_human: boolean) => {
      if (!current) return;
      const { error } = await supabase.from("conversations").update({ needs_human }).eq("id", current.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["threads"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Inbox" sub="Every reply, with the engine's read on it and a drafted answer when it has one." />
        <Segmented id="inbox" value={filter} onChange={setFilter} options={FILTERS.map(([k, l, t]) => ({ value: k, label: l, tip: t }))} />
      </div>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-[300px_1fr] xl:grid-cols-[360px_1fr] gap-6 items-start">
        <Panel className="overflow-hidden">
          {!threads ? (
            <Pending query={threadsQ}><SkeletonRows rows={6} /></Pending>
          ) : !threads.length ? (
            <Empty text="No conversations yet" hint="Replies land here the moment the engine sees them." />
          ) : (
            <div>
              {threads.map((t) => (
                <button key={t.id} type="button" onClick={() => setSelected(t.id)} className={cn("row", selected === t.id && "selected")}>
                  <Avatar name={t.prospects?.full_name || t.ig_username} src={t.prospects?.profile_pic_url} />
                  <div className="min-w-0 flex-1 py-2">
                    <div className={cn("text-[13.5px] truncate", t.unread ? "font-semibold text-ink" : "text-ink")}>
                      {t.unread && <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
                      {t.prospects?.full_name || `@${t.ig_username}`}
                    </div>
                    <div className="text-[12px] text-muted truncate">{t.last_direction === "in" ? "They wrote" : "We wrote"} {timeAgo(t.last_message_at)}</div>
                  </div>
                  {t.needs_human ? <Tag tone="gold">Needs a human</Tag> : t.intent ? <Tag tone={INTENT_TONE[t.intent]}>{INTENT_LABEL[t.intent]}</Tag> : null}
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="min-h-[520px] flex flex-col">
          {!current ? (
            <Empty text="Pick a conversation" hint="The whole thread, the engine's draft, and a box to write your own." />
          ) : (
            <>
              <PanelHeader
                title={current.prospects?.full_name || `@${current.ig_username}`}
                tip={current.prospects?.fit_reason ?? undefined}
                right={
                  <>
                    <a href={`https://instagram.com/${current.ig_username}`} target="_blank" rel="noreferrer" className="text-[12px] text-secondary hover:text-ink inline-flex items-center gap-1">Profile <Icon name="external" className="w-3.5 h-3.5" /></a>
                    <Btn size="sm" onClick={() => flag.mutate(!current.needs_human)} tip={current.needs_human ? "Lets the engine draft replies here again." : "Stops the engine drafting here. Only a person replies."}>{current.needs_human ? "Hand back" : "Flag for a human"}</Btn>
                  </>
                }
              />
              <div className="flex-1 flex flex-col gap-2 p-4 overflow-y-auto max-h-[520px]">
                {!messages && <Pending query={messagesQ}><SkeletonBubbles n={4} /></Pending>}
                {messages?.map((m) => (
                  <div key={m.id} className={cn("bubble", m.direction === "in" ? "in" : "out")}>
                    <p className="whitespace-pre-wrap">{m.body || `[${m.item_type ?? "attachment"}]`}</p>
                    <p className={cn("mt-1 text-[10.5px]", m.direction === "in" ? "text-muted" : "text-white/60")}>{shortDate(m.sent_at)}</p>
                  </div>
                ))}
              </div>
              <div className="border-t border-line p-4 space-y-2">
                {pending === undefined ? (
                  <Pending query={pendingQ}>
                    <div className="space-y-2" aria-busy><Skeleton className="h-[82px] w-full rounded-md" /><Skeleton className="h-8 w-36 rounded-md" /></div>
                  </Pending>
                ) : pending && pending.status !== "draft" ? (
                  <div className="text-[12.5px] text-secondary">Approved and waiting for the engine's next slot: "{pending.body}"</div>
                ) : (
                  <>
                    {pending?.status === "draft" && <div className="text-[12px] text-muted">The engine drafted this from the FAQ. Edit it or send as is.</div>}
                    <textarea className="input text-[14px]" rows={3} placeholder="Write a reply" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <div className="flex gap-2">
                      <Btn variant="primary" onClick={() => send.mutate()} disabled={send.isPending || !draft.trim()} tip="Sent by the engine in the next free slot.">Approve and send</Btn>
                      {pending?.status === "draft" && <Btn onClick={() => discard.mutate()}>Discard draft</Btn>}
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
