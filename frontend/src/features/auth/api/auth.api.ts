import apiClient from "@/shared/api/apiClient";
import type { StoredAuthTokens } from "@/shared/auth/tokenStorage";
import type { UserSession } from "../session/AuthContext";

export type LoginCredentials = {
  email: string;
  password: string;
};

type AuthTokensResponse = {
  access_token: string;
  refresh_token: string;
};

type CurrentUserResponse = {
  id: string;
  email: string;
  role: string;
  is_active: boolean;
};

export async function authenticate(
  credentials: LoginCredentials,
): Promise<StoredAuthTokens> {
  const { data } = await apiClient.post<AuthTokensResponse>(
    "/api/auth/login",
    credentials,
  );

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
  };
}

export async function getCurrentUser(): Promise<UserSession> {
  const { data } = await apiClient.get<CurrentUserResponse>("/api/auth/me");

  return {
    id: data.id,
    email: data.email,
    role: data.role,
    isActive: data.is_active,
  };
}

export async function closeBackendSession(): Promise<void> {
  await apiClient.post("/api/auth/logout");
}
