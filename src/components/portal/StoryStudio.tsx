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
import { uniShort, useMyUni, useRegion } from "@/components/portal/useMyUni";
import { callConcierge, type TripView } from "@/lib/concierge";
import { db } from "@/lib/db";
import {
  ACCENTS,
  BRAND,
  PHOTOS,
  canvasToBlob,
  photoFor,
  renderPoster,
  type Accent,
  type Format,
} from "@/lib/story-art";
import {
  TEMPLATES,
  missing,
  templateById,
  type Opts,
  type StudioData,
} from "@/lib/story-templates";
import { tripApi } from "@/lib/student/api";
import {
  daysUntil,
  drawDate,
  gbp,
  itineraryFor,
  nextDraws,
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
const GROUPS = ["Uni trip", "Giveaway", "Ambassador", "ALL IN"] as const;

/** Makes branded stories and posts from Mad Monkey's own photos and the ambassador's live details. */
export function StoryStudio({
  demo,
  template,
  onTemplate,
}: {
  demo?: boolean | undefined;
  template: string;
  onTemplate: (id: string) => void;
}) {
  const { uni, advisorId } = useMyUni(demo);
  const { region } = useRegion(demo);
  const canvas = useRef<HTMLCanvasElement>(null);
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

  const tripQ = useQuery({
    queryKey: ["my-trip-page", uni?.slug],
    enabled: !!uni?.slug,
    queryFn: () => tripApi.page(uni!.slug!, null, null),
  });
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

  const data: StudioData | null = useMemo(() => {
    if (uni === undefined) return null;
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const tp = tripQ.data;
    const it = tp?.trip
      ? itineraryFor({ destination: tp.trip.destination, itinerary_key: tp.trip.itinerary_key })
      : null;
    const departs = tp?.trip ? new Date(`${tp.trip.departs}T00:00:00Z`) : null;
    const draws = nextDraws();
    const term = termFor();
    return {
      region,
      uniName: uni?.name ?? "your uni",
      uniShort: uni ? uniShort(uni) : "your uni",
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
              itinerary: (it?.days ?? []).map((d) => ({
                day: d.day,
                place: d.place,
                line: d.line,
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
  }, [uni, tripQ.data, allInQ.data, advisorQ.data, region]);

  const t = templateById(template) ?? TEMPLATES[0]!;
  const problem = data ? missing(t, data) : null;
  const avoidDrinks = !showDrinks;
  const pool = PHOTOS.filter((p) => !(avoidDrinks && p.drinks));
  const allInPick = data?.allIn.find((x) => x.slug === allInSlug) ?? data?.allIn[0];
  const defaultDest =
    t.id === "allin" ? allInPick?.destination : (data?.trip?.destination ?? "Any");
  const photoId =
    photo && pool.some((p) => p.id === photo) ? photo : photoFor(defaultDest, avoidDrinks).id;
  const photoBId =
    photoB && pool.some((p) => p.id === photoB)
      ? photoB
      : (pool.find((p) => p.id !== photoId && p.dest !== photoFor(defaultDest, avoidDrinks).dest)
          ?.id ?? pool[1]!.id);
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
    try {
      return { ...t.build(data, o), error: null as string | null };
    } catch (e) {
      return {
        blocks: [],
        footer: { cta: "" },
        caption: "",
        error: e instanceof Error ? e.message : "Couldn't build this one.",
      };
    }
  }, [data, problem, t, photoId, photoBId, color, format, qr, day, allInPick?.slug]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !built || built.error) return;
    let live = true;
    setError(null);
    renderPoster(el, {
      accent: color,
      format,
      blocks: built.blocks,
      ...(built.burst ? { burst: built.burst } : {}),
      footer: built.footer,
      ...(handle.trim() ? { handle: handle.trim() } : {}),
      ad,
    }).catch((e) => live && setError(e instanceof Error ? e.message : "Couldn't draw that."));
    return () => {
      live = false;
    };
  }, [built, color, format, handle, ad]);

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

  return (
    <div className="grid grid-cols-1 min-[1000px]:grid-cols-[minmax(0,420px)_1fr] gap-6 items-start">
      <div className="space-y-4 order-2 min-[1000px]:order-1">
        <Panel tour="studio-templates">
          <PanelHeader
            title="Pick a design"
            tip="Each one fills itself from your live trip, giveaway and code."
          />
          <div className="p-3 space-y-3">
            {GROUPS.map((g) => (
              <div key={g}>
                <div className="px-1 pb-1 text-[11.5px] uppercase tracking-wide text-muted">
                  {g}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATES.filter((x) => x.group === g).map((x) => {
                    const off = data ? missing(x, data) : null;
                    return (
                      <button
                        key={x.id}
                        type="button"
                        disabled={!!off}
                        title={off ?? x.desc}
                        onClick={() => onTemplate(x.id)}
                        className={cn(
                          "text-[12.5px] rounded-full px-3 h-8 disabled:opacity-40",
                          x.id === t.id
                            ? "bg-ink text-white"
                            : "bg-surface-2 text-secondary hover:bg-surface-3",
                        )}
                      >
                        {x.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="text-[12.5px] text-muted">{t.desc}</p>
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
                  {data?.trip?.itinerary.map((d) => (
                    <option key={d.day} value={d.day}>
                      Day {d.day}: {d.place}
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

      <div className="space-y-3 order-1 min-[1000px]:order-2 min-[1000px]:sticky min-[1000px]:top-28">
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
            <div data-tour="studio-preview" className="mx-auto w-full" style={{ maxWidth: format === "story" ? 360 : 440 }}>
              <canvas
                ref={canvas}
                className="w-full h-auto rounded-xl border border-line shadow-[0_8px_30px_oklch(0.2_0.02_300/0.18)] bg-ink"
                style={{ aspectRatio: format === "story" ? "9 / 16" : "4 / 5" }}
                aria-label="Preview of your graphic"
              />
            </div>
            {error && <p className="text-center text-[12.5px] text-danger">{error}</p>}
            <div className="flex justify-center gap-2">
              <Btn variant="primary" onClick={save} disabled={busy || !built}>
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
        {built && !built.error && built.caption && (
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
