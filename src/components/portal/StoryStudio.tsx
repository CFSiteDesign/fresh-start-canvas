import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import {
  Btn,
  Labelled,
  Panel,
  PanelHeader,
  Segmented,
  Tag,
  cn,
  toast,
} from "@/components/desk/kit";
import { useTripPage } from "@/components/portal/data";
import { uniShort, useMyUni, useRegion } from "@/components/portal/useMyUni";
import { callConcierge, type TripView } from "@/lib/concierge";
import { db } from "@/lib/db";
import { GIVEAWAY_KINDS, GIVEAWAY_STORIES } from "@/lib/giveaway-stories";
import {
  ACCENTS,
  BRAND,
  PHOTOS,
  canvasToBlob,
  photoFor,
  posterThumb,
  renderPoster,
  type Accent,
  type Format,
  type Photo,
  type Poster,
} from "@/lib/story-art";
import { MM_INSTAGRAM } from "@/lib/good-times";
import { TEMPLATES, missing, type Opts, type StudioData, type Template } from "@/lib/story-templates";
import { studentApi } from "@/lib/student/api";
import {
  LAUNCH_WEEK,
  daysUntil,
  drawDate,
  drawMonth,
  endOfMonth,
  gbp,
  inLaunchWeek,
  itineraryFor,
  monthlyPrize,
  nextDraws,
  referralValue,
  creatorFor,
  doubleWeek,
  termDrawDate,
  termFor,
} from "@/lib/student/shared";

const HANDLE_KEY = "mm-handle";
const readHandle = () => {
  try {
    return localStorage.getItem(HANDLE_KEY) ?? "";
  } catch {
    return "";
  }
};

/** Everything the studio can make: the trip, ambassador and ALL IN designs, and the giveaway's forty-odd stories. */
export const ALL_TEMPLATES: Template[] = [...TEMPLATES, ...GIVEAWAY_STORIES];
export const templateFor = (id: string) => ALL_TEMPLATES.find((t) => t.id === id);
const byId = templateFor;
const GROUPS = ["Uni trip", "Giveaway", "Ambassador", "ALL IN"] as const;
export const shown = (t: Template, d: StudioData) => !t.show || t.show(d);

type Row = { title: string; items: Template[] };
/** The gallery's rows: by kind for the giveaway, by group for everything else. */
function rowsFor(set: "all" | "giveaway"): Row[] {
  const giveaway = ALL_TEMPLATES.filter((t) => t.group === "Giveaway");
  if (set === "giveaway")
    return GIVEAWAY_KINDS.map((k) => ({ title: k, items: giveaway.filter((t) => t.kind === k) })).filter(
      (r) => r.items.length,
    );
  return GROUPS.map((g) => ({ title: g, items: ALL_TEMPLATES.filter((t) => t.group === g) }));
}

const DESTINATIONS = ["Indonesia", "Vietnam", "Cambodia", "Thailand", "Laos"];
function guessDestination(label: string, slug: string) {
  return (
    DESTINATIONS.find(
      (d) =>
        label.toLowerCase().includes(d.toLowerCase()) ||
        slug.startsWith(d.toLowerCase().slice(0, 4)),
    ) ?? "Any"
  );
}

/** The photos a design starts with: its own picks, else one from the trip's destination. */
export function startingPhotos(t: Template, d: StudioData, pool: Photo[], avoidDrinks: boolean, allInSlug: string) {
  const allIn = d.allIn.find((x) => x.slug === allInSlug) ?? d.allIn[0];
  const dest = t.id === "allin" ? allIn?.destination : (d.trip?.destination ?? "Any");
  const has = (id: string | undefined) => !!id && pool.some((p) => p.id === id);
  const photo = has(t.photo) ? t.photo! : photoFor(dest, avoidDrinks).id;
  const photoB = has(t.photoB)
    ? t.photoB!
    : (pool.find((p) => p.id !== photo && p.dest !== photoFor(dest, avoidDrinks).dest)?.id ??
      pool[1]!.id);
  return { photo, photoB };
}

/** One design, built into a poster, or the reason it can't be. */
export function build(t: Template, d: StudioData, o: Opts, extra: { handle?: string; ad: boolean }) {
  try {
    const b = t.build(d, o);
    const poster: Poster = {
      accent: o.accent,
      format: o.format,
      blocks: b.blocks,
      ...(b.burst ? { burst: b.burst } : {}),
      footer: b.footer,
      ...(extra.handle ? { handle: extra.handle } : {}),
      ad: extra.ad,
    };
    return { poster, caption: b.caption, error: null as string | null };
  } catch (e) {
    return { poster: null, caption: "", error: e instanceof Error ? e.message : "Couldn't build this one." };
  }
}

/** The ambassador's live details, as every design reads them. */
export function useStudioData(demo?: boolean) {
  const { uni, advisorId } = useMyUni(demo);
  const { region } = useRegion(demo);
  const live = !!uni?.slug && !!uni.giveaway_live;

  const tripQ = useTripPage(uni, demo);
  const allInQ = useQuery({
    queryKey: ["concierge-trips"],
    queryFn: () => callConcierge<{ trips: TripView[] }>({ action: "trips" }),
    staleTime: 5 * 60 * 1000,
  });
  const advisorQ = useQuery({
    queryKey: ["studio-advisor", advisorId],
    enabled: !!advisorId,
    queryFn: async () => {
      const { data } = await db
        .from("advisors")
        .select("name, creator_code, code_status")
        .eq("id", advisorId!)
        .maybeSingle();
      return data as { name: string; creator_code: string | null; code_status: string } | null;
    },
  });
  // The same queries as the Giveaway tab, so they share one fetch.
  const statsQ = useQuery({
    queryKey: ["my-giveaway", uni?.id],
    enabled: live && !demo,
    queryFn: async () => {
      const { data, error } = await db.rpc("ambassador_giveaway", { uni: uni!.id });
      if (error) throw new Error(error.message);
      return data as { total: number };
    },
  });
  const standingsQ = useQuery({
    queryKey: ["uni-standings"],
    enabled: live,
    queryFn: () => studentApi.standings(),
    refetchInterval: 120_000,
  });

  const data: StudioData | null = useMemo(() => {
    if (uni === undefined) return null;
    const slug = uni?.slug ?? null;
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const tp = tripQ.data;
    const it = tp?.trip
      ? itineraryFor({ destination: tp.trip.destination, itinerary_key: tp.trip.itinerary_key })
      : null;
    const departs = tp?.trip ? new Date(`${tp.trip.departs}T00:00:00Z`) : null;
    const draws = nextDraws();
    const term = termFor();
    const month = drawMonth();
    const [dy = 2026, dm = 11] = month.split("-").map(Number);
    const [ly = 2026, lm = 11, ld = 7] = LAUNCH_WEEK.end.split("-").map(Number);
    const now = new Date();
    const nowMonth = Number(
      now.toLocaleDateString("en-GB", { month: "numeric", timeZone: "Europe/London" }),
    );
    // A creator (Amber) goes by their first name, and the designs are in their own voice.
    const creator = creatorFor(slug);
    return {
      region,
      uniName: uni?.name ?? "your uni",
      uniShort: creator ? creator.name : uni ? uniShort(uni) : "your uni",
      creator: !!creator,
      firstName: (advisorQ.data?.name ?? "").split(" ")[0] ?? "",
      creatorCode:
        advisorQ.data?.code_status === "live" ? (advisorQ.data.creator_code ?? null) : null,
      trip:
        tp?.trip && tp.spots && tp.weekly && departs
          ? {
              destination: tp.trip.destination,
              days: tp.trip.days,
              departs,
              route: tp.trip.route,
              price: gbp(tp.trip.price_pence),
              weekly: tp.weekly.label,
              weeklyHook: tp.weekly.hook,
              spotsLeft: tp.spots.remaining,
              spotsTotal: tp.spots.tiles,
              flights: tp.trip.flights_included,
              daysToGo: daysUntil(departs),
              itinerary: (it?.days ?? []).map((x) => ({
                day: x.day,
                place: x.place,
                line: x.line,
              })),
              url: `${origin}/trip/${tp.trip.slug}`,
            }
          : null,
      giveaway:
        uni?.slug && uni.giveaway_live
          ? {
              url: `${origin}/win/${uni.slug}`,
              monthDraw: draws.monthDate,
              termDraw: draws.termDate,
              termLabel: draws.termLabel,
              daysToMonthDraw: daysUntil(drawDate()),
              daysToTermDraw: daysUntil(termDrawDate(term.key)),
              hoursToMonthClose: Math.max(0, (endOfMonth(month).getTime() - now.getTime()) / 3_600_000),
              monthName: draws.monthName,
              drawYear: dy,
              drawMonthNum: dm,
              drawDay: new Date(Date.UTC(dy, dm, 0)).getUTCDate(),
              withMate: monthlyPrize().includes("mate"),
              perMate: referralValue(undefined, uni?.giveaway_opened_at),
              opened: uni?.giveaway_opened_at ?? null,
              // Their giveaway's own double week (its first week open); launch week has its own designs.
              doubleWeek: inLaunchWeek() ? null : doubleWeek(uni?.giveaway_opened_at),
              launchWeek: inLaunchWeek(),
              // Launch week ends at midnight after its last day; UK time is UTC in November.
              launchAhead: now.getTime() < Date.UTC(ly, lm - 1, ld + 1),
              newYear: now.getUTCFullYear() + (nowMonth === 12 ? 1 : 0),
              nowMonth,
              signups: statsQ.data?.total ?? null,
              standings: (standingsQ.data?.rows ?? []).map((r) => ({
                label: r.short,
                value: r.signups,
                me: r.slug === slug,
              })),
            }
          : null,
      allIn: (allInQ.data?.trips ?? [])
        .filter((t) => !t.tease_only && !t.private_sale_only && t.from_price != null)
        .map((t) => ({
          slug: t.slug,
          label: t.label.replace(/\s*\(.*\)$/, ""),
          route: t.route,
          days: t.days,
          from_price: t.from_price ?? null,
          destination: guessDestination(t.label, t.slug),
        })),
    };
  }, [uni, tripQ.data, allInQ.data, advisorQ.data, statsQ.data, standingsQ.data, region]);

  return { data, region };
}

/** Small previews of every design in the rows, drawn one after another once the live details are in. */
function useThumbs(rows: Row[], data: StudioData | null, avoidDrinks: boolean) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  // What each preview was drawn from: when the live details refresh, only the designs that changed redraw.
  const drawn = useRef(new Map<string, string>());
  const pool = useMemo(() => PHOTOS.filter((p) => !(avoidDrinks && p.drinks)), [avoidDrinks]);
  useEffect(() => {
    if (!data) return;
    let live = true;
    void (async () => {
      for (const t of rows.flatMap((r) => r.items)) {
        if (!live) return;
        if (missing(t, data) || !shown(t, data)) continue;
        const { photo, photoB } = startingPhotos(t, data, pool, avoidDrinks, "");
        const o: Opts = { photo, photoB, accent: t.accent, format: "story", qr: false, day: 1, allInSlug: "" };
        const { poster } = build(t, data, o, { ad: true });
        if (!poster) continue;
        const key = JSON.stringify(poster);
        if (drawn.current.get(t.id) === key) continue;
        try {
          const url = await posterThumb(poster, 216);
          if (!live) return;
          drawn.current.set(t.id, key);
          setThumbs((m) => ({ ...m, [t.id]: url }));
        } catch {
          // That one stays a blank card.
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [rows, data, pool, avoidDrinks]);
  return thumbs;
}

/** Makes branded stories and posts from Mad Monkey's own photos and the ambassador's live details. */
export function StoryStudio({
  demo,
  template,
  onTemplate,
  set = "all",
}: {
  demo?: boolean | undefined;
  template: string;
  onTemplate: (id: string) => void;
  /** "giveaway": just the giveaway stories, in rows by kind (the Giveaway tab). */
  set?: "all" | "giveaway";
}) {
  const { data, region } = useStudioData(demo);
  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState<Format>("story");
  const [accent, setAccent] = useState<Accent | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoB, setPhotoB] = useState<string | null>(null);
  const [day, setDay] = useState(1);
  const [allInSlug, setAllInSlug] = useState("");
  const [qr, setQr] = useState(false);
  const [ad, setAd] = useState(true);
  const [showDrinks, setShowDrinks] = useState(region === "UK");
  const [handle, setHandle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setHandle(readHandle()), []);
  useEffect(() => setShowDrinks(region === "UK"), [region]);
  useEffect(() => {
    try {
      localStorage.setItem(HANDLE_KEY, handle);
    } catch {
      // not saved this visit
    }
  }, [handle]);
  // A new design starts from its own photos and colour, so it looks like its preview.
  useEffect(() => {
    setPhoto(null);
    setPhotoB(null);
    setAccent(null);
  }, [template]);

  const rows = useMemo(() => rowsFor(set), [set]);
  const avoidDrinks = !showDrinks;
  const thumbs = useThumbs(rows, data, avoidDrinks);
  const pool = PHOTOS.filter((p) => !(avoidDrinks && p.drinks));
  const first = rows.flatMap((r) => r.items).find((x) => !data || (!missing(x, data) && shown(x, data)));
  const picked = byId(template);
  const t = picked && rows.some((r) => r.items.includes(picked)) ? picked : (first ?? ALL_TEMPLATES[0]!);
  const problem = data ? (missing(t, data) ?? (shown(t, data) ? null : "That one isn't right for today")) : null;
  const allInPick = data?.allIn.find((x) => x.slug === allInSlug) ?? data?.allIn[0];
  const start = data ? startingPhotos(t, data, pool, avoidDrinks, allInPick?.slug ?? "") : null;
  const photoId = photo && pool.some((p) => p.id === photo) ? photo : (start?.photo ?? pool[0]!.id);
  const photoBId = photoB && pool.some((p) => p.id === photoB) ? photoB : (start?.photoB ?? pool[1]!.id);
  const color = accent ?? t.accent;

  const built = useMemo(() => {
    if (!data || problem) return null;
    const o: Opts = {
      photo: photoId,
      photoB: photoBId,
      accent: color,
      format,
      qr,
      day,
      allInSlug: allInPick?.slug ?? "",
    };
    return build(t, data, o, { ...(handle.trim() ? { handle: handle.trim() } : {}), ad });
  }, [data, problem, t, photoId, photoBId, color, format, qr, day, allInPick?.slug, handle, ad]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !built?.poster) return;
    let live = true;
    setError(null);
    renderPoster(el, built.poster).catch(
      (e) => live && setError(e instanceof Error ? e.message : "Couldn't draw that."),
    );
    return () => {
      live = false;
    };
  }, [built]);

  function pick(id: string) {
    onTemplate(id);
    // On a phone the preview is below the gallery: bring it into view.
    if (typeof window !== "undefined" && window.innerWidth < 1000)
      setTimeout(() => preview.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  const fileName = `mad-monkey-${(data?.uniShort ?? "story").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${t.id}-${format}.png`;
  async function save() {
    if (!canvas.current) return;
    setBusy(true);
    try {
      const blob = await canvasToBlob(canvas.current);
      const file = new File([blob], fileName, { type: "image/png" });
      // On a phone the share sheet puts it straight into Instagram or TikTok; elsewhere it downloads.
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Mad Monkey" }).catch(() => undefined);
      } else {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      toast.error("Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const dayCount = data?.trip?.itinerary.length ?? 0;
  const count = data
    ? rows.flatMap((r) => r.items).filter((x) => !missing(x, data) && shown(x, data)).length
    : null;

  return (
    <div className="grid grid-cols-1 min-[1000px]:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
      <div className="space-y-4 min-w-0">
        <Panel tour="studio-templates">
          <PanelHeader
            title={count ? `Pick a design · ${count} ready` : "Pick a design"}
            tip="Each one fills itself in from your live trip, giveaway and code. Swipe each row for more."
          />
          <div className="p-3 space-y-4">
            {rows.map((r) => {
              const items = data ? r.items.filter((x) => shown(x, data)) : r.items;
              if (!items.length) return null;
              return (
                <div key={r.title}>
                  <div className="px-1 pb-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] uppercase tracking-wide text-muted">{r.title === "Uni trip" && data?.creator ? "Your trip" : r.title}</span>
                    <span className="text-[11.5px] text-muted tabular-nums">{items.length}</span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x">
                    {items.map((x) => {
                      const off = data ? missing(x, data) : null;
                      const on = x.id === t.id;
                      return (
                        <button
                          key={x.id}
                          type="button"
                          disabled={!!off}
                          title={off ?? x.desc}
                          onClick={() => pick(x.id)}
                          aria-pressed={on}
                          className={cn(
                            "snap-start shrink-0 w-[108px] text-left disabled:opacity-40",
                            on ? "" : "opacity-90 hover:opacity-100",
                          )}
                        >
                          <span
                            className={cn(
                              "block h-[192px] w-[108px] rounded-lg overflow-hidden bg-ink border-2",
                              on ? "border-ink ring-2 ring-gold" : "border-transparent",
                            )}
                          >
                            {thumbs[x.id] ? (
                              <img
                                src={thumbs[x.id]}
                                alt=""
                                width={108}
                                height={192}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="block h-full w-full skeleton" />
                            )}
                          </span>
                          <span
                            className={cn(
                              "mt-1 block text-[12px] leading-tight",
                              on ? "font-semibold text-ink" : "text-secondary",
                            )}
                          >
                            {x.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel tour="studio-controls">
          <PanelHeader title="Make it yours" />
          <div className="p-4 space-y-4">
            <Labelled label="Format">
              <Segmented
                id="studio-format"
                value={format}
                onChange={setFormat}
                options={[
                  { value: "story", label: "Story, Reel, TikTok · full screen" },
                  { value: "post", label: "Instagram post · 4:5" },
                ]}
              />
              <p className="mt-1 text-[12px] text-muted">
                Both are portrait. Full screen is 1080 × 1920 (16:9 stood on its end). Never
                landscape.
              </p>
            </Labelled>
            {t.uses.includes("photo") && (
              <Labelled label={t.uses.includes("photoB") ? "Photo A" : "Photo"}>
                <PhotoPicker pool={pool} value={photoId} onChange={setPhoto} />
              </Labelled>
            )}
            {t.uses.includes("photoB") && (
              <Labelled label="Photo B">
                <PhotoPicker pool={pool} value={photoBId} onChange={setPhotoB} />
              </Labelled>
            )}
            {t.uses.includes("day") && dayCount > 0 && (
              <Labelled label="Which day">
                <select
                  className="input"
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                >
                  {data?.trip?.itinerary.map((x) => (
                    <option key={x.day} value={x.day}>
                      Day {x.day}: {x.place}
                    </option>
                  ))}
                </select>
              </Labelled>
            )}
            {t.uses.includes("allin") && (
              <Labelled label="Which trip">
                <select
                  className="input"
                  value={allInPick?.slug ?? ""}
                  onChange={(e) => {
                    setAllInSlug(e.target.value);
                    setPhoto(null);
                  }}
                >
                  {data?.allIn.map((x) => (
                    <option key={x.slug} value={x.slug}>
                      {x.label}
                      {x.from_price ? ` · from $${x.from_price}` : ""}
                    </option>
                  ))}
                </select>
              </Labelled>
            )}
            <Labelled label="Colour">
              <div className="flex gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-label={a}
                    aria-pressed={color === a}
                    onClick={() => setAccent(a)}
                    className={cn(
                      "h-8 w-8 rounded-full border-2",
                      color === a ? "border-ink scale-110" : "border-transparent",
                    )}
                    style={{ background: BRAND[a] }}
                  />
                ))}
              </div>
            </Labelled>
            <Labelled label="Your handle" hint="Shown above the footer. Saved on this device.">
              <input
                className="input"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourhandle"
              />
            </Labelled>
            <div className="space-y-2 text-[13px] text-secondary">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={ad} onChange={(e) => setAd(e.target.checked)} />
                Show &quot;#ad Mad Monkey ambassador&quot;. Keep it on: paid promotion has to be
                labelled.
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={qr} onChange={(e) => setQr(e.target.checked)} />
                Add a QR code (good for posts and posters; stories use the link sticker)
              </label>
              {region === "US" && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showDrinks}
                    onChange={(e) => setShowDrinks(e.target.checked)}
                  />
                  Include photos with drinks in shot (many US students are under 21)
                </label>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <div
        ref={preview}
        className="space-y-3 scroll-mt-24 min-[1000px]:sticky min-[1000px]:top-28"
      >
        {problem ? (
          <Panel>
            <div className="p-6 text-center text-[13.5px] text-muted">
              {problem}. Pick another design, or check back when it&apos;s live.
            </div>
          </Panel>
        ) : built?.error ? (
          <Panel>
            <div className="p-6 text-center text-[13.5px] text-muted">{built.error}</div>
          </Panel>
        ) : (
          <>
            <div
              data-tour="studio-preview"
              className="mx-auto w-full"
              style={{ maxWidth: format === "story" ? 340 : 400 }}
            >
              <canvas
                ref={canvas}
                className="w-full h-auto rounded-xl border border-line shadow-[0_8px_30px_oklch(0.2_0.02_300/0.18)] bg-ink"
                style={{ aspectRatio: format === "story" ? "9 / 16" : "4 / 5" }}
                aria-label="Preview of your graphic"
              />
            </div>
            {error && <p className="text-center text-[12.5px] text-danger">{error}</p>}
            <div className="flex justify-center gap-2">
              <Btn variant="primary" onClick={save} disabled={busy || !built?.poster}>
                {typeof navigator !== "undefined" && "canShare" in navigator
                  ? "Share or save"
                  : "Save as image"}
              </Btn>
              <Tag tone="muted" dot={false}>
                {format === "story" ? "1080 × 1920" : "1080 × 1350"}
              </Tag>
            </div>
          </>
        )}
        {built?.poster && (t.sticker || t.when || format === "story") && (
          <Panel>
            <div className="p-4 space-y-1.5 text-[13px] leading-[1.5]">
              {t.sticker && (
                <p className="text-ink">
                  <span className="font-semibold">Add:</span> {t.sticker}
                </p>
              )}
              {format === "story" && (
                <p className="text-ink">
                  <span className="font-semibold">Tag:</span> {MM_INSTAGRAM}, in a text box or a
                  mention sticker, so Mad Monkey sees your story.
                </p>
              )}
              {t.when && (
                <p className="text-secondary">
                  <span className="font-semibold text-ink">Best:</span> {t.when}
                </p>
              )}
            </div>
          </Panel>
        )}
        {built?.poster && built.caption && (
          <Panel tour="studio-caption">
            <PanelHeader title="Caption to post with it" right={<CopyBtn text={built.caption} />} />
            <p className="p-4 text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">
              {built.caption}
            </p>
          </Panel>
        )}
      </div>
    </div>
  );
}

function PhotoPicker({
  pool,
  value,
  onChange,
}: {
  pool: typeof PHOTOS;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {pool.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChange(p.id)}
          aria-pressed={value === p.id}
          title={`${p.dest}: ${p.label}`}
          className={cn(
            "shrink-0 rounded-md overflow-hidden border-2",
            value === p.id ? "border-ink" : "border-transparent opacity-80 hover:opacity-100",
          )}
        >
          <img
            src={p.src}
            alt={p.label}
            width={72}
            height={54}
            className="h-[54px] w-[72px] object-cover"
            loading="lazy"
          />
        </button>
      ))}
    </div>
  );
}
