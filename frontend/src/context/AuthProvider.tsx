import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../config/supabaseClient";
import { AuthContext } from "./AuthContext";
import { getUserRole } from "./authRole";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadedRole, setLoadedRole] = useState<{
    userId: string;
    role: string | null;
  } | null>(null);
  const sessionUserId = session?.user.id ?? null;

  useEffect(() => {
    let isMounted = true;

    void supabase.auth
      .getSession()
      .then(({ data: { session: nextSession } }) => {
        if (!isMounted) return;
        setSession(nextSession);
        if (!nextSession) setLoadedRole(null);
        setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      if (!nextSession) setLoadedRole(null);
      setAuthReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !sessionUserId) return;

    let isMounted = true;

    void getUserRole(sessionUserId)
      .then((roleName) => {
        if (!isMounted) return;
        setLoadedRole({ userId: sessionUserId, role: roleName });
      })
      .catch((error) => {
        if (!isMounted) return;
        console.error("Erreur lors du chargement du role:", error);
        setLoadedRole({ userId: sessionUserId, role: null });
      });

    return () => {
      isMounted = false;
    };
  }, [authReady, sessionUserId]);

  const role = loadedRole?.userId === sessionUserId ? loadedRole.role : null;
  const loading =
    !authReady || (!!sessionUserId && loadedRole?.userId !== sessionUserId);

  return (
    <AuthContext.Provider value={{ session, loading, role }}>
      {children}
    </AuthContext.Provider>
  );
}
