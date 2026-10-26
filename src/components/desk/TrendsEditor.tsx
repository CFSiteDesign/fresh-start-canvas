import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Btn, Labelled, Panel, PanelHeader, Tag, toast } from "@/components/desk/kit";
import { useLatestTrends } from "@/components/portal/Trends";
import { callConcierge } from "@/lib/concierge";
import { db } from "@/lib/db";
import { LIBRARY } from "@/lib/library";
import { longDate } from "@/lib/student/shared";
import { MAX_TRENDS, TREND_FORMATS, TREND_FRESH_DAYS, cleanTrends, currentTrends, type Trend } from "@/lib/trends";

const BLANK: Trend = { title: "", format: "TikTok", what: "", how: "" };

/** This week's trends for ambassadors: the Concierge drafts them from the web, the team checks and publishes. */
export function TrendsEditor() {
  const queryClient = useQueryClient();
  const q = useLatestTrends();
  const live = currentTrends(q.data ?? null);
  const [draft, setDraft] = useState<Trend[] | null>(null);

  const ask = useMutation({
    mutationFn: () => callConcierge<{ trends: Trend[] }>({ action: "draft_trends" }),
    onSuccess: (r) => setDraft(r.trends),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't draft them. Try again."),
  });
  const publish = useMutation({
    mutationFn: async (items: Trend[]) => {
      const { error } = await db.from("content_trends").insert({ items });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["content-trends"] });
      toast.success("Published. Ambassadors see it on Content ideas, and the Concierge uses it.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't publish. Try again."),
  });

  const set = (i: number, patch: Partial<Trend>) =>
    setDraft((d) => (d ? d.map((x, n) => (n === i ? { ...x, ...patch } : x)) : d));
  const ready = draft ? cleanTrends(draft) : [];

  return (
    <Panel>
      <PanelHeader
        title={draft ? "Draft: check it, then publish" : live.fresh ? "Published" : "Nothing published this week"}
        tip={`Ambassadors see the latest list on Content ideas, under Trending now, for ${TREND_FRESH_DAYS} days. After that, or before the first one, they see formats that always work.`}
        right={
          !draft && live.fresh && live.published_at ? (
            <Tag tone="success">{longDate(new Date(live.published_at))}</Tag>
          ) : undefined
        }
      />
      <div className="p-4 space-y-4">
        {!draft ? (
          <>
            <ul className="space-y-1.5 text-[13.5px] text-ink">
              {live.items.map((t) => (
                <li key={t.title}>
                  <span className="font-semibold">{t.title}</span>
                  <span className="text-muted"> · {t.format}</span>
                  <span className="text-secondary"> · {t.how}</span>
                </li>
              ))}
            </ul>
            {!live.fresh && (
              <p className="text-[12.5px] text-muted">
                That&apos;s the always-works list ambassadors see until you publish one.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Btn variant="primary" onClick={() => ask.mutate()} disabled={ask.isPending}>
                {ask.isPending ? "Searching TikTok and Instagram… about a minute" : "Draft this week's with AI"}
              </Btn>
              <Btn onClick={() => setDraft(live.fresh ? live.items : [{ ...BLANK }])} disabled={ask.isPending}>
                {live.fresh ? "Edit this list" : "Write one myself"}
              </Btn>
            </div>
            <p className="text-[12.5px] text-muted">
              Once a week, or every other week. The draft searches what&apos;s trending now and turns each one
              into a Mad Monkey post; nothing goes to ambassadors until you publish.
            </p>
          </>
        ) : (
          <>
            {draft.map((t, i) => (
              <div key={i} className="rounded-xl sq border border-line p-3 space-y-3">
                <div className="grid grid-cols-1 min-[700px]:grid-cols-[1fr_160px] gap-3">
                  <Labelled label="Trend">
                    <input className="input" value={t.title} onChange={(e) => set(i, { title: e.target.value })} />
                  </Labelled>
                  <Labelled label="Where">
                    <select className="input" value={t.format} onChange={(e) => set(i, { format: e.target.value as Trend["format"] })}>
                      {TREND_FORMATS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </Labelled>
                </div>
                <Labelled label="What it is">
                  <textarea className="input text-[13.5px]" rows={2} value={t.what} onChange={(e) => set(i, { what: e.target.value })} />
                </Labelled>
                <Labelled label="How to do it for Mad Monkey">
                  <textarea className="input text-[13.5px]" rows={2} value={t.how} onChange={(e) => set(i, { how: e.target.value })} />
                </Labelled>
                <div className="grid grid-cols-1 min-[700px]:grid-cols-3 gap-3">
                  <Labelled label="Sound (optional)">
                    <input className="input" value={t.sound ?? ""} onChange={(e) => set(i, { sound: e.target.value })} />
                  </Labelled>
                  <Labelled label="Words on screen (optional)">
                    <input className="input" value={t.hook ?? ""} onChange={(e) => set(i, { hook: e.target.value })} />
                  </Labelled>
                  <Labelled label="Video (optional)">
                    <select className="input" value={t.clip ?? ""} onChange={(e) => set(i, { clip: e.target.value })}>
                      <option value="">None</option>
                      {LIBRARY.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title}
                        </option>
                      ))}
                    </select>
                  </Labelled>
                </div>
                <Btn size="sm" variant="ghost" onClick={() => setDraft((d) => (d ? d.filter((_, n) => n !== i) : d))}>
                  Remove
                </Btn>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {draft.length < MAX_TRENDS && (
                <Btn size="sm" onClick={() => setDraft((d) => [...(d ?? []), { ...BLANK }])}>
                  Add one
                </Btn>
              )}
              <Btn variant="primary" onClick={() => publish.mutate(ready)} disabled={!ready.length || publish.isPending}>
                {publish.isPending ? "Publishing…" : `Publish ${ready.length} to ambassadors`}
              </Btn>
              <Btn variant="ghost" onClick={() => setDraft(null)}>
                Cancel
              </Btn>
            </div>
            <p className="text-[12.5px] text-muted">
              Each needs a name and how to do it. Check anything the draft says about a sound or a format before
              publishing: it&apos;s from the web.
            </p>
          </>
        )}
      </div>
    </Panel>
  );
}
