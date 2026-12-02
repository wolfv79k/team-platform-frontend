
"use client";

import axios, { type InternalAxiosRequestConfig } from "axios";
import { getSession, signOut } from "next-auth/react";

type SessionRequestConfig = InternalAxiosRequestConfig & {
  sessionRetried?: boolean;
  sessionUserId?: number;
};

export const apiClient = axios.create({
  // Same-origin requests work with the backend's single configured CORS origin.
  baseURL: "/backend",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 75_000,
});

// A catalog loads multiple queries in parallel; reuse its in-flight session request.
let pendingSession: ReturnType<typeof getSession> | undefined;
function requestSession() {
  if (!pendingSession) {
    const read = () => getSession({ broadcast: false });
    const request = typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request("teamplatform-auth-session", read)
      : read();
    pendingSession = Promise.resolve(request).finally(() => { pendingSession = undefined; });
  }
  return pendingSession;
}

let handlingUnauthorized = false;
async function expireSession() {
  if (typeof window === "undefined" || handlingUnauthorized) return;
  handlingUnauthorized = true;
  try {
    await signOut({ redirect: false });
    if (!window.location.pathname.startsWith("/login")) {
      const currentPath = window.location.pathname + window.location.search;
      window.location.replace(
        `/login?reason=session-expired&callbackUrl=${encodeURIComponent(currentPath)}`,
      );
    }
  } finally {
    handlingUnauthorized = false;
  }
}

apiClient.interceptors.request.use(
  async (config) => {
    if (!process.env.NEXT_PUBLIC_API_URL) throw new Error("Не настроен NEXT_PUBLIC_API_URL.");
    const session = await requestSession();
    const request = config as SessionRequestConfig;
    const userId = session?.appUser?.id;
    if (request.sessionRetried && request.sessionUserId !== userId) {
      throw new Error("Аккаунт изменился. Повторите действие.");
    }
    request.sessionUserId = userId;
    if (session?.error === "RefreshTokenExpired") {
      await expireSession();
      throw new Error("Сессия истекла. Войдите снова.");
    }
    if (session?.error === "RefreshUnavailable" && !session.accessToken) {
      throw new Error("Не удалось обновить сессию. Попробуйте ещё раз.");
    }
    const token = session?.accessToken;

    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else {
      config.headers.delete("Authorization");
    }

    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const config = error.config as SessionRequestConfig | undefined;
    const bearer = config?.headers?.get("Authorization");

    if (
      status === 401 &&
      config && bearer &&
      typeof window !== "undefined" &&
      !handlingUnauthorized
    ) {
      // Another request may have refreshed while this request was in flight.
      const session = await requestSession();
      if (session?.appUser && session.appUser.id !== config.sessionUserId) {
        return Promise.reject(error);
      }
      if (session?.error === "RefreshUnavailable") {
        throw new Error("Не удалось обновить сессию. Попробуйте ещё раз.");
      }
      if (!config.sessionRetried && config.sessionUserId !== undefined &&
        session?.accessToken && session.appUser?.id === config.sessionUserId && `Bearer ${session.accessToken}` !== bearer) {
        config.sessionRetried = true;
        return apiClient(config);
      }
      await expireSession();
    }

    return Promise.reject(error);
  },
);
