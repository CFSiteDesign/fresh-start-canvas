import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Btn, Labelled, Toaster, toast } from "@/components/desk/kit";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in, UNI Advisors" }] }),
  component: Login,
});

// A bare name like "admin" becomes admin@madmonkeyhostels.com. Accounts
// auto-confirm, so no email is ever sent to it; it is just the login id.
const TEAM_DOMAIN = "madmonkeyhostels.com";

export function emailFor(value: string): string {
  const v = value.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@${TEAM_DOMAIN}`;
}

// Local testing only: with VITE_DEV_LOGIN_PASSWORD set in .env.local (gitignored)
// and the app running in dev, the password box can be left empty. The account is
// created on first use with that password. Never active on the published site.
const DEV_PASSWORD: string | undefined = import.meta.env.DEV ? import.meta.env["VITE_DEV_LOGIN_PASSWORD"] : undefined;

function Login() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/" });
  }, [loading, session, navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const address = emailFor(email);
    const shortcut = !password && !!DEV_PASSWORD;
    const secret = shortcut ? DEV_PASSWORD! : password;
    let { error } =
      mode === "in" || shortcut
        ? await supabase.auth.signInWithPassword({ email: address, password: secret })
        : await supabase.auth.signUp({ email: address, password: secret });
    if (error && shortcut && /invalid login credentials/i.test(error.message)) {
      // First time on this machine: create the account with the dev password.
      ({ error } = await supabase.auth.signUp({ email: address, password: secret }));
    }
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    navigate({ to: "/" });
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 relative">
      <div className="atmosphere" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /></div>
      <form onSubmit={submit} className="panel relative z-[1] w-full max-w-[380px] p-6">
        <div className="flex items-center gap-2.5">
          <span className="sq inline-flex items-center justify-center rounded-[9px] h-8 w-8 bg-ink text-white text-[12.5px] font-semibold">UA</span>
          <div className="leading-tight"><div className="text-[15px] font-semibold text-ink">UNI Advisors</div><div className="text-[11.5px] text-muted">Mad Monkey</div></div>
        </div>
        <p className="mt-4 text-[13.5px] text-secondary">{mode === "in" ? "Sign in to the outreach desk." : "Create your team account."}</p>
        <div className="mt-5 space-y-4">
          <Labelled label="Username" hint={email && !email.includes("@") ? `Signs in as ${emailFor(email)}` : undefined}>
            <input type="text" autoComplete="username" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin" className="input" />
          </Labelled>
          <Labelled label={DEV_PASSWORD ? "Password (optional on this machine)" : "Password"} hint={DEV_PASSWORD ? "Local testing shortcut. The published site always asks." : undefined}>
            <input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required={!DEV_PASSWORD} minLength={DEV_PASSWORD ? undefined : 8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
          </Labelled>
          <Btn type="submit" variant="primary" className="w-full h-9" disabled={busy}>
            {busy ? "One moment" : mode === "in" ? "Sign in" : "Create account"}
          </Btn>
          <button type="button" className="block w-full text-center text-[12.5px] text-muted hover:text-ink" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </div>
      </form>
      <Toaster />
    </main>
  );
}
