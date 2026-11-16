import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DEMO } from "@/lib/student/api";

/** The official white wordmark for Mad Black canvases, from the design system. Never redrawn or recoloured. */
export function Logo({ width = 112 }: { width?: number }) {
  return <img src="https://design.madmonkeyhostels.com/logo/mad-monkey-white.png" alt="Mad Monkey" width={width} style={{ width, height: "auto" }} />;
}

export function Header({ eyebrow }: { eyebrow?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4 py-5">
      <Logo />
      {eyebrow && <span className="mm-eyebrow text-right text-mm-lime">{eyebrow}</span>}
    </header>
  );
}

/** `creator`: on a creator's own page (Amber's), where anyone 18+ can enter, not just students. */
export function Footer({ creator = false }: { creator?: boolean } = {}) {
  return (
    <footer className="mt-16 border-t-3 border-mm-bone pt-6 pb-10 text-xs leading-relaxed text-mm-bone/70">
      <p className="mm-display mb-3 text-2xl text-mm-bone">ALL IN.</p>
      <p>
        {creator ? "18+." : "18+ students at participating unis, international students welcome."} Free to enter, no purchase necessary.{" "}
        <Link to="/terms" className="underline underline-offset-2">Prize draw and booking terms</Link>.
      </p>
      <p className="mt-2">This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.</p>
    </footer>
  );
}

/** Local demo mode only: a strip that says nothing here is real, with the way round. */
export function DemoBar() {
  if (!DEMO) return null;
  return (
    <div className="bg-mm-bone text-mm-ink">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5 text-xs font-semibold">
        <span>
          <span className="font-black">DEMO</span>
          <span className="hidden sm:inline"> · made-up data in this browser, nothing is sent</span>
        </span>
        <span className="flex gap-3">
          <Link to="/win" className="underline underline-offset-2">Giveaway</Link>
          <Link to="/giveaway" className="underline underline-offset-2">Desk</Link>
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={async () => {
              (await import("@/lib/student/demo")).resetDemo();
              window.location.reload();
            }}
          >
            Reset
          </button>
        </span>
      </div>
    </div>
  );
}

/** A bar the size of a line of text, for anything still loading. */
export function Skel({ w, className = "" }: { w: string; className?: string }) {
  return <span aria-hidden className={`mm-skeleton inline-block h-[0.8em] align-middle ${className}`} style={{ width: w }} />;
}
