import axios, { type InternalAxiosRequestConfig } from "axios";
import { env } from "@/app/config/env";
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  saveAuthTokens,
} from "@/shared/auth/tokenStorage";

const apiClient = axios.create({
  baseURL: env.apiUrl,
  headers: {
    "Content-Type": "application/json",
  },
});

const refreshClient = axios.create({
  baseURL: env.apiUrl,
  headers: { "Content-Type": "application/json" },
});

type RefreshResponse = {
  access_token: string;
  refresh_token: string;
};

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

let refreshPromise: Promise<string> | null = null;

function isPublicAuthRequest(url?: string): boolean {
  return Boolean(
    url?.includes("/api/auth/login") ||
      url?.includes("/api/auth/register") ||
      url?.includes("/api/auth/refresh"),
  );
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new Error("Refresh token manquant");

  const { data } = await refreshClient.post<RefreshResponse>(
    "/api/auth/refresh",
    { refresh_token: refreshToken },
  );

  saveAuthTokens({
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
  });

  return data.access_token;
}

apiClient.interceptors.request.use(
  (config) => {
    const accessToken = getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config as RetryableRequestConfig | undefined;
    const canRefresh =
      error.response?.status === 401 &&
      request &&
      !request._retry &&
      !isPublicAuthRequest(request.url) &&
      Boolean(getRefreshToken());

    if (!canRefresh || !request) {
      return Promise.reject(error);
    }

    request._retry = true;

    try {
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });

      const accessToken = await refreshPromise;
      request.headers.Authorization = `Bearer ${accessToken}`;
      return apiClient(request);
    } catch (refreshError) {
      clearAuthTokens();
      window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
      return Promise.reject(refreshError);
    }
  },
);

export default apiClient;
