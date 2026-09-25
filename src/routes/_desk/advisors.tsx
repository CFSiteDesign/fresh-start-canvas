import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Headline, Icon, Labelled, Panel, Section, SkeletonRows, Tag, toast } from "@/components/desk/kit";
import { shortDate, type Advisor, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/advisors")({
  component: Advisors,
});

type Row = Advisor & { universities: Pick<University, "name" | "short_name"> | null };

const EMPTY = { name: "", email: "", ig_username: "", university_id: "", creator_code: "" };
const STATUS_TONE = { onboarding: "violet", active: "success", paused: "gold", ended: "muted" } as const;

function Advisors() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  useLiveTables(["advisors"], [["advisors"]]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["advisors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("advisors").select("*, universities(name, short_name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Row[];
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

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const ig = form.ig_username.trim().replace(/^@/, "").toLowerCase() || null;
      const { data: prospect } = ig ? await supabase.from("prospects").select("id").eq("ig_username", ig).maybeSingle() : { data: null };
      const code = form.creator_code.trim();
      const { error } = await supabase.from("advisors").insert({
        name: form.name.trim(),
        email: form.email.trim() || null,
        ig_username: ig,
        university_id: form.university_id || null,
        creator_code: code || null,
        prospect_id: prospect?.id ?? null,
        status: code ? "active" : "onboarding",
        onboarded_at: code ? new Date().toISOString() : null,
      });
      if (error) throw error;
      if (prospect?.id) await supabase.from("prospects").update({ stage: code ? "active" : "onboarded" }).eq("id", prospect.id);
    },
    onSuccess: () => {
      setForm(EMPTY);
      setOpen(false);
      toast.success("Advisor added.");
      queryClient.invalidateQueries({ queryKey: ["advisors"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("advisors").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["advisors"] }),
  });

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Advisors" sub="Students who said yes and are through onboarding. Codes and commission live in Creator Hub." />
        <Btn variant={open ? "outline" : "primary"} onClick={() => setOpen(!open)}><Icon name={open ? "stop" : "plus"} />{open ? "Close" : "Add an advisor"}</Btn>
      </div>

      {open && (
        <Section title="New advisor" sub="If they came through the desk, the Instagram handle links the two records.">
          <Panel>
            <form onSubmit={(e) => add.mutate(e)} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Labelled label="Name"><input required className="input" value={form.name} onChange={set("name")} /></Labelled>
              <Labelled label="Email"><input type="email" className="input" value={form.email} onChange={set("email")} /></Labelled>
              <Labelled label="Instagram handle"><input className="input" value={form.ig_username} onChange={set("ig_username")} placeholder="@handle" /></Labelled>
              <Labelled label="University">
                <select className="input" value={form.university_id} onChange={set("university_id")}>
                  <option value="">Pick one</option>
                  {unis?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </Labelled>
              <Labelled label="Creator Hub code" hint="Leave blank while onboarding. Filling it marks them active."><input className="input font-mono" value={form.creator_code} onChange={set("creator_code")} /></Labelled>
              <div className="md:col-span-2"><Btn type="submit" variant="primary" disabled={add.isPending}>Save</Btn></div>
            </form>
          </Panel>
        </Section>
      )}

      <Section title="Everyone" sub="Change a status from the menu on the right.">
        <Panel className="overflow-hidden">
          {isLoading ? (
            <SkeletonRows rows={4} />
          ) : !rows?.length ? (
            <Empty text="No advisors yet" hint="When a student applies and is approved, add them here." />
          ) : (
            <div>
              {rows.map((r) => (
                <div key={r.id} className="row">
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1 py-2">
                    <div className="text-[13.5px] font-medium text-ink truncate">{r.name}</div>
                    <div className="text-[12px] text-muted truncate">{[r.universities?.short_name || r.universities?.name, r.ig_username && `@${r.ig_username}`, r.email].filter(Boolean).join(" · ")}</div>
                  </div>
                  {r.creator_code && <span className="mono text-secondary">{r.creator_code}</span>}
                  <Tag tone={STATUS_TONE[r.status as keyof typeof STATUS_TONE] ?? "neutral"}>{r.status}</Tag>
                  <span className="text-[12px] text-muted w-20 text-right">{shortDate(r.onboarded_at ?? r.created_at)}</span>
                  <select className="input w-auto h-7 text-[12.5px]" value={r.status} onChange={(e) => setStatus.mutate({ id: r.id, status: e.target.value })}>
                    {["onboarding", "active", "paused", "ended"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </Section>
    </div>
  );
}
