import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Maybe<T> = T | undefined;

export function PageHeader({ title, blurb, actions }: { title: string; blurb?: Maybe<string>; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {blurb && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{blurb}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, blurb, children, className }: { title?: Maybe<string>; blurb?: Maybe<string>; children: ReactNode; className?: Maybe<string> }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card", className)}>
      {(title || blurb) && (
        <header className="border-b border-border px-4 py-3">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {blurb && <p className="mt-0.5 text-xs text-muted-foreground">{blurb}</p>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export type Tone = "neutral" | "ok" | "warn" | "bad" | "accent";

const TONE: Record<Tone, string> = {
  neutral: "bg-secondary text-foreground",
  ok: "bg-ok/15 text-ok",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  accent: "bg-primary/20 text-white",
};

export function Pill({ tone, children, title, className }: { tone?: Maybe<Tone>; children: ReactNode; title?: Maybe<string>; className?: Maybe<string> }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", TONE[tone ?? "neutral"], className)}>
      {children}
    </span>
  );
}

export function Empty({ title, blurb }: { title: string; blurb?: Maybe<string> }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <p className="text-sm font-medium">{title}</p>
      {blurb && <p className="mt-1 text-xs text-muted-foreground">{blurb}</p>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: Maybe<string>; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: Maybe<string>; tone?: Maybe<Tone> }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold", tone === "ok" && "text-ok", tone === "warn" && "text-warn", tone === "bad" && "text-bad")}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Avatar({ src, text, size = 36 }: { src?: string | null | undefined; text: string; size?: number }) {
  return src ? (
    <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} referrerPolicy="no-referrer" />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold" style={{ width: size, height: size }}>
      {text}
    </span>
  );
}

export const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none";
