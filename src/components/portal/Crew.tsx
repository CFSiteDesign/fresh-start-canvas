import { Link } from "@tanstack/react-router";
import { Check, Copy, Instagram, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Pending, SkeletonRows, cn, toast } from "@/components/desk/kit";
import { PageHead, Face, ago, copyNow, copyText, instagramProfile, useSheet } from "@/components/portal/amb";
import {
  hiMessages,
  localScope,
  placeName,
  signUpKey,
  useGiveawayStats,
  useMessaged,
  useNewSignUps,
  useTripPage,
  type SignUp,
  type TripPage,
} from "@/components/portal/data";
import { uniShort, useMyUni } from "@/components/portal/useMyUni";
import { creatorFor } from "@/lib/student/shared";

const SOURCES: Record<string, string> = {
  library: "Library poster",
  su: "SU poster",
  halls: "Halls poster",
  gym: "Gym poster",
  story: "Your story",
  bio: "Your bio",
  friend: "A mate's link",
  mate: "A mate's link",
  referral: "A mate's link",
};

export function sourceLabel(s: string | null | undefined) {
  if (!s) return null;
  return SOURCES[s] ?? s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
}

export type CrewFilter = "new" | "checkin" | "messaged" | "booked" | "all";
type Filter = CrewFilter;

/** The people who entered their giveaway, as a list to work through: say hi to each one, by name, on Instagram.
 *  The database only ever sends first names and Instagram handles here (the giveaway terms say so). */
export function CrewTab({
  demo,
  initialFilter,
}: {
  demo?: boolean | undefined;
  /** Open on this list (Today's "Check in with 2 people" opens it on Check in). */
  initialFilter?: CrewFilter | undefined;
}) {
  const base = demo ? "/demo" : "/portal";
  const { uni, signedIn, q: uniQ } = useMyUni(demo);
  const statsQ = useGiveawayStats(uni, demo);
  const pageQ = useTripPage(uni, demo);
  const { has, mark, messaged, checkedIn, due } = useMessaged(localScope(uni, demo));
  const [filter, setFilter] = useState<Filter>(initialFilter ?? "new");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(50);
  const [open, setOpen] = useState<SignUp | null>(null);
  const s = statsQ.data;
  const place = placeName(uni);
  // Opening Crew clears the dot on it.
  const seen = useNewSignUps(demo);
  useEffect(() => {
    if (seen.isNew) seen.markSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen.isNew]);
  const creator = creatorFor(uni?.slug)?.name ?? null;

  const counts = useMemo(() => {
    const rows = s?.recent ?? [];
    return {
      new: rows.filter((r) => !r.booked && !has(r)).length,
      checkin: rows.filter((r) => due(r)).length,
      messaged: rows.filter((r) => !r.booked && has(r)).length,
      booked: rows.filter((r) => r.booked).length,
      all: rows.length,
    };
  }, [s, has, due]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^@/, "");
    return (s?.recent ?? []).filter((r) => {
      if (filter === "new" && (r.booked || has(r))) return false;
      if (filter === "checkin" && !due(r)) return false;
      if (filter === "messaged" && (r.booked || !has(r))) return false;
      if (filter === "booked" && !r.booked) return false;
      if (q && !`${r.name ?? ""} ${r.instagram ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [s, filter, search, has, due]);

  if (!signedIn)
    return <PageHead title="Your crew" sub="Sign in as an ambassador to see who's signed up." />;

  return (
    <div className="space-y-6">
      <PageHead
        eyebrow={creator ? `${creator}'s giveaway` : `${place} giveaway`}
        title={
          s ? (
            <>
              {s.total} {/* Kept whole: a phone would otherwise split it at the hyphen. */}
              <span className="whitespace-nowrap">{s.total === 1 ? "sign-up" : "sign-ups"}.</span>
              <br className="hidden sm:block" /> Let&apos;s get them booked.
            </>
          ) : (
            "Your crew"
          )
        }
        sub="Everyone who entered your giveaway. A message from you, by name, is the best way to turn a sign-up into a booking. Pick someone, pick a message, send it on Instagram."
      />

      {s && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Chip n={s.week} label="this week" accent />
          <Chip n={s.mates} label="brought by mates" />
          <Chip n={s.booked} label="booked the trip" />
          <Chip n={counts.messaged} label="you've messaged" />
        </div>
      )}

      <div className="amb-card overflow-hidden" data-tour="crew-list">
        <div className="p-3 sm:p-4 border-b border-line space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto amb-tabs">
            {(
              [
                ["new", "To message"],
                ["checkin", "Check in"],
                ["messaged", "Messaged"],
                ["booked", "Booked"],
                ["all", "Everyone"],
              ] as const
            )
              .filter(([k]) => k !== "checkin" || counts.checkin > 0 || filter === "checkin")
              .map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn("amb-tab", filter === k && "active")}
                >
                  {label}
                  <span
                    className={cn(
                      "tabular-nums text-[12px]",
                      filter === k ? "text-[#FFB238]" : "text-muted",
                    )}
                  >
                    {counts[k]}
                  </span>
                </button>
              ))}
          </div>
          <label className="relative block">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
              aria-hidden
            />
            <input
              className="input pl-10 h-11"
              placeholder="Find someone by name or Instagram"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        {!s ? (
          <Pending query={[uniQ, statsQ]}>
            <SkeletonRows rows={6} />
          </Pending>
        ) : !s.recent.length ? (
          <div className="p-8 text-center">
            <div className="amb-title text-[22px]">Nobody yet</div>
            <p className="mt-1.5 text-[14px] text-secondary">
              Put your giveaway link in your bio and story it. Sign-ups land here.
            </p>
            <Link to={`${base}/giveaway`} className="amb-btn amb-btn-canopy mt-4">
              Get your link
            </Link>
          </div>
        ) : !rows.length ? (
          <div className="p-8 text-center">
            <div className="amb-title text-[20px]">
              {filter === "new"
                ? "You've messaged everyone here 🙌"
                : filter === "checkin"
                  ? "Nobody to check in with right now"
                  : "Nobody here"}
            </div>
            <p className="mt-1.5 text-[14px] text-secondary">
              {filter === "new"
                ? "New sign-ups show up here. Check back after your next story."
                : "Try another filter."}
            </p>
          </div>
        ) : (
          <ul>
            {rows.slice(0, shown).map((r, i) => (
              <PersonRow
                key={signUpKey(r)}
                tour={i === 0 ? "crew-first" : undefined}
                r={r}
                messagedAt={messaged[signUpKey(r)]}
                checkedInAt={checkedIn[signUpKey(r)]}
                due={due(r)}
                onOpen={() => setOpen(r)}
              />
            ))}
          </ul>
        )}
        {rows.length > shown && (
          <div className="p-3 border-t border-line">
            <button
              type="button"
              className="amb-btn amb-btn-line w-full"
              onClick={() => setShown(shown + 50)}
            >
              Show {Math.min(50, rows.length - shown)} more
            </button>
          </div>
        )}
        {s && s.recent.length < s.total && (
          <p className="px-4 py-3 text-[12.5px] text-muted border-t border-line">
            Your newest {s.recent.length} of {s.total}. Start at the top: the newest sign-ups reply
            most.
          </p>
        )}
      </div>

      <p className="text-[12.5px] text-muted leading-[1.55] max-w-[70ch]">
        You see first names and Instagram handles only. Numbers and emails stay with Mad Monkey, and
        the giveaway terms say so. Who you&apos;ve messaged is kept on this phone.
      </p>

      {open && (
        <SayHiSheet
          person={open}
          page={pageQ.data}
          uniShortName={uni ? uniShort(uni) : ""}
          creator={creator}
          messaged={has(open)}
          demo={demo}
          onSent={() => mark(open)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function Chip({ n, label, accent }: { n: number; label: string; accent?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[18px] px-4 py-3",
        accent ? "bg-[#0E2B26] text-[#F3F7F2]" : "bg-white",
      )}
    >
      <div className={cn("amb-num text-[26px]", accent && "text-[#FFB238]")}>
        {accent && n > 0 ? `+${n}` : n}
      </div>
      <div className="mt-1 text-[12.5px] font-semibold opacity-75">{label}</div>
    </div>
  );
}

function PersonRow({
  r,
  messagedAt,
  checkedInAt,
  due,
  onOpen,
  tour,
}: {
  /** The first row, for the walkthrough to point at. */
  tour?: string | undefined;
  r: SignUp;
  /** When they first said hi to this person, if they have. */
  messagedAt: number | undefined;
  /** When they checked in with them, if they have. */
  checkedInAt: number | undefined;
  /** Time for the one friendly check-in (data.ts checkInDue). */
  due: boolean;
  onOpen: () => void;
}) {
  const name = r.name ?? "Someone";
  const messaged = !!messagedAt;
  const status = r.booked
    ? { label: "Booked", chip: "amb-chip-lagoon" }
    : due
      ? { label: "Check in", chip: "amb-chip-moon" }
      : checkedInAt
        ? { label: "Checked in", chip: "amb-chip-mist" }
        : messaged
          ? { label: "Messaged", chip: "amb-chip-mist" }
          : null;
  return (
    <li
      data-tour={tour}
      className="flex items-center gap-3 px-3 sm:px-4 py-3 border-b border-line last:border-b-0"
    >
      <Face name={name} size={42} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[15px] font-bold truncate">{name}</span>
          {status && (
            <span className={cn("amb-chip h-[22px] text-[11.5px]", status.chip)}>
              {status.chip === "amb-chip-mist" && <Check className="h-3 w-3" />} {status.label}
            </span>
          )}
        </div>
        <div className="text-[12.5px] text-muted truncate">
          {r.instagram ? `@${r.instagram}` : "No Instagram given"}
          {" · "}
          {ago(r.at)}
          {sourceLabel(r.source) ? ` · ${sourceLabel(r.source)}` : ""}
        </div>
      </div>
      {!r.booked && (
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            "amb-btn amb-btn-sm shrink-0",
            messaged && !due ? "amb-btn-line" : "amb-btn-amber",
          )}
        >
          {due ? "Check in" : messaged ? "Again" : "Say hi"}
        </button>
      )}
    </li>
  );
}

/** Pick a message for one person, then copy it and open their Instagram. */
export function SayHiSheet({
  person,
  page,
  uniShortName,
  creator,
  messaged,
  demo,
  onSent,
  onClose,
}: {
  person: SignUp;
  page: TripPage | undefined;
  uniShortName: string;
  creator: string | null;
  /** They've messaged this person before: start on the follow-up. */
  messaged?: boolean | undefined;
  /** The team's demo: example people, so nothing opens. */
  demo?: boolean | undefined;
  onSent: () => void;
  onClose: () => void;
}) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const options = hiMessages({
    name: person.name ?? "",
    uniShort: uniShortName,
    creator,
    page,
    origin,
  });
  // A first message opens with the friendly hello; a second one with the spots that are going.
  const [pick, setPick] = useState(
    (messaged ? options.find((o) => o.key === "nudge") : options.find((o) => o.key === "hi"))
      ?.key ?? options[0]!.key,
  );
  const [text, setText] = useState(options.find((o) => o.key === pick)!.text);
  const sheet = useSheet(onClose);
  const name = person.name ?? "Someone";

  // Copied by the backup clipboard after the instant copy said no: the next tap on the link can just open it.
  const [copied, setCopied] = useState(false);

  /** It's on their clipboard: count them as messaged, say so, close. Closed just after the tap, so a link's own
   *  opening isn't cut short by the sheet going. */
  function sentAndClose(toastText: string) {
    onSent();
    toast.success(toastText);
    window.setTimeout(onClose, 250);
  }

  /** Copy, and only count it as sent if the copy worked. */
  async function copyOnly() {
    if (copyNow(text) || (await copyText(text))) sentAndClose("Copied");
    else toast("Couldn't copy. Press and hold the message to copy it.");
  }

  return (
    <>
      <div className="amb-sheet-backdrop" onClick={onClose} aria-hidden />
      <div
        ref={sheet}
        tabIndex={-1}
        className="amb-sheet outline-none md:!top-auto md:!bottom-6 md:!right-6 md:!w-[460px]"
        role="dialog"
        aria-modal="true"
        aria-label={`Message ${name}`}
      >
        <div className="amb-sheet-grip" />
        <div className="flex items-center gap-3 pb-4">
          <Face name={name} size={48} />
          <div className="min-w-0 flex-1">
            <div className="amb-title text-[22px] truncate">Say hi to {name}</div>
            <div className="text-[13px] text-secondary truncate">
              {person.instagram ? `@${person.instagram}` : "No Instagram given"} · signed up{" "}
              {ago(person.at)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-white grid place-items-center shrink-0"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="amb-eyebrow text-[#0B6B60] mb-2">1 · Pick a message</div>
        <div className="flex gap-2 overflow-x-auto amb-tabs pb-1">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => {
                setPick(o.key);
                setText(o.text);
              }}
              className={cn("amb-tab", pick === o.key && "active")}
            >
              {o.label}
            </button>
          ))}
        </div>
        <textarea
          className="input mt-3 min-h-[150px] text-[15px] leading-[1.55]"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Your message"
        />
        <p className="mt-1.5 text-[12.5px] text-muted">
          Make it yours: add one thing only you&apos;d say. People reply to people.
        </p>

        <div className="amb-eyebrow text-[#0B6B60] mt-4 mb-2">2 · Send it</div>
        <div className="grid gap-2">
          {person.instagram ? (
            demo ? (
              // The demo's people are examples: nothing to open, and no link a long-press could follow.
              <button
                type="button"
                className="amb-btn amb-btn-amber amb-btn-lg w-full"
                onClick={async () => {
                  if (copyNow(text) || (await copyText(text)))
                    sentAndClose("Copied. In the real portal, this opens their Instagram.");
                  else toast("Couldn't copy. Press and hold the message to copy it.");
                }}
              >
                <Instagram className="h-5 w-5" aria-hidden /> Copy and open their Instagram
              </button>
            ) : (
              // A real link, so phones open it straight from the tap (a window opened after an await can be
              // blocked). It only opens once the words are on the clipboard. Their profile, not an ig.me DM link:
              // Meta only promises those for business accounts, and most students' are personal. On a phone it
              // opens in the Instagram app, one tap from Message.
              <a
                href={instagramProfile(person.instagram)}
                target="_blank"
                rel="noreferrer"
                className="amb-btn amb-btn-amber amb-btn-lg w-full"
                onClick={(e) => {
                  if (copied || copyNow(text)) {
                    sentAndClose("Copied. On their profile, tap Message and paste it.");
                    return;
                  }
                  // The instant copy didn't work: don't open Instagram with nothing to paste.
                  e.preventDefault();
                  void copyText(text).then((ok) => {
                    if (ok) {
                      setCopied(true);
                      toast.success("Copied. Tap again to open their Instagram.");
                    } else toast("Couldn't copy. Press and hold the message to copy it.");
                  });
                }}
              >
                <Instagram className="h-5 w-5" aria-hidden /> Copy and open their Instagram
              </a>
            )
          ) : (
            <p className="rounded-2xl bg-white px-4 py-3 text-[13.5px] leading-[1.5] text-secondary">
              {name} didn&apos;t give an Instagram, so there&apos;s no way to message them from
              here. If you know them, copy it and send it the way you usually talk.
            </p>
          )}
          <button
            type="button"
            className={
              person.instagram
                ? "amb-btn amb-btn-line w-full"
                : "amb-btn amb-btn-amber amb-btn-lg w-full"
            }
            onClick={() => void copyOnly()}
          >
            <Copy className="h-4 w-4" aria-hidden />{" "}
            {person.instagram ? "Just copy it" : "Copy the message"}
          </button>
        </div>
      </div>
    </>
  );
}
