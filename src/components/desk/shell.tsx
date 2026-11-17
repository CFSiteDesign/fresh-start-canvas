import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { DeskTour, StudentsTour } from "@/components/tour/Hosts";
import { startTour } from "@/lib/tours";
import { Icon, Tip, Toaster } from "@/components/desk/kit";
import { TO_SEND } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

type NavTo = "/" | "/assistant" | "/concierge" | "/leads" | "/facts" | "/ambassadors" | "/scoreboard" | "/prospects" | "/universities" | "/queue" | "/giveaway" | "/trips" | "/settings" | "/demo" | "/portal";

const NAV: readonly [string, NavTo, string, string, string][] = [
  ["Work", "/", "Desk", "desk", "Today's status and what needs a person."],
  ["Work", "/assistant", "AI Assistant", "spark", "Ask about the data or tell it what to do."],
  ["Concierge", "/concierge", "Concierge", "chat", "Draft traveller replies with live prices."],
  ["Concierge", "/leads", "Leads", "inbox", "Leads and unanswered Concierge questions."],
  ["Concierge", "/facts", "Facts", "book", "What the Concierge is allowed to say."],
  ["Ambassadors", "/ambassadors", "Ambassadors", "star", "Who's active, their leads and chats."],
  ["Ambassadors", "/scoreboard", "Scoreboard", "approvals", "Who's active, sign-ups and bookings, and who needs a nudge."],
  ["Ambassadors", "/portal", "Ambassador view", "external", "The portal as each ambassador, or each uni, sees it."],
  ["Recruiting", "/universities", "Universities", "cap", "Target unis. Find students searches each one."],
  ["Recruiting", "/prospects", "Prospects", "users", "Students found or added, with a fit call."],
  ["Recruiting", "/queue", "Queue", "approvals", "First messages to copy and send from the app."],
  ["Students", "/giveaway", "Giveaway", "gift", "Entrants to WhatsApp, the draws, poster codes."],
  ["Students", "/trips", "Uni trips", "plane", "Each uni's trip, bookings, ladders, commission."],
  ["System", "/settings", "Settings", "settings", "The brief, the sign-off, follower rules, team logins."],
];
const GROUPS = ["Work", "Concierge", "Ambassadors", "Recruiting", "Students", "System"] as const;

function useBadges(enabled: boolean) {
  useLiveTables(["dm_queue"], [["badges"]], enabled);
  return useQuery({
    queryKey: ["badges"],
    enabled,
    queryFn: async () => {
      const { count: toSend } = await supabase.from("dm_queue").select("id", { count: "exact", head: true }).in("status", TO_SEND);
      return { "/queue": toSend ?? 0 } as Partial<Record<NavTo, number>>;
    },
    refetchInterval: 30000,
  });
}

/** The desk frame. Not ready while the session is being checked: the rail is already in place and the
 *  page shows its skeleton, so nothing jumps when the session arrives. */
export function Shell({ children, ready = true }: { children: ReactNode; ready?: boolean | undefined }) {
  const navigate = useNavigate();
  const { data: badges } = useBadges(ready);
  // The page on screen, not the one on its way: a click changes the address at once while the new page's code
  // can still be loading, and keying the fade on the address faded the old page in again first (a flash).
  const pathname = useRouterState({ select: (s) => (s.resolvedLocation ?? s.location).pathname });
  const route = pathname.split("/")[1] || "desk";
  const firstRoute = useRef(route);
  const reduce = useReducedMotion();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior }); }, [route]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/admin" });
  }

  return (
    <div className="amb amb-desk min-h-screen flex relative">
      <div className="atmosphere" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /></div>
      <aside className="w-[72px] lg:w-[236px] shrink-0 sticky top-0 h-screen p-3 pr-0 z-10">
        <div className="glass amb-rail rounded-[22px] h-full flex flex-col">
          <div className="min-h-14 shrink-0 px-2 lg:px-5 pt-3 pb-2 flex items-center justify-center lg:justify-start">
            <Link to="/" aria-label="UNI Advisors, Mad Monkey" className="flex flex-col items-center lg:items-start gap-1">
              <img src="/brand/mad-monkey-mark.png" alt="" width={40} height={32} className="h-8 w-10 max-w-none object-contain lg:hidden" />
              <img src="/stories/logo-white.png" alt="" width={113} height={34} className="hidden lg:block h-[34px] w-auto max-w-none object-contain" />
              <span className="hidden lg:block text-[11.5px] font-medium text-muted">UNI Advisors</span>
            </Link>
          </div>
          <nav className="px-2 lg:px-3 mt-1 space-y-0.5 flex-1 min-h-0 overflow-y-auto [scrollbar-width:thin]">
            {GROUPS.map((g) => (
              <div key={g} className="space-y-0.5">
                <div className="nav-group hidden lg:block">{g}</div><div className="lg:hidden h-2" />
                {NAV.filter((n) => n[0] === g).map(([, to, label, icon, tip]) => {
                  const n = badges?.[to] ?? 0;
                  return (
                    <Tip key={to} text={`${label}. ${tip}`} align="left" block>
                      <Link to={to} activeOptions={{ exact: to === "/" }} className="nav-item justify-center lg:justify-start px-0 lg:px-2.5 relative" activeProps={{ className: "nav-item active justify-center lg:justify-start px-0 lg:px-2.5 relative" }}>
                        <Icon name={icon} className="text-muted shrink-0" />
                        <span className="hidden lg:inline">{label}</span>
                        {n > 0 && <span className="absolute top-0.5 right-1 lg:static lg:ml-auto text-[10.5px] lg:text-[11.5px] font-medium tabular-nums text-secondary bg-surface border border-line rounded-full px-1 lg:px-1.5 min-w-[18px] lg:min-w-[20px] text-center leading-[16px] lg:leading-normal">{n}</span>}
                      </Link>
                    </Tip>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="shrink-0 px-2 lg:px-5 py-4 space-y-2">
            <Tip text="Take the tour" align="left" block>
              <button type="button" data-tour="replay" onClick={() => startTour("desk-flow")} aria-label="Take the tour" className="text-[12px] text-secondary hover:text-ink w-full flex items-center justify-center lg:justify-start gap-2"><Icon name="help" className="w-4 h-4 lg:hidden" /><span className="hidden lg:inline">Take the tour</span></button>
            </Tip>
            <Tip text="Sign out" align="left" block>
              <button type="button" onClick={signOut} aria-label="Sign out" className="text-[12px] text-muted hover:text-ink w-full flex items-center justify-center lg:justify-start"><Icon name="signout" className="w-4 h-4 lg:hidden" /><span className="hidden lg:inline">Sign out</span></button>
            </Tip>
          </div>
        </div>
      </aside>
      <main className="flex-1 min-w-0 relative z-[1]">
        <motion.div key={route} initial={reduce || firstRoute.current === route ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22, ease: "easeOut" }} className="mx-auto max-w-[1180px] px-5 pt-14 pb-28 lg:px-10 lg:pt-16">
          {children}
        </motion.div>
      </main>
      {ready && <AssistantWidget />}
      {ready && <DeskTour />}
      {ready && <StudentsTour />}
      <Toaster />
    </div>
  );
}
