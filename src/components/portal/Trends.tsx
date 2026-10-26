import { useQuery } from "@tanstack/react-query";

import { CopyBtn } from "@/components/concierge/Reply";
import { Panel, PanelHeader, Tag } from "@/components/desk/kit";
import { db } from "@/lib/db";
import { LIBRARY } from "@/lib/library";
import { longDate } from "@/lib/student/shared";
import { currentTrends } from "@/lib/trends";

/** The latest list the team published, or null. Until the table's on the database, null too. */
export function useLatestTrends() {
  return useQuery({
    queryKey: ["content-trends"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await db
        .from("content_trends")
        .select("items, published_at")
        .order("published_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return error ? null : ((data ?? null) as { items: unknown; published_at: string } | null);
    },
  });
}

/** "Trending now": this week's trends as the team published them, each made into a Mad Monkey post. */
export function TrendsPanel() {
  const q = useLatestTrends();
  const t = currentTrends(q.data ?? null);
  return (
    <Panel tour="ideas-trends">
      <PanelHeader
        title={t.fresh ? "Trending now" : "Formats that always work"}
        tip={
          t.fresh
            ? "What's big on TikTok and Instagram right now, checked by Ewan, with how to do each one for Mad Monkey."
            : "This week's trends aren't up yet. These work any week."
        }
        right={
          t.fresh && t.published_at ? (
            <Tag tone="success">{`Updated ${longDate(new Date(t.published_at))}`}</Tag>
          ) : undefined
        }
      />
      <div className="p-4 grid grid-cols-1 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3 gap-3">
        {t.items.map((x) => {
          const clip = x.clip ? LIBRARY.find((i) => i.id === x.clip) : undefined;
          return (
            <div key={x.title} className="rounded-xl sq bg-surface-2 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="text-[14px] font-semibold text-ink">{x.title}</div>
                <Tag tone="muted" dot={false}>
                  {x.format}
                </Tag>
              </div>
              {x.what && <p className="text-[12.5px] leading-[1.5] text-muted">{x.what}</p>}
              <p className="text-[13.5px] leading-[1.55] text-ink">{x.how}</p>
              {x.sound && (
                <p className="text-[12.5px] text-secondary">
                  <span className="font-semibold text-ink">Sound:</span> {x.sound} (search it in the app)
                </p>
              )}
              {clip && (
                <p className="text-[12.5px] text-secondary">
                  <span className="font-semibold text-ink">Video:</span> {clip.title}, in the Marketing
                  tab&apos;s Video library
                </p>
              )}
              {x.hook && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5">
                  <span className="text-[13px] font-medium text-ink">{x.hook}</span>
                  <CopyBtn text={x.hook} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
