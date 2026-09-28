import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Field, Headline, Icon, Panel, PanelHeader, Pending, Segmented, SkeletonRows, Tag, Tip, cn, toast } from "@/components/desk/kit";
import { FIT_LABEL, FIT_TONE, STAGES, STAGE_LABEL, STAGE_MEANING, STAGE_TONE, queueJob, timeAgo, type Fit, type Prospect, type Stage, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/prospects")({
  component: Prospects,
});

type Row = Prospect & { universities: Pick<University, "name" | "short_name"> | null };

const VIEWS = [
  ["all", "Everyone", "Every student the engine has saved."],
  ["qualified", "Qualified", "Strong or good fits, no opener written yet."],
  ["sourced", "To review", "Possible fits. Qualify them or mark not a fit."],
  ["sent", "Messaged", "First message sent, waiting on a reply."],
  ["replied", "Replied", "Wrote back. The conversation is in the Inbox."],
  ["interested", "Interested", "Said yes. Send the application link."],
] as const;
type View = (typeof VIEWS)[number][0];

function Prospects() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>("all");
  const [uni, setUni] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useLiveTables(["prospects"], [["prospects"]]);

  const { data: unis } = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });

  // Commas and brackets would break the search filter, so they're read as spaces.
  const term = search.trim().replace(/[,()*%\\]/g, " ").trim();
  const rowsQ = useQuery({
    queryKey: ["prospects", view, uni, term],
    // A new filter or search keeps the current list on screen (dimmed) until the new one lands.
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase.from("prospects").select("*, universities(name, short_name)").order("created_at", { ascending: false }).limit(300);
      if (view === "replied") q = q.in("stage", ["replied", "interested", "applied"]);
      else if (view !== "all") q = q.eq("stage", view as Stage);
      if (uni) q = q.eq("university_id", uni);
      if (term) q = q.or(`ig_username.ilike.%${term}%,full_name.ilike.%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data as Row[];
    },
  });
  const rows = rowsQ.data;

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
    onSuccess: () => toast.success("The engine will write an opener for every qualified student."),
    onError: (e) => toast.error(e.message),
  });

  const current = rows?.find((r) => r.id === selected) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Prospects" sub="Students the engine found or the team added. Only they can be messaged. Fit is a call in words, hover it for the reason." />
        <div className="flex items-center gap-2">
          <Btn onClick={() => setAdding(!adding)} tip="A student you found yourself. Only students in this list can be messaged." tipAlign="right">Add a student</Btn>
          <Btn variant="primary" onClick={() => draftAll.mutate()} disabled={draftAll.isPending} tip="Drafts a first message for each qualified student." tipAlign="right">
            <Icon name="spark" />Write openers
          </Btn>
        </div>
      </div>

      {adding && <AddStudent unis={unis} onClose={() => setAdding(false)} />}

      <div className="flex items-center gap-3 flex-wrap">
        <Segmented id="prospects" value={view} onChange={setView} options={VIEWS.map(([v, l, t]) => ({ value: v, label: l, tip: t }))} />
        <select className="input w-auto" value={uni} onChange={(e) => setUni(e.target.value)}>
          <option value="">Every university</option>
          {unis?.map((u) => <option key={u.id} value={u.id}>{u.short_name || u.name}</option>)}
        </select>
        <div className="relative ml-auto">
          <Icon name="search" className="absolute left-2.5 top-2.5 text-muted" />
          <input className="input pl-8 w-56" placeholder="Handle or name" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-[1fr_340px] xl:grid-cols-[1fr_380px] gap-6 items-start">
        <Panel className="overflow-hidden">
          {!rows ? (
            <Pending query={rowsQ}><SkeletonRows rows={6} /></Pending>
          ) : !rows.length ? (
            <Empty text="No students here yet" hint="Add a university, give it a few seed accounts, and press Find students." />
          ) : (
            <div className={cn("transition-opacity duration-150", rowsQ.isPlaceholderData && "opacity-60")}>
              {rows.map((r) => (
                <button key={r.id} type="button" onClick={() => setSelected(r.id)} className={cn("row", selected === r.id && "selected")}>
                  <Avatar name={r.full_name || r.ig_username} src={r.profile_pic_url} />
                  <div className="min-w-0 flex-1 py-2">
                    <div className="text-[13.5px] text-ink truncate">
                      <span className="font-medium">@{r.ig_username}</span>
                      {r.full_name && <span className="ml-2 text-secondary">{r.full_name}</span>}
                    </div>
                    <div className="text-[12px] text-muted truncate">
                      {r.universities?.short_name || r.universities?.name || "No university"}
                      {r.followers != null && ` · ${r.followers.toLocaleString()} followers`}
                      {r.fit_reason && ` · ${r.fit_reason}`}
                    </div>
                  </div>
                  {r.fit && <Tag tone={FIT_TONE[r.fit]} tip={r.fit_reason ?? undefined}>{FIT_LABEL[r.fit]}</Tag>}
                  <Tag tone={STAGE_TONE[r.stage]} tip={STAGE_MEANING[r.stage]}>{STAGE_LABEL[r.stage]}</Tag>
                  <span className="text-[12px] text-muted tabular-nums w-14 text-right">{timeAgo(r.created_at)}</span>
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="min-[900px]:sticky min-[900px]:top-16">
          {!current ? (
            <Empty text="Pick a student" hint="The full profile, the fit reason, and what to do next." />
          ) : (
            <>
              <PanelHeader title={current.full_name || `@${current.ig_username}`} right={<a href={`https://instagram.com/${current.ig_username}`} target="_blank" rel="noreferrer" className="text-[12px] text-secondary hover:text-ink inline-flex items-center gap-1">Instagram <Icon name="external" className="w-3.5 h-3.5" /></a>} />
              <div className="p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <Avatar name={current.full_name || current.ig_username} src={current.profile_pic_url} size={44} />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-ink truncate">@{current.ig_username}</div>
                    <div className="text-[12px] text-muted">
                      {current.followers != null && `${current.followers.toLocaleString()} followers · `}
                      {current.posts != null && `${current.posts} posts · `}
                      {current.is_private ? "private" : "public"}
                    </div>
                  </div>
                </div>
                {current.bio && <p className="text-[13.5px] text-ink whitespace-pre-wrap leading-snug">{current.bio}</p>}
                {current.fit && (
                  <div className="rounded-xl sq bg-surface-2 p-3.5">
                    <Tag tone={FIT_TONE[current.fit]}>{FIT_LABEL[current.fit]}</Tag>
                    <p className="mt-2 text-[13.5px] text-ink leading-snug">{current.fit_reason}</p>
                    {current.signals && Object.keys(current.signals as object).length > 0 && (
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        {Object.entries(current.signals as Record<string, unknown>).slice(0, 6).map(([k, v]) => <Field key={k} label={k.replace(/_/g, " ")} value={String(v)} />)}
                      </div>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Found via" value={current.source ? `${current.source}${current.source_detail ? ` (${current.source_detail})` : ""}` : null} />
                  <Field label="Added" value={timeAgo(current.created_at)} />
                </div>
                <label className="block">
                  <span className="text-[12px] text-muted">Stage</span>
                  <select className="input mt-1" value={current.stage} onChange={(e) => update.mutate({ id: current.id, patch: { stage: e.target.value as Stage } })}>
                    {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  {current.stage === "sourced" && (
                    <Btn variant="primary" size="sm" onClick={() => update.mutate({ id: current.id, patch: { stage: "qualified", fit: current.fit === "no" || !current.fit ? "good" : current.fit } })} tip="Adds them to the next Write openers pass.">Qualify</Btn>
                  )}
                  <Btn size="sm" onClick={() => update.mutate({ id: current.id, patch: { stage: "declined" } })} tip="Not for the programme. The engine won't re-read them.">Not a fit</Btn>
                  <Btn variant="danger" size="sm" onClick={() => update.mutate({ id: current.id, patch: { opt_out: true, stage: "opted_out" } })} tip="Blocks every future message to this person, for good.">Never contact</Btn>
                </div>
                {current.opt_out && <Tip text="Opted out. The engine will never message this person." align="left"><Tag tone="danger">Never contact</Tag></Tip>}
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** A student found by hand. They join the list qualified, so Write openers drafts their first message. */
function AddStudent({ unis, onClose }: { unis: University[] | undefined; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState("");
  const [uniId, setUniId] = useState("");
  const [why, setWhy] = useState("");
  // A handle, @handle or a profile link.
  const username = handle
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "")
    .toLowerCase();
  const valid = /^[a-z0-9._]{1,30}$/.test(username);

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const { error } = await supabase.from("prospects").insert({
        ig_username: username,
        university_id: uniId || null,
        fit: "good",
        fit_reason: why.trim() || "Added by the team.",
        stage: "qualified",
        source: "manual",
      });
      if (error) throw new Error(error.code === "23505" ? `@${username} is already in the list. Search for them above.` : error.message);
      return username;
    },
    onSuccess: (name) => {
      toast.success(`Added @${name}. Press Write openers to draft their first message.`);
      void queryClient.invalidateQueries({ queryKey: ["prospects"] });
      setHandle("");
      setWhy("");
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Panel className="p-4">
      <form onSubmit={(e) => add.mutate(e)} className="space-y-3">
        <div className="text-[14px] font-medium text-ink">Add a student</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input className="input" placeholder="Instagram handle or profile link" autoComplete="off" autoCapitalize="none" spellCheck={false} value={handle} onChange={(e) => setHandle(e.target.value)} />
          <select className="input" value={uniId} onChange={(e) => setUniId(e.target.value)}>
            <option value="">University (optional)</option>
            {unis?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <input className="input" placeholder="Why them (optional), for the opener: runs the travel society, say" value={why} onChange={(e) => setWhy(e.target.value)} />
        <div className="text-[12px] text-muted">The engine only ever messages students in this list, and only once you approve each message in the Queue. People staff message from the Instagram app, and everyone else in the inbox, are left alone.</div>
        <div className="flex items-center gap-2">
          <Btn type="submit" variant="primary" disabled={!valid || add.isPending}>Add</Btn>
          <Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn>
          {handle.trim() && !valid && <span className="text-[12px] text-danger">That doesn't look like an Instagram handle.</span>}
        </div>
      </form>
    </Panel>
  );
}
