import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/shared/api/supabaseClient";
import { AuthContext } from "@/features/auth/session/AuthContext";

type AuthProviderProps = {
  children: ReactNode;
};

function readRole(session: Session | null): string | null {
  const role = session?.user.app_metadata?.role;
  return typeof role === "string" ? role : null;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const initializeSession = async () => {
      try {
        const {
          data: { session: nextSession },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!isMounted) return;
        setSession(nextSession);
        setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!isMounted) return;

      setSession(nextSession);
      setAuthReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const role = readRole(session);
  const loading = !authReady;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
