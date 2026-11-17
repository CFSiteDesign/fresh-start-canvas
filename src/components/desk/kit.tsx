import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

type Maybe<T> = T | undefined;

/** Hover tooltip rendered in a portal at the top of the document. */
export function Tip({ text, children, align = "center", className, block }: { text?: Maybe<string>; children: ReactNode; align?: Maybe<"center" | "left" | "right">; className?: Maybe<string>; block?: Maybe<boolean> }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean; align: "center" | "left" | "right" } | null>(null);
  const timer = useRef<number | null>(null);
  const show = () => {
    if (!text || !ref.current) return;
    timer.current = window.setTimeout(() => {
      const r = ref.current!.getBoundingClientRect();
      const below = r.top < 64;
      let a: "center" | "left" | "right" = align ?? "center";
      if (a === "center") {
        if (r.left + r.width / 2 < 150) a = "left";
        else if (window.innerWidth - (r.left + r.width / 2) < 150) a = "right";
      }
      setPos({ x: a === "left" ? r.left : a === "right" ? r.right : r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below, align: a });
    }, 220);
  };
  const hide = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setPos(null);
  };
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  if (!text) return <>{children}</>;
  return (
    <>
      <span ref={ref} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onMouseDown={hide} className={cn(block ? "block" : "inline-flex", className)}>{children}</span>
      {pos && typeof document !== "undefined" && createPortal(
        <div role="tooltip" className="tip-bubble" style={{ left: pos.x, top: pos.y, transform: `translate(${pos.align === "left" ? "0" : pos.align === "right" ? "-100%" : "-50%"}, ${pos.below ? "0" : "-100%"})` }}>
          {text}
          <span className={cn("tip-arrow", pos.below && "tip-arrow-up")} style={{ left: pos.align === "left" ? 14 : pos.align === "right" ? "calc(100% - 14px)" : "50%" }} />
        </div>,
        document.body,
      )}
    </>
  );
}

/** A titled group of boxes, System Settings style: heading, one line of context, then the box. */
export function Section({ title, sub, right, children, className }: { title: string; sub?: Maybe<string>; right?: ReactNode; children: ReactNode; className?: Maybe<string> }) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-end justify-between gap-4 px-0.5">
        <div><h2 className="section-title">{title}</h2>{sub && <p className="section-sub">{sub}</p>}</div>
        {right && <div className="shrink-0 flex items-center gap-2">{right}</div>}
      </div>
      {children}
    </section>
  );
}

/** `tour` names it for the walkthrough to point at (data-tour). */
export function Panel({ children, className, tour }: { children: ReactNode; className?: Maybe<string>; tour?: Maybe<string> }) {
  return <div className={cn("panel", className)} data-tour={tour ?? undefined}>{children}</div>;
}

export function PanelHeader({ title, right, tip }: { title: string; right?: ReactNode; tip?: Maybe<string> }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line px-4 h-11">
      <Tip text={tip} align="left" className="min-w-0"><span className={cn("text-[13px] font-medium text-ink truncate min-w-0", tip && "underline decoration-dotted decoration-line-strong underline-offset-4 cursor-help")}>{title}</span></Tip>
      {right && <span className="shrink-0 flex items-center gap-2">{right}</span>}
    </div>
  );
}

export function Headline({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <h1 className="text-[26px] lg:text-[32px] font-black [font-stretch:118%] tracking-[-0.025em] leading-[1.02] text-ink">{title}</h1>
      {sub && <p className="mt-1 text-[13.5px] text-secondary">{sub}</p>}
    </div>
  );
}

/** A skeleton that sits inside a sentence, for the one part of a line that comes from data. */
export function SkeletonInline({ width }: { width: string }) {
  return <span className="skeleton inline-block align-middle h-[0.8em] rounded" style={{ width }} aria-hidden />;
}

const toneMap = {
  neutral: { pill: "bg-surface-2 text-secondary", dot: "bg-line-strong" },
  gold: { pill: "bg-gold-tint text-gold-ink", dot: "bg-gold" },
  magenta: { pill: "bg-magenta-tint text-magenta", dot: "bg-magenta" },
  violet: { pill: "bg-violet-tint text-violet", dot: "bg-violet" },
  muted: { pill: "bg-surface-2 text-muted", dot: "bg-line-strong" },
  danger: { pill: "bg-danger-tint text-danger", dot: "bg-danger" },
  success: { pill: "bg-success-tint text-success", dot: "bg-success" },
} as const;
export type Tone = keyof typeof toneMap;

export function Tag({ children, tone, className, dot = true, tip }: { children: ReactNode; tone?: Maybe<Tone>; className?: Maybe<string>; dot?: Maybe<boolean>; tip?: Maybe<string> }) {
  const t = toneMap[tone ?? "neutral"];
  const el = (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 h-[22px] text-[12px] font-medium whitespace-nowrap", t.pill, tip && "cursor-help", className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} />}{children}
    </span>
  );
  return tip ? <Tip text={tip}>{el}</Tip> : el;
}

export function Stat({ label, value, suffix, tone, hint, tip }: { label: string; value: ReactNode; suffix?: Maybe<string>; tone?: Maybe<"ink" | "gold" | "magenta" | "violet" | "danger" | "success">; hint?: Maybe<string>; tip?: Maybe<string> }) {
  const color = { ink: "text-ink", gold: "text-gold-ink", magenta: "text-magenta", violet: "text-violet", danger: "text-danger", success: "text-success" }[tone ?? "ink"];
  return (
    <div className="px-4 lg:px-5 py-3.5 lg:py-4 min-w-0">
      <Tip text={tip} align="left"><div className={cn("text-[12px] lg:text-[12.5px] text-secondary leading-tight", tip && "cursor-help")}>{label}</div></Tip>
      <div className={cn("mt-1.5 text-[22px] lg:text-[26px] font-semibold leading-none tracking-[-0.01em] tabular-nums", color)}>
        {value}{suffix && <span className="ml-1.5 text-[13px] font-normal text-muted">{suffix}</span>}
      </div>
      {hint && <div className="mt-1.5 text-[12px] text-muted">{hint}</div>}
    </div>
  );
}

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"> & { variant?: Maybe<"primary" | "ghost" | "outline" | "danger">; size?: Maybe<"sm" | "md">; tip?: Maybe<string>; tipAlign?: Maybe<"center" | "left" | "right"> };
export function Btn({ variant, size, className, children, tip, tipAlign, ...rest }: BtnProps) {
  const reduce = useReducedMotion();
  const v = {
    primary: "bg-ink border-ink text-white hover:bg-[#26262c] hover:border-[#26262c]",
    ghost: "border-transparent text-secondary hover:bg-surface-2 hover:text-ink",
    outline: "border-line-strong bg-surface text-ink hover:bg-surface-2",
    danger: "border-line-strong bg-surface text-danger hover:bg-danger-tint hover:border-danger/30",
  }[variant ?? "outline"];
  const s = size === "sm" ? "h-7 px-2.5 text-[12.5px]" : "";
  const btn = (
    <motion.button whileTap={reduce ? {} : { scale: 0.985 }} transition={{ duration: 0.08 }} className={cn("btn-base", v, s, className)} {...(rest as object)}>
      {children}
    </motion.button>
  );
  return tip ? <Tip text={tip} align={tipAlign}>{btn}</Tip> : btn;
}

export function Empty({ text, hint, action }: { text: string; hint?: Maybe<string>; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center flex flex-col items-center gap-2">
      <div className="text-[13.5px] text-secondary">{text}</div>
      {hint && <div className="text-[12.5px] text-muted max-w-[42ch]">{hint}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// Loading, the Outreach OS way: a panel shows a skeleton in the shape of its content until its data
// is here, never zeros, defaults or an empty state first. Revisits paint from the query cache instantly.

export function Skeleton({ className, style }: { className?: Maybe<string>; style?: Maybe<CSSProperties> }) { return <div className={cn("skeleton", className)} style={style} aria-hidden />; }

/** A bar that sits in a line of text, so it takes exactly that line's height. Give it the text's size classes. */
export function SkeletonText({ width, className }: { width: string; className?: Maybe<string> }) {
  return <span className={cn("block", className)} aria-hidden><span className="skeleton inline-block align-middle h-[0.8em] max-w-full" style={{ width }} /></span>;
}

export function SkeletonRows({ rows = 5 }: { rows?: Maybe<number> }) {
  return (
    <div className="divide-y divide-line" aria-busy>
      {Array.from({ length: rows ?? 5 }).map((_, i) => (
        <div key={i} className="px-4 py-3 flex items-center gap-3"><Skeleton className="h-8 w-8 rounded-full shrink-0" /><div className="flex-1 space-y-2"><Skeleton className={cn("h-3", i % 2 ? "w-[30%]" : "w-[38%]")} /><Skeleton className={cn("h-3", i % 2 ? "w-[64%]" : "w-[72%]")} /></div><Skeleton className="h-3 w-10" /></div>
      ))}
    </div>
  );
}

/** Stands in for plain list rows (a number or label, then text), row for row. */
export function SkeletonLines({ rows = 4 }: { rows?: Maybe<number> }) {
  return (
    <div aria-busy>
      {Array.from({ length: rows ?? 4 }).map((_, i) => (
        <div key={i} className="row"><Skeleton className="h-3.5 w-8" /><Skeleton className={cn("h-3", ["w-[46%]", "w-[58%]", "w-[38%]", "w-[52%]"][i % 4])} /></div>
      ))}
    </div>
  );
}

/** Stands in for a strip of Stat boxes. Pass the same grid classes as the real strip. */
export function SkeletonStats({ n = 4, className }: { n?: Maybe<number>; className?: Maybe<string> }) {
  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 divide-x divide-line", className)} aria-busy>
      {Array.from({ length: n ?? 4 }).map((_, i) => (
        <div key={i} className="px-4 lg:px-5 py-3.5 lg:py-4 min-w-0">
          <SkeletonText width="5rem" className="text-[12px] lg:text-[12.5px] leading-tight" />
          <Skeleton className="mt-1.5 h-[22px] lg:h-[26px] w-16" />
          <SkeletonText width="7rem" className="mt-1.5 text-[12px]" />
        </div>
      ))}
    </div>
  );
}

/** Stands in for labelled inputs: a label line, then an input-sized block (36px, or the height given for that field). */
export function SkeletonFields({ n = 3, cols = 1, tall }: { n?: Maybe<number>; cols?: Maybe<1 | 2>; tall?: Maybe<Record<number, number>> }) {
  return (
    <div className={cols === 2 ? "p-5 grid grid-cols-2 gap-4" : "p-5 space-y-4"} aria-busy>
      {Array.from({ length: n ?? 3 }).map((_, i) => (
        <div key={i}>
          <SkeletonText width={i % 2 ? "6rem" : "9rem"} className="text-[12px]" />
          <div className="skeleton mt-1 w-full rounded-md" style={{ height: tall?.[i] ?? 36 }} aria-hidden />
        </div>
      ))}
    </div>
  );
}

/** Stands in for a chat: bubbles on alternating sides. */
export function SkeletonBubbles({ n = 4 }: { n?: Maybe<number> }) {
  return (
    <div className="flex flex-col gap-3" aria-busy>
      {Array.from({ length: n ?? 4 }).map((_, i) => (
        <Skeleton key={i} className={cn("rounded-2xl sq", i % 2 ? "self-end bg-surface-3 h-10 w-[46%]" : "self-start h-16 w-[64%]")} />
      ))}
    </div>
  );
}

/** A page before it knows who's signed in: a headline and a panel, in skeleton. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <div>
        <SkeletonText width="9rem" className="text-[22px] lg:text-[26px] leading-tight" />
        <SkeletonText width="min(30rem, 85%)" className="mt-1 text-[13.5px]" />
      </div>
      <Panel><SkeletonRows rows={5} /></Panel>
    </div>
  );
}

type Loadable = { isError: boolean; refetch: () => unknown };

/** While data is on its way: the skeleton passed in, or, if the load failed, a way to try again.
 *  `boxed` puts the retry in a panel, for skeletons that are panels themselves. */
export function Pending({ query, boxed, children }: { query: Loadable | Loadable[]; boxed?: Maybe<boolean>; children: ReactNode }) {
  const all = Array.isArray(query) ? query : [query];
  const failed = all.filter((q) => q.isError);
  if (!failed.length) return <>{children}</>;
  return (
    <div className={cn("px-6 py-10 text-center flex flex-col items-center gap-2", boxed && "panel")} role="alert">
      <div className="text-[13.5px] text-secondary">Couldn't load this.</div>
      <div className="text-[12.5px] text-muted">Check the connection, then try again.</div>
      <Btn size="sm" className="mt-2" onClick={() => failed.forEach((q) => q.refetch())}>Try again</Btn>
    </div>
  );
}

const AVATAR_TONES = ["bg-violet-tint text-violet", "bg-gold-tint text-gold-ink", "bg-magenta-tint text-magenta", "bg-success-tint text-success", "bg-surface-3 text-secondary"];
export function Avatar({ name, src, size = 32 }: { name?: Maybe<string | null>; src?: Maybe<string | null>; size?: Maybe<number> }) {
  const n = (name ?? "?").trim();
  const initials = n.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  const tone = AVATAR_TONES[[...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATAR_TONES.length];
  if (src) return <img src={src} alt="" referrerPolicy="no-referrer" className="rounded-[10px] sq object-cover shrink-0" style={{ width: size, height: size }} />;
  return <span className={cn("inline-flex items-center justify-center rounded-[10px] sq font-medium shrink-0", tone)} style={{ width: size, height: size, fontSize: (size ?? 32) * 0.38 }}>{initials}</span>;
}

/** Toasts: one at a time, bottom centre, three seconds. */
type ToastMsg = { id: number; text: string; tone: "ink" | "success" | "danger" };
const listeners = new Set<(t: ToastMsg) => void>();
let toastId = 0;
function emit(text: string, tone: ToastMsg["tone"]) { const t = { id: ++toastId, text, tone }; listeners.forEach((l) => l(t)); }
export const toast = Object.assign((text: string) => emit(text, "ink"), {
  success: (text: string) => emit(text, "success"),
  error: (text: string) => emit(text, "danger"),
});
export function Toaster() {
  const [cur, setCur] = useState<ToastMsg | null>(null);
  useEffect(() => { const l = (t: ToastMsg) => setCur(t); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  useEffect(() => { if (!cur) return; const id = window.setTimeout(() => setCur(null), 3200); return () => window.clearTimeout(id); }, [cur]);
  return (
    <AnimatePresence>{cur && (
      <motion.div key={cur.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }} className="toast" role="status">
        <span className={cn("h-1.5 w-1.5 rounded-full", cur.tone === "success" ? "bg-success" : cur.tone === "danger" ? "bg-danger" : "bg-violet-soft")} />{cur.text}
        <button onClick={() => setCur(null)} className="ml-1 h-7 w-7 rounded-full text-white/70 hover:text-white hover:bg-white/10">×</button>
      </motion.div>
    )}</AnimatePresence>
  );
}

/** A read-only label and value pair. */
export function Field({ label, value, mono }: { label: string; value: ReactNode; mono?: Maybe<boolean> }) {
  return (
    <div className="min-w-0">
      <div className="text-[12px] text-muted">{label}</div>
      <div className={cn("mt-0.5 text-[13.5px] text-ink break-words leading-snug", mono && "font-mono text-[12.5px]")}>{value ?? <span className="text-muted">None</span>}</div>
    </div>
  );
}

/** An editable label above an input. */
export function Labelled({ label, hint, children }: { label: string; hint?: Maybe<string>; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-[12px] text-muted">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-[11.5px] text-muted">{hint}</span>}
    </label>
  );
}

export function Dot({ tone = "violet", pulse }: { tone?: Maybe<"violet" | "gold" | "magenta" | "success" | "danger" | "muted">; pulse?: Maybe<boolean> }) {
  const c = { violet: "bg-violet", gold: "bg-gold", magenta: "bg-magenta", success: "bg-success", danger: "bg-danger", muted: "bg-line-strong" }[tone ?? "violet"];
  return <span className={cn("inline-block h-1.5 w-1.5 rounded-full", c, pulse && "animate-pulse")} />;
}

/** Minimal 16px line icons. */
export function Icon({ name, className }: { name: string; className?: Maybe<string> }) {
  const p: Record<string, ReactNode> = {
    desk: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0113 0" /><circle cx="17" cy="9" r="2.5" /><path d="M16 15.5a5 5 0 015.5 4.5" /></>,
    cap: <><path d="M2 9l10-5 10 5-10 5-10-5z" /><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" /><path d="M22 9v6" /></>,
    approvals: <><path d="M20 6L9 17l-5-5" /></>,
    inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.5 5.1L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.5-6.9A2 2 0 0016.7 4H7.3a2 2 0 00-1.8 1.1z" /></>,
    star: <><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></>,
    runs: <><circle cx="12" cy="12" r="9" /><path d="M10 8l6 4-6 4V8z" /></>,
    settings: <><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" /><path d="M1 14h6M9 8h6M17 16h6" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>,
    spark: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    external: <><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M19 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1h5" /></>,
    copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1" /></>,
    stop: <><rect x="6" y="6" width="12" height="12" rx="2" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chat: <><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></>,
    book: <><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14z" /><path d="M8 7h8M8 11h6" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 014.8.9c0 1.7-2.4 2.1-2.4 3.6" /><path d="M12 17.2v.1" /></>,
    signout: <><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /></>,
    gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8a1 1 0 001 1h12a1 1 0 001-1v-8M12 8v13" /><path d="M12 8S10.5 3 8 3a2.5 2.5 0 000 5h4zM12 8s1.5-5 4-5a2.5 2.5 0 010 5h-4z" /></>,
    plane: <><path d="M10.5 13.5L3 11l1.5-1.5 8 1 4-4.5a1.8 1.8 0 012.5 2.5l-4.5 4 1 8L14 22l-2.5-7.5" /></>,
    qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="M21 15.5l-4.5-4.5L7 20" /></>,
    x: <><path d="M6 6l12 12M18 6L6 18" /></>,
  };
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>{p[name]}</svg>;
}

/** iOS style segmented control. The thumb slides between options. */
export function Segmented<T extends string>({ value, onChange, options, id, tour }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; tip?: Maybe<string>; count?: Maybe<number> }[]; id: string; tour?: Maybe<string> }) {
  return (
    <div className="seg-scroll" data-tour={tour ?? undefined}>
      <div className="seg" role="tablist">
        {options.map((o) => {
          const on = o.value === value;
          const btn = (
            <button key={o.value} type="button" role="tab" aria-selected={on} data-tab={o.value} onClick={() => onChange(o.value)} className={cn(on && "on")}>
              {on && <motion.span layoutId={`seg-${id}`} className="thumb" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <span>{o.label}{o.count != null && o.count > 0 && <span className="ml-1.5 text-[11px] tabular-nums text-muted">{o.count}</span>}</span>
            </button>
          );
          return o.tip ? <Tip key={o.value} text={o.tip} className="shrink-0">{btn}</Tip> : btn;
        })}
      </div>
    </div>
  );
}

/** iOS style switch. */
export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: Maybe<boolean>; label?: Maybe<string> }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="toggle disabled:opacity-40">
      <span className="knob" />
    </button>
  );
}

/** Progress ring: value out of max. */
export function Ring({ value, max, size = 96, stroke = 9, tone = "gold", children }: { value: number; max: number; size?: Maybe<number>; stroke?: Maybe<number>; tone?: Maybe<"gold" | "violet" | "magenta" | "success">; children?: ReactNode }) {
  const S = size ?? 96; const W = stroke ?? 9;
  const r = (S - W) / 2; const c = 2 * Math.PI * r; const pct = max > 0 ? Math.min(1, value / max) : 0;
  const color = { gold: "#f6a855", violet: "#9b42db", magenta: "#c93fa6", success: "#2f8f5b" }[tone ?? "gold"];
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: S, height: S }}>
      <svg width={S} height={S} className="-rotate-90">
        <circle cx={S / 2} cy={S / 2} r={r} stroke="oklch(0.2 0.012 300 / 0.08)" strokeWidth={W} fill="none" />
        <motion.circle cx={S / 2} cy={S / 2} r={r} stroke={color} strokeWidth={W} fill="none" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 0.8, ease: [0.25, 1, 0.5, 1] }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
