import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/components/desk/kit";

// The portal's own pieces, in the ALL IN look (styles.css, .amb). The desk kit still works inside the portal and
// follows the same colours; these are for the parts that should feel like the ALL IN site rather than a dashboard.

/** The top of a page: a small line over a big wide title, then one line of context. */
export function PageHead({
  eyebrow,
  title,
  sub,
  right,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4 flex-wrap", className)}>
      <div className="min-w-0 max-w-[720px]">
        {eyebrow && <div className="amb-eyebrow text-[#0B6B60] mb-2">{eyebrow}</div>}
        <h1 className="amb-display text-[34px] sm:text-[44px] text-ink">{title}</h1>
        {sub && (
          <p className="mt-2.5 text-[15px] leading-[1.55] text-secondary max-w-[60ch]">{sub}</p>
        )}
      </div>
      {right && <div className="shrink-0 flex items-center gap-2">{right}</div>}
    </div>
  );
}

/** A section heading inside a page. */
export function Heading({
  title,
  sub,
  right,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="amb-title text-[21px] sm:text-[24px] text-ink">{title}</h2>
        {sub && <p className="mt-1 text-[13.5px] leading-[1.5] text-secondary">{sub}</p>}
      </div>
      {right && <div className="shrink-0 flex items-center gap-2">{right}</div>}
    </div>
  );
}

/** One pill per step, filled up to `value`, the next one pulsing. */
export function Pips({
  value,
  max,
  light,
  className,
}: {
  value: number;
  max: number;
  light?: boolean;
  className?: string;
}) {
  const n = Math.max(1, max);
  return (
    <div
      className={cn("amb-pips", light && "amb-light", className)}
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      aria-hidden
    >
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={cn("amb-pip", i < value && "on", i === value && "next")} />
      ))}
    </div>
  );
}

/** A round initial, coloured from the name so the same person always looks the same. */
export function Face({
  name,
  size = 40,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const palette = ["#FFB238", "#1BC4AF", "#FF6A4D", "#F6E7C1", "#B9A6FF", "#9ED8C6", "#FFD39A"];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bg = palette[h % palette.length]!;
  const letter = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span
      className={cn(
        "inline-grid place-items-center rounded-full font-black text-[#0E2B26] shrink-0 select-none",
        className,
      )}
      style={{
        width: size,
        height: size,
        background: bg,
        fontSize: Math.round(size * 0.42),
        fontStretch: "115%",
      }}
      aria-hidden
    >
      {letter}
    </span>
  );
}

/** A big number with its label: for the stats strips. */
export function Figure({
  value,
  label,
  hint,
  tone = "ink",
  className,
}: {
  value: ReactNode;
  label: ReactNode;
  hint?: ReactNode;
  tone?: "ink" | "amber" | "lagoon" | "coral" | "mist";
  className?: string;
}) {
  const color = {
    ink: "text-ink",
    amber: "text-[#FFB238]",
    lagoon: "text-[#0B6B60]",
    coral: "text-[#D9472C]",
    mist: "text-[#F3F7F2]",
  }[tone];
  return (
    <div className={cn("min-w-0", className)}>
      <div className={cn("amb-num text-[30px] sm:text-[34px]", color)}>{value}</div>
      <div className="mt-1.5 text-[12.5px] font-semibold leading-tight opacity-80">{label}</div>
      {hint && <div className="mt-0.5 text-[12px] leading-tight opacity-60">{hint}</div>}
    </div>
  );
}

/** "Copied" for a moment after a copy. Returns false when the browser said no. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** WhatsApp with the words ready, and the person picks the chat. */
export function whatsappShare(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function instagramProfile(handle: string) {
  const h = handle.replace(/^@/, "").trim();
  return `https://instagram.com/${encodeURIComponent(h)}`;
}

/** "2h ago", "3d ago". */
export function ago(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "";
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86_400 * 7) return `${Math.floor(s / 86_400)}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** For a sheet: focus moves into it when it opens and back where it was when it closes, Escape closes it, and the
 *  page behind doesn't scroll. Put the returned ref on the sheet, with tabIndex={-1}. */
export function useSheet(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return ref;
}

/** Copy right now, inside the tap, and know at once whether it worked (copyText can only say so later). For a link
 *  that should only open once the words are on the clipboard. Also starts the modern clipboard copy, as a backup. */
export function copyNow(text: string) {
  if (typeof document === "undefined") return false;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("aria-hidden", "true");
  // 16px so an iPhone doesn't zoom in; off to the side but still selectable.
  ta.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0;font-size:16px";
  document.body.appendChild(ta);
  const before = document.activeElement as HTMLElement | null;
  let ok = false;
  try {
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  before?.focus?.({ preventScroll: true });
  if (navigator.clipboard?.writeText)
    void navigator.clipboard.writeText(text).catch(() => undefined);
  return ok;
}
