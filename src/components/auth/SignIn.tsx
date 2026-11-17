import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Labelled, Skeleton, SkeletonText, Toaster, toast } from "@/components/desk/kit";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";

// Usernames are stored as <name>@madmonkeyhostels.com behind the scenes; nobody
// types or sees that. A full email still works if someone types one.
const DOMAIN = "madmonkeyhostels.com";
const ADMIN_EMAIL = `admin@${DOMAIN}`;
const emailFor = (v: string) => {
  const s = v.trim().toLowerCase();
  return s.includes("@") ? s : `${s}@${DOMAIN}`;
};

// Local testing only: an empty password signs in as admin, on /admin or as "admin" on /login,
// when the app runs in dev with VITE_DEV_LOGIN_PASSWORD in .env.local (gitignored).
// A production build never includes it.
const DEV_PASSWORD: string | undefined = import.meta.env.DEV ? import.meta.env["VITE_DEV_LOGIN_PASSWORD"] : undefined;

type Audience = "team" | "ambassador";

const COPY: Record<Audience, { title: string; sub: string; foot: string; eyebrow: string; big: string }> = {
  team: { title: "UNI Advisors", sub: "Mad Monkey team sign in.", foot: "Ambassador? Sign in at /login.", eyebrow: "Mad Monkey · the team", big: "Back to the desk." },
  ambassador: { title: "UNI Advisors", sub: "Ambassador sign in.", foot: "Lost your password? Ask Ewan for a new one.", eyebrow: "Mad Monkey ambassadors", big: "Let's fill your trip." },
};

async function functionError(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === "function") {
    const j = (await ctx.json().catch(() => null)) as { error?: string } | null;
    if (j?.error) return j.error;
  }
  return "Couldn't sign in. Try again.";
}

/** The admin password (an ADMIN_PASSWORD secret in Lovable) is checked server side; a match comes back as a one-time sign-in token. */
async function adminPasswordSignIn(password: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke("admin-login", { body: { password } });
  if (error) return functionError(error);
  const tokenHash = (data as { token_hash?: string } | null)?.token_hash;
  if (!tokenHash) return (data as { error?: string } | null)?.error ?? "Couldn't sign in. Try again.";
  let { error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  if (otpError) ({ error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" }));
  return otpError ? "Couldn't start your session. Try again." : null;
}

export function SignIn({ audience }: { audience: Audience }) {
  const navigate = useNavigate();
  const { session, loading, role } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // /admin is password only (Ewan's desk login). Other team logins can still use a username.
  const [withUsername, setWithUsername] = useState(audience === "ambassador");
  const copy = COPY[audience];
  const passwordOnly = audience === "team" && !withUsername;

  // Already signed in: go where this page leads.
  useEffect(() => {
    if (loading || !session || !role) return;
    if (audience === "team") navigate({ to: role === "team" ? "/" : "/portal" });
    else navigate({ to: "/portal" });
  }, [loading, session, role, audience, navigate]);

  const shortcut = !!DEV_PASSWORD && !password && (passwordOnly || username.trim().toLowerCase() === "admin");
  // Until we know whether someone is already signed in (and so about to be sent on), the fields are a
  // skeleton: nobody sees a form flash up and vanish.
  const checking = loading || !!session;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);

    let userId: string | null = null;
    if (shortcut) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: ADMIN_EMAIL, password: DEV_PASSWORD! });
      if (error || !data.user) {
        setBusy(false);
        toast.error(error?.message ?? "Couldn't sign in.");
        return;
      }
      userId = data.user.id;
    } else if (passwordOnly) {
      const problem = await adminPasswordSignIn(password);
      if (problem) {
        setBusy(false);
        toast.error(problem);
        return;
      }
      userId = (await supabase.auth.getUser()).data.user?.id ?? null;
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email: emailFor(username), password });
      if (error || !data.user) {
        setBusy(false);
        toast.error(/invalid/i.test(error?.message ?? "") ? "That username and password don't match." : error?.message ?? "Couldn't sign in.");
        return;
      }
      userId = data.user.id;
    }

    const { data: profile } = userId ? await db.from("profiles").select("role").eq("user_id", userId).maybeSingle() : { data: null };
    const r = profile?.role === "ambassador" ? "ambassador" : "team";
    setBusy(false);
    if (audience === "team" && r !== "team") {
      await supabase.auth.signOut();
      toast.error("This sign in is for the Mad Monkey team. Ambassadors sign in at /login.");
      return;
    }
    navigate({ to: audience === "team" ? "/" : "/portal" });
  }

  return (
    <main className="amb amb-photo min-h-dvh flex flex-col justify-end sm:justify-center items-center px-4 py-8">
      <img src="/stories/cambodia-kohrong.jpg" alt="" />
      <div className="w-full max-w-[400px]">
        <img src="/stories/logo-white.png" alt="Mad Monkey" width={120} height={36} className="h-9 w-auto" />
        <div className="amb-eyebrow mt-6 text-[#FFB238] amb-shadowed">{copy.eyebrow}</div>
        <h1 className="amb-display amb-shadowed mt-2 text-[44px] text-[#F3F7F2]">{copy.big}</h1>
      </div>
      <form onSubmit={submit} className="mt-6 w-full max-w-[400px] rounded-[26px] bg-[#F3F7F2] text-[#0E2B26] p-6 shadow-[0_26px_60px_-30px_rgba(0,0,0,.65)]">
        <div className="text-[16px] font-extrabold amb-wide">{copy.title}</div>
        <p className="mt-0.5 text-[13.5px] text-secondary">{copy.sub}</p>
        <div className="mt-5 space-y-4">
          {checking ? (
            <div className="space-y-4" aria-busy>
              {(passwordOnly ? ["3.75rem"] : ["4rem", "3.75rem"]).map((w, i) => (
                <div key={i}><SkeletonText width={w} className="text-[12px]" /><Skeleton className="mt-1 h-9 w-full rounded-md" /></div>
              ))}
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          ) : (
            <>
              {passwordOnly ? (
                // Lets password managers save it against a name, without anyone having to type one.
                <input type="text" name="username" autoComplete="username" value="UNI Advisors admin" readOnly hidden />
              ) : (
                <Labelled label="Username">
                  <input type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={username} onChange={(e) => setUsername(e.target.value)} className="input" />
                </Labelled>
              )}
              <Labelled label="Password">
                <input type="password" autoComplete="current-password" autoFocus={passwordOnly} required={!shortcut} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
              </Labelled>
              <button type="submit" className="amb-btn amb-btn-amber amb-btn-lg w-full" disabled={busy}>{busy ? "One moment" : "Sign in"}</button>
            </>
          )}
          {audience === "team" && (
            <button type="button" onClick={() => setWithUsername(!withUsername)} className="block w-full text-center text-[12px] text-secondary hover:text-ink">
              {withUsername ? "Just the password" : "Someone else on the team?"}
            </button>
          )}
          <p className="text-center text-[12px] text-muted">{copy.foot}</p>
        </div>
      </form>
      <Toaster />
    </main>
  );
}
