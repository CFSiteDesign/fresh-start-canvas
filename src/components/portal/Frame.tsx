import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { PageSkeleton, SkeletonText, Toaster } from "@/components/desk/kit";
import { AskEwan } from "@/components/portal/AskEwan";
import { InstallApp } from "@/components/portal/InstallApp";
import { startTour } from "@/lib/tours";

const TABS = {
  "/portal": [
    { to: "/portal", label: "Concierge", exact: true },
    { to: "/portal/trip", label: "My trip", exact: false },
    { to: "/portal/earnings", label: "Earnings", exact: false },
    { to: "/portal/giveaway", label: "Giveaway", exact: false },
    { to: "/portal/league", label: "League", exact: false },
    { to: "/portal/marketing", label: "Marketing", exact: false },
    { to: "/portal/ideas", label: "Content ideas", exact: false },
    { to: "/portal/sell", label: "Sell", exact: false },
    { to: "/portal/link", label: "Booking link", exact: false },
    { to: "/portal/leads", label: "My leads", exact: false },
  ],
  "/demo": [
    { to: "/demo", label: "Concierge", exact: true },
    { to: "/demo/trip", label: "My trip", exact: false },
    { to: "/demo/earnings", label: "Earnings", exact: false },
    { to: "/demo/giveaway", label: "Giveaway", exact: false },
    { to: "/demo/league", label: "League", exact: false },
    { to: "/demo/marketing", label: "Marketing", exact: false },
    { to: "/demo/ideas", label: "Content ideas", exact: false },
    { to: "/demo/sell", label: "Sell", exact: false },
    { to: "/demo/link", label: "Booking link", exact: false },
    { to: "/demo/leads", label: "My leads", exact: false },
  ],
} as const;

export type PortalBase = keyof typeof TABS;

type Props = {
  base: PortalBase;
  /** The session is still being checked: the frame is up, the page is a skeleton. */
  loading: boolean;
  /** The name and uni are still loading. */
  naming: boolean;
  name: string;
  uni: string;
  onSignOut: () => void;
  /** Left of Tour, e.g. "Back to the desk". */
  extra?: ReactNode;
  /** A strip above the header (the demo's). */
  banner?: ReactNode;
  /** The tour. */
  overlay?: ReactNode;
  children: ReactNode;
};

/** The ambassador side: phone-first. /portal is the real thing; /demo is the same frame as an example ambassador. */
export function PortalFrame({ base, loading, naming, name, uni, onSignOut, extra, banner, overlay, children }: Props) {
  return (
    <div className="min-h-screen relative">
      <div className="atmosphere" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /></div>
      {banner}
      <header className="sticky top-0 z-20 px-3 pt-3">
        <div className="glass rounded-[18px] mx-auto max-w-[1100px] px-4 py-2.5 flex items-center gap-3 flex-wrap">
          <img src="/brand/mad-monkey-mark.png" alt="Mad Monkey" width={40} height={32} className="h-8 w-10 max-w-none object-contain shrink-0" />
          {/* Fixed width, so the tabs beside it never move when the name arrives. */}
          <div className="leading-tight mr-2 w-40 min-w-0 shrink-0">
            {naming ? (
              <>
                <SkeletonText width="6rem" className="text-[13.5px]" />
                <SkeletonText width="8.5rem" className="text-[11px]" />
              </>
            ) : (
              <>
                <div className="text-[13.5px] font-semibold text-ink truncate">{name}</div>
                <div className="text-[11px] text-muted truncate">{uni}</div>
              </>
            )}
          </div>
          <nav className="flex items-center gap-1 overflow-x-auto order-3 w-full sm:order-none sm:w-auto sm:flex-1">
            {TABS[base].map((t) => (
              <Link key={t.to} to={t.to} activeOptions={{ exact: t.exact }} className="nav-item px-3 whitespace-nowrap" activeProps={{ className: "nav-item active px-3 whitespace-nowrap" }}>
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center justify-end gap-x-3 gap-y-1.5 flex-wrap min-w-0 max-w-full">
            {extra}
            {!naming && <AskEwan name={name} uni={uni} />}
            <button type="button" data-tour="replay" onClick={() => startTour("ambassador-tour")} className="text-[12px] text-secondary hover:text-ink">Tour</button>
            <button type="button" onClick={onSignOut} className="text-[12px] text-muted hover:text-ink">Sign out</button>
          </div>
        </div>
      </header>
      <main className="relative z-[1] mx-auto max-w-[1100px] px-4 pt-6 pb-24">
        {!loading && <InstallApp />}
        {loading ? <PageSkeleton /> : children}
      </main>
      {overlay}
      <Toaster />
    </div>
  );
}
