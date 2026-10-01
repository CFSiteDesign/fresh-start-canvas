import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Btn, Headline, Labelled, Panel, Pending, Section, Skeleton, SkeletonFields, SkeletonRows, toast } from "@/components/desk/kit";

export const Route = createFileRoute("/_desk/settings")({
  component: Settings,
});

// min_followers and tiktok_share are read by Find students (source-students); tiktok_share is stored as a
// fraction (0.75) and shown as a percent.
type Values = {
  sender_name: string;
  programme_brief: string;
  programme_faq: string;
  ideal_profile: string;
  min_followers: number;
  tiktok_share: number;
};

const DEFAULTS: Values = { sender_name: "", programme_brief: "", programme_faq: "", ideal_profile: "", min_followers: 5000, tiktok_share: 0.75 };
const KEYS = Object.keys(DEFAULTS) as (keyof Values)[];

function Settings() {
  const queryClient = useQueryClient();
  // Null until the saved settings are in. The form only renders from real values, so it never shows
  // defaults first, and Save can't write the defaults over what's saved.
  const [values, setValues] = useState<Values | null>(null);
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
    if (!data) return;
    const next = { ...DEFAULTS };
    for (const k of KEYS) if (data[k] !== undefined && data[k] !== null) (next as Record<string, unknown>)[k] = data[k];
    setValues(next);
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!values) throw new Error("Settings haven't loaded yet.");
      if (!(values.min_followers >= 0)) throw new Error("Fewest followers has to be a number.");
      if (!(values.tiktok_share >= 0 && values.tiktok_share <= 1)) throw new Error("The TikTok share is a percent from 0 to 100.");
      const rows = KEYS.map((key) => ({ key, value: values[key] as never, updated_at: new Date().toISOString() }));
      const { error } = await supabase.from("settings").upsert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved. The next Find students and Write openers use it.");
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const SaveBar = () => (
    <div className="border-t border-line px-5 py-3 flex items-center gap-3">
      <Btn variant="primary" onClick={() => save.mutate()} disabled={save.isPending} tip="Saves everything on this page.">Save</Btn>
      {saved && <span className="text-[12.5px] text-success">Saved.</span>}
    </div>
  );

  const PROGRAMME_SUB = "What every first message is built from. If it isn't here, the message won't say it.";
  const LOOKING_SUB = "Read by Find students before every search. Plain words work best.";
  const FINDING_SUB = "Who Find students keeps. Follower counts are checked on the account itself.";

  if (!values) {
    return (
      <div className="space-y-10">
        <Headline title="Settings" sub="What first messages say, and who Find students looks for." />
        {settingsQ.isError ? (
          <Pending query={settingsQ} boxed>{null}</Pending>
        ) : (
          <>
            <Section title="The programme" sub={PROGRAMME_SUB}>
              <Panel><SkeletonFields n={3} tall={{ 1: 110, 2: 250 }} /></Panel>
            </Section>
            <Section title="Who we are looking for" sub={LOOKING_SUB}>
              <Panel><div className="p-5"><Skeleton className="h-[134px] w-full rounded-md" /></div></Panel>
            </Section>
            <Section title="Finding students" sub={FINDING_SUB}>
              <Panel><SkeletonFields n={2} cols={2} /></Panel>
            </Section>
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
      <Headline title="Settings" sub="What first messages say, and who Find students looks for." />

      <Section title="The programme" sub={PROGRAMME_SUB}>
        <Panel>
          <div className="p-5 space-y-4">
            <Labelled label="Messages are signed by" hint="First name only. Students reply to a person, not a brand.">
              <input className="input w-56" value={values.sender_name} onChange={(e) => setValues({ ...values, sender_name: e.target.value })} />
            </Labelled>
            <Labelled label="The programme in one paragraph" hint="Used in every first message. Keep it to what is true today.">
              <textarea className="input text-[14px]" rows={4} value={values.programme_brief} onChange={(e) => setValues({ ...values, programme_brief: e.target.value })} />
            </Labelled>
            <Labelled label="FAQ" hint="Q and A pairs, one per line. The AI Assistant answers programme questions from here.">
              <textarea className="input text-[14px]" rows={10} value={values.programme_faq} onChange={(e) => setValues({ ...values, programme_faq: e.target.value })} />
            </Labelled>
          </div>
          <SaveBar />
        </Panel>
      </Section>

      <Section title="Who we are looking for" sub={LOOKING_SUB}>
        <Panel>
          <div className="p-5">
            <textarea className="input text-[14px]" rows={5} value={values.ideal_profile} onChange={(e) => setValues({ ...values, ideal_profile: e.target.value })} />
          </div>
          <SaveBar />
        </Panel>
      </Section>

      <Section title="Finding students" sub={FINDING_SUB}>
        <Panel>
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Labelled label="Fewest followers" hint="Accounts with fewer followers than this are left out.">
              <input type="number" min={0} step={500} className="input w-32 font-mono" value={values.min_followers} onChange={(e) => setValues({ ...values, min_followers: Number(e.target.value) })} />
            </Labelled>
            <Labelled label="Share on TikTok (%)" hint="Roughly how many of each search's finds are TikTok accounts. The rest are Instagram.">
              <input type="number" min={0} max={100} step={5} className="input w-24 font-mono" value={Math.round(values.tiktok_share * 100)} onChange={(e) => setValues({ ...values, tiktok_share: Number(e.target.value) / 100 })} />
            </Labelled>
          </div>
          <SaveBar />
        </Panel>
      </Section>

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
            // The retired engine's own login (made by its installer on Ewan's Mac). Nothing uses it now.
            <div key={m.user_id} className="row">
              <span className="mono text-ink flex-1">engine<span className="ml-2 text-muted font-sans text-[12px]">the old engine's login, no longer used. Remove it.</span></span>
              <span className="text-[12px] text-muted">{m.last_sign_in_at ? `Signed in ${new Date(m.last_sign_in_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Never signed in"}</span>
              <Btn variant="danger" size="sm" onClick={() => confirm("Remove the old engine's login?") && act.mutate({ action: "remove", user_id: m.user_id })} disabled={act.isPending}>Remove</Btn>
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
