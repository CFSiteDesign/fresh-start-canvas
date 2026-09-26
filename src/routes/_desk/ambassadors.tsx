import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Field, Headline, Icon, Labelled, Panel, PanelHeader, Section, SkeletonRows, Tag, Tip, cn, toast } from "@/components/desk/kit";
import type { Thread } from "@/lib/concierge";
import { db } from "@/lib/db";
import { shortDate, timeAgo, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/ambassadors")({
  component: Ambassadors,
});

type Ambassador = {
  id: string;
  name: string;
  email: string | null;
  ig_username: string | null;
  university_id: string | null;
  creator_code: string | null;
  status: string;
  user_id: string | null;
  username: string | null;
  last_active_at: string | null;
  onboarded_at: string | null;
  created_at: string;
  universities: { name: string; short_name: string | null } | null;
};

type Activity = Record<string, { chats7: number; chats: number; leads: number; last: string | null }>;

const EMPTY = { name: "", email: "", ig_username: "", university_id: "", creator_code: "" };
const STATUS_TONE = { onboarding: "violet", active: "success", paused: "gold", ended: "muted" } as const;

function Ambassadors() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [creds, setCreds] = useState<{ username: string; password: string } | null>(null);

  useLiveTables(["advisors", "concierge_threads", "leads"], [["ambassadors"], ["ambassador-activity"], ["ambassador-threads"]]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["ambassadors"],
    queryFn: async () => {
      const { data, error } = await db.from("advisors").select("*, universities(name, short_name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Ambassador[];
    },
  });

  const { data: activity } = useQuery({
    queryKey: ["ambassador-activity"],
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const [{ data: t }, { data: l }] = await Promise.all([
        db.from("concierge_threads").select("advisor_id, last_message_at, created_at").not("advisor_id", "is", null).limit(5000),
        db.from("leads").select("advisor_id").not("advisor_id", "is", null).limit(5000),
      ]);
      const out: Activity = {};
      const get = (id: string) => (out[id] ??= { chats7: 0, chats: 0, leads: 0, last: null });
      for (const r of t ?? []) {
        const a = get(r.advisor_id as string);
        const at = (r.last_message_at ?? r.created_at) as string;
        a.chats += 1;
        if (at >= since) a.chats7 += 1;
        if (!a.last || at > a.last) a.last = at;
      }
      for (const r of l ?? []) get(r.advisor_id as string).leads += 1;
      return out;
    },
  });

  const { data: unis } = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });

  const { data: threads } = useQuery({
    queryKey: ["ambassador-threads", selected],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await db.from("concierge_threads").select("*").eq("advisor_id", selected!).order("last_message_at", { ascending: false, nullsFirst: false }).limit(100);
      if (error) throw error;
      return data as Thread[];
    },
  });

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const ig = form.ig_username.trim().replace(/^@/, "").toLowerCase() || null;
      const { data: prospect } = ig ? await supabase.from("prospects").select("id").eq("ig_username", ig).maybeSingle() : { data: null };
      const { data, error } = await db.from("advisors").insert({
        name: form.name.trim(),
        email: form.email.trim() || null,
        ig_username: ig,
        university_id: form.university_id || null,
        creator_code: form.creator_code.trim().toUpperCase() || null,
        prospect_id: prospect?.id ?? null,
        status: "onboarding",
      }).select("id").single();
      if (error) throw error;
      if (prospect?.id) await supabase.from("prospects").update({ stage: "onboarded" }).eq("id", prospect.id);
      return data.id as string;
    },
    onSuccess: (id) => {
      setForm(EMPTY);
      setOpen(false);
      setSelected(id);
      toast.success("Ambassador added. Give them a login when they're ready.");
      queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const access = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "create" | "reset" | "revoke" }) => {
      const { data, error } = await supabase.functions.invoke("ambassador-access", { body: { advisor_id: id, action } });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(String(data.error));
      return data as { username?: string; password?: string; ok?: boolean };
    },
    onSuccess: (r, v) => {
      if (r.username && r.password) setCreds({ username: r.username, password: r.password });
      else toast.success(v.action === "revoke" ? "Login switched off." : "Done.");
      queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const patch = useMutation({
    mutationFn: async ({ id, fields }: { id: string; fields: Partial<Ambassador> }) => {
      const { error } = await db.from("advisors").update(fields).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ambassadors"] }),
    onError: (e) => toast.error(e.message),
  });

  const current = rows?.find((r) => r.id === selected) ?? null;
  const act = (id: string) => activity?.[id] ?? { chats7: 0, chats: 0, leads: 0, last: null };
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Ambassadors" sub="Everyone on the programme: who's active, their leads, and every Concierge chat they've had." />
        <Btn variant={open ? "outline" : "primary"} onClick={() => setOpen(!open)}><Icon name={open ? "stop" : "plus"} />{open ? "Close" : "Add an ambassador"}</Btn>
      </div>

      {open && (
        <Section title="New ambassador" sub="Their creator code is what credits them for bookings. Add it now or when Creator Hub issues it.">
          <Panel>
            <form onSubmit={(e) => add.mutate(e)} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Labelled label="Name"><input required className="input" value={form.name} onChange={set("name")} /></Labelled>
              <Labelled label="Email"><input type="email" className="input" value={form.email} onChange={set("email")} /></Labelled>
              <Labelled label="Instagram handle" hint="If they came through the desk, this links the two records."><input className="input" value={form.ig_username} onChange={set("ig_username")} placeholder="@handle" /></Labelled>
              <Labelled label="University">
                <select className="input" value={form.university_id} onChange={set("university_id")}>
                  <option value="">Pick one</option>
                  {unis?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </Labelled>
              <Labelled label="Creator code" hint="Goes on every booking link they make."><input className="input font-mono" value={form.creator_code} onChange={set("creator_code")} /></Labelled>
              <div className="md:col-span-2"><Btn type="submit" variant="primary" disabled={add.isPending}>Save</Btn></div>
            </form>
          </Panel>
        </Section>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-6 items-start">
        <Panel className="overflow-hidden">
          <div className="flex items-center gap-3 px-4 h-9 border-b border-line text-[11.5px] text-muted">
            <span className="flex-1">Ambassador</span>
            <Tip text="Concierge chats in the last 7 days"><span className="w-12 text-right cursor-help">7 days</span></Tip>
            <Tip text="Leads they've handed to Ewan"><span className="w-12 text-right cursor-help">Leads</span></Tip>
            <span className="w-20 text-right">Last active</span>
          </div>
          {isLoading ? (
            <SkeletonRows rows={5} />
          ) : !rows?.length ? (
            <Empty text="No ambassadors yet" hint="Add the pilot group, then give each one a login." />
          ) : (
            <div>
              {rows.map((r) => {
                const a = act(r.id);
                return (
                  <button key={r.id} type="button" onClick={() => { setSelected(r.id); setCreds(null); }} className={cn("row", selected === r.id && "selected")}>
                    <Avatar name={r.name} />
                    <div className="min-w-0 flex-1 py-2">
                      <div className="text-[13.5px] text-ink truncate"><span className="font-medium">{r.name}</span>{!r.user_id && <span className="ml-2 text-[12px] text-muted">no login yet</span>}</div>
                      <div className="text-[12px] text-muted truncate">{[r.universities?.short_name || r.universities?.name, r.creator_code].filter(Boolean).join(" · ") || "No uni yet"}</div>
                    </div>
                    <span className={cn("w-12 text-right tabular-nums text-[13px]", a.chats7 ? "text-ink font-medium" : "text-muted")}>{a.chats7}</span>
                    <span className="w-12 text-right tabular-nums text-[13px] text-secondary">{a.leads}</span>
                    <span className={cn("w-20 text-right text-[12px]", !a.last ? "text-muted" : Date.now() - Date.parse(a.last) > 14 * 86400000 ? "text-gold-ink" : "text-secondary")}>{a.last ? timeAgo(a.last) : "never"}</span>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="xl:sticky xl:top-16">
          {!current ? (
            <Empty text="Pick an ambassador" hint="Their login, their numbers and every chat they've had." />
          ) : (
            <>
              <PanelHeader title={current.name} right={<Tag tone={STATUS_TONE[current.status as keyof typeof STATUS_TONE] ?? "neutral"}>{current.status}</Tag>} />
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Uni" value={current.universities?.name} />
                  <Field label="Creator code" value={current.creator_code} mono />
                  <Field label="Chats" value={`${act(current.id).chats} (${act(current.id).chats7} this week)`} />
                  <Field label="Leads" value={act(current.id).leads} />
                  <Field label="Instagram" value={current.ig_username ? `@${current.ig_username}` : null} />
                  <Field label="Since" value={shortDate(current.onboarded_at ?? current.created_at)} />
                </div>

                <div className="rounded-xl sq bg-surface-2 p-3.5 space-y-2.5">
                  <div className="text-[12px] font-medium text-secondary">Login</div>
                  {creds ? (
                    <div className="space-y-1.5">
                      <div className="text-[13px] text-ink">Send these to {current.name.split(" ")[0]}. The password isn't shown again.</div>
                      <div className="mono text-ink">Username: {creds.username}</div>
                      <div className="mono text-ink">Password: {creds.password}</div>
                      <Btn size="sm" onClick={async () => { await navigator.clipboard.writeText(`UNI Advisors login\n${window.location.origin}/login\nUsername: ${creds.username}\nPassword: ${creds.password}`); toast.success("Copied."); }}>Copy login</Btn>
                    </div>
                  ) : current.user_id ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="mono text-ink">{current.username}</span>
                      <Btn size="sm" onClick={() => access.mutate({ id: current.id, action: "reset" })} disabled={access.isPending}>New password</Btn>
                      <Btn variant="danger" size="sm" onClick={() => confirm(`Switch off ${current.name}'s login?`) && access.mutate({ id: current.id, action: "revoke" })} disabled={access.isPending}>Switch off</Btn>
                    </div>
                  ) : (
                    <Btn variant="primary" size="sm" onClick={() => access.mutate({ id: current.id, action: "create" })} disabled={access.isPending} tip="Creates a username and password for the ambassador portal. You'll see the password once.">Give a login</Btn>
                  )}
                </div>

                <label className="block">
                  <span className="text-[12px] text-muted">Creator code</span>
                  <input className="input mt-1 font-mono" defaultValue={current.creator_code ?? ""} onBlur={(e) => e.target.value.trim().toUpperCase() !== (current.creator_code ?? "") && patch.mutate({ id: current.id, fields: { creator_code: e.target.value.trim().toUpperCase() || null } })} />
                </label>

                <div className="space-y-1.5">
                  <div className="text-[12px] text-muted">Chats</div>
                  {!threads?.length ? (
                    <div className="text-[12.5px] text-muted">No Concierge chats yet.</div>
                  ) : (
                    <div className="rounded-xl sq border border-line overflow-hidden max-h-[320px] overflow-y-auto">
                      {threads.map((t) => (
                        <Link key={t.id} to="/transcripts/$threadId" params={{ threadId: t.id }} className="row">
                          <div className="min-w-0 flex-1 py-2">
                            <div className="text-[13px] text-ink truncate">{t.title || "Untitled"}</div>
                            <div className="text-[11.5px] text-muted">{timeAgo(t.last_message_at ?? t.created_at)} · {t.message_count} messages</div>
                          </div>
                          {t.status === "concluded" ? <Tag tone="muted" dot={false}>Closed</Tag> : <Tag tone="violet" dot={false}>Open</Tag>}
                        </Link>
                      ))}
                    </div>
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
