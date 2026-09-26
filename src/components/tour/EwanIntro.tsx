import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Btn } from "@/components/desk/kit";
import { useModal } from "@/components/tour/useModal";

// The desk's opening act: a warm welcome, a kiss blown at the screen, a wink,
// then straight back to business. Click anywhere to fast-forward.

type Stage = 0 | 1 | 2 | 3;
const FACE: Record<Stage, string> = { 0: "\u{1F60A}", 1: "\u{1F618}", 2: "\u{1F609}", 3: "\u{1F9D0}" };
const TIMES = [1100, 3300, 4700] as const; // smile -> kiss -> wink -> serious

export function EwanIntro({ name, onStart, onSkip }: { name: string; onStart: (dontShow: boolean) => void; onSkip: (dontShow: boolean) => void }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>(reduce ? 3 : 0);
  const [dontShow, setDontShow] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Modal from the first frame: the page behind is inert and focus comes in straight away.
  useModal(rootRef);
  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  // "Show me around" takes focus the moment it actually mounts (it arrives after an exit animation).
  const focusOnMount = useCallback((el: HTMLButtonElement | null) => {
    el?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (reduce) return;
    const timers = TIMES.map((t, n) => window.setTimeout(() => setStage((s) => (s < n + 1 ? ((n + 1) as Stage) : s)), t));
    return () => timers.forEach(window.clearTimeout);
  }, [reduce]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip(dontShow);
      // Enter or Space on the backdrop fast-forwards the act, same as a click.
      else if ((e.key === "Enter" || e.key === " ") && e.target === rootRef.current && stage < 3) {
        e.preventDefault();
        setStage(3);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onSkip, dontShow, stage]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ewan-intro-title"
      tabIndex={-1}
      className="on-dark fixed inset-0 z-[2147482000] flex items-center justify-center overflow-hidden bg-[oklch(0.16_0.02_300/0.8)] backdrop-blur-md px-6 outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      onClick={() => stage < 3 && setStage(3)}
    >
      {/* A soft glow behind the face, the brand gradient kept faint. */}
      <div aria-hidden className="pointer-events-none absolute h-[520px] w-[520px] rounded-full opacity-40 blur-[90px]" style={{ background: "radial-gradient(closest-side, #f6a855, #c93fa6 55%, transparent)" }} />

      <button type="button" onClick={(e) => { e.stopPropagation(); onSkip(dontShow); }} className="absolute right-5 top-5 text-[12.5px] text-white/60 hover:text-white">
        Skip
      </button>

      {/* Little hearts drifting up while the kiss flies. */}
      <AnimatePresence>
        {stage === 1 &&
          [-70, 10, 80].map((x, n) => (
            <motion.span
              key={`heart-${n}`}
              aria-hidden
              className="pointer-events-none absolute select-none text-[26px]"
              initial={{ opacity: 0, x, y: 20, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0], y: -170 - n * 30, scale: 1.1 }}
              transition={{ duration: 1.8, delay: 0.25 + n * 0.22, ease: "easeOut" }}
            >
              {"❤️"}
            </motion.span>
          ))}
      </AnimatePresence>

      <div className="relative z-[1] flex max-w-[460px] flex-col items-center text-center" onClick={(e) => stage === 3 && e.stopPropagation()}>
        <div className="relative h-[112px] w-[112px]">
          <AnimatePresence mode="popLayout" initial={false}>
            {/* Outer layer pops each face in and out (spring, two frames); inner layer does the gesture (tween, keyframes). */}
            <motion.span
              key={stage}
              aria-hidden
              className="absolute inset-0 flex items-center justify-center select-none text-[96px] leading-none"
              initial={reduce ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 20 }}
            >
              <motion.span
                className="inline-block"
                animate={reduce ? {} : stage === 1 ? { scale: [1, 1.1, 1], x: [0, 8, 0] } : stage === 2 ? { rotate: [0, -14, 0], scale: [1, 1.12, 1] } : {}}
                transition={{ duration: 0.7, ease: "easeInOut", delay: 0.12 }}
              >
                {FACE[stage]}
              </motion.span>
            </motion.span>
          </AnimatePresence>
          {/* Sparkle on the wink. */}
          <AnimatePresence>
            {stage === 2 && (
              <motion.span
                key="sparkle"
                aria-hidden
                className="pointer-events-none absolute -right-3 -top-2 text-[30px]"
                initial={{ scale: 0, rotate: -30, opacity: 0 }}
                animate={{ scale: [0, 1.3, 1], rotate: 0, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ duration: 0.45 }}
              >
                {"✨"}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <motion.h1
          id="ewan-intro-title"
          className="mt-5 text-[34px] sm:text-[40px] font-semibold tracking-[-0.02em] text-white"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: reduce ? 0 : 0.15 }}
        >
          Welcome, {name}
        </motion.h1>

        <AnimatePresence mode="wait">
          {stage < 3 ? (
            <motion.p key="tease" className="mt-2 text-[14px] text-white/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              {stage === 1 ? "Mwah." : stage === 2 ? "You've still got it." : "Oh, hello you."}
            </motion.p>
          ) : (
            <motion.div key="serious" className="mt-2 flex flex-col items-center" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <p className="text-[15px] text-white/85">Ahem. Right, the serious bit.</p>
              <p className="mt-1 text-[13.5px] text-white/80">Two minutes and you'll know your way around the desk.</p>
              <div className="mt-6 flex items-center gap-2">
                <Btn variant="outline" className="h-9 px-4 border-white/20 bg-white/10 text-white hover:bg-white/15" onClick={() => onSkip(dontShow)}>
                  Skip for now
                </Btn>
                <button
                  ref={focusOnMount}
                  type="button"
                  onClick={() => onStart(dontShow)}
                  className="btn-base h-9 px-4 border-white bg-white text-ink hover:bg-white/90"
                >
                  Show me around
                </button>
              </div>
              <label className="mt-4 flex items-center gap-2 text-[12.5px] text-white/70 cursor-pointer select-none">
                <input type="checkbox" className="h-3.5 w-3.5 accent-white" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
                Don't show again
              </label>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* The kiss: puckers first, then launches from the mouth straight at the viewer, in front of
          everything, smacks the glass, hangs there a beat and fades. Blur at full size reads as "right up close". */}
      <AnimatePresence>
        {stage === 1 && (
          <motion.span
            key="kiss"
            aria-hidden
            className="pointer-events-none absolute z-[2] select-none leading-none"
            style={{ fontSize: 300 }}
            initial={{ scale: 0.08, opacity: 0, y: -70, rotate: 0 }}
            animate={{ scale: [0.08, 0.08, 3.1, 3.1, 3.3], opacity: [0, 1, 0.92, 0.85, 0], y: [-70, -70, 20, 20, 20], rotate: [0, 0, -12, -12, -12], filter: ["blur(0px)", "blur(0px)", "blur(2px)", "blur(2px)", "blur(4px)"] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.1, times: [0, 0.16, 0.46, 0.8, 1], ease: "easeOut" }}
          >
            {"\u{1F48B}"}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>,
    document.body,
  );
}
