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
import { ApiError } from "@/shared/api/apiError";
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthTokens,
  getAccessToken,
  saveAuthTokens,
  type AuthSessionExpiredDetail,
} from "@/shared/auth/tokenStorage";

type AuthProviderProps = {
  children: ReactNode;
};

type AuthErrorDetails = {
  message: string;
  code: string | null;
  status?: number;
};

function getErrorDetails(error: unknown): AuthErrorDetails {
  if (
    isAxiosError<{ code?: string; error?: string; message?: string }>(error)
  ) {
    if (!error.response) {
      return {
        message:
          "Impossible de contacter le serveur. Vérifiez votre connexion.",
        code: null,
      };
    }

    return {
      message:
        error.response.data?.error ??
        error.response.data?.message ??
        error.message,
      code: error.response.data?.code ?? null,
      status: error.response.status,
    };
  }

  if (error instanceof ApiError) {
    return {
      message: error.message,
      code: error.code ?? null,
      status: error.status,
    };
  }

  return {
    message: error instanceof Error ? error.message : "Une erreur est survenue",
    code: null,
  };
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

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
        const details = getErrorDetails(sessionError);
        if (isMounted) {
          setError(details.message);
          setErrorCode(details.code);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    const handleExpiredSession = (event: Event): void => {
      const detail = (event as CustomEvent<AuthSessionExpiredDetail>).detail;
      setUser(null);
      setError(
        detail?.message ?? "Votre session a expiré. Veuillez vous reconnecter.",
      );
      setErrorCode(detail?.code ?? null);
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
      setErrorCode(null);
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
        const details = getErrorDetails(loginError);
        setError(details.message);
        setErrorCode(details.code);
        throw new ApiError(
          details.message,
          details.status,
          details.code ?? undefined,
        );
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
      setErrorCode(null);
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      error,
      errorCode,
      login,
      logout,
    }),
    [error, errorCode, loading, login, logout, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
