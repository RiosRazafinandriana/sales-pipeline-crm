// src/context/AuthContext.tsx
import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../config/supabaseClient";

interface AuthContextType {
  session: Session | null;
  loading: boolean;
  role: string | null; // 👈 ajout
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  role: null,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<string | null>(null); // 👈 ajout

  // 👇 Fonction séparée pour charger le rôle depuis utilisateurs + roles
  const fetchRole = async (userId: string) => {
    console.log("fetchRole appelé pour userId:", userId);

    const { data, error } = await supabase
      .from("utilisateurs")
      .select("roles(role_name)")
      .eq("user_id", userId)
      .single();

    console.log("data brut:", JSON.stringify(data));
    console.log("error:", error);

    if (!error && data) {
      const roleName =
        (data.roles as unknown as { role_name: string } | null)?.role_name ??
        null;
      console.log("roleName final:", roleName);
      setRole(roleName);
    } else {
      setRole(null);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session)
        fetchRole(session.user.id); // 👈 charge le rôle dès le départ
      else setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchRole(session.user.id);
      else setRole(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // loading reste true jusqu'à ce que session ET rôle soient prêts
  useEffect(() => {
    if (session && role !== undefined) setLoading(false);
    if (!session) setLoading(false);
  }, [session, role]);

  return (
    <AuthContext.Provider value={{ session, loading, role }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
