export type StoredAuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export const AUTH_SESSION_EXPIRED_EVENT = "auth:session-expired";

export type AuthSessionExpiredDetail = {
  code?: string;
  message?: string;
};

const AUTH_STORAGE_KEY = "monetiq-flow.auth-tokens";

function readTokens(): StoredAuthTokens | null {
  const rawValue = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (!rawValue) return null;

  try {
    const tokens = JSON.parse(rawValue) as Partial<StoredAuthTokens>;
    if (
      typeof tokens.accessToken !== "string" ||
      typeof tokens.refreshToken !== "string"
    ) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function getAccessToken(): string | null {
  return readTokens()?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return readTokens()?.refreshToken ?? null;
}

export function saveAuthTokens(tokens: StoredAuthTokens): void {
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(tokens));
}

export function clearAuthTokens(): void {
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}
