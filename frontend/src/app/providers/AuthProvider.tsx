import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/shared/api/supabaseClient";
import {
  AuthContext,
  type UserSession,
} from "@/features/auth/session/AuthContext";
import { extractUserSession } from "@/features/auth/session/authSession";

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initializeSession = async () => {
      try {
        const {
          data: { session: nextSession },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (sessionError) {
          console.error(
            "Erreur lors de la récupération de la session:",
            sessionError,
          );
          setError(sessionError.message);
          setSession(null);
          setUser(null);
        } else {
          setSession(nextSession);
          setUser(extractUserSession(nextSession));
          setError(null);
        }

        setLoading(false);
      } catch (err) {
        if (!isMounted) return;
        console.error("Erreur lors de l'initialisation de la session:", err);
        setError(err instanceof Error ? err.message : "Erreur inconnue");
        setSession(null);
        setUser(null);
        setLoading(false);
      }
    };

    initializeSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!isMounted) return;

      setSession(nextSession);
      setUser(extractUserSession(nextSession));

      if (nextSession) {
        setError(null);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = {
    session,
    user,
    loading,
    isAuthenticated: !!session && !!user,
    error,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
