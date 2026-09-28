import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Btn, Icon, Panel, Pending, Section, Skeleton, SkeletonText, Tag, cn, toast } from "@/components/desk/kit";
import { db } from "@/lib/db";
import { timeAgo, type Account } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";
import { sealForEngine } from "@/lib/seal";

// The Engine page's setup, in three steps Ewan can follow on his own: install on his Mac with one command,
// the Instagram login (with Instagram's code if it asks), start sending. A proxy is optional (Charlie's call,
// 28 Sep 2026: none for now; outreach is held to 20 an hour instead). The login and any proxy are sealed in
// the browser to the engine's own key; the engine does each step and reports back live. The engine keeps itself
// on the version the desk serves (engine/uni/update.py); one installed before that needs the command once more.

type EngineStatus = {
  machine: string | null;
  version: string | null;
  public_key: string | null;
  paired_at: string | null;
  last_seen_at: string | null;
  proxy_label: string | null;
  proxy_ip: string | null;
  proxy_place: string | null;
  ig_username: string | null;
};

type SetupRequest = {
  id: string;
  kind: "proxy" | "ig_login";
  status: "pending" | "working" | "needs_code" | "done" | "failed";
  result: { via?: string; again?: boolean; said?: string } | null;
  message: string | null;
  created_at: string;
};

const DESK_URL = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/$/, "");
// Engines from before they could update themselves (28 Sep 2026). Everything newer follows the desk on its own.
const NO_SELF_UPDATE = new Set(["2026-09-26.30e3073c", "2026-09-28.0e09e560"]);
const UNINSTALL = "launchctl bootout gui/$(id -u)/com.madmonkey.uni-engine; rm -f ~/Library/LaunchAgents/com.madmonkey.uni-engine.plist; rm -rf ~/Library/Application\\ Support/UNI\\ Advisors\\ Engine";

const online = (s: EngineStatus | null | undefined) => !!s?.last_seen_at && Date.now() - Date.parse(s.last_seen_at) < 120_000;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied.");
  } catch {
    toast.error("Couldn't copy. Select the text and copy it instead.");
  }
}

export function EngineSetup({ account }: { account: Account | null }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  useLiveTables(["engine_status", "engine_requests"], [["engine-status"], ["engine-requests"]]);

  const statusQ = useQuery({
    queryKey: ["engine-status"],
    queryFn: async () => {
      const { data, error } = await db.from("engine_status").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return (data as EngineStatus | null) ?? null;
    },
    refetchInterval: 30_000,
  });
  const requestsQ = useQuery({
    queryKey: ["engine-requests"],
    queryFn: async () => {
      const { data, error } = await db.from("engine_requests").select("id, kind, status, result, message, created_at").order("created_at", { ascending: false }).limit(10);
      if (error) throw error;
      return data as SetupRequest[];
    },
  });
  // The version the installer serves now. Not being able to check just means no update notice.
  const latestQ = useQuery({
    queryKey: ["engine-latest"],
    queryFn: async () => {
      const r = await fetch(`${DESK_URL}/functions/v1/engine-install?version`, { cache: "no-store" });
      if (!r.ok) throw new Error(`Couldn't check the engine's version (${r.status}).`);
      return ((await r.json()) as { version?: string }).version ?? null;
    },
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
  // When the Mac's engine changes version (it just updated), check the desk's again rather than wait.
  const runningVersion = statusQ.data === undefined ? undefined : (statusQ.data?.version ?? null);
  const lastVersion = useRef(runningVersion);
  const { refetch: refetchLatest } = latestQ;
  useEffect(() => {
    if (runningVersion === undefined) return;
    if (lastVersion.current !== undefined && lastVersion.current !== runningVersion) void refetchLatest();
    lastVersion.current = runningVersion;
  }, [runningVersion, refetchLatest]);

  const s = statusQ.data;
  const requests = requestsQ.data;
  if (s === undefined || requests === undefined || latestQ.isPending) {
    return (
      <Section title="Set up the engine" sub="Three steps, all from this page.">
        <Panel><Pending query={[statusQ, requestsQ]}><div className="p-5 space-y-5">{[0, 1, 2].map((i) => <div key={i} className="flex gap-4"><Skeleton className="h-7 w-7 rounded-full shrink-0" /><div className="flex-1 space-y-2"><SkeletonText width="12rem" className="text-[14px]" /><SkeletonText width="70%" className="text-[12.5px]" /></div></div>)}</div></Pending></Panel>
      </Section>
    );
  }

  const paired = !!s?.paired_at;
  const live = online(s);
  const version = s?.version ?? null;
  const behind: Behind = paired && latestQ.data && version && version !== "dev" && version !== latestQ.data ? (NO_SELF_UPDATE.has(version) ? "reinstall" : "updating") : null;
  const usable = paired && live && behind !== "reinstall";
  const igDone = !!s?.ig_username && !!account;
  const started = account?.status === "active" || account?.status === "cooldown";
  const latest = (kind: SetupRequest["kind"]) => requests.find((r) => r.kind === kind);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["engine-status"] });
    void queryClient.invalidateQueries({ queryKey: ["engine-requests"] });
    void queryClient.invalidateQueries({ queryKey: ["account"] });
  };

  // All done: one line, with the steps a click away (to move Macs, reconnect or add a proxy).
  if (paired && igDone && started && !open) {
    return (
      <Panel className="px-4 py-3 flex items-center gap-x-4 gap-y-2 flex-wrap text-[13px]">
        <span className="flex items-center gap-2 text-ink"><span className={cn("h-2 w-2 rounded-full", live ? "bg-success" : "bg-danger")} />{s?.machine ?? "The engine's Mac"}</span>
        <span className="text-secondary">{live ? "Online" : `Not heard from since ${timeAgo(s?.last_seen_at)}`}</span>
        {behind === "updating" && live && <span className="text-secondary">Updating itself</span>}
        {behind === "reinstall" && <span className="text-danger">Needs one more install</span>}
        {s?.proxy_label && <span className="text-secondary">Proxy: {s.proxy_place || s.proxy_label}</span>}
        <span className="text-secondary">@{s?.ig_username}</span>
        <Btn variant="ghost" size="sm" className="ml-auto" onClick={() => setOpen(true)}>Setup</Btn>
      </Panel>
    );
  }

  return (
    <Section title="Set up the engine" sub="Three steps, all from this page. About five minutes." right={open ? <Btn variant="ghost" size="sm" onClick={() => setOpen(false)}>Close</Btn> : undefined}>
      <Panel className="divide-y divide-line">
        <InstallStep paired={paired} live={live} behind={behind} status={s} onPaired={refresh} />
        <InstagramStep status={s} ready={usable} blocked={paired && live && !usable} done={igDone} request={latest("ig_login")} onSent={refresh} />
        <StartStep account={account} ready={igDone} started={started} onStarted={refresh} />
        <ProxyOption status={s} ready={usable} request={latest("proxy")} onSent={refresh} />
      </Panel>
    </Section>
  );
}

function Step({ n, title, state, summary, children }: { n: number; title: string; state: "done" | "current" | "locked"; summary?: ReactNode; children?: ReactNode }) {
  return (
    <div className={cn("p-5 flex gap-4", state === "locked" && "opacity-55")}>
      <span className={cn("h-7 w-7 shrink-0 rounded-full inline-flex items-center justify-center text-[13px] font-semibold", state === "done" ? "bg-success text-white" : state === "current" ? "bg-ink text-white" : "bg-surface-3 text-muted")}>
        {state === "done" ? <Icon name="approvals" className="w-3.5 h-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium text-ink">{title}</div>
        {summary && <div className="mt-0.5 text-[13px] text-secondary">{summary}</div>}
        {children && <div className="mt-3 space-y-3">{children}</div>}
      </div>
    </div>
  );
}

function Waiting({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[12.5px] text-secondary" role="status">
      <span className="h-2 w-2 rounded-full bg-violet-soft" style={{ animation: "breathe 1.4s ease-in-out infinite" }} />
      {children}
    </div>
  );
}

function CommandBox({ command }: { command: string }) {
  return (
    <div className="rounded-xl sq bg-ink text-white/90 p-3 flex items-start gap-3">
      <code className="mono text-[12px] break-all flex-1 select-all">{command}</code>
      <button type="button" onClick={() => void copy(command)} className="shrink-0 h-7 px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-[12px] text-white">Copy</button>
    </div>
  );
}

type Behind = "updating" | "reinstall" | null;

function InstallStep({ paired, live, behind, status, onPaired }: { paired: boolean; live: boolean; behind: Behind; status: EngineStatus | null; onPaired: () => void }) {
  const [code, setCode] = useState<{ code: string; prev: string | null } | null>(null);
  const [showRemove, setShowRemove] = useState(false);
  const make = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("engine-pair", { body: { action: "create" } });
      if (error) throw new Error(error.message);
      if (!data?.code) throw new Error(data?.error ?? "Couldn't make an install code.");
      return data.code as string;
    },
    onSuccess: (c) => {
      setCode({ code: c, prev: status?.paired_at ?? null });
      onPaired();
    },
    onError: (e) => toast.error(e.message),
  });

  // Waiting for this command to be run: done once the engine pairs again (paired_at changes).
  const pairedNow = !!code && !!status?.paired_at && status.paired_at !== code.prev;
  const waiting = !!code && !pairedNow;
  const done = paired && !waiting;
  // Installed before engines updated themselves: one more run of the command, and never again.
  const reinstall = done && behind === "reinstall";
  const command = code ? `curl -fsSL "${DESK_URL}/functions/v1/engine-install?code=${code.code}" | bash` : "";

  return (
    <Step
      n={1}
      title="Install the engine on your Mac"
      state={done && !reinstall ? "done" : "current"}
      summary={done ? <>{status?.machine ?? "Installed"}. {live ? <span className="text-success">Online.</span> : <span className="text-danger">Not heard from since {timeAgo(status?.last_seen_at)}. Is the Mac on and awake?</span>}</> : "Use the Mac that will run the engine. It needs to stay on and plugged in. While the engine runs, a plugged-in Mac won't go to sleep."}
    >
      {!done && !code && <Btn variant="primary" onClick={() => make.mutate()} disabled={make.isPending}>{make.isPending ? "One moment" : "Get the install command"}</Btn>}
      {reinstall && (
        <>
          <div className="text-[13px] text-ink">This Mac has an older engine that can't update itself. Install it once more, the same way as the first time. It takes about a minute and keeps everything set up so far. From then on it updates itself.</div>
          <Btn variant="primary" onClick={() => make.mutate()} disabled={make.isPending}>{make.isPending ? "One moment" : "Get the update command"}</Btn>
        </>
      )}
      {done && behind === "updating" && live && <Waiting>Updating itself to the latest version. This takes a minute or two.</Waiting>}
      {waiting && (
        <>
          <ol className="space-y-2 text-[13px] text-ink list-decimal pl-5">
            <li>Open Terminal: press <kbd className="mono">⌘</kbd> and <kbd className="mono">Space</kbd>, type <b>Terminal</b>, press Return.</li>
            <li>Copy this, paste it into Terminal and press Return:</li>
          </ol>
          <CommandBox command={command} />
          <ol start={3} className="space-y-2 text-[13px] text-ink list-decimal pl-5">
            <li>Wait about a minute. This step turns green by itself.</li>
          </ol>
          <Waiting>Waiting for your Mac. The command works once, for 30 minutes.</Waiting>
          <button type="button" onClick={() => make.mutate()} className="text-[12px] text-secondary hover:text-ink">Get a new command</button>
        </>
      )}
      {done && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
          {!reinstall && <button type="button" onClick={() => make.mutate()} className="text-secondary hover:text-ink" title="To move the engine to another Mac, or if it stops updating itself. The old install stops.">Install again</button>}
          <button type="button" onClick={() => setShowRemove(!showRemove)} className="text-secondary hover:text-ink">Remove from a Mac</button>
        </div>
      )}
      {done && showRemove && (
        <div className="space-y-2">
          <div className="text-[12.5px] text-secondary">Paste this into Terminal on that Mac. It stops the engine and deletes it, with its Instagram session.</div>
          <CommandBox command={UNINSTALL} />
        </div>
      )}
    </Step>
  );
}

const OPEN = ["pending", "working", "needs_code"];

/** The request this step is following: the one it just sent, or one still open from before a reload. */
function following(request: SetupRequest | undefined, sentId: string | null): SetupRequest | undefined {
  if (!request) return undefined;
  if (sentId) return request.id === sentId ? request : undefined;
  return OPEN.includes(request.status) ? request : undefined;
}

function RequestLine({ request }: { request: SetupRequest | undefined }) {
  if (!request) return null;
  if (request.status === "pending") return <Waiting>Sent to the engine.</Waiting>;
  if (request.status === "working") return <Waiting>{request.kind === "proxy" ? "Testing the proxy." : "Logging in to Instagram."}</Waiting>;
  if (request.status === "failed") return <div className="text-[12.5px] text-danger" role="alert">{request.message ?? "That didn't work. Try again."}</div>;
  return null;
}

/** Optional: a proxy gives the engine one fixed address. Off by default (no proxy for now). */
function ProxyOption({ status, ready, request, onSent }: { status: EngineStatus | null; ready: boolean; request: SetupRequest | undefined; onSent: () => void }) {
  const done = !!status?.proxy_label;
  const [open, setOpen] = useState(false);
  const [proxy, setProxy] = useState("");
  const [sentId, setSentId] = useState<string | null>(null);
  const mine = following(request, sentId);
  const busy = !!mine && (mine.status === "pending" || mine.status === "working");
  const send = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      if (!status?.public_key) throw new Error("The engine hasn't checked in yet.");
      const payload = await sealForEngine(status.public_key, { proxy: proxy.trim() });
      const { data, error } = await db.from("engine_requests").insert({ kind: "proxy", payload }).select("id").single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: (id) => {
      setSentId(id);
      setProxy("");
      setOpen(false);
      onSent();
    },
    onError: (e) => toast.error(e.message),
  });
  if (!ready) return null;

  return (
    <div className="px-5 py-4 space-y-2 text-[12.5px]">
      {!open ? (
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
          <span className="text-secondary">{done ? <>Proxy: {status?.proxy_ip ?? status?.proxy_label}{status?.proxy_place ? `, ${status.proxy_place}` : ""}.</> : "No proxy. Instagram sees this Mac's own internet connection."}</span>
          {!busy && <button type="button" onClick={() => setOpen(true)} className="text-secondary hover:text-ink underline underline-offset-2">{done ? "Change the proxy" : "Add one (optional)"}</button>}
        </div>
      ) : (
        <form onSubmit={(e) => send.mutate(e)} className="space-y-2">
          <div className="text-secondary">A static residential proxy gives the engine one fixed address, so Instagram always sees it in the same place. Paste the address the provider gives you. Adding one after Instagram is connected can make Instagram ask to confirm it's you.</div>
          <div className="flex gap-2 flex-wrap">
            <input className="input flex-1 min-w-[220px] mono" placeholder="http://user:pass@host:port" autoComplete="off" spellCheck={false} value={proxy} onChange={(e) => setProxy(e.target.value)} />
            <Btn type="submit" variant="primary" className="h-9" disabled={!proxy.trim() || send.isPending || busy}>Test and save</Btn>
            <Btn type="button" variant="ghost" className="h-9" onClick={() => setOpen(false)}>Cancel</Btn>
          </div>
        </form>
      )}
      <RequestLine request={mine} />
    </div>
  );
}

function InstagramStep({ status, ready, blocked, done, request, onSent }: { status: EngineStatus | null; ready: boolean; blocked: boolean; done: boolean; request: SetupRequest | undefined; onSent: () => void }) {
  const [again, setAgain] = useState(false);
  // "password": username, password and a two-factor code. "session": reuse a browser that's already signed in.
  const [mode, setMode] = useState<"password" | "session">("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // The account's own two-factor code (a backup code, set up in advance), sent with the login.
  const [twoFactor, setTwoFactor] = useState("");
  const [session, setSession] = useState("");
  const [code, setCode] = useState("");
  const [sentId, setSentId] = useState<string | null>(null);
  const mine = following(request, sentId);
  const busy = !!mine && (mine.status === "pending" || mine.status === "working");
  const needsCode = mine?.status === "needs_code";

  const connect = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      if (!status?.public_key) throw new Error("The engine hasn't checked in yet.");
      const secret =
        mode === "session"
          ? { ...(username.trim() ? { username: username.trim() } : {}), session: session.trim() }
          : { username: username.trim(), password, ...(twoFactor.trim() ? { code: twoFactor.trim() } : {}) };
      const payload = await sealForEngine(status.public_key, secret);
      const { data, error } = await db.from("engine_requests").insert({ kind: "ig_login", payload }).select("id").single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: (id) => {
      setSentId(id);
      setPassword("");
      setTwoFactor("");
      setSession("");
      setAgain(false);
      onSent();
    },
    onError: (e) => toast.error(e.message),
  });
  const sendCode = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      if (!mine || !status?.public_key) return;
      const sealed = await sealForEngine(status.public_key, { code: code.trim() });
      const { error } = await db.from("engine_requests").update({ code: sealed }).eq("id", mine.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setCode("");
      onSent();
    },
    onError: (e) => toast.error(e.message),
  });
  const cancel = useMutation({
    mutationFn: async () => {
      if (!mine) return;
      await db.from("engine_requests").update({ status: "failed", message: "Cancelled." }).eq("id", mine.id);
    },
    onSuccess: onSent,
  });

  const showForm = ready && (!done || again) && !busy && !needsCode;
  const asked = mine?.result;
  const prompt =
    asked?.via === "two-factor"
      ? asked.again
        ? "Instagram didn't take that code. If it was a backup code, it may have been used already: type another one."
        : "Instagram wants a two-factor code for this account. Type one of its backup codes, or the code from its authenticator app."
      : `Instagram sent a code by ${asked?.via ?? "email or text"}. Type it here.`;

  return (
    <Step
      n={2}
      title="Connect Instagram"
      state={done && !again ? "done" : ready ? "current" : "locked"}
      summary={done && !again ? <>Connected as @{status?.ig_username}.</> : blocked ? "After the engine update above." : "The Instagram account the outreach goes from. Staff can keep using it: the engine only follows the conversations it starts."}
    >
      {showForm && mode === "password" && (
        <form onSubmit={(e) => connect.mutate(e)} className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-[520px]">
            <input className="input" placeholder="Instagram username" autoComplete="off" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
            <input className="input" type="password" placeholder="Password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input className="input mono" placeholder="Two-factor code (optional)" autoComplete="off" autoCapitalize="none" spellCheck={false} value={twoFactor} onChange={(e) => setTwoFactor(e.target.value)} />
          </div>
          <div className="text-[12px] text-muted max-w-[520px]">If the account asks for a code when it logs in, type one of its backup codes here. Each backup code works once, so use one that hasn't been used.</div>
          <div className="flex items-center gap-2 flex-wrap">
            <Btn type="submit" variant="primary" disabled={!username.trim() || !password || connect.isPending}>Connect</Btn>
            {again && <Btn type="button" variant="ghost" onClick={() => setAgain(false)}>Cancel</Btn>}
          </div>
          <div className="text-[12px] text-muted">The password and code go to your Mac encrypted. The desk can't read them.</div>
          <button type="button" onClick={() => setMode("session")} className="text-[12px] text-secondary hover:text-ink underline underline-offset-2">Instagram keeps asking for a code? Connect a signed-in browser instead</button>
        </form>
      )}
      {showForm && mode === "session" && (
        <form onSubmit={(e) => connect.mutate(e)} className="space-y-2">
          <div className="text-[13px] text-ink max-w-[560px]">Reuse a computer that's already signed in to the account, so there's no password or code. On that computer, open Instagram in the browser, and from its developer tools copy the value of the <span className="mono">sessionid</span> cookie. Paste it here.</div>
          <input className="input max-w-[560px]" placeholder="Instagram username (optional)" autoComplete="off" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
          <textarea className="input mono text-[12px] max-w-[560px]" rows={3} placeholder="sessionid value" autoComplete="off" autoCapitalize="none" spellCheck={false} value={session} onChange={(e) => setSession(e.target.value)} />
          <div className="flex items-center gap-2 flex-wrap">
            <Btn type="submit" variant="primary" disabled={!session.trim() || connect.isPending}>Connect</Btn>
            <Btn type="button" variant="ghost" onClick={() => setMode("password")}>Back to password</Btn>
          </div>
          <div className="text-[12px] text-muted max-w-[560px]">The value goes to your Mac encrypted. The desk can't read it. It signs the engine in as that account; the person on the other computer stays signed in.</div>
        </form>
      )}
      {needsCode && (
        <form onSubmit={(e) => sendCode.mutate(e)} className="space-y-2">
          <div className="text-[13px] text-ink">{prompt}</div>
          {asked?.said && <div className="text-[12.5px] text-secondary">Instagram said: “{asked.said}”</div>}
          <div className="flex gap-2 flex-wrap">
            <input className="input w-48 mono tracking-widest" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} />
            <Btn type="submit" variant="primary" className="h-9" disabled={!code.trim() || sendCode.isPending}>Send code</Btn>
            <Btn type="button" variant="ghost" className="h-9" onClick={() => cancel.mutate()}>Cancel</Btn>
          </div>
        </form>
      )}
      {!needsCode && <RequestLine request={mine} />}
      {done && !again && ready && !busy && !needsCode && <button type="button" onClick={() => setAgain(true)} className="text-[12px] text-secondary hover:text-ink">Reconnect Instagram</button>}
    </Step>
  );
}

function StartStep({ account, ready, started, onStarted }: { account: Account | null; ready: boolean; started: boolean; onStarted: () => void }) {
  const start = useMutation({
    mutationFn: async () => {
      if (!account) return;
      const { error } = await supabase.from("ig_accounts").update({ status: "active", status_reason: null, cooldown_until: null }).eq("id", account.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sending is on.");
      onStarted();
    },
    onError: (e) => toast.error(e.message),
  });
  const hours = account ? `${account.send_window_start.slice(0, 5)} to ${account.send_window_end.slice(0, 5)}, ${account.timezone.replace(/_/g, " ")} time` : "";
  const cap = account && account.daily_cap > 0 ? `at most ${account.daily_cap} a day` : "no daily limit";

  return (
    <Step
      n={3}
      title="Start sending"
      state={started ? "done" : ready ? "current" : "locked"}
      summary={started ? "Sending is on. Pause it any time from the top of this page." : "Nothing goes out until you approve it in the Queue, and only inside the sending hours."}
    >
      {ready && !started && account && (
        <>
          <div className="text-[13px] text-ink">Sends {hours}, {cap}. <Link to="/settings" className="text-violet hover:underline">Change in Settings</Link>.</div>
          <Btn variant="primary" onClick={() => start.mutate()} disabled={start.isPending}>Start sending</Btn>
        </>
      )}
      {started && <Tag tone="success">On</Tag>}
    </Step>
  );
}
