import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/desk/shell";
import { Btn, Field, Headline, Labelled, Panel, PanelHeader, Pending, Section, Skeleton, SkeletonFields, SkeletonRows, Tag, Tip, Toggle, toast } from "@/components/desk/kit";
import type { Account } from "@/lib/desk";

export const Route = createFileRoute("/_desk/settings")({
  component: Settings,
});

type Values = {
  sender_name: string;
  programme_brief: string;
  programme_faq: string;
  ideal_profile: string;
  auto_reply_safe: boolean;
  followup_after_days: number;
  send_gap_min_seconds: number;
  send_gap_max_seconds: number;
  outreach_per_hour: number;
};

const DEFAULTS: Values = { sender_name: "", programme_brief: "", programme_faq: "", ideal_profile: "", auto_reply_safe: false, followup_after_days: 5, send_gap_min_seconds: 30, send_gap_max_seconds: 90, outreach_per_hour: 20 };

function Settings() {
  const queryClient = useQueryClient();
  const accountQ = useAccount();
  const account = accountQ.data;
  // Null until the saved settings are in. The form only renders from real values, so it never shows
  // defaults first, and Save can't write the defaults over what's saved.
  const [values, setValues] = useState<Values | null>(null);
  const [acct, setAcct] = useState<Partial<Account>>({});
  const [saved, setSaved] = useState(false);

  const settingsQ = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("key, value");
      if (error) throw error;
      const out: Record<string, unknown> = {};
      for (const r of data ?? []) out[r.key] = r.value;
      return out;
    },
  });

  const data = settingsQ.data;
  useEffect(() => {
    if (data) setValues({ ...DEFAULTS, ...(data as Partial<Values>) });
  }, [data]);

  // Only when these fields change on the server. The engine's heartbeat rewrites the account row every
  // minute, and re-seeding on that would wipe whatever is being typed here.
  useEffect(() => {
    if (account) setAcct({ daily_cap: account.daily_cap, send_window_start: account.send_window_start, send_window_end: account.send_window_end, timezone: account.timezone });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id, account?.daily_cap, account?.send_window_start, account?.send_window_end, account?.timezone]);

  const save = useMutation({
    mutationFn: async () => {
      if (!values) throw new Error("Settings haven't loaded yet.");
      const rows = Object.entries(values).map(([key, value]) => ({ key, value: value as never, updated_at: new Date().toISOString() }));
      const { error } = await supabase.from("settings").upsert(rows);
      if (error) throw error;
      if (account) {
        const { error: e2 } = await supabase.from("ig_accounts").update(acct).eq("id", account.id);
        if (e2) throw e2;
      }
    },
    onSuccess: () => {
      toast.success("Saved. The engine picks it up on its next pass.");
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const SaveBar = () => (
    <div className="border-t border-line px-5 py-3 flex items-center gap-3">
      <Btn variant="primary" onClick={() => save.mutate()} disabled={save.isPending} tip="Saves everything on this page.">Save</Btn>
      {saved && <span className="text-[12.5px] text-success">Saved.</span>}
    </div>
  );

  if (!values || account === undefined) {
    const failed = (!values && settingsQ.isError) || (account === undefined && accountQ.isError);
    return (
      <div className="space-y-10">
        <Headline title="Settings" sub="What the engine is allowed to say, and how hard it is allowed to work." />
        {failed ? (
          <Pending query={[settingsQ, accountQ]} boxed>{null}</Pending>
        ) : (
          <>
            <Section title="The programme" sub="The only facts the engine may use in a message. If it is not here, the engine says it will check.">
              <Panel><SkeletonFields n={3} tall={{ 1: 110, 2: 250 }} /></Panel>
            </Section>
            <Section title="Who we are looking for" sub="Read by the sourcing agent before every search. Plain words work best.">
              <Panel><div className="p-5"><Skeleton className="h-[134px] w-full rounded-md" /></div></Panel>
            </Section>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <Section title="Replies" sub="Every reply starts as a draft for you. Switch on auto-reply once you trust it.">
                <Panel><SkeletonFields n={2} /></Panel>
              </Section>
              <Section title="Pace and limits" sub="No warm-up ramp. Sends are spaced by this gap, with at most this many outreach messages an hour.">
                <Panel><SkeletonFields n={3} cols={2} /></Panel>
              </Section>
            </div>
          </>
        )}
        <Section title="Team logins" sub="Who can sign in to this desk at /admin. Ambassadors get their logins on the Ambassadors page and sign in at /login.">
          <TeamLogins />
        </Section>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <Headline title="Settings" sub="What the engine is allowed to say, and how hard it is allowed to work." />

      <Section title="The programme" sub="The only facts the engine may use in a message. If it is not here, the engine says it will check.">
        <Panel>
          <div className="p-5 space-y-4">
            <Labelled label="Messages are signed by" hint="First name only. Students reply to a person, not a brand.">
              <input className="input w-56" value={values.sender_name} onChange={(e) => setValues({ ...values, sender_name: e.target.value })} />
            </Labelled>
            <Labelled label="The programme in one paragraph" hint="Used in every first message. Keep it to what is true today.">
              <textarea className="input text-[14px]" rows={4} value={values.programme_brief} onChange={(e) => setValues({ ...values, programme_brief: e.target.value })} />
            </Labelled>
            <Labelled label="FAQ" hint="Q and A pairs, one per line. Replies only ever answer from here.">
              <textarea className="input text-[14px]" rows={10} value={values.programme_faq} onChange={(e) => setValues({ ...values, programme_faq: e.target.value })} />
            </Labelled>
          </div>
          <SaveBar />
        </Panel>
      </Section>

      <Section title="Who we are looking for" sub="Read by the sourcing agent before every search. Plain words work best.">
        <Panel>
          <div className="p-5">
            <textarea className="input text-[14px]" rows={5} value={values.ideal_profile} onChange={(e) => setValues({ ...values, ideal_profile: e.target.value })} />
          </div>
          <SaveBar />
        </Panel>
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Section title="Replies" sub="Every reply starts as a draft for you. Switch on auto-reply once you trust it.">
          <Panel>
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13.5px] text-ink">Send FAQ answers without approval</div>
                  <div className="text-[12px] text-muted">Only plain questions. Interested and unusual replies always wait for a person.</div>
                </div>
                <Toggle checked={values.auto_reply_safe} onChange={(v) => setValues({ ...values, auto_reply_safe: v })} label="Auto-reply to FAQ questions" />
              </div>
              <Labelled label="Follow up after (days)" hint="One follow-up at most, only if they never replied.">
                <input type="number" min={2} max={30} className="input w-24" value={values.followup_after_days} onChange={(e) => setValues({ ...values, followup_after_days: Number(e.target.value) })} />
              </Labelled>
            </div>
            <SaveBar />
          </Panel>
        </Section>

        <Section title="Pace and limits" sub="No warm-up ramp. Sends are spaced by this gap, with at most this many outreach messages an hour.">
          <Panel>
            <div className="p-5 grid grid-cols-2 gap-4">
              <Labelled label="Most outreach messages an hour" hint="First messages and follow-ups. Replies to people who wrote back aren't counted. 0 means no limit."><input type="number" min={0} className="input w-28 font-mono" value={values.outreach_per_hour} onChange={(e) => setValues({ ...values, outreach_per_hour: Number(e.target.value) })} /></Labelled>
              <div />
              <Labelled label="Shortest gap between sends" hint="Seconds. 0 sends back to back."><input type="number" min={0} className="input w-28 font-mono" value={values.send_gap_min_seconds} onChange={(e) => setValues({ ...values, send_gap_min_seconds: Number(e.target.value) })} /></Labelled>
              <Labelled label="Longest gap" hint="Seconds. The engine picks a random gap between the two."><input type="number" min={0} className="input w-28 font-mono" value={values.send_gap_max_seconds} onChange={(e) => setValues({ ...values, send_gap_max_seconds: Number(e.target.value) })} /></Labelled>
            </div>
            {account ? (
              <>
                <PanelHeader title={`@${account.username}`} right={<Tag tone={account.status === "active" ? "success" : account.status === "cooldown" ? "gold" : "danger"}>{account.status}</Tag>} />
                <div className="p-5 grid grid-cols-2 gap-4">
                  <Labelled label="Most messages a day" hint="0 means no limit."><input type="number" min={0} className="input w-24 font-mono" value={acct.daily_cap ?? ""} onChange={(e) => setAcct({ ...acct, daily_cap: Number(e.target.value) })} /></Labelled>
                  <Labelled label="Timezone" hint="The sending hours are read in this zone."><input className="input" value={acct.timezone ?? ""} onChange={(e) => setAcct({ ...acct, timezone: e.target.value })} /></Labelled>
                  <Labelled label="Sending starts"><input type="time" className="input" value={(acct.send_window_start ?? "").slice(0, 5)} onChange={(e) => setAcct({ ...acct, send_window_start: e.target.value })} /></Labelled>
                  <Labelled label="Sending stops"><input type="time" className="input" value={(acct.send_window_end ?? "").slice(0, 5)} onChange={(e) => setAcct({ ...acct, send_window_end: e.target.value })} /></Labelled>
                </div>
                <SaveBar />
              </>
            ) : (
              <>
                <div className="border-t border-line p-5">
                  <Field label="Instagram account" value={<Tip text="Appears once the engine first checks in." align="left"><span className="text-muted cursor-help">Not connected yet</span></Tip>} />
                </div>
                <SaveBar />
              </>
            )}
          </Panel>
        </Section>
      </div>

      <Section title="Team logins" sub="Who can sign in to this desk at /admin. Ambassadors get their logins on the Ambassadors page and sign in at /login.">
        <TeamLogins />
      </Section>
    </div>
  );
}

type Member = { user_id: string; username: string; created_at: string; last_sign_in_at: string | null; you: boolean };

async function teamAccess<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("team-access", { body });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

function TeamLogins() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [creds, setCreds] = useState<{ username: string; password: string } | null>(null);
  const teamQ = useQuery({ queryKey: ["team"], queryFn: () => teamAccess<{ members: Member[] }>({ action: "list" }) });
  const data = teamQ.data;
  const act = useMutation({
    mutationFn: (body: Record<string, unknown>) => teamAccess<{ username?: string; password?: string; ok?: boolean }>(body),
    onSuccess: (r) => {
      if (r.username && r.password) setCreds({ username: r.username, password: r.password });
      else toast.success("Removed.");
      setName("");
      queryClient.invalidateQueries({ queryKey: ["team"] });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Panel>
      {!data ? (
        <Pending query={teamQ}><SkeletonRows rows={2} /></Pending>
      ) : (
        <div>
          {data.members.map((m) => m.username === "engine" ? (
            // The engine's own login, made by its installer. Removing it would disconnect the engine.
            <div key={m.user_id} className="row">
              <span className="mono text-ink flex-1">engine<span className="ml-2 text-muted font-sans text-[12px]">the engine's own login, set up by its installer</span></span>
              <span className="text-[12px] text-muted">{m.last_sign_in_at ? `Signed in ${new Date(m.last_sign_in_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Never signed in"}</span>
            </div>
          ) : (
            <div key={m.user_id} className="row">
              <span className="mono text-ink flex-1">{m.username}{m.you && <span className="ml-2 text-muted font-sans text-[12px]">you</span>}</span>
              <span className="text-[12px] text-muted">{m.last_sign_in_at ? `Signed in ${new Date(m.last_sign_in_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Never signed in"}</span>
              <Btn size="sm" onClick={() => act.mutate({ action: "reset", user_id: m.user_id })} disabled={act.isPending}>New password</Btn>
              {!m.you && <Btn variant="danger" size="sm" onClick={() => confirm(`Remove ${m.username}'s login?`) && act.mutate({ action: "remove", user_id: m.user_id })} disabled={act.isPending}>Remove</Btn>}
            </div>
          ))}
        </div>
      )}
      {creds && (
        <div className="border-t border-line p-5 space-y-1.5 bg-surface-2">
          <div className="text-[13px] text-ink">Send these on. The password isn't shown again.</div>
          <div className="mono text-ink">Username: {creds.username}</div>
          <div className="mono text-ink">Password: {creds.password}</div>
          <Btn size="sm" onClick={async () => { await navigator.clipboard.writeText(`UNI Advisors team login\n${window.location.origin}/admin\nUsername: ${creds.username}\nPassword: ${creds.password}`); toast.success("Copied."); }}>Copy login</Btn>
        </div>
      )}
      <form className="border-t border-line px-5 py-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) act.mutate({ action: "create", name: name.trim() }); }}>
        <input className="input w-56" placeholder="Their first name, e.g. Ewan" value={name} onChange={(e) => setName(e.target.value)} />
        <Btn type="submit" variant="primary" size="sm" disabled={act.isPending || !name.trim()}>Add team login</Btn>
      </form>
    </Panel>
  );
}
