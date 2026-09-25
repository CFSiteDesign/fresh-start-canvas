import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/desk/shell";
import { Btn, Field, Headline, Labelled, Panel, PanelHeader, Section, Tag, Tip, Toggle, toast } from "@/components/desk/kit";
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
};

const DEFAULTS: Values = { sender_name: "", programme_brief: "", programme_faq: "", ideal_profile: "", auto_reply_safe: false, followup_after_days: 5, send_gap_min_seconds: 30, send_gap_max_seconds: 90 };

function Settings() {
  const queryClient = useQueryClient();
  const { data: account } = useAccount();
  const [values, setValues] = useState<Values>(DEFAULTS);
  const [acct, setAcct] = useState<Partial<Account>>({});
  const [saved, setSaved] = useState(false);

  const { data } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("key, value");
      if (error) throw error;
      const out: Record<string, unknown> = {};
      for (const r of data ?? []) out[r.key] = r.value;
      return out;
    },
  });

  useEffect(() => {
    if (data) setValues({ ...DEFAULTS, ...(data as Partial<Values>) });
  }, [data]);

  useEffect(() => {
    if (account) setAcct({ daily_cap: account.daily_cap, send_window_start: account.send_window_start, send_window_end: account.send_window_end, timezone: account.timezone });
  }, [account]);

  const save = useMutation({
    mutationFn: async () => {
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

        <Section title="Pace and limits" sub="All optional. No warm-up ramp: the engine sends whatever is approved, spaced by this gap.">
          <Panel>
            <div className="p-5 grid grid-cols-2 gap-4">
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
                  <Field label="Instagram account" value={<Tip text="The engine creates this row on its first heartbeat. Hours and the daily cap appear here then." align="left"><span className="text-muted cursor-help">Not connected yet</span></Tip>} />
                </div>
                <SaveBar />
              </>
            )}
          </Panel>
        </Section>
      </div>
    </div>
  );
}
