import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { engineAlive, timeAgo, type Account } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Overview" },
  { to: "/prospects", label: "Prospects" },
  { to: "/queue", label: "Queue" },
  { to: "/inbox", label: "Inbox" },
  { to: "/universities", label: "Universities" },
  { to: "/advisors", label: "Advisors" },
  { to: "/settings", label: "Settings" },
  { to: "/engine", label: "Engine" },
] as const;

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

function EnginePill({ account }: { account: Account | null | undefined }) {
  if (!account) return <span className="text-xs text-muted-foreground">Engine not connected yet</span>;
  const alive = engineAlive(account);
  const dot = !alive ? "bg-muted-foreground" : account.status === "active" ? "bg-ok" : account.status === "cooldown" ? "bg-warn" : "bg-bad";
  const label = !alive
    ? `Engine offline, last seen ${timeAgo(account.last_seen_at)}`
    : account.status === "active"
      ? "Engine running"
      : account.status === "cooldown"
        ? "Engine cooling down"
        : "Engine paused";
  return (
    <Link to="/engine" className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground" title={account.status_reason ?? undefined}>
      <span className={cn("h-2 w-2 rounded-full", dot)} />
      {label}
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { data: account } = useAccount();

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <div className="px-2 pb-6 pt-2">
          <p className="text-xs text-muted-foreground">Mad Monkey</p>
          <p className="text-base font-semibold">UNI Advisors</p>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
              activeProps={{ className: "bg-sidebar-accent text-foreground" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3 px-2 pt-6">
          <EnginePill account={account} />
          <Button variant="ghost" size="sm" className="justify-start px-1 text-muted-foreground" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border px-4 py-3 md:hidden">
          <p className="text-sm font-semibold">UNI Advisors</p>
          <nav className="ml-auto flex gap-1 overflow-x-auto">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} activeOptions={{ exact: item.to === "/" }} className="rounded-md px-2 py-1 text-xs text-muted-foreground" activeProps={{ className: "bg-secondary text-foreground" }}>
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
