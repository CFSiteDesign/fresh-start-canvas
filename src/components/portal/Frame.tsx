import { Link, useRouterState } from "@tanstack/react-router";
import {
  Camera,
  LogOut,
  Mail,
  MessageCircle,
  Palmtree,
  PlayCircle,
  Sparkles,
  Sun,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { PageSkeleton, SkeletonText, Toaster, cn } from "@/components/desk/kit";
import { EWAN } from "@/components/portal/AskEwan";
import { useSheet } from "@/components/portal/amb";
import { useNewSignUps } from "@/components/portal/data";
import {
  MAIN_SECTIONS,
  pageHref,
  sectionFor,
  sectionHref,
  type PortalBase,
  type SectionKey,
} from "@/components/portal/nav";
import { startTour } from "@/lib/tours";

export type { PortalBase };

type Props = {
  base: PortalBase;
  /** The session is still being checked: the frame is up, the page is a skeleton. */
  loading: boolean;
  /** The name and uni are still loading. */
  naming: boolean;
  name: string;
  uni: string;
  onSignOut: () => void;
  /** The team's tools (view as, back to the desk), in a strip above the bar. */
  extra?: ReactNode;
  /** A strip above the header (the demo's). */
  banner?: ReactNode;
  /** The tour. */
  overlay?: ReactNode;
  /** Little red dots on a section in the bottom bar (e.g. new sign-ups on Crew). */
  dots?: Partial<Record<SectionKey, boolean>>;
  children: ReactNode;
};

// The router marks /portal "active" on every page under it; the frame decides what's active itself.
const EXACT = { exact: true, includeSearch: false } as const;
const NO_ACTIVE = { className: "" } as const;

const ICONS: Record<SectionKey, typeof Sun> = {
  today: Sun,
  post: Camera,
  crew: Users,
  trip: Palmtree,
  me: Trophy,
  ask: Sparkles,
};

/** The ambassador side, phone first, in the ALL IN look. /portal is the real thing; /demo is the same frame as an example ambassador. */
export function PortalFrame({
  base,
  loading,
  naming,
  name,
  uni,
  onSignOut,
  extra,
  banner,
  overlay,
  dots,
  children,
}: Props) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const section = sectionFor(base, pathname);
  const [menu, setMenu] = useState(false);
  const first = name.split(" ")[0] || name;
  const newSignUps = useNewSignUps(base === "/demo");
  const dotted = { ...dots, crew: dots?.crew ?? (newSignUps.isNew && section.key !== "crew") };

  return (
    <div className="amb" data-section={section.key}>
      {banner}
      {extra && (
        <div className="bg-[#081A17] text-[#C9D9D1] text-[12.5px] [--color-secondary:#C9D9D1] [--color-muted:#9DB3AA]">
          <div className="mx-auto max-w-[1180px] px-4 py-1.5 flex items-center gap-3 flex-wrap">
            <span className="font-semibold text-[#F3F7F2]">Team view</span>
            {extra}
          </div>
        </div>
      )}
      <header className="amb-bar sticky top-0 z-30">
        <div className="mx-auto max-w-[1180px] px-4 h-[62px] flex items-center gap-3">
          <Link to={base} className="shrink-0 flex items-center" aria-label="Today">
            <img
              src="/stories/logo-white.png"
              alt="Mad Monkey"
              width={93}
              height={28}
              className="h-[26px] w-auto"
            />
          </Link>
          <span className="hidden sm:block h-6 w-px bg-white/15 shrink-0" aria-hidden />
          {/* Fixed width, so nothing moves when the name arrives. */}
          <div className="hidden sm:block leading-tight w-44 min-w-0 shrink-0">
            {naming ? (
              <>
                <SkeletonText width="6rem" className="text-[13.5px]" />
                <SkeletonText width="8.5rem" className="text-[11px]" />
              </>
            ) : (
              <>
                <div className="text-[13.5px] font-bold text-[#F3F7F2] truncate amb-wide">
                  {name}
                </div>
                <div className="text-[11.5px] text-[#9DB3AA] truncate">{uni}</div>
              </>
            )}
          </div>
          <nav className="amb-topnav hidden lg:flex items-center gap-1 ml-2" aria-label="Sections">
            {MAIN_SECTIONS.map((s) => (
              <Link
                key={s.key}
                to={sectionHref(base, s)}
                activeOptions={EXACT}
                activeProps={NO_ACTIVE}
                className={cn(section.key === s.key && "active")}
                aria-current={section.key === s.key ? "page" : undefined}
              >
                {s.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              to={`${base}/concierge`}
              data-tour="concierge-button"
              className={cn(
                "amb-btn amb-btn-sm",
                section.key === "ask" ? "amb-btn-glass" : "amb-btn-amber",
              )}
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              Ask
            </Link>
            <button
              type="button"
              onClick={() => setMenu(true)}
              data-tour="menu"
              aria-label="Menu"
              className="h-9 w-9 rounded-full bg-white/12 hover:bg-white/20 grid place-items-center text-[14px] font-black text-[#F3F7F2] transition-colors"
              style={{ fontStretch: "115%" }}
            >
              {naming ? "" : (first[0] ?? "M").toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {section.pages.length > 1 && (
        <div className="sticky top-[62px] z-20 bg-[#E7EDE3]/92 backdrop-blur-md border-b border-[#0E2B26]/8">
          <nav className="amb-tabs mx-auto max-w-[1180px] px-4 py-2.5" aria-label={section.label}>
            {section.pages.map((p) => {
              const href = pageHref(base, p);
              const on = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={p.path}
                  to={href}
                  activeOptions={EXACT}
                  activeProps={NO_ACTIVE}
                  className={cn("amb-tab", on && "active")}
                  aria-current={on ? "page" : undefined}
                >
                  {p.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      <main className="relative mx-auto max-w-[1180px] px-4 pt-5 pb-[112px] lg:pb-16">
        {loading ? <PageSkeleton /> : children}
      </main>

      <nav className="amb-bottom lg:hidden" aria-label="Sections">
        <div className="mx-auto max-w-[560px] flex">
          {MAIN_SECTIONS.map((s) => {
            const I = ICONS[s.key];
            return (
              <Link
                key={s.key}
                to={sectionHref(base, s)}
                activeOptions={EXACT}
                activeProps={NO_ACTIVE}
                className={cn("relative", section.key === s.key && "active")}
                aria-current={section.key === s.key ? "page" : undefined}
                data-tour={`nav-${s.key}`}
              >
                <I strokeWidth={section.key === s.key ? 2.4 : 2} aria-hidden />
                {s.label}
                {dotted[s.key] && <span className="amb-dot" aria-label="New" />}
              </Link>
            );
          })}
        </div>
      </nav>

      {menu && (
        <Menu
          name={name}
          uni={uni}
          naming={naming}
          onClose={() => setMenu(false)}
          onSignOut={onSignOut}
        />
      )}
      {overlay}
      <Toaster />
    </div>
  );
}

/** Who you are, Ewan, the tour and signing out: one sheet from the corner. */
function Menu({
  name,
  uni,
  naming,
  onClose,
  onSignOut,
}: {
  name: string;
  uni: string;
  naming: boolean;
  onClose: () => void;
  onSignOut: () => void;
}) {
  const sheet = useSheet(onClose);
  const hello = `Hi Ewan, it's ${name.split(" ")[0] || "me"}${uni ? ` (${uni})` : ""}. `;
  const wa = `https://wa.me/${EWAN.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(hello)}`;
  const mail = `mailto:${EWAN.email}?subject=${encodeURIComponent(`Ambassador question${uni ? `: ${uni}` : ""}`)}&body=${encodeURIComponent(hello)}`;
  const row =
    "w-full flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-[15px] font-semibold hover:bg-white transition-colors";
  return (
    <>
      <div className="amb-sheet-backdrop" onClick={onClose} aria-hidden />
      <div
        ref={sheet}
        tabIndex={-1}
        className="amb-sheet outline-none"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
      >
        <div className="amb-sheet-grip" />
        <div className="flex items-start justify-between gap-3 px-1.5 pb-3">
          <div className="min-w-0">
            <div className="amb-title text-[22px] truncate">{naming ? "…" : name}</div>
            <div className="text-[13px] text-secondary truncate">{uni}</div>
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
        <div className="amb-card-flat p-1.5" data-tour="ask-ewan">
          <div className="px-3.5 pt-2.5 pb-1 amb-eyebrow text-[#0B6B60]">
            Ask Ewan, a real person
          </div>
          <a href={wa} target="_blank" rel="noreferrer" className={row} onClick={onClose}>
            <MessageCircle className="h-5 w-5 text-[#1E8A5A]" aria-hidden /> WhatsApp Ewan
            <span className="ml-auto text-[12.5px] font-medium text-muted">
              {EWAN.whatsappShown}
            </span>
          </a>
          <a href={mail} className={row} onClick={onClose}>
            <Mail className="h-5 w-5 text-secondary" aria-hidden /> Email Ewan
          </a>
        </div>
        <div className="mt-3 amb-card-flat p-1.5">
          <button
            type="button"
            className={row}
            onClick={() => {
              onClose();
              startTour("ambassador-tour");
            }}
            data-tour="replay"
          >
            <PlayCircle className="h-5 w-5 text-secondary" aria-hidden /> Show me around
          </button>
          <button
            type="button"
            className={row}
            onClick={() => {
              onClose();
              onSignOut();
            }}
          >
            <LogOut className="h-5 w-5 text-secondary" aria-hidden /> Sign out
          </button>
        </div>
      </div>
    </>
  );
}
