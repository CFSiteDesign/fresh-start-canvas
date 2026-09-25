import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useRouterState } from "@tanstack/react-router";

import { ASSISTANT, AssistantChat } from "./AssistantChat";
import { Tip, cn } from "@/components/desk/kit";

/** Floating assistant, bottom right on every desk page except its own. */
export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const name = ASSISTANT;
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname.startsWith("/assistant")) return null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div key="panel" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }} className="fixed bottom-24 right-5 z-40 w-[400px] max-w-[calc(100vw-40px)] h-[560px] max-h-[calc(100vh-140px)] panel flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 h-11">
              <span className="text-[13px] font-medium text-ink">{name}</span>
              <button type="button" onClick={() => setOpen(false)} className="text-[12.5px] text-muted hover:text-ink">Close</button>
            </div>
            <AssistantChat compact />
          </motion.div>
        )}
      </AnimatePresence>
      <Tip text="Ask the AI Assistant about the programme or tell it what to do." align="right">
        <button type="button" onClick={() => setOpen(!open)} className={cn("fixed bottom-6 right-6 z-40 h-12 w-12 rounded-full bg-ink text-white shadow-[0_10px_28px_-10px_rgba(20,10,40,0.6)] inline-flex items-center justify-center", open && "bg-[#26262c]")} aria-label={`Open ${name}`}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></svg>
        </button>
      </Tip>
    </>
  );
}
