import { createContext } from "react";
import type { Session } from "@supabase/supabase-js";

export interface AuthContextType {
  session: Session | null;
  loading: boolean;
  role: string | null;
}

export const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  role: null,
});
