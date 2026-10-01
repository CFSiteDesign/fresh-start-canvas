import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Field, Headline, Icon, Panel, PanelHeader, Pending, Segmented, SkeletonRows, Tag, Tip, cn, toast } from "@/components/desk/kit";
import { FIT_LABEL, FIT_TONE, STAGES, STAGE_LABEL, STAGE_MEANING, STAGE_TONE, TO_SEND, callFunction, handleOf, timeAgo, type Fit, type Job, type Prospect, type Stage, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/prospects")({
  component: Prospects,
});

type Row = Prospect & { universities: Pick<University, "name" | "short_name"> | null };

const VIEWS = [
  ["all", "Everyone", "Every student found or added."],
  ["qualified", "Qualified", "Strong or good fits, no opener written yet."],
  ["sourced", "To review", "Possible fits. Qualify them or mark not a fit."],
  ["sent", "Messaged", "First message sent, waiting on a reply."],
  ["replied", "Replied", "Wrote back. Carry on in the app they replied in."],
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
  // Write openers runs started from this page, so their result can be announced when they finish.
  const started = useRef(new Set<string>());

  useLiveTables(["prospects", "jobs"], [["prospects"], ["opener-jobs"]]);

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
      if (term) q = q.or(`ig_username.ilike.%${term}%,tiktok_username.ilike.%${term}%,full_name.ilike.%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data as Row[];
    },
  });
  const rows = rowsQ.data;

  const update = useMutation({
    mutationFn: async ({ id, patch, dropUnsent }: { id: string; patch: Partial<Prospect>; dropUnsent?: string | undefined }) => {
      const { error } = await supabase.from("prospects").update(patch).eq("id", id);
      if (error) throw error;
      // Their message waiting in the Queue must not go out now.
      if (dropUnsent) {
        const { error: e2 } = await supabase.from("dm_queue").update({ status: "cancelled", error: dropUnsent }).eq("prospect_id", id).in("status", TO_SEND);
        if (e2) throw e2;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["prospects"] });
      void queryClient.invalidateQueries({ queryKey: ["queue"] });
    },
    onError: (e) => toast.error(e.message),
  });

  // Write openers runs on the desk (draft-openers) in the background; the button follows its jobs row.
  const jobsQ = useQuery({
    queryKey: ["opener-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").eq("kind", "draft_openers").order("created_at", { ascending: false }).limit(5);
      if (error) throw error;
      return data as Job[];
    },
  });
  const lastRun = jobsQ.data?.[0];
  // A run older than 10 minutes that never reported back didn't finish; it no longer blocks another.
  const writing = !!lastRun && (lastRun.status === "running" || lastRun.status === "queued") && Date.now() - Date.parse(lastRun.created_at) < 10 * 60_000;

  const draftAll = useMutation({
    mutationFn: () => callFunction<{ job_id?: string | null; count?: number }>("draft-openers", { limit: 30 }),
    onSuccess: (d) => {
      if (!d.count) {
        toast("Nobody to write for. Qualify a student first, then press Write openers.");
        return;
      }
      if (d.job_id) started.current.add(d.job_id);
      toast.success(`Writing ${d.count === 1 ? "1 opener" : `${d.count} openers`}. They land in the Queue in a minute or two.`);
      void queryClient.invalidateQueries({ queryKey: ["opener-jobs"] });
    },
    onError: (e) => toast.error(e.message),
  });

  // Announce a run this page started once it finishes.
  useEffect(() => {
    for (const j of jobsQ.data ?? []) {
      if (!started.current.has(j.id) || j.status === "running" || j.status === "queued") continue;
      started.current.delete(j.id);
      if (j.status === "done") toast.success(j.summary || "Openers written. They're in the Queue.");
      else toast.error(j.summary || "Writing openers didn't finish.");
      void queryClient.invalidateQueries({ queryKey: ["prospects"] });
      void queryClient.invalidateQueries({ queryKey: ["queue"] });
    }
  }, [jobsQ.data, queryClient]);

  const current = rows?.find((r) => r.id === selected) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Prospects" sub="Students Find students turned up or the team added. Only they get messages. Fit is a call in words, hover it for the reason." />
        <div className="flex items-center gap-2">
          <Btn data-tour="add-student" onClick={() => setAdding(!adding)} tip="A student you found yourself. Only students in this list can be messaged." tipAlign="right">Add a student</Btn>
          <Btn variant="primary" data-tour="write-openers" onClick={() => draftAll.mutate()} disabled={draftAll.isPending || writing} tip="Writes a first message for each qualified student, for you to send from the app. Takes a minute or two." tipAlign="right">
            <Icon name="spark" />{draftAll.isPending || writing ? "Writing..." : "Write openers"}
          </Btn>
        </div>
      </div>

      {adding && <AddStudent onClose={() => setAdding(false)} />}

      <div className="flex items-center gap-3 flex-wrap">
        <Segmented id="prospects" tour="prospect-views" value={view} onChange={setView} options={VIEWS.map(([v, l, t]) => ({ value: v, label: l, tip: t }))} />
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
              {rows.map((r) => {
                const h = handleOf(r);
                return (
                // The handle is the row's button and its ::after covers the whole row, so a click anywhere picks the
                // student; the account links and the tags sit above it (a link can't go inside a button).
                <div key={r.id} className={cn("row relative", selected === r.id && "selected")}>
                  <Avatar name={r.full_name || h.handle} src={r.profile_pic_url} />
                  <div className="min-w-0 flex-1 py-2">
                    {/* Handle and name; the name gives way first, the handle only if it's longer than the row. */}
                    <div className="flex items-center min-w-0 text-[13.5px] text-ink">
                      <button type="button" onClick={() => setSelected(r.id)} aria-pressed={selected === r.id} className="max-w-full shrink-0 truncate font-medium text-left after:absolute after:inset-0 after:content-['']">@{h.handle}</button>
                      {r.full_name && <span className="ml-2 min-w-0 truncate text-secondary">{r.full_name}</span>}
                    </div>
                    {/* Their accounts first, never cut off, then the details. */}
                    <div className="flex items-center gap-2 min-w-0 text-[12px] text-muted">
                      <AccountLinks p={r} />
                      <span className="min-w-0 truncate">
                        {r.universities?.short_name || r.universities?.name || "No university"}
                        {h.followers != null && ` · ${h.followers.toLocaleString()} followers`}
                        {r.fit_reason && ` · ${r.fit_reason}`}
                      </span>
                    </div>
                  </div>
                  <span className="relative z-[1] flex items-center gap-2 shrink-0" onClick={() => setSelected(r.id)}>
                    {r.fit && <span className="hidden sm:contents"><Tag tone={FIT_TONE[r.fit]} tip={r.fit_reason ?? undefined}>{FIT_LABEL[r.fit]}</Tag></span>}
                    <Tag tone={STAGE_TONE[r.stage]} tip={STAGE_MEANING[r.stage]}>{STAGE_LABEL[r.stage]}</Tag>
                  </span>
                  <span className="hidden sm:block text-[12px] text-muted tabular-nums w-14 text-right">{timeAgo(r.created_at)}</span>
                </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="min-[900px]:sticky min-[900px]:top-16">
          {!current ? (
            <Empty text="Pick a student" hint="The full profile, the fit reason, and what to do next." />
          ) : (
            <>
              <PanelHeader title={current.full_name || `@${handleOf(current).handle}`} right={<ProfileLinks p={current} />} />
              <div className="p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <Avatar name={current.full_name || handleOf(current).handle} src={current.profile_pic_url} size={44} />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-ink truncate">@{handleOf(current).handle} <span className="text-[11px] font-normal text-muted">{handleOf(current).label}</span></div>
                    <div className="text-[12px] text-muted">
                      {current.followers != null && `${current.followers.toLocaleString()} on Instagram · `}
                      {current.tiktok_followers != null && `${current.tiktok_followers.toLocaleString()} on TikTok · `}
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
                <label className="block" data-tour="stage">
                  <span className="text-[12px] text-muted">Stage</span>
                  <select className="input mt-1" value={current.stage} onChange={(e) => { const stage = e.target.value as Stage; update.mutate({ id: current.id, patch: stage === "opted_out" ? { stage, opt_out: true } : { stage }, dropUnsent: stage === "opted_out" ? "Marked never contact." : stage === "declined" ? "Marked not a fit." : undefined }); }}>
                    {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  {current.stage === "sourced" && (
                    <Btn variant="primary" size="sm" onClick={() => update.mutate({ id: current.id, patch: { stage: "qualified", fit: current.fit === "no" || !current.fit ? "good" : current.fit } })} tip="Adds them to the next Write openers pass.">Qualify</Btn>
                  )}
                  <Btn size="sm" onClick={() => update.mutate({ id: current.id, patch: { stage: "declined" }, dropUnsent: "Marked not a fit." })} tip="Not for the programme. Drops any message waiting for them.">Not a fit</Btn>
                  <Btn variant="danger" size="sm" onClick={() => update.mutate({ id: current.id, patch: { opt_out: true, stage: "opted_out" }, dropUnsent: "Marked never contact." })} tip="Blocks every future message to this person, for good.">Never contact</Btn>
                </div>
                {current.opt_out && <Tip text="Opted out. Never message this person." align="left"><Tag tone="danger">Never contact</Tag></Tip>}
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** Links to whichever profiles the student has. */
/** Their accounts, one click from the list: TikTok and/or Instagram (their main one first), opening in a new
 *  tab. Sits above the row's button, so a click on it opens the account rather than picking the row. */
function AccountLinks({ p }: { p: Prospect }) {
  const tiktok = p.tiktok_username ? { label: "TikTok", handle: p.tiktok_username, url: `https://www.tiktok.com/@${p.tiktok_username}` } : null;
  const instagram = p.ig_username ? { label: "Instagram", handle: p.ig_username, url: `https://instagram.com/${p.ig_username}` } : null;
  const links = (handleOf(p).tiktok ? [tiktok, instagram] : [instagram, tiktok]).filter((l) => l !== null);
  return (
    <>
      {links.map((l) => (
        <a key={l.label} href={l.url} target="_blank" rel="noreferrer" title={`Open @${l.handle} on ${l.label}`} aria-label={`Open @${l.handle} on ${l.label}`} className="relative z-[1] shrink-0 inline-flex items-center gap-0.5 font-medium text-secondary hover:text-ink hover:underline underline-offset-2">
          {l.label}
          <Icon name="external" className="w-3 h-3" />
        </a>
      ))}
    </>
  );
}

function ProfileLinks({ p }: { p: Prospect }) {
  const link = "text-[12px] text-secondary hover:text-ink inline-flex items-center gap-1";
  return (
    <span className="inline-flex items-center gap-3">
      {p.ig_username && <a href={`https://instagram.com/${p.ig_username}`} target="_blank" rel="noreferrer" className={link}>Instagram <Icon name="external" className="w-3.5 h-3.5" /></a>}
      {p.tiktok_username && <a href={`https://www.tiktok.com/@${p.tiktok_username}`} target="_blank" rel="noreferrer" className={link}>TikTok <Icon name="external" className="w-3.5 h-3.5" /></a>}
    </span>
  );
}

// A handle, @handle or a profile link, for either platform.
const toHandle = (value: string, host: "instagram" | "tiktok") =>
  value
    .trim()
    .replace(host === "instagram" ? /^(https?:\/\/)?(www\.)?instagram\.com\//i : /^(https?:\/\/)?(www\.)?tiktok\.com\/@?/i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "")
    .toLowerCase();
const isHandle = (h: string) => /^[a-z0-9._]{1,30}$/.test(h);

/** A student found by hand, on Instagram, TikTok or both. They join the list qualified, so Write openers drafts their first message. */
function AddStudent({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [ig, setIg] = useState("");
  const [tt, setTt] = useState("");
  const [why, setWhy] = useState("");
  const igHandle = toHandle(ig, "instagram");
  const ttHandle = toHandle(tt, "tiktok");
  const igOk = !ig.trim() || isHandle(igHandle);
  const ttOk = !tt.trim() || isHandle(ttHandle);
  const ready = (!!igHandle || !!ttHandle) && igOk && ttOk;
  const shown = igHandle || ttHandle;

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const { error } = await supabase.from("prospects").insert({
        platform: igHandle ? "instagram" : "tiktok",
        ig_username: igHandle || null,
        tiktok_username: ttHandle || null,
        fit: "good",
        fit_reason: why.trim() || "Added by the team.",
        stage: "qualified",
        source: "manual",
      });
      if (error) throw new Error(error.code === "23505" ? `@${shown} is already in the list. Search for them above.` : error.message);
      return shown;
    },
    onSuccess: (name) => {
      toast.success(`Added @${name}. Press Write openers to draft their first message.`);
      void queryClient.invalidateQueries({ queryKey: ["prospects"] });
      setIg("");
      setTt("");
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
          <input className="input" placeholder="Instagram handle or link" autoComplete="off" autoCapitalize="none" spellCheck={false} value={ig} onChange={(e) => setIg(e.target.value)} />
          <input className="input" placeholder="TikTok handle or link" autoComplete="off" autoCapitalize="none" spellCheck={false} value={tt} onChange={(e) => setTt(e.target.value)} />
        </div>
        <input className="input" placeholder="Why them (optional): runs the travel society, say" value={why} onChange={(e) => setWhy(e.target.value)} />
        <div className="text-[12px] text-muted">Either one, or both. Only students in this list are ever messaged, and every message is approved in the Queue first.</div>
        <div className="flex items-center gap-2 flex-wrap">
          <Btn type="submit" variant="primary" disabled={!ready || add.isPending}>Add</Btn>
          <Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn>
          {(!igOk || !ttOk) && <span className="text-[12px] text-danger">{!igOk ? "That doesn't look like an Instagram handle." : "That doesn't look like a TikTok handle."}</span>}
        </div>
      </form>
    </Panel>
  );
}
