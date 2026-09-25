import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, Empty, PageHeader, Pill, selectClass } from "@/components/desk/ui";
import { FIT_LABEL, STAGES, STAGE_LABEL, initials, queueJob, timeAgo, type Fit, type Prospect, type Stage, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_desk/prospects")({
  component: Prospects,
});

type Row = Prospect & { universities: Pick<University, "name" | "short_name"> | null };

const FIT_TONE: Record<Fit, "ok" | "accent" | "neutral" | "bad"> = { strong: "ok", good: "accent", possible: "neutral", no: "bad" };

function Prospects() {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<string>("");
  const [fit, setFit] = useState<string>("");
  const [uni, setUni] = useState<string>("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useLiveTables(["prospects"], [["prospects"]]);

  const { data: unis } = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });

  const { data: rows, isLoading } = useQuery({
    queryKey: ["prospects", stage, fit, uni, search],
    queryFn: async () => {
      let q = supabase.from("prospects").select("*, universities(name, short_name)").order("created_at", { ascending: false }).limit(300);
      if (stage) q = q.eq("stage", stage as Stage);
      if (fit) q = q.eq("fit", fit as Fit);
      if (uni) q = q.eq("university_id", uni);
      if (search.trim()) q = q.or(`ig_username.ilike.%${search.trim()}%,full_name.ilike.%${search.trim()}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data as Row[];
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Prospect> }) => {
      const { error } = await supabase.from("prospects").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["prospects"] }),
    onError: (e) => toast.error(e.message),
  });

  const draftAll = useMutation({
    mutationFn: () => queueJob("draft_openers", { limit: 30 }),
    onSuccess: () => toast.success("The engine will write openers for every qualified student."),
    onError: (e) => toast.error(e.message),
  });

  const current = rows?.find((r) => r.id === selected) ?? null;

  return (
    <>
      <PageHeader
        title="Prospects"
        blurb="Students the engine found. Fit is a call with a reason, hover to read it."
        actions={
          <Button onClick={() => draftAll.mutate()} disabled={draftAll.isPending}>
            Write openers for qualified
          </Button>
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <Input placeholder="Search handle or name" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={selectClass} value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">Every stage</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s]}
            </option>
          ))}
        </select>
        <select className={selectClass} value={fit} onChange={(e) => setFit(e.target.value)}>
          <option value="">Any fit</option>
          {(Object.keys(FIT_LABEL) as Fit[]).map((f) => (
            <option key={f} value={f}>
              {FIT_LABEL[f]}
            </option>
          ))}
        </select>
        <select className={selectClass} value={uni} onChange={(e) => setUni(e.target.value)}>
          <option value="">Every university</option>
          {unis?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Loading</p>
          ) : !rows?.length ? (
            <div className="p-4">
              <Empty title="No students here yet" blurb="Add a university and press Find students, or loosen the filters." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelected(r.id)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/60", selected === r.id && "bg-secondary")}>
                    <Avatar src={r.profile_pic_url} text={initials(r.full_name, r.ig_username)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        @{r.ig_username}
                        {r.full_name && <span className="ml-2 font-normal text-muted-foreground">{r.full_name}</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.universities?.short_name || r.universities?.name || "No university"}
                        {r.followers != null && ` · ${r.followers.toLocaleString()} followers`}
                        {` · ${timeAgo(r.created_at)}`}
                      </p>
                    </div>
                    {r.fit && (
                      <Pill tone={FIT_TONE[r.fit]} title={r.fit_reason ?? undefined}>
                        {FIT_LABEL[r.fit]}
                      </Pill>
                    )}
                    <Pill>{STAGE_LABEL[r.stage]}</Pill>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="rounded-xl border border-border bg-card p-4">
          {!current ? (
            <p className="text-sm text-muted-foreground">Pick a student to see the full profile and the reason for the fit call.</p>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Avatar src={current.profile_pic_url} text={initials(current.full_name, current.ig_username)} size={48} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{current.full_name || `@${current.ig_username}`}</p>
                  <a href={`https://instagram.com/${current.ig_username}`} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline-offset-2 hover:underline">
                    @{current.ig_username} on Instagram
                  </a>
                </div>
              </div>
              {current.bio && <p className="whitespace-pre-wrap text-sm">{current.bio}</p>}
              <div className="text-xs text-muted-foreground">
                {current.followers != null && <span>{current.followers.toLocaleString()} followers · </span>}
                {current.posts != null && <span>{current.posts} posts · </span>}
                {current.is_private ? "private" : "public"}
                {current.source && ` · found via ${current.source}${current.source_detail ? ` (${current.source_detail})` : ""}`}
              </div>
              {current.fit && (
                <div className="rounded-md border border-border p-3">
                  <Pill tone={FIT_TONE[current.fit]}>{FIT_LABEL[current.fit]}</Pill>
                  <p className="mt-2 text-sm">{current.fit_reason}</p>
                  {current.signals && Object.keys(current.signals as object).length > 0 && (
                    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                      {Object.entries(current.signals as Record<string, unknown>).map(([k, v]) => (
                        <div key={k} className="contents">
                          <dt className="text-muted-foreground">{k}</dt>
                          <dd>{String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              )}
              <label className="block">
                <span className="text-xs text-muted-foreground">Stage</span>
                <select className={cn(selectClass, "mt-1")} value={current.stage} onChange={(e) => update.mutate({ id: current.id, patch: { stage: e.target.value as Stage } })}>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                {current.stage === "sourced" && (
                  <Button size="sm" onClick={() => update.mutate({ id: current.id, patch: { stage: "qualified", fit: current.fit ?? "good" } })}>
                    Qualify
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => update.mutate({ id: current.id, patch: { stage: "declined" } })}>
                  Not a fit
                </Button>
                <Button size="sm" variant="outline" className="text-bad" onClick={() => update.mutate({ id: current.id, patch: { opt_out: true, stage: "opted_out" } })}>
                  Never contact
                </Button>
              </div>
              {current.opt_out && <p className="text-xs text-bad">Opted out. The engine will never message this person.</p>}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
