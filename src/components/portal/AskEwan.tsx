import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/desk/kit";

export const EWAN = {
  name: "Ewan",
  email: "ewan@madmonkeyhostels.com",
  whatsapp: "+447507789985",
  whatsappShown: "+44 7507 789985",
} as const;

/** WhatsApp or email Ewan, with who's asking already written in. On every portal page. */
export function AskEwan({ name, uni }: { name: string; uni: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const hello = `Hi Ewan, it's ${name.split(" ")[0] || "me"}${uni ? ` (${uni})` : ""}. `;
  const wa = `https://wa.me/${EWAN.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(hello)}`;
  const mail = `mailto:${EWAN.email}?subject=${encodeURIComponent(`Ambassador question${uni ? `: ${uni}` : ""}`)}&body=${encodeURIComponent(hello)}`;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        data-tour="ask-ewan"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="btn-base h-8 px-3 text-[12.5px] rounded-full bg-ink text-white hover:opacity-90"
      >
        <Icon name="chat" className="w-3.5 h-3.5" />
        Ask Ewan
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-30 w-64 rounded-xl sq border border-line bg-surface p-1.5 shadow-[0_8px_30px_oklch(0.2_0.02_300/0.15)]"
        >
          <a
            role="menuitem"
            href={wa}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col rounded-lg px-3 py-2 hover:bg-surface-2"
            onClick={() => setOpen(false)}
          >
            <span className="text-[13.5px] font-medium text-ink">WhatsApp Ewan</span>
            <span className="text-[12px] text-muted">{EWAN.whatsappShown} · quickest</span>
          </a>
          <a
            role="menuitem"
            href={mail}
            className="flex flex-col rounded-lg px-3 py-2 hover:bg-surface-2"
            onClick={() => setOpen(false)}
          >
            <span className="text-[13.5px] font-medium text-ink">Email Ewan</span>
            <span className="text-[12px] text-muted">{EWAN.email}</span>
          </a>
          <p className="px-3 pt-1 pb-1.5 text-[11.5px] text-muted">
            For a student&apos;s question, the Concierge is faster and passes it to Ewan when it
            needs to.
          </p>
        </div>
      )}
    </div>
  );
}
