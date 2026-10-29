import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Btn, Labelled, Panel, PanelHeader, Tag, toast } from "@/components/desk/kit";
import { ALL_TEMPLATES } from "@/components/portal/StoryStudio";
import { db } from "@/lib/db";
import { LIBRARY } from "@/lib/library";
import { livePushes, type Push, type PushKind } from "@/lib/pushes";
import { shortDate } from "@/lib/student/shared";

const DESTINATIONS = ["Cambodia", "Indonesia", "Vietnam", "Laos", "Thailand", "Philippines"];
const day = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (n: number) => day(new Date(Date.now() + n * 86_400_000));
const labelOf = (kind: PushKind, item: string) =>
  kind === "video" ? (LIBRARY.find((i) => i.id === item)?.title ?? item) : (ALL_TEMPLATES.find((t) => t.id === item)?.label ?? item);

/** What ambassadors should post: the Marketing tab's carousel, filled in per ambassador with their uni, link and trip. */
export function PushesEditor() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ["marketing-pushes"],
    queryFn: async () => {
      const { data, error } = await db.from("marketing_pushes").select("*").order("starts_on", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Push[];
    },
  });
  const [kind, setKind] = useState<PushKind>("video");
  const [item, setItem] = useState(LIBRARY[0]!.id);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [destination, setDestination] = useState("");
  const [starts, setStarts] = useState(day(new Date()));
  const [ends, setEnds] = useState(plusDays(7));

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("marketing_pushes").insert({
        kind,
        item,
        title: title.trim() || labelOf(kind, item),
        note: note.trim(),
        destination: destination || null,
        starts_on: starts,
        ends_on: ends || null,
        sort: (q.data?.length ?? 0) + 1,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setTitle("");
      setNote("");
      void queryClient.invalidateQueries({ queryKey: ["marketing-pushes"] });
      toast.success("Added. Ambassadors see it at the top of Marketing, made for their uni.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't add it."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("marketing_pushes").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["marketing-pushes"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't remove it."),
  });

  const rows = q.data ?? [];
  const live = new Set(livePushes(rows, null).map((p) => p.id).concat(...DESTINATIONS.map((d) => livePushes(rows, d).map((p) => p.id))));

  return (
    <Panel>
      <PanelHeader
        title={rows.some((r) => live.has(r.id)) ? "Running now" : "Nothing running: ambassadors see this week's picks"}
        tip="Each ambassador sees these at the top of their Marketing tab, filled in with their own uni, link and trip. Videos come from the Video library; stories from the Story Studio."
      />
      <div className="p-4 space-y-5">
        {q.error ? (
          <p className="text-[13px] text-muted">The pushes table isn't on the database yet. It arrives with the next publish.</p>
        ) : rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((p) => (
              <li key={p.id} className="py-2.5 flex items-center gap-3 flex-wrap">
                <Tag tone={live.has(p.id) ? "success" : "muted"} dot={false}>
                  {live.has(p.id) ? "Live" : p.ends_on && p.ends_on < day(new Date()) ? "Ended" : "Coming"}
                </Tag>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-ink">{p.title}</div>
                  <div className="text-[12px] text-muted">
                    {p.kind === "video" ? "Video" : "Story"}: {labelOf(p.kind, p.item)} · {p.destination ?? "everyone"} ·{" "}
                    {shortDate(new Date(`${p.starts_on}T12:00:00Z`))}
                    {p.ends_on ? ` to ${shortDate(new Date(`${p.ends_on}T12:00:00Z`))}` : " onwards"}
                  </div>
                </div>
                <Btn size="sm" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(p.id)}>
                  Remove
                </Btn>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-muted">
            Nothing pushed yet. Until you add something, ambassadors see this week&apos;s edit, a clip from their trip&apos;s
            country, a giveaway story and their spots left.
          </p>
        )}

        <div className="rounded-xl sq border border-line p-3 space-y-3">
          <div className="text-[13px] font-semibold text-ink">Push something</div>
          <div className="grid grid-cols-1 min-[700px]:grid-cols-[140px_1fr] gap-3">
            <Labelled label="What">
              <select
                className="input"
                value={kind}
                onChange={(e) => {
                  const k = e.target.value as PushKind;
                  setKind(k);
                  setItem(k === "video" ? LIBRARY[0]!.id : ALL_TEMPLATES[0]!.id);
                }}
              >
                <option value="video">A video</option>
                <option value="design">A story design</option>
              </select>
            </Labelled>
            <Labelled label={kind === "video" ? "Which video" : "Which design"}>
              <select className="input" value={item} onChange={(e) => setItem(e.target.value)}>
                {kind === "video"
                  ? LIBRARY.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title} ({v.kind}, {v.seconds}s)
                      </option>
                    ))
                  : ALL_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.group}: {t.label}
                      </option>
                    ))}
              </select>
            </Labelled>
          </div>
          <Labelled label="Title on the slide" hint="Optional. Blank uses the design or video's name.">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={labelOf(kind, item)} />
          </Labelled>
          <Labelled label="Why (shown to ambassadors)" hint="Optional. For example: 'Draw closes Monday, post this tonight'.">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </Labelled>
          <div className="grid grid-cols-1 min-[700px]:grid-cols-3 gap-3">
            <Labelled label="Who">
              <select className="input" value={destination} onChange={(e) => setDestination(e.target.value)}>
                <option value="">Everyone</option>
                {DESTINATIONS.map((d) => (
                  <option key={d} value={d}>
                    Trips to {d}
                  </option>
                ))}
              </select>
            </Labelled>
            <Labelled label="From">
              <input className="input" type="date" value={starts} onChange={(e) => setStarts(e.target.value)} />
            </Labelled>
            <Labelled label="Until" hint="Blank keeps it running.">
              <input className="input" type="date" value={ends} onChange={(e) => setEnds(e.target.value)} />
            </Labelled>
          </div>
          <Btn variant="primary" onClick={() => add.mutate()} disabled={add.isPending || !!q.error}>
            {add.isPending ? "Adding…" : "Push it to ambassadors"}
          </Btn>
        </div>
      </div>
    </Panel>
  );
}
