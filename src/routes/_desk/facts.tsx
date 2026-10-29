import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Btn, Headline, Labelled, Panel, PanelHeader, Pending, Section, Skeleton, SkeletonFields, SkeletonLines, SkeletonText, Tag, Tip, Toggle, toast } from "@/components/desk/kit";
import { PushesEditor } from "@/components/desk/PushesEditor";
import { TrendsEditor } from "@/components/desk/TrendsEditor";
import { callConcierge, fmtDate, type TripView } from "@/lib/concierge";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/facts")({
  component: Facts,
});

type TripFact = {
  slug: string;
  label: string;
  route_note: string | null;
  highlights: string | null;
  best_for: string | null;
  aliases: string | null;
  tease_only: boolean;
  tease_note: string | null;
  notes: string | null;
  sort: number;
  active: boolean;
  updated_at: string;
};
type Fact = { key: string; label: string; body: string; sort: number; updated_at: string };

function Facts() {
  const queryClient = useQueryClient();
  useLiveTables(["concierge_trips", "concierge_facts"], [["facts"]]);

  const factsQ = useQuery({
    queryKey: ["facts"],
    queryFn: async () => {
      const [{ data: trips, error: e1 }, { data: facts, error: e2 }, { data: history }, { data: settings }] = await Promise.all([
        db.from("concierge_trips").select("*").order("sort"),
        db.from("concierge_facts").select("*").order("sort"),
        db.from("concierge_fact_history").select("kind, key, changed_at").order("changed_at", { ascending: false }).limit(12),
        db.from("settings").select("key, value").in("key", ["booking_aa_ref", "allow_live_dates", "transcript_retention_days"]),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;
      return {
        trips: trips as TripFact[],
        facts: facts as Fact[],
        history: (history ?? []) as { kind: string; key: string; changed_at: string }[],
        settings: Object.fromEntries((settings ?? []).map((r) => [r.key, r.value])) as Record<string, unknown>,
      };
    },
  });
  const data = factsQ.data;

  const liveQ = useQuery({
    queryKey: ["concierge-trips"],
    queryFn: () => callConcierge<{ trips: TripView[] }>({ action: "trips" }),
    staleTime: 5 * 60 * 1000,
  });
  const live = liveQ.data;
  // The trips wait for the site as well, so none says "Not on the site" before the site has answered.
  // If the site can't be reached, they show without live details and say so.
  const siteDown = !live && liveQ.isError;
  const liveBySlug = new Map((live?.trips ?? []).map((t) => [t.slug, t]));
  const liveOnly = (live?.trips ?? []).filter((t) => !data?.trips.some((f) => f.slug === t.slug));

  const headline = <Headline title="Facts" sub="What the Concierge is allowed to say. Prices, routes and departure dates are never typed here: they come live from the Mad Monkey site, and where the two disagree the site wins." />;
  // Nothing on this page works without the facts, so a failed load is one retry, not a page of skeletons.
  if (!data && factsQ.isError) {
    return (
      <div className="space-y-10">
        {headline}
        <Pending query={factsQ} boxed>{null}</Pending>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {headline}

      <Section title="This week's trends" sub="What ambassadors see on Content ideas under Trending now, and what the Concierge says is trending. Draft it with AI, check it, publish.">
        <TrendsEditor />
      </Section>

      <Section title="What ambassadors should post" sub="The carousel at the top of every ambassador's Marketing tab. Pick a video or a story design: each ambassador sees it made for their uni, link and trip.">
        <PushesEditor />
      </Section>

      <Section title="Trips" sub="The words around each trip. Tease-only means the Concierge never quotes a price or date for it, offers a stay instead and hands to Ewan.">
        {!data || (!live && !siteDown) ? (
          <Pending query={factsQ} boxed><TripSkeleton /></Pending>
        ) : (
          <div className="space-y-4">
            {data.trips.map((t) => <TripEditor key={t.slug} trip={t} live={liveBySlug.get(t.slug)} siteDown={siteDown} onSaved={() => queryClient.invalidateQueries({ queryKey: ["facts"] })} />)}
            {liveOnly.map((t) => (
              <Panel key={t.slug}>
                <PanelHeader title={t.label} right={<Tag tone="gold" tip="Live on the site. Concierge only says what it shows.">No facts yet</Tag>} />
                <div className="p-4 text-[13px] text-secondary">{t.route.join(" → ")} · {t.from_price != null ? `from $${t.from_price}` : "no departures open"}</div>
              </Panel>
            ))}
          </div>
        )}
      </Section>

      <Section title="Everything else" sub="Inclusions, policies, the Squad Leader deal, hostels, common questions and what ambassadors must never show students. Add a section for anything else it should know: it reads every one on its next message." right={data && <AddFact sort={Math.max(0, ...data.facts.map((f) => f.sort)) + 10} onSaved={() => queryClient.invalidateQueries({ queryKey: ["facts"] })} />}>
        {!data ? (
          <Pending query={factsQ} boxed><div className="space-y-4">{[132, 92].map((h, i) => <Panel key={i}><div className="flex items-center justify-between gap-4 border-b border-line px-4 h-11"><Skeleton className="h-3 w-36" /><Skeleton className="h-3 w-20" /></div><div className="p-4"><Skeleton className="w-full rounded-md" style={{ height: h }} /></div></Panel>)}</div></Pending>
        ) : (
          <div className="space-y-4">{data.facts.map((f) => <FactEditor key={f.key} fact={f} onSaved={() => queryClient.invalidateQueries({ queryKey: ["facts"] })} />)}</div>
        )}
      </Section>

      {!data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <Section title="Links and data" sub="How booking links are built and how long chats are kept.">
            <Panel><SkeletonFields n={3} /></Panel>
          </Section>
          <Section title="Recent changes" sub="Every edit is kept with who made it and when.">
            <Panel><SkeletonLines rows={4} /></Panel>
          </Section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <Section title="Links and data" sub="How booking links are built and how long chats are kept.">
            <SettingsBox values={data.settings} onSaved={() => queryClient.invalidateQueries({ queryKey: ["facts"] })} />
          </Section>
          <Section title="Recent changes" sub="Every edit is kept with who made it and when.">
            <Panel>
              {data.history.length ? (
                <div>
                  {data.history.map((h, i) => (
                    <div key={i} className="row">
                      <Tag tone={h.kind === "trip" ? "violet" : "neutral"} dot={false}>{h.kind}</Tag>
                      <span className="flex-1 text-[13px] text-ink">{h.key}</span>
                      <span className="text-[12px] text-muted">{timeAgo(h.changed_at)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-[13px] text-muted">No edits yet.</div>
              )}
            </Panel>
          </Section>
        </div>
      )}
    </div>
  );
}

function TripEditor({ trip, live, siteDown, onSaved }: { trip: TripFact; live: TripView | undefined; siteDown: boolean; onSaved: () => void }) {
  const [t, setT] = useState(trip);
  useEffect(() => setT(trip), [trip]);
  const dirty = JSON.stringify(t) !== JSON.stringify(trip);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("concierge_trips").update({
        label: t.label, route_note: t.route_note || null, highlights: t.highlights || null, best_for: t.best_for || null,
        aliases: t.aliases || null, tease_only: t.tease_only, tease_note: t.tease_note || null, notes: t.notes || null, updated_at: new Date().toISOString(),
      }).eq("slug", t.slug);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(`${t.label} saved.`); onSaved(); },
    onError: (e) => toast.error(e.message),
  });

  const next = live?.departures?.[0];
  const set = (k: keyof TripFact) => (e: { target: { value: string } }) => setT({ ...t, [k]: e.target.value });

  return (
    <Panel>
      <PanelHeader
        title={t.label}
        right={
          <>
            {live && !live.tease_only && <Tag tone={live.from_price != null ? "success" : "gold"} tip="What the site shows right now.">{live.from_price != null ? `Live · from $${live.from_price}` : "Live · no departures open"}</Tag>}
            {!live && !siteDown && <Tag tone="muted" tip="Not on the ALL IN site. The Concierge can only tease it.">Not on the site</Tag>}
            {siteDown && <Tag tone="gold" tip="The ALL IN site didn't answer just now. Live prices and dates show here when it does.">Site not reachable</Tag>}
            <Tip text="On: tease it, no prices or dates, hand to Ewan." align="right">
              <span className="flex items-center gap-2 text-[12.5px] text-secondary">Tease-only <Toggle checked={t.tease_only} onChange={(v) => setT({ ...t, tease_only: v })} label="Tease-only" /></span>
            </Tip>
          </>
        }
      />
      <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="lg:col-span-2 text-[12.5px] text-secondary">
          {live?.route?.length ? <>Route on the site: {live.route.join(" → ")}{live.days ? ` · ${live.days} days` : ""}</> : siteDown ? "Live route and dates unavailable while the site isn't answering." : t.route_note ? <>Route (facts only): {t.route_note}</> : "No route yet."}
          {next && !t.tease_only && <> · next departure with space {fmtDate(next.date)} at ${next.price}</>}
          {live?.bookable_departures != null && !t.tease_only && <> · {live.bookable_departures} bookable</>}
        </div>
        <Labelled label="Name the Concierge uses"><input className="input" value={t.label} onChange={set("label")} /></Labelled>
        {!live && !siteDown && <Labelled label="Route (only for trips not on the site)"><input className="input" value={t.route_note ?? ""} onChange={set("route_note")} /></Labelled>}
        <Labelled label="Highlights" hint="Only things on the site's route."><textarea className="input text-[13.5px]" rows={2} value={t.highlights ?? ""} onChange={set("highlights")} /></Labelled>
        <Labelled label="Best for"><textarea className="input text-[13.5px]" rows={2} value={t.best_for ?? ""} onChange={set("best_for")} /></Labelled>
        <Labelled label="What people call it"><textarea className="input text-[13.5px]" rows={2} value={t.aliases ?? ""} onChange={set("aliases")} /></Labelled>
        {t.tease_only ? (
          <Labelled label="What to say instead"><textarea className="input text-[13.5px]" rows={2} value={t.tease_note ?? ""} onChange={set("tease_note")} /></Labelled>
        ) : (
          <Labelled label="Notes"><textarea className="input text-[13.5px]" rows={2} value={t.notes ?? ""} onChange={set("notes")} /></Labelled>
        )}
      </div>
      <div className="border-t border-line px-4 py-3 flex items-center gap-3">
        <Btn variant="primary" size="sm" onClick={() => save.mutate()} disabled={!dirty || save.isPending}>Save</Btn>
        {dirty && <Btn variant="ghost" size="sm" onClick={() => setT(trip)}>Undo</Btn>}
        <span className="text-[12px] text-muted ml-auto">Edited {timeAgo(trip.updated_at)}</span>
      </div>
    </Panel>
  );
}

// Sections added from this page. The original ones can be edited but not deleted: the Concierge's rules refer to them.
const ADDED = "added_";

/** A new section of facts: a heading and what the Concierge may say about it. */
function AddFact({ sort, onSaved }: { sort: number; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [body, setBody] = useState("");
  const add = useMutation({
    mutationFn: async () => {
      const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "fact";
      const { error } = await db.from("concierge_facts").insert({ key: `${ADDED}${slug}_${Date.now().toString(36)}`, label: label.trim(), body: body.trim(), sort });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(`${label.trim()} added. The Concierge uses it from the next message.`); setLabel(""); setBody(""); setOpen(false); onSaved(); },
    onError: (e) => toast.error(e.message),
  });
  if (!open) return <Btn variant="primary" size="sm" onClick={() => setOpen(true)}>Add a fact</Btn>;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/30 p-4" onClick={() => setOpen(false)}>
      <div className="w-full max-w-[620px]" onClick={(e) => e.stopPropagation()}>
        <Panel>
          <PanelHeader title="Add a fact" tip="Only write what's confirmed. The Concierge treats every word here as true." />
          <div className="p-4 space-y-4">
            <Labelled label="Heading" hint="What it's about, like Visas, Packing list or Mad Monkey Hanoi."><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Visas" autoFocus /></Labelled>
            <Labelled label="What the Concierge can say" hint="Plain sentences or bullet points. Leave prices and departure dates out: those come live from the site."><textarea className="input text-[13.5px]" rows={8} value={body} onChange={(e) => setBody(e.target.value)} /></Labelled>
          </div>
          <div className="border-t border-line px-4 py-3 flex gap-2">
            <Btn variant="primary" size="sm" onClick={() => add.mutate()} disabled={add.isPending || !label.trim() || !body.trim()}>Add it</Btn>
            <Btn variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Btn>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function FactEditor({ fact, onSaved }: { fact: Fact; onSaved: () => void }) {
  const [body, setBody] = useState(fact.body);
  const [label, setLabel] = useState(fact.label);
  useEffect(() => setBody(fact.body), [fact.body]);
  useEffect(() => setLabel(fact.label), [fact.label]);
  const added = fact.key.startsWith(ADDED);
  const changed = body !== fact.body || label.trim() !== fact.label;
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("concierge_facts").delete().eq("key", fact.key);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(`${fact.label} removed.`); onSaved(); },
    onError: (e) => toast.error(e.message),
  });
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("concierge_facts").update({ body, label: label.trim() || fact.label, updated_at: new Date().toISOString() }).eq("key", fact.key);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(`${label.trim() || fact.label} saved.`); onSaved(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Panel>
      <PanelHeader
        title={fact.label}
        right={
          <span className="flex items-center gap-3">
            <span className="text-[12px] text-muted">Edited {timeAgo(fact.updated_at)}</span>
            {added && <button type="button" className="text-[12px] text-danger hover:underline" disabled={remove.isPending} onClick={() => window.confirm(`Remove "${fact.label}"? The Concierge stops using it straight away.`) && remove.mutate()}>Remove</button>}
          </span>
        }
      />
      <div className="p-4 space-y-3">
        <Labelled label="Title"><input className="input text-[13.5px]" value={label} onChange={(e) => setLabel(e.target.value)} /></Labelled>
        <textarea className="input text-[13.5px]" rows={Math.min(14, Math.max(3, body.split("\n").length + 1))} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      {changed && (
        <div className="border-t border-line px-4 py-3 flex gap-2">
          <Btn variant="primary" size="sm" onClick={() => save.mutate()} disabled={save.isPending}>Save</Btn>
          <Btn variant="ghost" size="sm" onClick={() => { setBody(fact.body); setLabel(fact.label); }}>Undo</Btn>
        </div>
      )}
    </Panel>
  );
}

function SettingsBox({ values, onSaved }: { values: Record<string, unknown>; onSaved: () => void }) {
  const [aa, setAa] = useState(String(values["booking_aa_ref"] ?? ""));
  const [liveDates, setLiveDates] = useState(values["allow_live_dates"] !== false);
  const [days, setDays] = useState(Number(values["transcript_retention_days"] ?? 365));
  const save = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();
      const { error } = await db.from("settings").upsert([
        { key: "booking_aa_ref", value: aa.trim(), updated_at: now },
        { key: "allow_live_dates", value: liveDates, updated_at: now },
        { key: "transcript_retention_days", value: days, updated_at: now },
      ]);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Saved."); onSaved(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Panel>
      <div className="p-5 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[13.5px] text-ink">Name live departure dates</div>
            <div className="text-[12px] text-muted">On: the Concierge may name a date the site shows as bookable. Off: it asks for their window and leaves dates to Ewan, as in v4.2.</div>
          </div>
          <Toggle checked={liveDates} onChange={setLiveDates} label="Name live departure dates" />
        </div>
        <Labelled label="Ewan's advisor ref on every link" hint="Optional. Letters, numbers, dashes. Adds aa= so bookings route through Ewan.">
          <input className="input font-mono w-56" value={aa} onChange={(e) => setAa(e.target.value)} />
        </Labelled>
        <Labelled label="Keep chats for (days)" hint="Chats with students' messages are deleted after this. Leads stay until someone deletes them.">
          <input type="number" min={30} className="input w-28 font-mono" value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </Labelled>
      </div>
      <div className="border-t border-line px-5 py-3"><Btn variant="primary" size="sm" onClick={() => save.mutate()} disabled={save.isPending}>Save</Btn></div>
    </Panel>
  );
}

/** Trip editors in skeleton: the header with its tags and switch, the route line, the fields, the save bar. */
function TripSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      {[0, 1].map((i) => (
        <Panel key={i}>
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 h-11">
            <Skeleton className={i ? "h-3 w-28" : "h-3 w-36"} />
            <div className="flex items-center gap-2"><Skeleton className="h-[22px] w-32 rounded-full" /><Skeleton className="h-[26px] w-[44px] rounded-full" /></div>
          </div>
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SkeletonText width="min(30rem, 80%)" className="lg:col-span-2 text-[12.5px]" />
            {[36, 64, 64, 64].map((h, j) => (
              <div key={j}><SkeletonText width={j % 2 ? "5rem" : "8rem"} className="text-[12px]" /><Skeleton className="mt-1 w-full rounded-md" style={{ height: h }} /></div>
            ))}
          </div>
          <div className="border-t border-line px-4 py-3 flex items-center gap-3"><Skeleton className="h-7 w-14 rounded-md" /><Skeleton className="ml-auto h-3 w-24" /></div>
        </Panel>
      ))}
    </div>
  );
}
