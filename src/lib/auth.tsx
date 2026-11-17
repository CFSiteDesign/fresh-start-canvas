import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { PREVIEW_SESSION_USER } from "@/lib/preview/db";
import { PREVIEW } from "@/lib/preview/mode";

export type Role = "team" | "ambassador";

type AuthState = {
  session: Session | null;
  loading: boolean;
  role: Role | null;
  advisorId: string | null;
  /** Walkthroughs this person has finished or dismissed, from their profile. */
  toursSeen: Record<string, unknown> | null;
};

const AuthContext = createContext<AuthState>({ session: null, loading: true, role: null, advisorId: null, toursSeen: null });

async function loadProfile(session: Session | null): Promise<Omit<AuthState, "session" | "loading">> {
  if (!session) return { role: null, advisorId: null, toursSeen: null };
  let { data, error } = await db.from("profiles").select("role, advisor_id, tours_seen").eq("user_id", session.user.id).maybeSingle();
  // Before the walkthrough migration lands, tours_seen doesn't exist yet.
  if (error) ({ data, error } = await db.from("profiles").select("role, advisor_id").eq("user_id", session.user.id).maybeSingle());
  // Profile didn't load (network blip, stale token): fall back to the role stamped on the login itself,
  // so an ambassador is never mistaken for team. toursSeen stays null, which also holds the walkthroughs back.
  if (error || !data) {
    const meta = (session.user.app_metadata ?? {}) as { role?: string; advisor_id?: string };
    return { role: meta.role === "ambassador" ? "ambassador" : "team", advisorId: meta.advisor_id ?? null, toursSeen: null };
  }
  return {
    role: data.role === "ambassador" ? "ambassador" : "team",
    advisorId: (data.advisor_id as string | null) ?? null,
    toursSeen: ((data as { tours_seen?: Record<string, unknown> }).tours_seen ?? {}) as Record<string, unknown>,
  };
}

// Client-side session only. The desk renders its shell on the server and
// fetches everything once the browser has a session and knows the role.
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ session: null, loading: true, role: null, advisorId: null, toursSeen: null });
  const lastUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    // The dev-only design preview: signed in as the made-up Maya (an ambassador) or as the team, no login.
    if (import.meta.env.DEV && PREVIEW) {
      setState({
        session: { user: PREVIEW_SESSION_USER, access_token: "preview", refresh_token: "", expires_in: 3600, token_type: "bearer" } as unknown as Session,
        loading: false,
        role: PREVIEW,
        advisorId: PREVIEW === "ambassador" ? "adv-preview" : null,
        toursSeen: { "ambassador-tour": true, "coach-deep-dive": true, "ideas-deep-dive": true, "desk-flow": true, students: true },
      });
      return;
    }
    let active = true;
    const apply = async (session: Session | null) => {
      const p = await loadProfile(session);
      if (!active) return;
      // Pages paint from the cache, so a different person (or signing out) starts with it empty.
      const id = session?.user.id ?? null;
      if (lastUser.current !== undefined && lastUser.current !== id) queryClient.clear();
      lastUser.current = id;
      setState({ session, loading: false, ...p });
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void apply(session);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

/** First name to greet someone by. Team logins made without a name (like the admin test login) get Ewan's desk greeting. */
export function greetingName(session: Session | null): string {
  const meta = (session?.user.user_metadata ?? {}) as { name?: string };
  const fromMeta = meta.name?.trim().split(/\s+/)[0];
  if (fromMeta) return fromMeta;
  const username = (session?.user.email ?? "").split("@")[0] ?? "";
  if (!username || username === "admin") return "Ewan";
  return username.charAt(0).toUpperCase() + username.slice(1);
}
