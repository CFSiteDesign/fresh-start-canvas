import { Fragment, type ReactNode } from "react";

import { Btn, Icon, Tag, Tip, cn, toast } from "@/components/desk/kit";
import { EWAN } from "@/components/portal/AskEwan";
import { copy, parseSections, plain, type ConciergeMessage } from "@/lib/concierge";

/** Bold (**x**) and line breaks, nothing else. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

export function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  return (
    <Btn size="sm" onClick={async () => { await copy(plain(text)); toast.success("Copied."); }} tip="Copies plain text to paste anywhere.">
      {label}
    </Btn>
  );
}

function ShareBtn({ url, text }: { url: string; text?: string }) {
  const can = typeof navigator !== "undefined" && "share" in navigator;
  if (!can) return null;
  return (
    <Btn size="sm" onClick={() => navigator.share({ url, ...(text ? { text } : {}) }).catch(() => {})} tip="Opens the share sheet. On an iPhone that includes AirDrop.">
      Share
    </Btn>
  );
}

export function LinkCard({ url, caption, label = "Booking link" }: { url: string; caption?: ReactNode; label?: string }) {
  return (
    <div className="rounded-xl sq border border-line bg-surface p-3.5 space-y-2">
      <div className="flex items-center gap-2">
        <Tag tone="success">{label}</Tag>
        {caption}
      </div>
      <div className="mono text-secondary break-all">{url}</div>
      <div className="flex gap-2">
        <CopyBtn text={url} label="Copy link" />
        <ShareBtn url={url} />
        <a href={url} target="_blank" rel="noreferrer" className="btn-base border-transparent text-secondary hover:bg-surface-2 hover:text-ink h-7 px-2.5 text-[12.5px]">Open <Icon name="external" className="w-3.5 h-3.5" /></a>
      </div>
    </div>
  );
}

/** One Concierge reply, laid out as Ewan's sections: internal read, the draft to send, the lead card, the escalation. */
export function ConciergeReply({ message }: { message: ConciergeMessage }) {
  const sections = parseSections(message.body);
  const leads = message.meta?.leads ?? [];
  const links = message.meta?.links ?? [];
  const blocked = message.meta?.blocked ?? [];
  return (
    <div className="w-full max-w-[640px] space-y-2.5">
      {sections.map((s, i) => {
        if (s.kind === "draft") {
          return (
            <div key={i} className="rounded-xl sq border border-line bg-surface p-4 space-y-2.5 shadow-[0_1px_2px_oklch(0.2_0.02_300/0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-secondary">{s.title}</span>
                <CopyBtn text={s.body} />
              </div>
              <p className="text-[14px] leading-[1.6] text-ink whitespace-pre-wrap"><Rich text={s.body} /></p>
            </div>
          );
        }
        if (s.kind === "lead" || s.kind === "escalate") {
          const saved = leads.some((l) => (s.kind === "lead" ? l.kind === "lead" : l.kind === "escalation"));
          return (
            <div key={i} className="rounded-xl sq bg-surface-2 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-secondary">{s.title}</span>
                <div className="flex items-center gap-2">
                  {saved ? (
                    <Tip text={s.kind === "lead" ? "Saved on Ewan's Leads page." : "On Ewan's list, and he's emailed it. WhatsApp it too if it's urgent."}><Tag tone="success">{s.kind === "lead" ? "Saved to leads" : "Sent to Ewan"}</Tag></Tip>
                  ) : (
                    <CopyBtn text={s.body} />
                  )}
                  {s.kind === "escalate" && (
                    <a
                      href={`https://wa.me/${EWAN.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`${plain(s.body)}\n\nThe chat: ${typeof window === "undefined" ? "" : window.location.origin}/transcripts/${message.thread_id}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2 h-7 px-2.5 text-[12.5px]"
                    >
                      WhatsApp Ewan
                    </a>
                  )}
                </div>
              </div>
              <pre className="mono text-ink whitespace-pre-wrap leading-[1.55]">{plain(s.body)}</pre>
            </div>
          );
        }
        return (
          <div key={i} className={cn("text-[13.5px] leading-[1.55] whitespace-pre-wrap", s.kind === "internal" ? "text-secondary" : "text-ink")}>
            {s.title && <div className="text-[12px] font-medium text-muted mb-1">{s.title}</div>}
            <Rich text={s.body} />
          </div>
        );
      })}
      {links.map((u) => <LinkCard key={u} url={u} />)}
      {blocked.length > 0 && (
        <Tip text="Couldn't be verified, so taken out. Ask Ewan first." align="left">
          <div className="text-[12px] text-gold-ink cursor-help">Held back {blocked.length} unverified figure{blocked.length === 1 ? "" : "s"}.</div>
        </Tip>
      )}
    </div>
  );
}
