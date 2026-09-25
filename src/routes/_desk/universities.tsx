import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, Field, PageHeader, Panel, Pill } from "@/components/desk/ui";
import { JOB_LABEL, queueJob, splitList, timeAgo, type Job, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/universities")({
  component: Universities,
});

const EMPTY = { name: "", short_name: "", country: "", city: "", ig_handles: "", hashtags: "", location_query: "", target_advisors: "2" };

function Universities() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  useLiveTables(["universities", "prospects", "advisors", "jobs"], [["universities"], ["uni-coverage"], ["uni-jobs"]]);

  const { data: unis, isLoading } = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });

  const { data: coverage } = useQuery({
    queryKey: ["uni-coverage"],
    queryFn: async () => {
      const [{ data: p }, { data: a }] = await Promise.all([
        supabase.from("prospects").select("university_id, fit, stage").limit(5000),
        supabase.from("advisors").select("university_id, status").limit(1000),
      ]);
      const out: Record<string, { total: number; good: number; sent: number; replied: number; advisors: number }> = {};
      const get = (id: string | null) => (out[id ?? "none"] ??= { total: 0, good: 0, sent: 0, replied: 0, advisors: 0 });
      for (const r of p ?? []) {
        const c = get(r.university_id);
        c.total += 1;
        if (r.fit === "strong" || r.fit === "good") c.good += 1;
        if (["sent", "replied", "interested", "applied", "onboarded", "active"].includes(r.stage)) c.sent += 1;
        if (["replied", "interested", "applied", "onboarded", "active"].includes(r.stage)) c.replied += 1;
      }
      for (const r of a ?? []) if (r.status !== "ended") get(r.university_id).advisors += 1;
      return out;
    },
  });

  const { data: jobs } = useQuery({
    queryKey: ["uni-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").eq("kind", "source").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data as Job[];
    },
  });

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const { error } = await supabase.from("universities").insert({
        name: form.name.trim(),
        short_name: form.short_name.trim() || null,
        country: form.country.trim(),
        city: form.city.trim() || null,
        ig_handles: splitList(form.ig_handles),
        hashtags: splitList(form.hashtags),
        location_query: form.location_query.trim() || null,
        target_advisors: Number(form.target_advisors) || 2,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setForm(EMPTY);
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["universities"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const find = useMutation({
    mutationFn: (u: University) => queueJob("source", { university_id: u.id, target: 10 }),
    onSuccess: (_d, u) => toast.success(`The engine will look for students at ${u.short_name || u.name}.`),
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("universities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["universities"] }),
    onError: (e) => toast.error(e.message),
  });

  function lastJob(id: string) {
    return jobs?.find((j) => (j.params as { university_id?: string })?.university_id === id);
  }

  return (
    <>
      <PageHeader
        title="Universities"
        blurb="Where the programme wants advisors, and what the engine should use to find them."
        actions={
          <Button onClick={() => setOpen(!open)} variant={open ? "outline" : "default"}>
            {open ? "Close" : "Add a university"}
          </Button>
        }
      />

      {open && (
        <Panel title="New university" blurb="Seeds are what the engine starts from. Society and student union accounts work best." className="mb-6">
          <form onSubmit={(e) => add.mutate(e)} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="University of Queensland" />
            </Field>
            <Field label="Short name">
              <Input value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value })} placeholder="UQ" />
            </Field>
            <Field label="Country">
              <Input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Australia" />
            </Field>
            <Field label="City">
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Brisbane" />
            </Field>
            <Field label="Seed accounts" hint="Comma separated. Student union, societies, halls, sports clubs.">
              <Input value={form.ig_handles} onChange={(e) => setForm({ ...form, ig_handles: e.target.value })} placeholder="uqunion, uqsnowclub, uqtravelsoc" />
            </Field>
            <Field label="Seed hashtags" hint="Comma separated, no #.">
              <Input value={form.hashtags} onChange={(e) => setForm({ ...form, hashtags: e.target.value })} placeholder="uqlife, uqstlucia" />
            </Field>
            <Field label="Campus place to search" hint="How the campus is named on Instagram.">
              <Input value={form.location_query} onChange={(e) => setForm({ ...form, location_query: e.target.value })} placeholder="University of Queensland St Lucia" />
            </Field>
            <Field label="Advisors wanted">
              <Input type="number" min={1} max={20} value={form.target_advisors} onChange={(e) => setForm({ ...form, target_advisors: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={add.isPending}>
                Save
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading</p>
      ) : !unis?.length ? (
        <Empty title="No universities yet" blurb="Add the first one and give it a few seed accounts." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {unis.map((u) => {
            const c = coverage?.[u.id];
            const job = lastJob(u.id);
            const covered = (c?.advisors ?? 0) >= u.target_advisors;
            return (
              <li key={u.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {u.name}
                      {u.short_name && <span className="ml-2 text-sm font-normal text-muted-foreground">{u.short_name}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[u.city, u.country].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <Pill tone={covered ? "ok" : "neutral"}>
                    {c?.advisors ?? 0} of {u.target_advisors} advisors
                  </Pill>
                </div>
                <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                  {[
                    ["Found", c?.total ?? 0],
                    ["Good fit", c?.good ?? 0],
                    ["Messaged", c?.sent ?? 0],
                    ["Replied", c?.replied ?? 0],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-md bg-secondary/60 py-2">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="text-base font-semibold tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 truncate text-xs text-muted-foreground">
                  Seeds: {[...u.ig_handles.map((h) => `@${h}`), ...u.hashtags.map((h) => `#${h}`)].join(", ") || "none yet"}
                </p>
                {job && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {JOB_LABEL[job.kind]}: {job.status === "running" ? "running now" : job.status === "queued" ? "waiting for the engine" : `${job.status} ${timeAgo(job.finished_at ?? job.created_at)}`}
                    {job.summary && job.status !== "running" && <span className="block truncate">{job.summary}</span>}
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => find.mutate(u)} disabled={find.isPending || job?.status === "running" || job?.status === "queued"}>
                    Find students
                  </Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-muted-foreground" onClick={() => confirm(`Remove ${u.name}? Prospects stay, they just lose the link.`) && remove.mutate(u.id)}>
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
