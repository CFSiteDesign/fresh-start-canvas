import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Btn, Empty, Headline, Icon, Labelled, Panel, PanelHeader, Pending, Section, Skeleton, SkeletonText, Tag, Tip, toast } from "@/components/desk/kit";
import { JOB_LABEL, splitList, timeAgo, type Job, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/universities")({
  component: Universities,
});

const EMPTY = { name: "", short_name: "", country: "", city: "", ig_handles: "", hashtags: "", location_query: "", target_advisors: "2" };

function Universities() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  // The university whose search is being started (the search itself then runs in the background, see the jobs row).
  const [starting, setStarting] = useState<string | null>(null);
  // Searches started from this page, so their result can be announced when they finish.
  const started = useRef(new Set<string>());

  useLiveTables(["universities", "prospects", "advisors", "jobs"], [["universities"], ["uni-coverage"], ["uni-jobs"]]);

  const unisQ = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });
  const unis = unisQ.data;

  const coverageQ = useQuery({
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
  const coverage = coverageQ.data;

  const jobsQ = useQuery({
    queryKey: ["uni-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").eq("kind", "source").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data as Job[];
    },
  });
  const jobs = jobsQ.data;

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
      toast.success("Saved. Press Find students when you are ready.");
      queryClient.invalidateQueries({ queryKey: ["universities"] });
    },
    onError: (e) => toast.error(e.message),
  });

  // Web search and campus location tags for students on TikTok and Instagram, then their follower counts.
  // Runs in the background; the card follows its jobs row.
  const find = useMutation({
    mutationFn: async (u: University) => {
      setStarting(u.id);
      const { data, error } = await supabase.functions.invoke("source-students", { body: { university_id: u.id } });
      if (error) {
        let message = error.message;
        try {
          const body = await (error as { context?: Response }).context?.json();
          if (body?.error) message = body.error;
        } catch {
          // keep the generic message
        }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      return data as { job_id?: string };
    },
    onSuccess: (d, u) => {
      if (d?.job_id) started.current.add(d.job_id);
      toast.success(`Searching for ${u.short_name || u.name} students on TikTok and Instagram. They land on Prospects in a few minutes.`);
      void queryClient.invalidateQueries({ queryKey: ["uni-jobs"] });
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => setStarting(null),
  });

  // Announce a search this page started once it finishes, and refresh the numbers.
  useEffect(() => {
    for (const j of jobs ?? []) {
      if (!started.current.has(j.id) || j.status === "running" || j.status === "queued") continue;
      started.current.delete(j.id);
      if (j.status === "done") toast.success(j.summary || "Search finished.");
      else toast.error(j.summary || "The search didn't finish.");
      void queryClient.invalidateQueries({ queryKey: ["prospects"] });
      void queryClient.invalidateQueries({ queryKey: ["uni-coverage"] });
    }
  }, [jobs, queryClient]);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("universities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["universities"] }),
    onError: (e) => toast.error(e.message),
  });

  const lastJob = (id: string) => jobs?.find((j) => (j.params as { university_id?: string })?.university_id === id);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Universities" sub="Where the programme wants advisors. Find students searches the web for them on Instagram and TikTok." />
        <Btn variant={open ? "outline" : "primary"} onClick={() => setOpen(!open)}><Icon name={open ? "stop" : "plus"} />{open ? "Close" : "Add a university"}</Btn>
      </div>

      {open && (
        <Section title="New university" sub="Seeds give the search a head start. Society and student union accounts work far better than hashtags.">
          <Panel>
            <form onSubmit={(e) => add.mutate(e)} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Labelled label="Name"><input required className="input" value={form.name} onChange={set("name")} placeholder="University of Queensland" /></Labelled>
              <Labelled label="Short name"><input className="input" value={form.short_name} onChange={set("short_name")} placeholder="UQ" /></Labelled>
              <Labelled label="Country"><input required className="input" value={form.country} onChange={set("country")} placeholder="Australia" /></Labelled>
              <Labelled label="City"><input className="input" value={form.city} onChange={set("city")} placeholder="Brisbane" /></Labelled>
              <Labelled label="Seed accounts" hint="Comma separated. Student union, societies, halls, sports clubs."><input className="input" value={form.ig_handles} onChange={set("ig_handles")} placeholder="uqunion, uqsnowclub, uqtravelsoc" /></Labelled>
              <Labelled label="Seed hashtags" hint="Comma separated, no #."><input className="input" value={form.hashtags} onChange={set("hashtags")} placeholder="uqlife, uqstlucia" /></Labelled>
              <Labelled label="Campus location tag" hint="The campus as it's tagged on Instagram: its name, or the link to its location page. Find students reads recent posts tagged there."><input className="input" value={form.location_query} onChange={set("location_query")} placeholder="University of Queensland St Lucia" /></Labelled>
              <Labelled label="Advisors wanted"><input type="number" min={1} max={20} className="input w-24" value={form.target_advisors} onChange={set("target_advisors")} /></Labelled>
              <div className="md:col-span-2"><Btn type="submit" variant="primary" disabled={add.isPending}>Save</Btn></div>
            </form>
          </Panel>
        </Section>
      )}

      <Section title="On the list" sub="One card per university. Coverage is advisors signed against the number wanted.">
        {!unis || !coverage || !jobs ? (
          <Pending query={[unisQ, coverageQ, jobsQ]} boxed><UniSkeleton /></Pending>
        ) : !unis.length ? (
          <Panel><Empty text="No universities yet" hint="Add the first one and give it a few seed accounts." /></Panel>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {unis.map((u) => {
              const c = coverage?.[u.id];
              const job = lastJob(u.id);
              const covered = (c?.advisors ?? 0) >= u.target_advisors;
              // A search older than 10 minutes that never reported back didn't finish; it no longer blocks a retry.
              const fresh = !!job && Date.now() - Date.parse(job.created_at) < 10 * 60_000;
              const busy = (job?.status === "running" || job?.status === "queued") && fresh;
              return (
                <Panel key={u.id}>
                  <PanelHeader title={u.short_name ? `${u.name} (${u.short_name})` : u.name} right={<Tag tone={covered ? "success" : "neutral"} tip="Advisors signed against the number wanted.">{c?.advisors ?? 0} of {u.target_advisors} advisors</Tag>} />
                  <div className="p-4 space-y-3">
                    <div className="text-[12.5px] text-secondary">{[u.city, u.country].filter(Boolean).join(", ")}</div>
                    <div className="grid grid-cols-4 divide-x divide-line rounded-xl sq bg-surface-2 overflow-hidden">
                      {([["Found", c?.total ?? 0, "Everyone saved for this uni"], ["Good fit", c?.good ?? 0, "Strong or good, worth a message"], ["Messaged", c?.sent ?? 0, "First message sent"], ["Replied", c?.replied ?? 0, "Wrote back"]] as const).map(([k, v, tip]) => (
                        <Tip key={k} text={tip} block><div className="py-2.5 text-center"><div className="text-[11.5px] text-muted">{k}</div><div className="text-[17px] font-semibold tabular-nums text-ink">{v}</div></div></Tip>
                      ))}
                    </div>
                    <div className="text-[12px] text-muted truncate">Seeds: {[...u.ig_handles.map((h) => `@${h}`), ...u.hashtags.map((h) => `#${h}`)].join(", ") || "none yet"}</div>
                    {job && (
                      <div className="text-[12.5px] text-secondary">
                        {JOB_LABEL[job.kind]}: {busy ? "searching now" : job.status === "running" || job.status === "queued" ? "didn't finish, try again" : `${job.status} ${timeAgo(job.finished_at ?? job.created_at)}`}
                        {job.summary && job.status !== "running" && <span className="block text-muted truncate">{job.summary}</span>}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Btn variant="primary" size="sm" onClick={() => find.mutate(u)} disabled={starting !== null || busy} tip="Finds students at this uni with 5,000+ followers, mostly on TikTok: from public web pages and posts tagged at the campus. They land on Prospects to review. Takes a few minutes."><Icon name="spark" className="w-3.5 h-3.5" />{starting === u.id || busy ? "Searching..." : "Find students"}</Btn>
                      <Btn variant="ghost" size="sm" className="ml-auto" onClick={() => confirm(`Remove ${u.name}? Prospects stay, they just lose the link.`) && remove.mutate(u.id)}>Remove</Btn>
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}

/** University cards in skeleton: header with the advisors tag, place, the four numbers, seeds, buttons. */
function UniSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy>
      {[0, 1].map((i) => (
        <Panel key={i}>
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 h-11">
            <Skeleton className={i ? "h-3 w-40" : "h-3 w-52"} />
            <Skeleton className="h-[22px] w-28 rounded-full" />
          </div>
          <div className="p-4 space-y-3">
            <SkeletonText width="7rem" className="text-[12.5px]" />
            <Skeleton className="h-[62px] w-full rounded-xl" />
            <SkeletonText width="70%" className="text-[12px]" />
            <div className="flex gap-2"><Skeleton className="h-7 w-28 rounded-md" /><Skeleton className="ml-auto h-7 w-16 rounded-md" /></div>
          </div>
        </Panel>
      ))}
    </div>
  );
}
