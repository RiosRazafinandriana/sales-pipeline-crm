import { createContext } from "react";
import type { LoginCredentials } from "../api/auth.api";

export interface UserSession {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
}

export interface AuthContextType {
  user: UserSession | null;
  loading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  errorCode?: string | null;
  login: (credentials: LoginCredentials) => Promise<UserSession>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);
