import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { DeskTour } from "@/components/tour/Hosts";
import { startTour } from "@/lib/tours";
import { Icon, Tip, Toaster, cn } from "@/components/desk/kit";
import { engineAlive, timeAgo, type Account } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

type NavTo = "/" | "/assistant" | "/concierge" | "/leads" | "/facts" | "/ambassadors" | "/prospects" | "/universities" | "/queue" | "/inbox" | "/engine" | "/settings" | "/portal";

const NAV: readonly [string, NavTo, string, string, string][] = [
  ["Work", "/", "Desk", "desk", "Today's status and what needs a person."],
  ["Work", "/assistant", "AI Assistant", "spark", "Ask about the data or tell it what to do."],
  ["Concierge", "/concierge", "Concierge", "chat", "Draft traveller replies with live prices."],
  ["Concierge", "/leads", "Leads", "inbox", "Leads and unanswered Concierge questions."],
  ["Concierge", "/facts", "Facts", "book", "What the Concierge is allowed to say."],
  ["Ambassadors", "/ambassadors", "Ambassadors", "star", "Who's active, their leads and chats."],
  ["Ambassadors", "/portal", "Ambassador view", "external", "The portal as an ambassador sees it."],
  ["Recruiting", "/universities", "Universities", "cap", "Target unis and the seeds the engine uses."],
  ["Recruiting", "/prospects", "Prospects", "users", "Students the engine found, with a fit call."],
  ["Recruiting", "/queue", "Queue", "approvals", "First messages waiting for your approval."],
  ["Recruiting", "/inbox", "Inbox", "inbox", "Instagram replies, with a read and a draft."],
  ["System", "/engine", "Engine", "runs", "The worker running the Instagram account."],
  ["System", "/settings", "Settings", "settings", "The brief, FAQ, sign-off, caps and hours."],
];
const GROUPS = ["Work", "Concierge", "Ambassadors", "Recruiting", "System"] as const;

export function useAccount(enabled = true) {
  useLiveTables(["ig_accounts"], [["account"]], enabled);
  return useQuery({
    queryKey: ["account"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("ig_accounts").select("*").order("created_at").limit(1);
      if (error) throw error;
      return (data?.[0] as Account | undefined) ?? null;
    },
    refetchInterval: 60000,
  });
}

function useBadges(enabled: boolean) {
  useLiveTables(["dm_queue", "conversations"], [["badges"]], enabled);
  return useQuery({
    queryKey: ["badges"],
    enabled,
    queryFn: async () => {
      const [{ count: drafts }, { count: unread }] = await Promise.all([
        supabase.from("dm_queue").select("id", { count: "exact", head: true }).eq("status", "draft"),
        supabase.from("conversations").select("id", { count: "exact", head: true }).eq("unread", true),
      ]);
      return { "/queue": drafts ?? 0, "/inbox": unread ?? 0 } as Partial<Record<NavTo, number>>;
    },
    refetchInterval: 30000,
  });
}

/** The desk frame. Not ready while the session is being checked: the rail is already in place and the
 *  page shows its skeleton, so nothing jumps when the session arrives. */
export function Shell({ children, ready = true }: { children: ReactNode; ready?: boolean | undefined }) {
  const navigate = useNavigate();
  const accountQ = useAccount(ready);
  const account = accountQ.data;
  const { data: badges } = useBadges(ready);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const route = pathname.split("/")[1] || "desk";
  const firstRoute = useRef(route);
  const reduce = useReducedMotion();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior }); }, [route]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/admin" });
  }

  return (
    <div className="min-h-screen flex relative">
      <div className="atmosphere" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /></div>
      <Island account={account} failed={accountQ.isError} />
      <aside className="w-[72px] lg:w-[236px] shrink-0 sticky top-0 h-screen p-3 pr-0 z-10">
        <div className="glass rounded-[22px] h-full flex flex-col">
          <div className="min-h-14 shrink-0 px-2 lg:px-5 pt-3 pb-2 flex items-center justify-center lg:justify-start">
            <Link to="/" aria-label="UNI Advisors, Mad Monkey" className="flex flex-col items-center lg:items-start gap-1">
              <img src="/brand/mad-monkey-mark.png" alt="" width={40} height={32} className="h-8 w-10 max-w-none object-contain lg:hidden" />
              <img src="/brand/mad-monkey-wordmark.png" alt="" width={108} height={34} className="hidden lg:block h-[34px] w-[108px] max-w-none object-contain" />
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
            {account && <div className="hidden lg:block text-[12px] text-muted truncate">@{account.username}</div>}
            <Tip text="Take the tour" align="left" block>
              <button type="button" data-tour="replay" onClick={() => startTour("desk")} aria-label="Take the tour" className="text-[12px] text-secondary hover:text-ink w-full flex items-center justify-center lg:justify-start gap-2"><Icon name="help" className="w-4 h-4 lg:hidden" /><span className="hidden lg:inline">Take the tour</span></button>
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
      <Toaster />
    </div>
  );
}

/** The engine's state, floating top centre. Click goes to the Engine page. Undefined account = still loading. */
function Island({ account, failed }: { account: Account | null | undefined; failed: boolean }) {
  const reduce = useReducedMotion();
  if (account === undefined && failed) {
    return (
      <motion.div layout className="island" transition={{ type: "spring", stiffness: 400, damping: 36 }}>
        <Tip text="Couldn't read the engine's status. It retries by itself." align="center">
          <Link to="/engine" className="flex items-center gap-2.5"><span className="h-2 w-2 rounded-full bg-white/35" /><span className="whitespace-nowrap">Engine status unavailable</span></Link>
        </Tip>
      </motion.div>
    );
  }
  if (account === undefined) {
    return (
      <motion.div layout className="island" transition={{ type: "spring", stiffness: 400, damping: 36 }} role="status" aria-label="Checking the engine">
        <span className="h-2 w-2 rounded-full bg-white/25" />
        <span className="h-2.5 w-28 rounded-full bg-white/15 animate-pulse" />
      </motion.div>
    );
  }
  const alive = engineAlive(account);
  const state = !account ? "setup" : !alive ? "offline" : account.status === "active" ? "running" : account.status === "cooldown" ? "cooldown" : "paused";
  const label = { setup: "Engine not set up", offline: `Engine offline, seen ${timeAgo(account?.last_seen_at)}`, running: "Engine running", cooldown: "Engine cooling down", paused: "Engine paused" }[state];
  const dot = { setup: "bg-white/35", offline: "bg-white/35", running: "bg-success", cooldown: "bg-gold", paused: "bg-danger" }[state];
  const tip = {
    setup: "Start the engine where the Instagram session lives.",
    offline: "No heartbeat in two minutes. Worker not running.",
    running: "Sends approved messages in sending hours, checks the inbox.",
    cooldown: account?.status_reason ?? "Instagram asked for a short wait. It resumes by itself.",
    paused: account?.status_reason ?? "Paused. Nothing touches Instagram until Resume.",
  }[state];
  return (
    <motion.div layout className="island" transition={{ type: "spring", stiffness: 400, damping: 36 }}>
      <Tip text={tip} align="center">
        <Link to="/engine" className="flex items-center gap-2.5">
          <span className={cn("h-2 w-2 rounded-full", dot)} style={state === "running" && !reduce ? { animation: "breathe 1.6s ease-in-out infinite" } : undefined} />
          <span className="whitespace-nowrap">{label}</span>
        </Link>
      </Tip>
    </motion.div>
  );
}
