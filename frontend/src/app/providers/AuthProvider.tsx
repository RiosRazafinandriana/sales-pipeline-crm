import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isAxiosError } from "axios";
import {
  authenticate,
  closeBackendSession,
  getCurrentUser,
  type LoginCredentials,
} from "@/features/auth/api/auth.api";
import {
  AuthContext,
  type AuthContextType,
  type UserSession,
} from "@/features/auth/session/AuthContext";
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthTokens,
  getAccessToken,
  saveAuthTokens,
} from "@/shared/auth/tokenStorage";

type AuthProviderProps = {
  children: ReactNode;
};

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ error?: string; message?: string }>(error)) {
    if (!error.response) {
      return "Impossible de contacter le serveur. Vérifiez votre connexion.";
    }

    return (
      error.response.data?.error ??
      error.response.data?.message ??
      error.message
    );
  }

  return error instanceof Error ? error.message : "Une erreur est survenue";
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initializeSession = async (): Promise<void> => {
      if (!getAccessToken()) {
        if (isMounted) setLoading(false);
        return;
      }

      try {
        const currentUser = await getCurrentUser();
        if (isMounted) setUser(currentUser);
      } catch (sessionError) {
        clearAuthTokens();
        if (isMounted) setError(getErrorMessage(sessionError));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    const handleExpiredSession = (): void => {
      setUser(null);
      setError("Votre session a expiré. Veuillez vous reconnecter.");
      setLoading(false);
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
    void initializeSession();

    return () => {
      isMounted = false;
      window.removeEventListener(
        AUTH_SESSION_EXPIRED_EVENT,
        handleExpiredSession,
      );
    };
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<UserSession> => {
      setLoading(true);
      setError(null);
      clearAuthTokens();

      try {
        const tokens = await authenticate(credentials);
        saveAuthTokens(tokens);

        const currentUser = await getCurrentUser();
        setUser(currentUser);
        return currentUser;
      } catch (loginError) {
        clearAuthTokens();
        setUser(null);
        const message = getErrorMessage(loginError);
        setError(message);
        throw new Error(message, { cause: loginError });
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    setLoading(true);

    try {
      if (getAccessToken()) await closeBackendSession();
    } finally {
      clearAuthTokens();
      setUser(null);
      setError(null);
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      error,
      login,
      logout,
    }),
    [error, loading, login, logout, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
