"use client";

import { clearUserVaultKey } from "@/lib/crypto-vault";

export interface BffFetchResult<T> {
  data: T | null;
  error: Error | null;
  status?: number;
  isNetworkError?: boolean;
}

export async function bffFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<BffFetchResult<T>> {
  try {
    const response = await fetch(path, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
    if (!response.ok) {
      if (response.status === 401 && typeof window !== "undefined") {
        localStorage.removeItem("mood-tracker-session");
        clearUserVaultKey();
        try {
          if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: "CLEAR_AUTH_CACHE" });
          }
        } catch {
          // Ignore service worker cache clear errors
        }
        window.dispatchEvent(new Event("moodflow-auth-change"));
      }
      const errBody = await response.json().catch(() => ({}));
      return {
        data: null,
        error: new Error(errBody.error || `HTTP ${response.status}`),
        status: response.status,
        isNetworkError: false,
      };
    }
    const json = await response.json();
    return {
      data: (json.data ?? json) as T,
      error: null,
      status: response.status,
      isNetworkError: false,
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err : new Error("Network error"),
      isNetworkError: true,
    };
  }
}
