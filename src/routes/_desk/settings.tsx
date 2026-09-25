import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAccount } from "@/components/desk/shell";
import { Field, PageHeader, Panel } from "@/components/desk/ui";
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
};

const DEFAULTS: Values = { sender_name: "", programme_brief: "", programme_faq: "", ideal_profile: "", auto_reply_safe: false, followup_after_days: 5 };

function Settings() {
  const queryClient = useQueryClient();
  const { data: account } = useAccount();
  const [values, setValues] = useState<Values>(DEFAULTS);
  const [acct, setAcct] = useState<Partial<Account>>({});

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
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <>
      <PageHeader title="Settings" blurb="What the engine says and how hard it is allowed to work." actions={<Button onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="The programme" blurb="The only facts the engine is allowed to use in a message.">
          <div className="flex flex-col gap-4">
            <Field label="Messages are signed by" hint="First name only. Students reply to a person, not a brand.">
              <Input value={values.sender_name} onChange={(e) => setValues({ ...values, sender_name: e.target.value })} />
            </Field>
            <Field label="Programme in one paragraph">
              <Textarea className="min-h-24" value={values.programme_brief} onChange={(e) => setValues({ ...values, programme_brief: e.target.value })} />
            </Field>
            <Field label="FAQ" hint="Q and A pairs. Replies only ever answer from here.">
              <Textarea className="min-h-48" value={values.programme_faq} onChange={(e) => setValues({ ...values, programme_faq: e.target.value })} />
            </Field>
          </div>
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel title="Who we are looking for" blurb="Read by the sourcing agent before every search.">
            <Textarea className="min-h-32" value={values.ideal_profile} onChange={(e) => setValues({ ...values, ideal_profile: e.target.value })} />
          </Panel>
          <Panel title="Replies" blurb="Start with every reply as a draft. Switch on auto-reply once you trust it.">
            <div className="flex flex-col gap-4">
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  Send FAQ answers without approval
                  <span className="block text-xs text-muted-foreground">Only plain questions. Interested and unusual replies always wait for you.</span>
                </span>
                <Switch checked={values.auto_reply_safe} onCheckedChange={(v) => setValues({ ...values, auto_reply_safe: v })} />
              </label>
              <Field label="Follow up after (days)" hint="One follow-up at most, only if they never replied.">
                <Input type="number" min={2} max={30} value={values.followup_after_days} onChange={(e) => setValues({ ...values, followup_after_days: Number(e.target.value) })} />
              </Field>
            </div>
          </Panel>
          <Panel title="Instagram account" blurb={account ? `@${account.username}. The warm-up ramp still applies under these limits.` : "Appears once the engine has run for the first time."}>
            {account ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Most messages a day">
                  <Input type="number" min={1} max={60} value={acct.daily_cap ?? ""} onChange={(e) => setAcct({ ...acct, daily_cap: Number(e.target.value) })} />
                </Field>
                <Field label="Timezone">
                  <Input value={acct.timezone ?? ""} onChange={(e) => setAcct({ ...acct, timezone: e.target.value })} />
                </Field>
                <Field label="Sending starts">
                  <Input type="time" value={(acct.send_window_start ?? "").slice(0, 5)} onChange={(e) => setAcct({ ...acct, send_window_start: e.target.value })} />
                </Field>
                <Field label="Sending stops">
                  <Input type="time" value={(acct.send_window_end ?? "").slice(0, 5)} onChange={(e) => setAcct({ ...acct, send_window_end: e.target.value })} />
                </Field>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Not connected yet.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
