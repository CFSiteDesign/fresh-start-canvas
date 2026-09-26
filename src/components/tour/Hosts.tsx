import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { EwanIntro } from "@/components/tour/EwanIntro";
import { DESK_STEPS, portalSteps } from "@/components/tour/steps";
import { Tour, type TourEnd } from "@/components/tour/Tour";
import { greetingName, useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { TOUR_EVENT, markTourSeen, shouldAutoShow, skipTourThisSession, type TourKey } from "@/lib/tours";

function useTourState(key: TourKey, eligible: boolean) {
  const { session, loading, toursSeen } = useAuth();
  const userId = session?.user.id;
  const [open, setOpen] = useState(false);

  // First visit: open once the page has had a moment to lay out. Never from a profile that didn't load
  // (toursSeen null), so a flaky request can't start the wrong walkthrough. Replays still work.
  useEffect(() => {
    if (loading || !userId || !eligible || toursSeen === null) return;
    if (!shouldAutoShow(key, userId, toursSeen)) return;
    const t = window.setTimeout(() => setOpen(true), 600);
    return () => window.clearTimeout(t);
  }, [loading, userId, eligible, key, toursSeen]);

  // Replay buttons.
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<TourKey>).detail === key) setOpen(true);
    };
    window.addEventListener(TOUR_EVENT, on);
    return () => window.removeEventListener(TOUR_EVENT, on);
  }, [key]);

  const close = useCallback(
    ({ finished, dontShow }: TourEnd) => {
      setOpen(false);
      if (!userId) return;
      if (finished || dontShow) void markTourSeen(key, userId);
      else skipTourThisSession(key, userId);
    },
    [key, userId],
  );

  return { open, close, userId };
}

/** The desk. Ewan (and the admin test login, which greets as Ewan) gets the welcome act first; any other team login gets a plain welcome. */
export function DeskTour() {
  const { session, role } = useAuth();
  const { open, close, userId } = useTourState("desk", role === "team");
  const [phase, setPhase] = useState<"intro" | "tour">("intro");
  const name = greetingName(session);
  const isEwan = name.toLowerCase() === "ewan";

  // Reset on the way out, so a replay's first frame is already the intro.
  const end = useCallback(
    (e: TourEnd) => {
      setPhase("intro");
      close(e);
    },
    [close],
  );

  if (!open) return null;
  if (isEwan && phase === "intro") {
    return (
      <EwanIntro
        name={name}
        onStart={(dontShow) => {
          if (dontShow && userId) void markTourSeen("desk", userId);
          setPhase("tour");
        }}
        onSkip={(dontShow) => end({ finished: false, dontShow })}
      />
    );
  }
  const steps = isEwan ? DESK_STEPS : [{ title: `Welcome, ${name}`, body: "A quick look round the desk." }, ...DESK_STEPS];
  return <Tour steps={steps} label="Desk tour" onEnd={end} />;
}

/** The ambassador portal: a friendly, straight walkthrough. Team members viewing the portal get a preview of it. */
export function PortalTour() {
  const { session, advisorId, role } = useAuth();
  const { open, close } = useTourState("portal", !!session);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Fetch during the auto-open delay, so the first card already has their name and code.
  const { data: me, isPending } = useQuery({
    queryKey: ["tour-me", advisorId],
    enabled: !!advisorId,
    queryFn: async () => {
      const { data } = await db.from("advisors").select("name, creator_code, code_status").eq("id", advisorId!).maybeSingle();
      return data as { name: string; creator_code: string | null; code_status: string } | null;
    },
  });

  // Step 3 spotlights the Concierge box, which only exists on /portal.
  useEffect(() => {
    if (open && pathname !== "/portal" && pathname !== "/portal/") void navigate({ to: "/portal" });
    // Only when the tour opens; the user can't navigate while it's up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || (advisorId && isPending)) return null;
  const preview = role === "team";
  const firstName = me?.name?.split(" ")[0] ?? (preview ? greetingName(session) : "");
  const code = me?.code_status === "live" ? me.creator_code : null;
  return <Tour steps={portalSteps({ firstName, code, preview })} label="Quick tour" onEnd={close} />;
}
