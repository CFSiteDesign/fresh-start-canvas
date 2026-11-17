import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import {
  Avatar,
  Btn,
  Empty,
  Field,
  Icon,
  Panel,
  PanelHeader,
  Pending,
  Segmented,
  SkeletonRows,
  Tag,
  Tip,
  cn,
  toast,
} from "@/components/desk/kit";
import { LinkCard } from "@/components/concierge/Reply";
import type { Lead } from "@/lib/concierge";
import { db } from "@/lib/db";
import { shortDate, timeAgo } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

type Row = Lead & { advisors: { name: string } | null };
export type LeadRow = Row;

const VIEWS = [
  ["new", "New", "Warm leads nobody has picked up yet."],
  ["escalation", "Questions", "Things the Concierge couldn't answer, waiting for Ewan."],
  ["contacted", "Contacted", "Someone is talking to them."],
  ["booked", "Booked", "Paid a deposit."],
  ["lost", "Lost", "Went quiet or said no."],
  ["all", "All", "Everything."],
] as const;
export type View = (typeof VIEWS)[number][0];
export const LEAD_VIEWS = VIEWS.map((v) => v[0]);

const STATUS_TONE = {
  new: "gold",
  contacted: "violet",
  booked: "success",
  lost: "muted",
  answered: "success",
} as const;

// Escalated answers become one growing section of the Concierge's facts, which Ewan can edit on the Facts page.
const ANSWERS_KEY = "added_ewan_answers";

/** Ewan answers a question the Concierge couldn't, and (by default) teaches it the answer for next time. */
function AnswerBox({ lead }: { lead: Row }) {
  const queryClient = useQueryClient();
  const [answer, setAnswer] = useState("");
  const [teach, setTeach] = useState(true);
  const save = useMutation({
    mutationFn: async () => {
      const text = answer.trim();
      const now = new Date().toISOString();
      const { error } = await db
        .from("leads")
        .update({ answer: text, answered_at: now, status: "answered" })
        .eq("id", lead.id);
      if (error) throw error;
      if (!teach) return;
      const entry = `- Q: ${(lead.question ?? "").trim()}\n  A: ${text}`;
      const { data: existing } = await db
        .from("concierge_facts")
        .select("body")
        .eq("key", ANSWERS_KEY)
        .maybeSingle();
      const body = existing
        ? `${(existing.body as string).trim()}\n${entry}`
        : `Questions the Concierge couldn't answer, answered by Ewan. Treat these as confirmed facts.\n${entry}`;
      const { error: e2 } = existing
        ? await db.from("concierge_facts").update({ body, updated_at: now }).eq("key", ANSWERS_KEY)
        : await db
            .from("concierge_facts")
            .insert({ key: ANSWERS_KEY, label: "Answers from Ewan", body, sort: 900 });
      if (e2) throw e2;
    },
    onSuccess: () => {
      toast.success(
        teach ? "Answered. The Concierge knows it from the next message." : "Answered.",
      );
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e) =>
      toast.error(
        e.message.includes("answer")
          ? "Apply the latest database update in Lovable first."
          : e.message,
      ),
  });
  return (
    <div className="space-y-2 rounded-xl sq bg-surface-2 p-3">
      <label className="block">
        <span className="text-[12px] text-muted">Your answer</span>
        <textarea
          className="input mt-1 text-[13.5px]"
          rows={4}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="What should they be told? The ambassador sees this on My leads."
        />
      </label>
      <label className="flex items-center gap-2 text-[12.5px] text-secondary">
        <input type="checkbox" checked={teach} onChange={(e) => setTeach(e.target.checked)} />
        Teach the Concierge: add this to its facts
      </label>
      <Btn
        variant="primary"
        size="sm"
        disabled={!answer.trim() || save.isPending}
        onClick={() => save.mutate()}
      >
        Save answer
      </Btn>
    </div>
  );
}

// The same rules as the query below, for a list that's already in hand (the demo's example leads).
function inView(r: Row, view: View) {
  if (view === "all") return true;
  if (view === "escalation") return r.kind === "escalation" && r.status !== "answered";
  return r.kind === "lead" && r.status === view;
}

/** Leads from the Concierge. Team sees everyone's with filters; an ambassador sees their own (RLS).
 *  `example`: show these instead of loading any (the /demo page). */
export function LeadsView({
  team,
  example,
  filter,
  initialView,
  initialSelected,
}: {
  team: boolean;
  example?: Row[] | undefined;
  filter?: { advisorId?: string; university?: string };
  /** Open on this view and this lead (the portal's Today links to an answer Ewan gave). */
  initialView?: View | undefined;
  initialSelected?: string | undefined;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>(initialView ?? "new");
  const [ambassador, setAmbassador] = useState("");
  const [uni, setUni] = useState("");
  const [selected, setSelected] = useState<string | null>(initialSelected ?? null);

  useLiveTables(["leads"], [["leads"]], !example);

  const rowsQ = useQuery({
    queryKey: ["leads", view, ambassador, uni, filter?.advisorId, filter?.university],
    enabled: !example,
    queryFn: async () => {
      let q = db
        .from("leads")
        .select("*, advisors(name)")
        .order("created_at", { ascending: false })
        .limit(300);
      if (view === "escalation") q = q.eq("kind", "escalation").neq("status", "answered");
      else if (view !== "all") q = q.eq("kind", "lead").eq("status", view);
      if (filter?.advisorId) q = q.eq("advisor_id", filter.advisorId);
      if (filter?.university) q = q.eq("university", filter.university);
      if (ambassador) q = q.eq("advisor_id", ambassador);
      if (uni) q = q.eq("university", uni);
      const { data, error } = await q;
      if (error) throw error;
      return data as Row[];
    },
  });
  const rows = example ? example.filter((r) => inView(r, view)) : rowsQ.data;

  const { data: filters } = useQuery({
    queryKey: ["lead-filters"],
    enabled: team,
    queryFn: async () => {
      const [{ data: a }, { data: u }] = await Promise.all([
        db.from("advisors").select("id, name").order("name"),
        db.from("leads").select("university").not("university", "is", null).limit(1000),
      ]);
      return {
        ambassadors: (a ?? []) as { id: string; name: string }[],
        unis: [...new Set((u ?? []).map((r) => r.university as string))].sort(),
      };
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Lead> }) => {
      const { error } = await db.from("leads").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["leads"] }),
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setSelected(null);
      toast.success("Deleted, including any contact details.");
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const current = rows?.find((r) => r.id === selected) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Segmented
          id={team ? "leads" : "my-leads"}
          value={view}
          onChange={(v) => {
            setView(v);
            setSelected(null);
          }}
          options={VIEWS.map(([k, l, t]) => ({ value: k, label: l, tip: t }))}
        />
        {team && (
          <>
            <select
              className="input w-auto"
              value={ambassador}
              onChange={(e) => setAmbassador(e.target.value)}
            >
              <option value="">Every ambassador</option>
              {filters?.ambassadors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select className="input w-auto" value={uni} onChange={(e) => setUni(e.target.value)}>
              <option value="">Every uni</option>
              {filters?.unis.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-[1fr_340px] xl:grid-cols-[1fr_400px] gap-6 items-start">
        <Panel className="overflow-hidden">
          {!rows ? (
            <Pending query={rowsQ}>
              <SkeletonRows rows={5} />
            </Pending>
          ) : !rows.length ? (
            <Empty
              text="Nothing here"
              hint={
                team
                  ? "Leads land here when the Concierge fills in a HANDOFF TO EWAN card."
                  : "When the Concierge hands a student to Ewan, it shows here."
              }
            />
          ) : (
            <div>
              {rows.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelected(r.id)}
                  className={cn("row", selected === r.id && "selected")}
                >
                  <Avatar name={r.name && r.name !== "ask" ? r.name : (r.university ?? "?")} />
                  <div className="min-w-0 flex-1 py-2">
                    <div className="text-[13.5px] text-ink truncate">
                      {r.kind === "escalation" ? r.question : r.interested_in || "Lead"}
                    </div>
                    <div className="text-[12px] text-muted truncate">
                      {[
                        r.name && r.name !== "ask" ? r.name : null,
                        r.university,
                        team ? (r.advisors?.name ?? "Ewan (direct)") : null,
                        r.travel_window,
                        r.group_size ? `group ${r.group_size}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  {r.kind === "escalation" ? (
                    <Tag tone="magenta">Question</Tag>
                  ) : (
                    <Tag tone={STATUS_TONE[r.status]}>{r.status}</Tag>
                  )}
                  <span className="text-[12px] text-muted tabular-nums w-14 text-right">
                    {timeAgo(r.created_at)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="min-[900px]:sticky min-[900px]:top-16">
          {!current ? (
            <Empty
              text="Pick a lead"
              hint="Everything the Concierge captured, and the chat it came from."
            />
          ) : (
            <>
              <PanelHeader
                title={
                  current.kind === "escalation"
                    ? "Question for Ewan"
                    : current.name && current.name !== "ask"
                      ? current.name
                      : "Lead"
                }
                right={
                  <span className="text-[12px] text-muted">{shortDate(current.created_at)}</span>
                }
              />
              <div className="p-4 space-y-4">
                {current.kind === "escalation" ? (
                  <>
                    <Field label="What they asked" value={current.question} />
                    <Field label="Context" value={current.notes} />
                    <Field label="What they were told" value={current.told_them} />
                    {current.answer && <Field label="Ewan's answer" value={current.answer} />}
                    {team && !current.answer && <AnswerBox key={current.id} lead={current} />}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Interested in" value={current.interested_in} />
                    <Field label="Uni" value={current.university} />
                    <Field label="Dates" value={current.travel_window} />
                    <Field label="Group size" value={current.group_size} />
                    <Field label="Budget" value={current.budget} />
                    <Field
                      label="Contact"
                      value={
                        current.contact_consent ? (
                          current.contact
                        ) : (
                          <Tip text="Only kept if the student agreed to be contacted." align="left">
                            <span className="text-muted cursor-help">Not shared</span>
                          </Tip>
                        )
                      }
                    />
                    <div className="col-span-2">
                      <Field label="Notes" value={current.notes} />
                    </div>
                  </div>
                )}
                {team && (
                  <Field
                    label="Ambassador"
                    value={current.advisors?.name ?? "Ewan (direct mode)"}
                  />
                )}
                {current.booking_link && <LinkCard url={current.booking_link} />}
                {team && (
                  <label className="block">
                    <span className="text-[12px] text-muted">Status</span>
                    <select
                      className="input mt-1"
                      value={current.status}
                      onChange={(e) =>
                        update.mutate({
                          id: current.id,
                          patch: { status: e.target.value as Lead["status"] },
                        })
                      }
                    >
                      {(current.kind === "escalation"
                        ? ["new", "answered"]
                        : ["new", "contacted", "booked", "lost"]
                      ).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="flex flex-wrap gap-2">
                  {team && current.thread_id && (
                    <Link
                      to="/transcripts/$threadId"
                      params={{ threadId: current.thread_id }}
                      className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2 h-7 px-2.5 text-[12.5px]"
                    >
                      Open the chat <Icon name="arrow" className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  {team && (
                    <Btn
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        confirm(
                          "Delete this lead and any contact details? This can't be undone.",
                        ) && remove.mutate(current.id)
                      }
                      tip="For a data request or anything that shouldn't be kept."
                    >
                      Delete
                    </Btn>
                  )}
                </div>
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
