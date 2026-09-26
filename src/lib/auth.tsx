import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";

export type Role = "team" | "ambassador";

type AuthState = { session: Session | null; loading: boolean; role: Role | null; advisorId: string | null };

const AuthContext = createContext<AuthState>({ session: null, loading: true, role: null, advisorId: null });

async function loadRole(session: Session | null): Promise<{ role: Role | null; advisorId: string | null }> {
  if (!session) return { role: null, advisorId: null };
  const { data, error } = await db.from("profiles").select("role, advisor_id").eq("user_id", session.user.id).maybeSingle();
  // Before the roles migration exists every signed-in user was team.
  if (error || !data) return { role: "team", advisorId: null };
  return { role: data.role === "ambassador" ? "ambassador" : "team", advisorId: (data.advisor_id as string | null) ?? null };
}

// Client-side session only. The desk renders its shell on the server and
// fetches everything once the browser has a session and knows the role.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true, role: null, advisorId: null });

  useEffect(() => {
    let active = true;
    const apply = async (session: Session | null) => {
      const r = await loadRole(session);
      if (active) setState({ session, loading: false, ...r });
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void apply(session);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
