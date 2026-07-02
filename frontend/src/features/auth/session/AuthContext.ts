import { createContext } from "react";
import type { Session } from "@supabase/supabase-js";

export interface UserSession {
  userId: string;
  email: string;
  role: string;
  provider: string;
  isVerified: boolean;
  metadata: Record<string, unknown>;
}

export interface AuthContextType {
  session: Session | null;
  user: UserSession | null;
  loading: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

export const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  isAuthenticated: false,
  error: null,
});
