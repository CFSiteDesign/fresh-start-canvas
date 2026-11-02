import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { rememberView } from "@/components/portal/viewAs";
import {
  Avatar,
  Btn,
  Empty,
  Field,
  Headline,
  Icon,
  Labelled,
  Panel,
  PanelHeader,
  Pending,
  Section,
  SkeletonRows,
  Tag,
  Tip,
  cn,
  toast,
} from "@/components/desk/kit";
import type { Thread } from "@/lib/concierge";
import { db } from "@/lib/db";
import { ambassadorSignIns, latest, shortDate, timeAgo, type University } from "@/lib/desk";
import { whatsappNumber } from "@/lib/student/shared";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/ambassadors")({
  component: Ambassadors,
});

type Ambassador = {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  ig_username: string | null;
  university_id: string | null;
  creator_code: string | null;
  status: string;
  user_id: string | null;
  username: string | null;
  last_active_at: string | null;
  code_status: "none" | "live" | "failed" | "off";
  code_registered_at: string | null;
  /** Their share of each booking's $50 commission, 0 to 1. Empty: their Earnings tab shows bookings, not amounts. */
  commission_share?: number | null;
  onboarded_at: string | null;
  created_at: string;
  universities: { name: string; short_name: string | null } | null;
};

type Activity = Record<
  string,
  {
    chats7: number;
    chats: number;
    leads: number;
    /** The latest of a sign-in, a portal visit and a Concierge message. */
    last: string | null;
    signedIn: string | null;
    onPortal: string | null;
  }
>;

const EMPTY = { name: "", email: "", ig_username: "", university_id: "", creator_code: "" };
const STATUS_TONE = {
  onboarding: "violet",
  active: "success",
  paused: "gold",
  ended: "muted",
} as const;
const CODE_STATE = {
  live: {
    tone: "success",
    label: "Live",
    tip: "On the booking site. Bookings with it credit them.",
  },
  failed: {
    tone: "danger",
    label: "Not registered",
    tip: "Booking site rejected it. Retry or pick another.",
  },
  off: {
    tone: "muted",
    label: "Switched off",
    tip: "Login switched off, so the code no longer works.",
  },
  none: { tone: "gold", label: "No code yet", tip: "Make one to register it on the booking site." },
} as const;

async function codeAction(body: {
  advisor_id: string;
  code?: string;
  replace?: boolean;
}): Promise<{ code: string }> {
  const { data, error } = await supabase.functions.invoke("ambassador-access", {
    body: { action: "code", ...body },
  });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const j = ctx && typeof ctx.json === "function" ? await ctx.json().catch(() => null) : null;
    throw new Error(j?.error ? String(j.error) : error.message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as { code: string };
}

function Ambassadors() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [creds, setCreds] = useState<{ username: string; password: string } | null>(null);

  useLiveTables(
    ["advisors", "concierge_threads", "leads"],
    [["ambassadors"], ["ambassador-activity"], ["ambassador-threads"]],
  );

  const rowsQ = useQuery({
    queryKey: ["ambassadors"],
    queryFn: async () => {
      const { data, error } = await db
        .from("advisors")
        .select("*, universities!advisors_university_id_fkey(name, short_name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Ambassador[];
    },
  });
  const rows = rowsQ.data;

  const activityQ = useQuery({
    queryKey: ["ambassador-activity"],
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const [{ data: t }, { data: l }, signIns] = await Promise.all([
        db
          .from("concierge_threads")
          .select("advisor_id, last_message_at, created_at")
          .not("advisor_id", "is", null)
          .limit(5000),
        db.from("leads").select("advisor_id").not("advisor_id", "is", null).limit(5000),
        ambassadorSignIns(),
      ]);
      const out: Activity = {};
      const get = (id: string) =>
        (out[id] ??= { chats7: 0, chats: 0, leads: 0, last: null, signedIn: null, onPortal: null });
      for (const r of t ?? []) {
        const a = get(r.advisor_id as string);
        const at = (r.last_message_at ?? r.created_at) as string;
        a.chats += 1;
        if (at >= since) a.chats7 += 1;
        if (!a.last || at > a.last) a.last = at;
      }
      for (const r of l ?? []) get(r.advisor_id as string).leads += 1;
      for (const [id, r] of signIns) {
        const a = get(id);
        a.signedIn = r.last_sign_in_at;
        a.onPortal = r.last_portal_at;
        a.last = latest(a.last, r.last_sign_in_at, r.last_portal_at);
      }
      return out;
    },
  });
  const activity = activityQ.data;

  const { data: unis } = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });

  const threadsQ = useQuery({
    queryKey: ["ambassador-threads", selected],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await db
        .from("concierge_threads")
        .select("*")
        .eq("advisor_id", selected!)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(100);
      if (error) throw error;
      return data as Thread[];
    },
  });
  const threads = threadsQ.data;

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const ig = form.ig_username.trim().replace(/^@/, "").toLowerCase() || null;
      const { data: prospect } = ig
        ? await supabase.from("prospects").select("id").eq("ig_username", ig).maybeSingle()
        : { data: null };
      const { data, error } = await db
        .from("advisors")
        .insert({
          name: form.name.trim(),
          email: form.email.trim() || null,
          ig_username: ig,
          university_id: form.university_id || null,
          prospect_id: prospect?.id ?? null,
          status: "onboarding",
        })
        .select("id")
        .single();
      if (error) throw error;
      if (prospect?.id)
        await supabase.from("prospects").update({ stage: "onboarded" }).eq("id", prospect.id);
      const id = data.id as string;
      // Their booking code is made and registered on the booking site straight away.
      try {
        const r = await codeAction({
          advisor_id: id,
          ...(form.creator_code.trim() ? { code: form.creator_code } : {}),
        });
        return { id, code: r.code, codeError: null as string | null };
      } catch (err) {
        return { id, code: null, codeError: (err as Error).message };
      }
    },
    onSuccess: (r) => {
      setForm(EMPTY);
      setOpen(false);
      setSelected(r.id);
      if (r.code)
        toast.success(`Added, with code ${r.code}. Give them a login when they're ready.`);
      else toast.error(`Added, but no code yet: ${r.codeError}`);
      queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const access = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "create" | "reset" | "revoke" }) => {
      const { data, error } = await supabase.functions.invoke("ambassador-access", {
        body: { advisor_id: id, action },
      });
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

  const code = useMutation({
    mutationFn: codeAction,
    onSuccess: (r) => {
      toast.success(`Code ${r.code} is live on the booking site.`);
      queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
    },
    onError: (e) => {
      toast.error(e.message);
      queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
    },
  });
  const [customCode, setCustomCode] = useState("");

  const current = rows?.find((r) => r.id === selected) ?? null;
  const act = (id: string) =>
    activity?.[id] ?? { chats7: 0, chats: 0, leads: 0, last: null, signedIn: null, onPortal: null };
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline
          title="Ambassadors"
          sub="Everyone on the programme: who's active, their leads, and every Concierge chat they've had."
        />
        <Btn variant={open ? "outline" : "primary"} onClick={() => setOpen(!open)}>
          <Icon name={open ? "stop" : "plus"} />
          {open ? "Close" : "Add an ambassador"}
        </Btn>
      </div>

      {open && (
        <Section
          title="New ambassador"
          sub="Their creator code is what credits them for bookings. Add it now or when Creator Hub issues it."
        >
          <Panel>
            <form
              onSubmit={(e) => add.mutate(e)}
              className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <Labelled label="Name">
                <input required className="input" value={form.name} onChange={set("name")} />
              </Labelled>
              <Labelled label="Email">
                <input type="email" className="input" value={form.email} onChange={set("email")} />
              </Labelled>
              <Labelled
                label="Instagram handle"
                hint="If they came through the desk, this links the two records."
              >
                <input
                  className="input"
                  value={form.ig_username}
                  onChange={set("ig_username")}
                  placeholder="@handle"
                />
              </Labelled>
              <Labelled label="University">
                <select
                  className="input"
                  value={form.university_id}
                  onChange={set("university_id")}
                >
                  <option value="">Pick one</option>
                  {unis?.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </Labelled>
              <Labelled
                label="Booking code"
                hint="Leave blank and one is made from their name and uni, like MAYAEXETER."
              >
                <input
                  className="input font-mono uppercase"
                  value={form.creator_code}
                  onChange={set("creator_code")}
                  placeholder="Made for you"
                />
              </Labelled>
              <div className="md:col-span-2">
                <Btn type="submit" variant="primary" disabled={add.isPending}>
                  Save
                </Btn>
              </div>
            </form>
          </Panel>
        </Section>
      )}

      <div className="grid grid-cols-1 min-[900px]:grid-cols-[1fr_340px] xl:grid-cols-[1fr_400px] gap-6 items-start">
        <Panel className="overflow-hidden">
          <div className="flex items-center gap-3 px-4 h-9 border-b border-line text-[11.5px] text-muted">
            <span className="flex-1">Ambassador</span>
            <Tip text="Concierge chats in the last 7 days">
              <span className="w-12 text-right cursor-help">7 days</span>
            </Tip>
            <Tip text="Leads they've handed to Ewan">
              <span className="w-12 text-right cursor-help">Leads</span>
            </Tip>
            <Tip text="The last time they signed in, opened the portal or used the Concierge">
              <span className="w-20 text-right cursor-help">Last active</span>
            </Tip>
          </div>
          {!rows || !activity ? (
            <Pending query={[rowsQ, activityQ]}>
              <SkeletonRows rows={5} />
            </Pending>
          ) : !rows.length ? (
            <Empty
              text="No ambassadors yet"
              hint="Add the pilot group, then give each one a login."
            />
          ) : (
            <div>
              {rows.map((r) => {
                const a = act(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelected(r.id);
                      setCreds(null);
                    }}
                    className={cn("row", selected === r.id && "selected")}
                  >
                    <Avatar name={r.name} />
                    <div className="min-w-0 flex-1 py-2">
                      <div className="text-[13.5px] text-ink truncate">
                        <span className="font-medium">{r.name}</span>
                        {!r.user_id && (
                          <span className="ml-2 text-[12px] text-muted">no login yet</span>
                        )}
                      </div>
                      <div className="text-[12px] text-muted truncate">
                        {[r.universities?.short_name || r.universities?.name, r.creator_code]
                          .filter(Boolean)
                          .join(" · ") || "No uni yet"}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "w-12 text-right tabular-nums text-[13px]",
                        a.chats7 ? "text-ink font-medium" : "text-muted",
                      )}
                    >
                      {a.chats7}
                    </span>
                    <span className="w-12 text-right tabular-nums text-[13px] text-secondary">
                      {a.leads}
                    </span>
                    <span
                      className={cn(
                        "w-20 text-right text-[12px]",
                        !a.last
                          ? "text-muted"
                          : Date.now() - Date.parse(a.last) > 14 * 86400000
                            ? "text-gold-ink"
                            : "text-secondary",
                      )}
                    >
                      {a.last ? timeAgo(a.last) : "never"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="min-[900px]:sticky min-[900px]:top-16">
          {!current ? (
            <Empty
              text="Pick an ambassador"
              hint="Their login, their numbers and every chat they've had."
            />
          ) : (
            <>
              <PanelHeader
                title={current.name}
                right={
                  <Tag tone={STATUS_TONE[current.status as keyof typeof STATUS_TONE] ?? "neutral"}>
                    {current.status}
                  </Tag>
                }
              />
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Uni" value={current.universities?.name} />
                  <Field label="Booking code" value={current.creator_code} mono />
                  <Field
                    label="Chats"
                    value={`${act(current.id).chats} (${act(current.id).chats7} this week)`}
                  />
                  <Field label="Leads" value={act(current.id).leads} />
                  <Field label="Last signed in" value={timeAgo(act(current.id).signedIn)} />
                  <Field label="Last on the portal" value={timeAgo(act(current.id).onPortal)} />
                  <Field
                    label="Instagram"
                    value={current.ig_username ? `@${current.ig_username}` : null}
                  />
                  <Field
                    label="Since"
                    value={shortDate(current.onboarded_at ?? current.created_at)}
                  />
                </div>

                <div className="rounded-xl sq bg-surface-2 p-3.5 space-y-2.5">
                  <div className="text-[12px] font-medium text-secondary">Login</div>
                  {creds ? (
                    <div className="space-y-1.5">
                      <div className="text-[13px] text-ink">
                        Send these to {current.name.split(" ")[0]}. The password isn't shown again.
                      </div>
                      <div className="mono text-ink">Username: {creds.username}</div>
                      <div className="mono text-ink">Password: {creds.password}</div>
                      <Btn
                        size="sm"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            `UNI Advisors login\n${window.location.origin}/login\nUsername: ${creds.username}\nPassword: ${creds.password}`,
                          );
                          toast.success("Copied.");
                        }}
                      >
                        Copy login
                      </Btn>
                    </div>
                  ) : current.user_id ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="mono text-ink">{current.username}</span>
                      <Btn
                        size="sm"
                        onClick={() => access.mutate({ id: current.id, action: "reset" })}
                        disabled={access.isPending}
                      >
                        New password
                      </Btn>
                      <Btn
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          confirm(`Switch off ${current.name}'s login?`) &&
                          access.mutate({ id: current.id, action: "revoke" })
                        }
                        disabled={access.isPending}
                      >
                        Switch off
                      </Btn>
                    </div>
                  ) : (
                    <Btn
                      variant="primary"
                      size="sm"
                      onClick={() => access.mutate({ id: current.id, action: "create" })}
                      disabled={access.isPending}
                      tip="Creates a portal login. Password shown once."
                    >
                      Give a login
                    </Btn>
                  )}
                </div>

                <Link
                  to="/portal"
                  onClick={() => rememberView({ kind: "ambassador", id: current.id })}
                  className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2 h-8 px-3 text-[12.5px] w-full justify-center"
                >
                  See {current.name.split(" ")[0]}&apos;s view{" "}
                  <Icon name="external" className="w-3.5 h-3.5" />
                </Link>

                <div className="rounded-xl sq bg-surface-2 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-secondary">Booking code</span>
                    <Tag
                      tone={CODE_STATE[current.code_status].tone}
                      tip={CODE_STATE[current.code_status].tip}
                    >
                      {CODE_STATE[current.code_status].label}
                    </Tag>
                  </div>
                  {current.creator_code && (
                    <div className="mono text-[15px] text-ink tracking-wide">
                      {current.creator_code}
                    </div>
                  )}
                  <div className="text-[12px] text-muted">
                    Students can type it at checkout, and it's on every booking link{" "}
                    {current.name.split(" ")[0]} makes. Bookings with it are credited to them.
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {current.code_status === "none" || !current.creator_code ? (
                      <Btn
                        variant="primary"
                        size="sm"
                        onClick={() => code.mutate({ advisor_id: current.id })}
                        disabled={code.isPending}
                      >
                        Make a code
                      </Btn>
                    ) : current.code_status === "failed" ? (
                      <Btn
                        variant="primary"
                        size="sm"
                        onClick={() => code.mutate({ advisor_id: current.id })}
                        disabled={code.isPending}
                      >
                        Try again
                      </Btn>
                    ) : current.code_status === "live" ? (
                      <Btn
                        size="sm"
                        onClick={() =>
                          confirm(
                            `Retire ${current.creator_code} and make a new code? The old one stops working at checkout.`,
                          ) && code.mutate({ advisor_id: current.id, replace: true })
                        }
                        disabled={code.isPending}
                        tip="Retires the old code and makes a fresh one."
                      >
                        New code
                      </Btn>
                    ) : null}
                  </div>
                  {current.code_status !== "off" && (
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (customCode.trim())
                          code.mutate(
                            {
                              advisor_id: current.id,
                              code: customCode,
                              replace: current.code_status === "live",
                            },
                            { onSuccess: () => setCustomCode("") },
                          );
                      }}
                    >
                      <input
                        className="input h-8 font-mono uppercase text-[12.5px]"
                        placeholder="Or pick their own, e.g. MAYA10"
                        value={customCode}
                        onChange={(e) => setCustomCode(e.target.value)}
                      />
                      <Btn type="submit" size="sm" disabled={code.isPending || !customCode.trim()}>
                        Use
                      </Btn>
                    </form>
                  )}
                </div>

                <PhoneBox key={`phone-${current.id}`} advisor={current} />
                <ShareBox key={current.id} advisor={current} />

                <div className="space-y-1.5">
                  <div className="text-[12px] text-muted">Chats</div>
                  {!threads ? (
                    <Pending query={threadsQ}>
                      <div className="rounded-xl sq border border-line overflow-hidden">
                        <SkeletonRows rows={2} />
                      </div>
                    </Pending>
                  ) : !threads.length ? (
                    <div className="text-[12.5px] text-muted">No Concierge chats yet.</div>
                  ) : (
                    <div className="rounded-xl sq border border-line overflow-hidden max-h-[320px] overflow-y-auto">
                      {threads.map((t) => (
                        <Link
                          key={t.id}
                          to="/transcripts/$threadId"
                          params={{ threadId: t.id }}
                          className="row"
                        >
                          <div className="min-w-0 flex-1 py-2">
                            <div className="text-[13px] text-ink truncate">
                              {t.title || "Untitled"}
                            </div>
                            <div className="text-[11.5px] text-muted">
                              {timeAgo(t.last_message_at ?? t.created_at)} · {t.message_count}{" "}
                              messages
                            </div>
                          </div>
                          {t.status === "concluded" ? (
                            <Tag tone="muted" dot={false}>
                              Closed
                            </Tag>
                          ) : (
                            <Tag tone="violet" dot={false}>
                              Open
                            </Tag>
                          )}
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

/** Their share of the $50 commission on each booking. Only they see the result, on their Earnings tab. */
function ShareBox({ advisor }: { advisor: Ambassador }) {
  const queryClient = useQueryClient();
  const current = advisor.commission_share == null ? "" : String(Math.round(advisor.commission_share * 1000) / 10);
  const [pct, setPct] = useState(current);
  const save = useMutation({
    mutationFn: async () => {
      const raw = pct.trim();
      const n = raw === "" ? null : Number(raw);
      if (n !== null && (!Number.isFinite(n) || n < 0 || n > 100)) throw new Error("A percentage from 0 to 100, or leave it blank.");
      const { error } = await db.from("advisors").update({ commission_share: n === null ? null : n / 100 }).eq("id", advisor.id);
      if (error) throw error;
      return n;
    },
    onSuccess: (n) => {
      toast.success(n === null ? "Share cleared: their Earnings tab shows bookings without amounts." : `Saved: ${n}% of each booking's $50.`);
      void queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
    },
    onError: (e) => toast.error(e.message),
  });
  const first = advisor.name.split(" ")[0];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-xl sq bg-surface-2 p-3.5 space-y-2"
    >
      <div className="text-[12px] font-medium text-secondary">Commission share</div>
      <p className="text-[12.5px] text-muted">
        {first}&apos;s share of the $50 commission on each booking, as agreed. It turns on the amounts on their Earnings tab. Leave it blank to show bookings only.
      </p>
      <div className="flex items-center gap-2">
        <input className="input w-24 tabular-nums" inputMode="decimal" placeholder="e.g. 50" value={pct} onChange={(e) => setPct(e.target.value)} aria-label="Share in percent" />
        <span className="text-[13px] text-secondary">%</span>
        <Btn type="submit" size="sm" disabled={save.isPending || pct.trim() === current}>
          Save
        </Btn>
      </div>
    </form>
  );
}

/** Their WhatsApp: what the Scoreboard's Nudge and Weekly update open. UK mobiles, or any number with its country code. */
function PhoneBox({ advisor }: { advisor: Ambassador }) {
  const queryClient = useQueryClient();
  const current = advisor.phone ?? "";
  const [phone, setPhone] = useState(current);
  const save = useMutation({
    mutationFn: async () => {
      const raw = phone.trim();
      const value = raw === "" ? null : whatsappNumber(raw);
      if (raw !== "" && !value) throw new Error("That number doesn't look right. A UK mobile, or the number with its country code.");
      const { error } = await db.from("advisors").update({ phone: value }).eq("id", advisor.id);
      if (error) throw error;
      return value;
    },
    onSuccess: (v) => {
      setPhone(v ?? "");
      toast.success(v ? "WhatsApp saved." : "Number cleared.");
      void queryClient.invalidateQueries({ queryKey: ["ambassadors"] });
      void queryClient.invalidateQueries({ queryKey: ["scoreboard-advisors"] });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-xl sq bg-surface-2 p-3.5 space-y-2"
    >
      <div className="text-[12px] font-medium text-secondary">WhatsApp</div>
      <p className="text-[12.5px] text-muted">For the Scoreboard&apos;s Nudge and Weekly update buttons.</p>
      <div className="flex items-center gap-2">
        <input className="input flex-1 tabular-nums" type="tel" inputMode="tel" placeholder="07700 900123" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="WhatsApp number" />
        <Btn type="submit" size="sm" disabled={save.isPending || phone.trim() === current}>
          Save
        </Btn>
      </div>
    </form>
  );
}
