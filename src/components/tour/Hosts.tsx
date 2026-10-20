import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { EwanIntro } from "@/components/tour/EwanIntro";
import { DESK_STEPS, coachSteps, ideasSteps, portalSteps, studentSteps } from "@/components/tour/steps";
import { Tour, type TourEnd, type TourPath, type TourRoute } from "@/components/tour/Tour";
import type { PortalBase } from "@/components/portal/Frame";
import { useViewAs } from "@/components/portal/viewAs";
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
  const { open, close, userId } = useTourState("desk-flow", role === "team");
  const navigate = useNavigate();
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
          if (dontShow && userId) void markTourSeen("desk-flow", userId);
          setPhase("tour");
        }}
        onSkip={(dontShow) => end({ finished: false, dontShow })}
      />
    );
  }
  const steps = isEwan ? DESK_STEPS : [{ title: `Welcome, ${name}`, body: "A quick look round the desk." }, ...DESK_STEPS];
  return <Tour steps={steps} label="Desk tour" onEnd={end} go={(to) => void navigate({ to: to as TourRoute })} />;
}

/** The giveaway and the uni trip pages. Opens once, the first time someone on the team visits either page,
 *  and only after the main desk tour is out of the way so the two never open together. */
export function StudentsTour() {
  const { session, role, toursSeen } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const userId = session?.user.id;
  const onPage = pathname.startsWith("/giveaway") || pathname.startsWith("/trips");
  const deskDone = !!userId && toursSeen !== null && !shouldAutoShow("desk-flow", userId, toursSeen);
  const { open, close } = useTourState("students", role === "team" && onPage && deskDone);
  const navigate = useNavigate();
  if (!open) return null;
  return <Tour steps={studentSteps(greetingName(session))} label="Giveaway and uni trip tour" onEnd={close} go={(to) => void navigate({ to: to as TourRoute })} />;
}

/** The ambassador portal: a friendly, straight walkthrough. Team members viewing the portal get a preview of it.
 *  The demo passes its base, its example ambassador, and auto=false (it only opens from the Tour button). */
export function PortalTour({ base = "/portal", persona, auto = true }: { base?: PortalBase; persona?: { firstName: string; code: string } | undefined; auto?: boolean }) {
  const { session, advisorId: ownAdvisor, role } = useAuth();
  // The team viewing as one ambassador sees that ambassador's name and code; viewing a whole uni, the plain preview.
  const view = useViewAs()?.view ?? null;
  const advisorId = view?.kind === "ambassador" ? view.id : view?.kind === "uni" ? null : ownAdvisor;
  const { open, close } = useTourState("ambassador-tour", auto && !!session);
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

  // The tour starts on the Concierge page; later steps open their own pages.
  useEffect(() => {
    if (open && pathname !== base && pathname !== `${base}/`) void navigate({ to: base });
    // Only when the tour opens; the user can't navigate while it's up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || (!persona && advisorId && isPending)) return null;
  const preview = !persona && role === "team" && !advisorId;
  const firstName = persona?.firstName ?? me?.name?.split(" ")[0] ?? (preview ? (view?.kind === "uni" ? "" : greetingName(session)) : "");
  const code = persona ? persona.code : me?.code_status === "live" ? me.creator_code : null;
  return <Tour steps={portalSteps({ firstName, code, preview, base })} label="Ambassador tour" onEnd={close} go={(to: TourPath) => void navigate({ to: to as "/portal" })} />;
}

/** The Deal coach and Content ideas deep dives. They only open from their Deep dive buttons (and the main tour points to them). */
export function PortalDeepDives({ base = "/portal" }: { base?: PortalBase }) {
  const coach = useTourState("coach-deep-dive", false);
  const ideas = useTourState("ideas-deep-dive", false);
  const navigate = useNavigate();
  const go = (to: TourPath) => void navigate({ to: to as "/portal" });
  if (coach.open) return <Tour steps={coachSteps(base)} label="Deal coach deep dive" onEnd={coach.close} go={go} />;
  if (ideas.open) return <Tour steps={ideasSteps(base)} label="Content ideas deep dive" onEnd={ideas.close} go={go} />;
  return null;
}
