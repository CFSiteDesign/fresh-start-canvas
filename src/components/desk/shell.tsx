import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { Icon, Tip, Toaster, cn } from "@/components/desk/kit";
import { engineAlive, timeAgo, type Account } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

type NavTo = "/" | "/assistant" | "/concierge" | "/leads" | "/facts" | "/ambassadors" | "/prospects" | "/universities" | "/queue" | "/inbox" | "/engine" | "/settings" | "/portal";

const NAV: readonly [string, NavTo, string, string, string][] = [
  ["Work", "/", "Desk", "desk", "Start here. Where the programme stands today and what needs a person."],
  ["Work", "/assistant", "AI Assistant", "spark", "Ask anything about the data, or tell it what to do. It plans, you confirm, it acts."],
  ["Concierge", "/concierge", "Concierge", "chat", "Paste a traveller's message, get a read and a draft reply with live prices. Test ambassador mode and build booking links."],
  ["Concierge", "/leads", "Leads", "inbox", "Every lead card and every question the Concierge couldn't answer, by ambassador and uni."],
  ["Concierge", "/facts", "Facts", "book", "What the Concierge is allowed to say. Prices and dates come live from the site."],
  ["Ambassadors", "/ambassadors", "Ambassadors", "star", "Who's active, their logins, their leads and every chat they've had."],
  ["Ambassadors", "/portal", "Ambassador view", "external", "Open the portal exactly as an ambassador sees it."],
  ["Recruiting", "/universities", "Universities", "cap", "Where the programme wants ambassadors, and the seeds the engine starts from."],
  ["Recruiting", "/prospects", "Prospects", "users", "Every student the engine found, with a fit call and the reason."],
  ["Recruiting", "/queue", "Queue", "approvals", "First messages the engine wrote, waiting for your yes. Nothing sends without it."],
  ["Recruiting", "/inbox", "Inbox", "inbox", "Every Instagram reply, with the engine's read on it and a drafted answer."],
  ["System", "/engine", "Engine", "runs", "The worker that runs the Instagram account: heartbeat, pace, pauses, every run."],
  ["System", "/settings", "Settings", "settings", "The recruiting brief, the FAQ, who signs the messages, caps and hours."],
];
const GROUPS = ["Work", "Concierge", "Ambassadors", "Recruiting", "System"] as const;

export function useAccount() {
  useLiveTables(["ig_accounts"], [["account"]]);
  return useQuery({
    queryKey: ["account"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ig_accounts").select("*").order("created_at").limit(1);
      if (error) throw error;
      return (data?.[0] as Account | undefined) ?? null;
    },
    refetchInterval: 60000,
  });
}

function useBadges() {
  useLiveTables(["dm_queue", "conversations"], [["badges"]]);
  return useQuery({
    queryKey: ["badges"],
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

export function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { data: account } = useAccount();
  const { data: badges } = useBadges();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const route = pathname.split("/")[1] || "desk";
  const firstRoute = useRef(route);
  const reduce = useReducedMotion();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior }); }, [route]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  }

  return (
    <div className="min-h-screen flex relative">
      <div className="atmosphere" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /></div>
      <Island account={account} />
      <aside className="w-[72px] lg:w-[236px] shrink-0 sticky top-0 h-screen p-3 pr-0 z-10">
        <div className="glass rounded-[22px] h-full flex flex-col">
          <div className="h-14 px-3 lg:px-5 flex items-center justify-center lg:justify-start">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="sq inline-flex items-center justify-center rounded-[9px] h-7 w-7 bg-ink text-white text-[12px] font-semibold">UA</span>
              <span className="hidden lg:block leading-tight"><span className="block text-[13.5px] font-semibold text-ink">UNI Advisors</span><span className="block text-[11px] text-muted">Mad Monkey</span></span>
            </Link>
          </div>
          <nav className="px-2 lg:px-3 mt-1 space-y-0.5">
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
          <div className="mt-auto px-2 lg:px-5 py-4 space-y-2">
            {account && <div className="hidden lg:block text-[12px] text-muted truncate">@{account.username}</div>}
            <button type="button" onClick={signOut} className="text-[12px] text-muted hover:text-ink w-full text-center lg:text-left">Sign out</button>
          </div>
        </div>
      </aside>
      <main className="flex-1 min-w-0 relative z-[1]">
        <motion.div key={route} initial={reduce || firstRoute.current === route ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22, ease: "easeOut" }} className="mx-auto max-w-[1180px] px-5 pt-14 pb-28 lg:px-10 lg:pt-16">
          {children}
        </motion.div>
      </main>
      <AssistantWidget />
      <Toaster />
    </div>
  );
}

/** The engine's state, floating top centre. Click goes to the Engine page. */
function Island({ account }: { account: Account | null | undefined }) {
  const reduce = useReducedMotion();
  const alive = engineAlive(account);
  const state = !account ? "setup" : !alive ? "offline" : account.status === "active" ? "running" : account.status === "cooldown" ? "cooldown" : "paused";
  const label = { setup: "Engine not set up", offline: `Engine offline, seen ${timeAgo(account?.last_seen_at)}`, running: "Engine running", cooldown: "Engine cooling down", paused: "Engine paused" }[state];
  const dot = { setup: "bg-white/35", offline: "bg-white/35", running: "bg-success", cooldown: "bg-gold", paused: "bg-danger" }[state];
  const tip = {
    setup: "Start the engine on the machine that holds the Instagram session. It registers here on its first heartbeat.",
    offline: "No heartbeat for over two minutes. The worker is not running.",
    running: "Sending approved messages inside the window, checking the inbox every few minutes.",
    cooldown: account?.status_reason ?? "Instagram asked for a short wait. It resumes by itself.",
    paused: account?.status_reason ?? "Paused. Nothing touches Instagram until someone presses Resume.",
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
