import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { Btn, Icon, Pending, SkeletonBubbles, Tag, Tip, cn, toast } from "@/components/desk/kit";
import { useLiveTables } from "@/lib/realtime";
import { shortDate } from "@/lib/desk";

type Msg = { id: string; role: string; body: string; plan_id: string | null; created_at: string };
type Plan = { id: string; summary: string; steps: { tool: string; args: Record<string, unknown>; why: string }[]; status: string; result: string | null };

// The assistant tables arrive with the second migration; the generated types
// catch up when Lovable regenerates them. Until then, read them untyped.
const raw = supabase as unknown as SupabaseClient;

const QUICK = [
  ["What needs me today?", "Messages to send, students to review, replies to follow up."],
  ["How is each uni going?", "Found, messaged, replied and advisors per university."],
  ["Who replied this week?", "Everyone who wrote back, and where they're at."],
  ["Write openers for everyone qualified", "A plan to write their first messages. You still confirm."],
] as const;

const THREAD = "main";

export const ASSISTANT = "AI Assistant";

export function AssistantChat({ compact }: { compact?: boolean | undefined }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useLiveTables(["assistant_messages", "assistant_plans"], [["assistant"], ["assistant-plans"]]);

  const messagesQ = useQuery({
    queryKey: ["assistant"],
    queryFn: async () => {
      const { data, error } = await raw.from("assistant_messages").select("*").eq("thread_id", THREAD).order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      return (data as Msg[]).reverse();
    },
  });
  const messages = messagesQ.data;

  const plansQ = useQuery({
    queryKey: ["assistant-plans"],
    queryFn: async () => {
      const { data, error } = await raw.from("assistant_plans").select("*").eq("thread_id", THREAD).order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return data as Plan[];
    },
  });
  const plans = plansQ.data;
  // The conversation waits for both, so a plan card never pops in under a message that's already showing.
  const loaded = messages !== undefined && plans !== undefined;



  // `after` is the last message on screen when this was asked: once that changes, the question itself
  // has landed and its stand-in bubble goes.
  const ask = useMutation({
    mutationFn: async ({ message }: { message: string; after: string | null }) => {
      const { data, error } = await supabase.functions.invoke("assistant", { body: { thread_id: THREAD, message } });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(String(data.error));
      return data as { reply: string; plan_id: string | null };
    },
    // Hold "Reading the data" until the answer is loaded, so there's no blank between the two.
    onSuccess: () => Promise.all([
      queryClient.refetchQueries({ queryKey: ["assistant"] }),
      queryClient.refetchQueries({ queryKey: ["assistant-plans"] }),
    ]).catch(() => undefined),
    onError: (e) => toast.error(e.message),
  });

  const confirm = useMutation({
    mutationFn: async (plan: Plan) => {
      const { error: e1 } = await raw.from("assistant_plans").update({ status: "confirmed" }).eq("id", plan.id);
      if (e1) throw e1;
      queryClient.invalidateQueries({ queryKey: ["assistant-plans"] });
      const { data, error } = await supabase.functions.invoke("assistant", { body: { thread_id: THREAD, confirm_plan: plan.id } });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(String(data.error));
      return data as { ok: boolean; result: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assistant"] });
      queryClient.invalidateQueries({ queryKey: ["assistant-plans"] });
      queryClient.invalidateQueries();
    },
    onError: (e) => toast.error(e.message),
  });

  const discard = useMutation({
    mutationFn: async (plan: Plan) => {
      const { error } = await raw.from("assistant_plans").update({ status: "discarded" }).eq("id", plan.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["assistant-plans"] }),
  });

  function send(message: string) {
    const m = message.trim();
    if (!m || ask.isPending) return;
    setText("");
    ask.mutate({ message: m, after: messages?.at(-1)?.id ?? null });
  }

  const busy = ask.isPending || confirm.isPending;
  const asked = ask.isPending && ask.variables && (messages?.at(-1)?.id ?? null) === ask.variables.after ? ask.variables.message : null;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages?.length, plans?.length, asked, busy]);
  const planFor = (id: string | null) => (id ? plans?.find((p) => p.id === id) : undefined);

  return (
    <div className={cn("flex flex-col", compact ? "h-full" : "min-h-[560px]")}>
      <div ref={scroller} className="flex-1 overflow-y-auto p-4 space-y-3">
        {!loaded && <Pending query={[messagesQ, plansQ]}><SkeletonBubbles n={compact ? 3 : 4} /></Pending>}
        {loaded && !messages.length && !asked && (
          <div className="py-6 text-center">
            <div className="text-[13.5px] text-secondary">Ask anything about the programme, or tell it what to do.</div>
            <div className="mt-1 text-[12.5px] text-muted">It reads the live data. Anything that changes data comes back as a plan you confirm first.</div>
          </div>
        )}
        {messages?.map((m) => {
          const plan = planFor(m.plan_id);
          return (
            <div key={m.id} className={cn("flex flex-col", m.role === "user" ? "items-end" : "items-start")}>
              <div className={cn("bubble", m.role === "user" ? "out" : "in")}>
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className={cn("mt-1 text-[10.5px]", m.role === "user" ? "text-white/60" : "text-muted")}>{shortDate(m.created_at)}</p>
              </div>
              {plan && m.role === "assistant" && <PlanCard plan={plan} onConfirm={() => confirm.mutate(plan)} onDiscard={() => discard.mutate(plan)} busy={confirm.isPending} />}
            </div>
          );
        })}
        {asked && <div className="flex flex-col items-end"><div className="bubble out"><p className="whitespace-pre-wrap">{asked}</p></div></div>}
        {busy && (
          <div className="flex items-center gap-2 text-[12.5px] text-muted">
            <span className="h-2 w-2 rounded-full bg-violet-soft" style={{ animation: "breathe 1.4s ease-in-out infinite" }} />
            {confirm.isPending ? "Doing it" : "Reading the data"}
          </div>
        )}
      </div>
      {loaded && !messages.length && !busy && (
        <div className="px-4 pb-3 flex flex-wrap gap-2">
          {QUICK.map(([q, tip]) => (
            <Tip key={q} text={tip}>
              <button type="button" onClick={() => send(q)} className="text-[12.5px] text-secondary bg-surface-2 hover:bg-surface-3 rounded-full px-3 h-7">{q}</button>
            </Tip>
          ))}
        </div>
      )}
      <div className="border-t border-line p-3 flex items-end gap-2">
        <textarea
          className="input text-[14px]"
          rows={compact ? 2 : 2}
          placeholder="Ask a question or give an instruction"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        <Btn variant="primary" className="h-9" onClick={() => send(text)} disabled={busy || !text.trim()} tip="Enter sends. Shift and Enter for a new line."><Icon name="arrow" /></Btn>
      </div>
    </div>
  );
}

function PlanCard({ plan, onConfirm, onDiscard, busy }: { plan: Plan; onConfirm: () => void; onDiscard: () => void; busy: boolean }) {
  const tone = plan.status === "done" ? "success" : plan.status === "failed" ? "danger" : plan.status === "discarded" ? "muted" : plan.status === "running" || plan.status === "confirmed" ? "violet" : "gold";
  const label = { proposed: "Waiting for you", confirmed: "Confirmed", running: "Running", done: "Done", failed: "Failed", discarded: "Discarded" }[plan.status] ?? plan.status;
  return (
    <div className="mt-2 w-full max-w-[520px] rounded-xl sq border border-line bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[13.5px] font-medium text-ink">{plan.summary}</div>
        <Tag tone={tone}>{label}</Tag>
      </div>
      <ol className="space-y-1.5">
        {plan.steps.map((s, i) => (
          <li key={i} className="flex gap-2.5 text-[13px]">
            <span className={cn("h-5 w-5 rounded-md sq shrink-0 inline-flex items-center justify-center border text-[11px]", plan.status === "done" ? "bg-success border-success text-white" : "border-line-strong text-secondary")}>{plan.status === "done" ? "✓" : i + 1}</span>
            <span className="text-ink">{s.why}</span>
          </li>
        ))}
      </ol>
      {plan.result && plan.status !== "proposed" && <p className="text-[12.5px] text-secondary">{plan.result}</p>}
      {plan.status === "proposed" && (
        <div className="flex gap-2">
          <Btn variant="primary" size="sm" onClick={onConfirm} disabled={busy} tip="Runs every step above, then reports back.">Confirm</Btn>
          <Btn size="sm" onClick={onDiscard} disabled={busy}>Discard</Btn>
        </div>
      )}
    </div>
  );
}
