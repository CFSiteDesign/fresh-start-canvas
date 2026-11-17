import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Btn, cn } from "@/components/desk/kit";
import { useModal } from "@/components/tour/useModal";

/** Desk pages a step can open. */
export type TourRoute = "/" | "/universities" | "/prospects" | "/queue" | "/giveaway" | "/trips";

/** A step's page: a desk page, or an ambassador portal path like /portal/sell. */
export type TourPath = TourRoute | `/portal${string}` | `/demo${string}`;

export type TourStep = {
  /** Selector(s) for the thing to spotlight, tried in order. None, or none on screen: the card sits in the middle. */
  target?: string | readonly string[];
  /** A page to open first (the host navigates there). The target is looked for again while the page fills in. */
  route?: TourPath;
  title: string;
  body: ReactNode;
  placement?: "right" | "left" | "top" | "bottom";
  /** Selector(s) clicked, in order, when the step opens (e.g. a tab or a card), so the page is showing what the step explains. */
  click?: string | readonly string[];
};

export type TourEnd = { finished: boolean; dontShow: boolean };

const GAP = 14;
const PAD = 6;
const EDGE = 16;
const CARD_W = 340;

function findTarget(target: TourStep["target"]): HTMLElement | null {
  if (!target) return null;
  // Tried one selector at a time: a comma selector would return document order, not preference order.
  for (const sel of typeof target === "string" ? [target] : target) {
    const el = Array.from(document.querySelectorAll<HTMLElement>(sel)).find((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (el) return el;
  }
  return null;
}

function onScreen(r: DOMRect) {
  return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

function place(rect: DOMRect | null, cardH: number, pref: TourStep["placement"]) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_W, vw - EDGE * 2);
  const clampX = (x: number) => Math.max(EDGE, Math.min(x, vw - w - EDGE));
  const clampY = (y: number) => Math.max(EDGE, Math.min(y, vh - cardH - EDGE));
  if (!rect) return { left: (vw - w) / 2, top: Math.max(EDGE, (vh - cardH) / 2), w };

  const fits = {
    right: rect.right + GAP + w + EDGE <= vw,
    left: rect.left - GAP - w - EDGE >= 0,
    bottom: rect.bottom + GAP + cardH + EDGE <= vh,
    top: rect.top - GAP - cardH - EDGE >= 0,
  };
  const order = [pref, "right", "bottom", "top", "left"].filter(Boolean) as (keyof typeof fits)[];
  const side = order.find((s) => fits[s]);
  const midY = rect.top + rect.height / 2 - cardH / 2;
  const midX = rect.left + rect.width / 2 - w / 2;
  switch (side) {
    case "right": return { left: rect.right + GAP, top: clampY(midY), w };
    case "left": return { left: rect.left - GAP - w, top: clampY(midY), w };
    case "bottom": return { left: clampX(midX), top: clampY(rect.bottom + GAP), w };
    case "top": return { left: clampX(midX), top: clampY(rect.top - GAP - cardH), w };
    // Nothing fits (small phone, big target): pin it to the bottom of the screen.
    default: return { left: clampX(midX), top: vh - cardH - EDGE, w };
  }
}

/** Spotlight walkthrough. Esc skips; arrow keys, or Enter on the card, move; the rest of the page is inert while it's open. */
export function Tour({ steps, label, onEnd, startAt = 0, go }: { steps: TourStep[]; label: string; onEnd: (e: TourEnd) => void; startAt?: number; go?: ((route: TourPath) => void) | undefined }) {
  const [i, setI] = useState(startAt);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [cardH, setCardH] = useState(200);
  const [dontShow, setDontShow] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const step = steps[i];
  const last = i === steps.length - 1;

  useModal(rootRef);

  // Scroll only when a step opens. Scrolling from the scroll listener can loop on a sticky rail.
  // Returns whether the target was found.
  const measure = useCallback(
    (scroll: boolean) => {
      const el = findTarget(step?.target);
      if (el && scroll) el.scrollIntoView({ block: "nearest", inline: "nearest" });
      const r = el?.getBoundingClientRect();
      // A target that's still off screen is treated as no target: better a centred card than a spotlight on nothing.
      setRect(r && onScreen(r) ? r : null);
      if (cardRef.current) setCardH(cardRef.current.offsetHeight);
      return !!el;
    },
    [step],
  );

  // A step on another page opens that page first.
  useEffect(() => {
    const route = steps[i]?.route;
    if (route && go) go(route);
    // Only when the step changes: go can be a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  // A step can click things to put the page in the state it explains. Each is looked for until it appears, then clicked once.
  useEffect(() => {
    const sels = steps[i]?.click;
    if (!sels) return;
    let cancelled = false;
    const timers: number[] = [];
    const run = (list: string[]) => {
      const [sel, ...rest] = list;
      if (!sel || cancelled) return;
      let tries = 0;
      const attempt = () => {
        if (cancelled) return;
        const el = findTarget(sel);
        if (el) {
          el.click();
          timers.push(window.setTimeout(() => run(rest), 350));
        } else if (++tries < 30) timers.push(window.setTimeout(attempt, 150));
        else run(rest);
      };
      attempt();
    };
    run(typeof sels === "string" ? [sels] : [...sels]);
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
    // Only when the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useLayoutEffect(() => {
    measure(true);
  }, [measure]);
  useEffect(() => {
    // Layout can still be settling (fonts, a route change) when a step opens, and a page's buttons arrive with
    // its data, so look again a few times. It scrolls to the target until it has found it once, then follows it.
    let found = false;
    const timers = [120, 320, 700, 1200, 2000, 3000, 4500, 7000].map((t) => window.setTimeout(() => { found = measure(!found) || found; }, t));
    const on = () => measure(false);
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
    };
  }, [measure]);

  const end = useCallback((finished: boolean) => onEnd({ finished, dontShow }), [onEnd, dontShow]);
  const next = useCallback(() => (last ? end(true) : setI((n) => n + 1)), [last, end]);
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); end(false); }
      else if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
      else if (e.key === "Enter" && e.target === cardRef.current) { e.preventDefault(); next(); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [end, next, back]);

  // Keep focus on Next across steps; only pull it back to the card if it left (e.g. Back vanished on step 1).
  useEffect(() => {
    const card = cardRef.current;
    if (card && !card.contains(document.activeElement)) card.focus({ preventScroll: true });
  }, [i]);

  if (!step || typeof document === "undefined") return null;
  const pos = place(rect, cardH, step.placement);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 380, damping: 34 };

  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-[2147482000]">
      {/* Blocks clicks on the app underneath while the tour is open. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {rect ? (
        <motion.div
          className="absolute rounded-xl pointer-events-none ring-2 ring-white/80"
          initial={false}
          animate={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
          transition={spring}
          style={{ boxShadow: "0 0 0 9999px rgba(6, 20, 18, 0.6)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(6,20,18,0.6)]" />
      )}

      <motion.div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="absolute panel p-5 rounded-[22px] outline-none focus-visible:outline-none"
        style={{ width: pos.w }}
        initial={false}
        animate={{ left: pos.left, top: pos.top }}
        transition={spring}
      >
        <div className="flex items-center justify-between gap-3">
          <span aria-hidden className="text-[11.5px] font-medium text-muted tabular-nums">{label} · {i + 1} of {steps.length}</span>
          <button type="button" onClick={() => end(false)} className="text-[12px] text-muted hover:text-ink">Skip</button>
        </div>
        {/* One stable live region: each step is read once, with its count, however you move. */}
        <div aria-live="polite" aria-atomic="true">
          <span className="sr-only">Step {i + 1} of {steps.length}.</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={i} initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
              <h2 id="tour-title" className="mt-2 text-[18px] font-extrabold [font-stretch:112%] text-ink tracking-[-0.01em]">{step.title}</h2>
              <div className="mt-1.5 text-[13.5px] leading-[1.55] text-secondary">{step.body}</div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-4 flex items-center gap-1" aria-hidden>
          {steps.map((_, n) => (
            <span key={n} className={cn("h-1.5 rounded-full transition-all", n === i ? "w-4 bg-ink" : "w-1.5 bg-line-strong")} />
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <label className="mr-auto flex items-center gap-2 text-[12px] text-secondary cursor-pointer select-none">
            <input type="checkbox" className="h-3.5 w-3.5 accent-[#0E2B26]" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
            Don't show again
          </label>
          {i > 0 && <Btn size="sm" variant="ghost" onClick={back}>Back</Btn>}
          <Btn size="sm" variant="primary" onClick={next}>{last ? "Done" : "Next"}</Btn>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
