import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/desk/ui";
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
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-border bg-card p-6">
        <p className="text-xs text-muted-foreground">Mad Monkey</p>
        <h1 className="text-xl font-semibold">UNI Advisors</h1>
        <p className="mt-1 text-sm text-muted-foreground">{mode === "in" ? "Sign in to the outreach desk." : "Create your team account."}</p>
        <div className="mt-6 flex flex-col gap-4">
          <Field label="Username" hint={email && !email.includes("@") ? `Signs in as ${emailFor(email)}` : undefined}>
            <Input type="text" autoComplete="username" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin" />
          </Field>
          <Field label={DEV_PASSWORD ? "Password (optional on this machine)" : "Password"} hint={DEV_PASSWORD ? "Local testing shortcut. The published site always asks." : undefined}>
            <Input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required={!DEV_PASSWORD} minLength={DEV_PASSWORD ? undefined : 8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? "One moment" : mode === "in" ? "Sign in" : "Create account"}
          </Button>
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </div>
      </form>
    </main>
  );
}
