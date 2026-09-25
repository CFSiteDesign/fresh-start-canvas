import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, Empty, PageHeader, Pill } from "@/components/desk/ui";
import { INTENT_LABEL, initials, shortDate, timeAgo, type Conversation, type Message, type Prospect, type QueueItem } from "@/lib/desk";
import { useAuth } from "@/lib/auth";
import { useLiveTables } from "@/lib/realtime";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_desk/inbox")({
  component: Inbox,
});

type Thread = Conversation & { prospects: Pick<Prospect, "full_name" | "profile_pic_url" | "fit_reason" | "stage"> | null };

const INTENT_TONE: Record<string, "ok" | "accent" | "neutral" | "bad" | "warn"> = {
  interested: "ok",
  question: "accent",
  not_interested: "neutral",
  other: "neutral",
  needs_human: "warn",
};

function Inbox() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "human">("all");

  useLiveTables(["conversations", "messages", "dm_queue"], [["threads"], ["thread"], ["reply-draft"]]);

  const { data: threads, isLoading } = useQuery({
    queryKey: ["threads", filter],
    queryFn: async () => {
      let q = supabase.from("conversations").select("*, prospects(full_name, profile_pic_url, fit_reason, stage)").eq("archived", false).order("last_message_at", { ascending: false, nullsFirst: false }).limit(200);
      if (filter === "unread") q = q.eq("unread", true);
      if (filter === "human") q = q.eq("needs_human", true);
      const { data, error } = await q;
      if (error) throw error;
      return data as Thread[];
    },
  });

  const current = threads?.find((t) => t.id === selected) ?? null;

  const { data: messages } = useQuery({
    queryKey: ["thread", selected],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("*").eq("conversation_id", selected!).order("sent_at");
      if (error) throw error;
      return data as Message[];
    },
  });

  const { data: pending } = useQuery({
    queryKey: ["reply-draft", current?.ig_thread_id],
    enabled: !!current,
    queryFn: async () => {
      const { data, error } = await supabase.from("dm_queue").select("*").eq("kind", "reply").eq("ig_thread_id", current!.ig_thread_id).in("status", ["draft", "approved", "sending"]).order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      return (data?.[0] as QueueItem | undefined) ?? null;
    },
  });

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
      toast.success("Approved. The engine sends it in the next window.");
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
    <>
      <PageHeader title="Inbox" blurb="Every reply, with the engine's read on it and a drafted answer when it has one." />
      <div className="mb-4 flex gap-1">
        {(["all", "unread", "human"] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={cn("rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground", filter === f && "bg-secondary text-foreground")}>
            {f === "all" ? "Everything" : f === "unread" ? "Unread" : "Needs a human"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Loading</p>
          ) : !threads?.length ? (
            <div className="p-4">
              <Empty title="No conversations yet" blurb="Replies land here as soon as the engine sees them." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {threads.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setSelected(t.id)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60", selected === t.id && "bg-secondary")}>
                    <Avatar src={t.prospects?.profile_pic_url} text={initials(t.prospects?.full_name, t.ig_username ?? "?")} />
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>
                        {t.unread && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-primary align-middle" />}
                        @{t.ig_username}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.last_direction === "in" ? "They wrote" : "We wrote"} {timeAgo(t.last_message_at)}
                      </p>
                    </div>
                    {t.needs_human ? <Pill tone="warn">Needs a human</Pill> : t.intent ? <Pill tone={INTENT_TONE[t.intent]}>{INTENT_LABEL[t.intent]}</Pill> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex min-h-[480px] flex-col rounded-xl border border-border bg-card">
          {!current ? (
            <p className="p-6 text-sm text-muted-foreground">Pick a conversation.</p>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-border px-4 py-3">
                <Avatar src={current.prospects?.profile_pic_url} text={initials(current.prospects?.full_name, current.ig_username ?? "?")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{current.prospects?.full_name || `@${current.ig_username}`}</p>
                  <p className="truncate text-xs text-muted-foreground">{current.prospects?.fit_reason ?? `@${current.ig_username}`}</p>
                </div>
                <a href={`https://instagram.com/direct/inbox/`} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground hover:text-foreground">
                  Open Instagram
                </a>
                <Button size="sm" variant="outline" onClick={() => flag.mutate(!current.needs_human)}>
                  {current.needs_human ? "Hand back to the engine" : "Flag for a human"}
                </Button>
              </header>
              <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
                {messages?.map((m) => (
                  <div key={m.id} className={cn("max-w-[75%] rounded-xl px-3 py-2 text-sm", m.direction === "in" ? "self-start bg-secondary" : "self-end bg-primary text-primary-foreground")}>
                    <p className="whitespace-pre-wrap">{m.body || `[${m.item_type ?? "attachment"}]`}</p>
                    <p className={cn("mt-1 text-[10px]", m.direction === "in" ? "text-muted-foreground" : "text-white/70")}>{shortDate(m.sent_at)}</p>
                  </div>
                ))}
              </div>
              <footer className="border-t border-border p-4">
                {pending && pending.status !== "draft" ? (
                  <p className="text-xs text-muted-foreground">A reply is approved and waiting for the engine's next send slot: "{pending.body}"</p>
                ) : (
                  <>
                    {pending?.status === "draft" && <p className="mb-2 text-xs text-muted-foreground">The engine drafted this. Edit it or send as is.</p>}
                    <Textarea className="min-h-20 text-sm" placeholder="Write a reply" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" onClick={() => send.mutate()} disabled={send.isPending || !draft.trim()}>
                        Approve and send
                      </Button>
                      {pending?.status === "draft" && (
                        <Button size="sm" variant="outline" onClick={() => discard.mutate()}>
                          Discard draft
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </footer>
            </>
          )}
        </div>
      </div>
    </>
  );
}
