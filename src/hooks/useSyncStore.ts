"use client";

import { useEffect, useCallback, useRef, useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MoodEntry, UserSettings, MoodStats, MoodType } from "@/types/mood";
import {
  generateId,
  formatTime,
  moodToScore,
  calculateStreak,
  getLongestStreak,
  toLocalDateStr,
} from "@/lib/moods";
import { analyzeSentiment } from "@/lib/sentiment";
import { getSession } from "@/lib/auth";
import { useAuth } from "@/lib/providers";
import {
  encryptJournalText,
  decryptJournalTextWithStatus,
  peekDecryptedJournalText,
  onVaultCleared,
  VaultEncryptionError,
} from "@/lib/crypto-vault";
import { bffFetch } from "@/lib/api-client";
import {
  sanitizeCsvCell,
  buildJsonExport,
  buildCsvExport,
} from "@/lib/export-entries";
import { DEFAULT_REMINDER_TIME } from "@/lib/constants";

export { sanitizeCsvCell };
import {
  getOfflineQueue,
  saveOfflineQueue,
  enqueueOfflineMutation,
  getCachedEntries,
  saveCachedEntries,
  clearCachedEntries,
  type OfflineMutationItem,
} from "@/lib/offline-queue";
import {
  applyAppearanceTokens,
  dispatchAppearanceChange,
  getStoredAppearance,
  setStoredMoodReactive,
} from "@/lib/theme";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const memoryEntriesCache = new Map<string, MoodEntry[]>();
const memorySettingsCache = new Map<string, UserSettings>();
const activeFlushUsers = new Set<string>();

export function clearSyncMemoryCache(): void {
  memoryEntriesCache.clear();
  memorySettingsCache.clear();
  activeFlushUsers.clear();
}

export function getMemoryCachedEntries(userId: string): MoodEntry[] | undefined {
  return memoryEntriesCache.get(userId);
}

onVaultCleared(clearSyncMemoryCache);

async function decryptEntriesList(
  rawEntries: MoodEntry[],
  userId: string
): Promise<MoodEntry[]> {
  const decrypted = await Promise.all(
    rawEntries.map(async (entry) => {
      const result = await decryptJournalTextWithStatus(entry.text || "", userId);
      return {
        ...entry,
        text: result.text,
        noteLocked: result.locked,
      };
    })
  );
  memoryEntriesCache.set(userId, decrypted);
  return decrypted;
}

export function useSyncStore() {
  const queryClient = useQueryClient();
  const { user: authUser } = useAuth();
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const isOnlineRef = useRef(true);

  const session = getSession();
  const userId = authUser?.id || session?.userId || "guest";

  const [localSettings, setLocalSettings] = useState<UserSettings>({
    theme: "light",
    notifications: true,
    reminderTime: DEFAULT_REMINDER_TIME,
    language: "en",
    exportFormat: "json",
  });

  // Flush queued offline mutations in FIFO order when online (module-level lock prevents duplicate flushes across hook instances)
  const flushOfflineQueue = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      userId === "guest" ||
      !isOnlineRef.current ||
      activeFlushUsers.has(userId)
    ) {
      return;
    }

    const queue = getOfflineQueue(userId);
    setPendingSyncCount(queue.length);
    if (queue.length === 0) return;

    activeFlushUsers.add(userId);
    const remaining: OfflineMutationItem[] = [...queue];

    try {
      while (remaining.length > 0) {
        const item = remaining[0];
        let res: { error: Error | null; status?: number; isNetworkError?: boolean } = {
          error: null,
        };

        if (item.type === "CREATE") {
          const payloadWithId = {
            ...item.payload,
            client_entry_id: item.payload.client_entry_id || item.tempId,
          };
          res = await bffFetch<MoodEntry>("/api/entries", {
            method: "POST",
            body: JSON.stringify(payloadWithId),
          });
        } else if (item.type === "UPDATE") {
          if (UUID_REGEX.test(item.targetId)) {
            res = await bffFetch<MoodEntry>(`/api/entries/${item.targetId}`, {
              method: "PATCH",
              body: JSON.stringify(item.payload),
            });
          }
        } else if (item.type === "DELETE") {
          if (UUID_REGEX.test(item.targetId)) {
            res = await bffFetch(`/api/entries/${item.targetId}`, {
              method: "DELETE",
            });
          }
        } else if (item.type === "CLEAR_ALL") {
          res = await bffFetch("/api/entries", {
            method: "DELETE",
          });
        }

        // Pause replay on network drops, auth expiry, rate limiting, or server errors (never drop user data!)
        if (
          res.isNetworkError ||
          res.status === 401 ||
          res.status === 429 ||
          (typeof res.status === "number" && res.status >= 500)
        ) {
          break;
        }

        // Remove processed item on 2xx or permanent 400/404 validation errors
        remaining.shift();
        saveOfflineQueue(userId, remaining);
        setPendingSyncCount(remaining.length);
      }

      if (remaining.length === 0) {
        await queryClient.invalidateQueries({
          queryKey: ["mood-entries", userId],
        });
      }
    } finally {
      activeFlushUsers.delete(userId);
    }
  }, [queryClient, userId]);

  // Detect online/offline and trigger automatic queue replay
  useEffect(() => {
    const onlineNow = typeof navigator !== "undefined" ? navigator.onLine : true;
    setIsOnline(onlineNow);
    isOnlineRef.current = onlineNow;

    if (userId !== "guest") {
      setPendingSyncCount(getOfflineQueue(userId).length);
      if (onlineNow) {
        flushOfflineQueue();
      }
    }

    const handleOnline = () => {
      setIsOnline(true);
      isOnlineRef.current = true;
      flushOfflineQueue().then(() => {
        queryClient.invalidateQueries({ queryKey: ["mood-entries", userId] });
        queryClient.invalidateQueries({ queryKey: ["user-settings", userId] });
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      isOnlineRef.current = false;
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [queryClient, userId, flushOfflineQueue]);

  // On cold reload, immediately decrypt localStorage cached entries via WebCrypto (~5ms) without waiting for network round-trip
  useEffect(() => {
    if (typeof window === "undefined" || userId === "guest") return;
    if (memoryEntriesCache.has(userId)) return;
    const cached = getCachedEntries(userId);
    if (cached.length === 0) return;

    let cancelled = false;
    decryptEntriesList(cached, userId).then((decrypted) => {
      if (cancelled) return;
      const current = queryClient.getQueryData<MoodEntry[]>(["mood-entries", userId]);
      if (!current || current.some((e, i) => !e.text && decrypted[i]?.text)) {
        queryClient.setQueryData(["mood-entries", userId], decrypted);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, queryClient]);

  // Load entries from BFF API (with E2EE decryption, in-memory cache, and 0ms initialData seeding)
  const {
    data: entries = [],
    isLoading: entriesLoading,
    error: entriesError,
  } = useQuery({
    queryKey: ["mood-entries", userId],
    queryFn: async () => {
      const currentSession = getSession();
      if (!authUser && !currentSession) return [];

      // If there are queued offline mutations and we are online, flush first
      if (isOnlineRef.current && getOfflineQueue(userId).length > 0) {
        await flushOfflineQueue();
      }

      if (isOnlineRef.current) {
        const { data, error, status } =
          await bffFetch<MoodEntry[]>("/api/entries");
        if (!error && data) {
          saveCachedEntries(userId, data);
          return decryptEntriesList(data, userId);
        }
        if (status === 401) {
          return [];
        }
      }

      // Offline or transient server error fallback: read encrypted cache and decrypt locally
      const cached = getCachedEntries(userId);
      return decryptEntriesList(cached, userId);
    },
    initialData: () => {
      if (typeof window === "undefined" || userId === "guest") return [];
      const mem = memoryEntriesCache.get(userId);
      if (mem) return mem;
      const cached = getCachedEntries(userId);
      if (cached.length > 0) {
        return cached.map((e) => ({
          ...e,
          text: peekDecryptedJournalText(e.text || "", userId),
        }));
      }
      return [];
    },
    initialDataUpdatedAt: () =>
      memoryEntriesCache.has(userId) ? Date.now() : 0,
    enabled: typeof window !== "undefined" && userId !== "guest",
    staleTime: 1000 * 60 * 2,
  });

  // Load settings from BFF API (seeded with local/memory settings for 0ms non-blocking startup)
  const {
    data: serverSettings,
    isLoading: settingsLoading,
  } = useQuery({
    queryKey: ["user-settings", userId],
    queryFn: async () => {
      const currentSession = getSession();
      if (!authUser && !currentSession) return null;

      const { data, error } = await bffFetch<Record<string, unknown>>("/api/settings");
      if (error || !data) return null;

      const resolved = {
        theme:
          data.theme === "dark" || data.theme === "light" ? data.theme : "light",
        notifications: typeof data.notifications === "boolean" ? data.notifications : true,
        reminderTime:
          (data.reminder_time as string) ||
          (data.reminderTime as string) ||
          DEFAULT_REMINDER_TIME,
        language: (data.language as "en" | "ar") || "en",
        exportFormat: (data.export_format as "json" | "csv") || (data.exportFormat as "json" | "csv") || "json",
      } as UserSettings;
      memorySettingsCache.set(userId, resolved);
      return resolved;
    },
    initialData: () => {
      if (typeof window === "undefined") return localSettings;
      const mem = memorySettingsCache.get(userId);
      if (mem) return mem;
      const storedTheme = localStorage.getItem("moodflow-theme");
      const storedLocale = localStorage.getItem("moodflow-locale");
      return {
        theme: storedTheme === "dark" ? "dark" : "light",
        notifications: true,
        reminderTime: DEFAULT_REMINDER_TIME,
        language: storedLocale === "ar" ? "ar" : "en",
        exportFormat: "json",
      } as UserSettings;
    },
    initialDataUpdatedAt: () =>
      memorySettingsCache.has(userId) ? Date.now() : 0,
    enabled: typeof window !== "undefined" && userId !== "guest",
    staleTime: 1000 * 60 * 5,
  });

  const settings = serverSettings || localSettings;

  useEffect(() => {
    if (!serverSettings?.theme) return;
    const stored = localStorage.getItem("moodflow-theme");
    if (stored !== serverSettings.theme) {
      localStorage.setItem("moodflow-theme", serverSettings.theme);
      setStoredMoodReactive(serverSettings.theme === "light");
      applyAppearanceTokens({
        ...getStoredAppearance(),
        theme: serverSettings.theme,
        moodReactive: serverSettings.theme === "light",
      });
      dispatchAppearanceChange();
    }
  }, [serverSettings?.theme]);

  // Create entry mutation with E2EE, optimistic update, and offline queue fallback
  const createEntryMutation = useMutation({
    mutationFn: async (params: {
      mood: MoodType;
      intensity: number;
      text: string;
      tags: string[];
      date?: string;
      time?: string;
      _tempId?: string;
    }) => {
      const now = new Date();
      const dateStr =
        params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
          ? params.date
          : toLocalDateStr(now);
      const timeStr = params.time?.trim() || formatTime(now);
      const plainText = params.text || "";
      const sentiment = analyzeSentiment(plainText);
      let encryptedText: string;
      try {
        encryptedText = await encryptJournalText(plainText, userId);
      } catch (err) {
        if (err instanceof VaultEncryptionError) {
          console.error("[SyncStore] Journal encryption failed:", err.message);
          throw err;
        }
        throw new VaultEncryptionError();
      }
      const tempId = params._tempId || generateId();
      const clientEntryId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${tempId}-${Date.now()}`;

      const payload = {
        client_entry_id: clientEntryId,
        mood: params.mood,
        intensity: params.intensity,
        text: encryptedText,
        tags: params.tags,
        date: dateStr,
        time: timeStr,
        sentiment_score: sentiment.score,
        sentiment_keywords: [] as string[],
      };

      const buildLocalEntry = (id: string, rawOrDecryptedText: string): MoodEntry => ({
        id,
        date: dateStr,
        time: timeStr,
        mood: params.mood,
        intensity: params.intensity,
        text: rawOrDecryptedText,
        tags: params.tags,
        sentiment: {
          score: sentiment.score,
          keywords: [],
        },
      });

      if (!isOnlineRef.current) {
        const nextQueue = enqueueOfflineMutation(userId, {
          id: generateId(),
          type: "CREATE",
          tempId,
          payload,
          createdAt: now.toISOString(),
        });
        setPendingSyncCount(nextQueue.length);
        saveCachedEntries(userId, [
          buildLocalEntry(tempId, encryptedText),
          ...getCachedEntries(userId),
        ]);
        return buildLocalEntry(tempId, plainText);
      }

      const { data, error, isNetworkError } = await bffFetch<MoodEntry>(
        "/api/entries",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );

      if (isNetworkError) {
        const nextQueue = enqueueOfflineMutation(userId, {
          id: generateId(),
          type: "CREATE",
          tempId,
          payload,
          createdAt: now.toISOString(),
        });
        setPendingSyncCount(nextQueue.length);
        saveCachedEntries(userId, [
          buildLocalEntry(tempId, encryptedText),
          ...getCachedEntries(userId),
        ]);
        return buildLocalEntry(tempId, plainText);
      }

      if (error || !data) {
        throw error || new Error("Failed to create mood entry");
      }

      saveCachedEntries(userId, [
        { ...data, text: encryptedText },
        ...getCachedEntries(userId).filter((e) => e.id !== data.id),
      ]);

      return {
        ...data,
        text: plainText,
        noteLocked: false,
      };
    },
    onMutate: async (newParams) => {
      await queryClient.cancelQueries({ queryKey: ["mood-entries", userId] });
      const previousEntries =
        queryClient.getQueryData<MoodEntry[]>(["mood-entries", userId]) || [];

      const tempId = generateId();
      newParams._tempId = tempId;
      const sentiment = analyzeSentiment(newParams.text);
      const dateStr =
        newParams.date && /^\d{4}-\d{2}-\d{2}$/.test(newParams.date)
          ? newParams.date
          : toLocalDateStr(new Date());
      const timeStr = newParams.time?.trim() || formatTime(new Date());

      const optimisticEntry: MoodEntry = {
        id: tempId,
        date: dateStr,
        time: timeStr,
        mood: newParams.mood,
        intensity: newParams.intensity,
        text: newParams.text || "",
        tags: newParams.tags,
        sentiment: {
          score: sentiment.score,
          keywords: sentiment.keywords,
        },
      };

      const nextList = [optimisticEntry, ...previousEntries];
      queryClient.setQueryData<MoodEntry[]>(["mood-entries", userId], nextList);
      if (memoryEntriesCache.has(userId)) {
        memoryEntriesCache.set(userId, nextList);
      }

      return { previousEntries };
    },
    onError: (_err, _newParams, context) => {
      if (context?.previousEntries) {
        queryClient.setQueryData(
          ["mood-entries", userId],
          context.previousEntries
        );
        if (memoryEntriesCache.has(userId)) {
          memoryEntriesCache.set(userId, context.previousEntries);
        }
      }
    },
    onSettled: () => {
      if (isOnlineRef.current && getOfflineQueue(userId).length === 0) {
        queryClient.invalidateQueries({ queryKey: ["mood-entries", userId] });
      }
    },
  });

  // Delete entry mutation with optimistic update & offline queue coalescing
  const deleteEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isOnlineRef.current || !UUID_REGEX.test(id)) {
        const nextQueue = enqueueOfflineMutation(userId, {
          id: generateId(),
          type: "DELETE",
          targetId: id,
          createdAt: new Date().toISOString(),
        });
        setPendingSyncCount(nextQueue.length);
        saveCachedEntries(
          userId,
          getCachedEntries(userId).filter((e) => e.id !== id)
        );
        return id;
      }

      const { error, isNetworkError } = await bffFetch(`/api/entries/${id}`, {
        method: "DELETE",
      });

      if (isNetworkError) {
        const nextQueue = enqueueOfflineMutation(userId, {
          id: generateId(),
          type: "DELETE",
          targetId: id,
          createdAt: new Date().toISOString(),
        });
        setPendingSyncCount(nextQueue.length);
        saveCachedEntries(
          userId,
          getCachedEntries(userId).filter((e) => e.id !== id)
        );
        return id;
      }

      if (error) throw error;
      saveCachedEntries(
        userId,
        getCachedEntries(userId).filter((e) => e.id !== id)
      );
      return id;
    },
    onMutate: async (deletedId) => {
      await queryClient.cancelQueries({ queryKey: ["mood-entries", userId] });
      const previousEntries = queryClient.getQueryData<MoodEntry[]>([
        "mood-entries",
        userId,
      ]);

      const nextList = previousEntries
        ? previousEntries.filter((entry) => entry.id !== deletedId)
        : [];
      queryClient.setQueryData<MoodEntry[]>(["mood-entries", userId], nextList);
      if (memoryEntriesCache.has(userId)) {
        memoryEntriesCache.set(userId, nextList);
      }

      return { previousEntries };
    },
    onError: (_err, _deletedId, context) => {
      if (context?.previousEntries) {
        queryClient.setQueryData(
          ["mood-entries", userId],
          context.previousEntries
        );
        if (memoryEntriesCache.has(userId)) {
          memoryEntriesCache.set(userId, context.previousEntries);
        }
      }
    },
    onSettled: () => {
      if (isOnlineRef.current && getOfflineQueue(userId).length === 0) {
        queryClient.invalidateQueries({ queryKey: ["mood-entries", userId] });
      }
    },
  });

  // Update entry mutation with E2EE, optimistic update, and offline queue coalescing
  const updateEntryMutation = useMutation({
    mutationFn: async (params: {
      id: string;
      mood?: MoodType;
      intensity?: number;
      text?: string;
      tags?: string[];
    }) => {
      const existingEntries =
        queryClient.getQueryData<MoodEntry[]>(["mood-entries", userId]) || [];
      const existingEntry = existingEntries.find((e) => e.id === params.id);
      if (existingEntry?.noteLocked && params.text !== undefined) {
        throw new VaultEncryptionError(
          "Cannot overwrite a locked encrypted note. Sign in with your password to unlock it first."
        );
      }

      const body: Record<string, unknown> = {};
      if (params.mood !== undefined) body.mood = params.mood;
      if (params.intensity !== undefined) body.intensity = params.intensity;
      if (params.tags !== undefined) body.tags = params.tags;

      let encryptedText: string | undefined;
      if (params.text !== undefined) {
        const sentiment = analyzeSentiment(params.text);
        try {
          encryptedText = await encryptJournalText(params.text, userId);
        } catch (err) {
          if (err instanceof VaultEncryptionError) {
            console.error("[SyncStore] Journal encryption failed:", err.message);
            throw err;
          }
          throw new VaultEncryptionError();
        }
        body.text = encryptedText;
        body.sentiment_score = sentiment.score;
        body.sentiment_keywords = [];
      }

      const queueUpdate = () => {
        const nextQueue = enqueueOfflineMutation(userId, {
          id: generateId(),
          type: "UPDATE",
          targetId: params.id,
          payload: {
            ...(params.mood !== undefined && { mood: params.mood }),
            ...(params.intensity !== undefined && {
              intensity: params.intensity,
            }),
            ...(encryptedText !== undefined && { text: encryptedText }),
            ...(params.tags !== undefined && { tags: params.tags }),
            ...(typeof body.sentiment_score === "number" && {
              sentiment_score: body.sentiment_score,
            }),
            ...(Array.isArray(body.sentiment_keywords) && {
              sentiment_keywords: body.sentiment_keywords as string[],
            }),
          },
          createdAt: new Date().toISOString(),
        });
        setPendingSyncCount(nextQueue.length);
        saveCachedEntries(
          userId,
          getCachedEntries(userId).map((e) =>
            e.id === params.id
              ? {
                  ...e,
                  ...(params.mood !== undefined && { mood: params.mood }),
                  ...(params.intensity !== undefined && {
                    intensity: params.intensity,
                  }),
                  ...(encryptedText !== undefined && { text: encryptedText }),
                  ...(params.tags !== undefined && { tags: params.tags }),
                }
              : e
          )
        );
      };

      if (!isOnlineRef.current || !UUID_REGEX.test(params.id)) {
        queueUpdate();
        const currentList =
          queryClient.getQueryData<MoodEntry[]>(["mood-entries", userId]) || [];
        return (
          currentList.find((e) => e.id === params.id) ||
          ({
            id: params.id,
            date: toLocalDateStr(new Date()),
            time: formatTime(new Date()),
            mood: params.mood || "Calm",
            intensity: params.intensity ?? 50,
            text: params.text ?? "",
            tags: params.tags ?? [],
          } as MoodEntry)
        );
      }

      const { data, error, isNetworkError } = await bffFetch<MoodEntry>(
        `/api/entries/${params.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );

      if (isNetworkError) {
        queueUpdate();
        const currentList =
          queryClient.getQueryData<MoodEntry[]>(["mood-entries", userId]) || [];
        return (
          currentList.find((e) => e.id === params.id) ||
          ({
            id: params.id,
            date: toLocalDateStr(new Date()),
            time: formatTime(new Date()),
            mood: params.mood || "Calm",
            intensity: params.intensity ?? 50,
            text: params.text ?? "",
            tags: params.tags ?? [],
          } as MoodEntry)
        );
      }

      if (error || !data) throw error || new Error("Failed to update entry");
      saveCachedEntries(
        userId,
        getCachedEntries(userId).map((e) =>
          e.id === params.id ? { ...e, ...data } : e
        )
      );
      const updatedText =
        params.text !== undefined
          ? { text: params.text, locked: false }
          : await decryptJournalTextWithStatus(data.text || "", userId);
      return {
        ...data,
        text: updatedText.text,
        noteLocked: updatedText.locked,
      };
    },
    onMutate: async (updatedParams) => {
      await queryClient.cancelQueries({ queryKey: ["mood-entries", userId] });
      const previousEntries = queryClient.getQueryData<MoodEntry[]>([
        "mood-entries",
        userId,
      ]);

      const nextList = previousEntries
        ? previousEntries.map((entry) =>
            entry.id === updatedParams.id
              ? {
                  ...entry,
                  ...(updatedParams.mood !== undefined && {
                    mood: updatedParams.mood,
                  }),
                  ...(updatedParams.intensity !== undefined && {
                    intensity: updatedParams.intensity,
                  }),
                  ...(updatedParams.text !== undefined && {
                    text: updatedParams.text,
                    sentiment: analyzeSentiment(updatedParams.text),
                  }),
                  ...(updatedParams.tags !== undefined && {
                    tags: updatedParams.tags,
                  }),
                }
              : entry
          )
        : [];
      queryClient.setQueryData<MoodEntry[]>(["mood-entries", userId], nextList);
      if (memoryEntriesCache.has(userId)) {
        memoryEntriesCache.set(userId, nextList);
      }

      return { previousEntries };
    },
    onError: (_err, _updatedParams, context) => {
      if (context?.previousEntries) {
        queryClient.setQueryData(
          ["mood-entries", userId],
          context.previousEntries
        );
        if (memoryEntriesCache.has(userId)) {
          memoryEntriesCache.set(userId, context.previousEntries);
        }
      }
    },
    onSettled: () => {
      if (isOnlineRef.current && getOfflineQueue(userId).length === 0) {
        queryClient.invalidateQueries({ queryKey: ["mood-entries", userId] });
      }
    },
  });

  // Theme change - works immediately offline or online & enforces Mode-Aware Aura Rule
  const changeTheme = useCallback(
    (theme: "dark" | "light") => {
      setLocalSettings((prev) => ({ ...prev, theme }));

      if (theme === "light") {
        document.documentElement.classList.remove("dark");
        document.documentElement.classList.add("light");
      } else {
        document.documentElement.classList.remove("light");
        document.documentElement.classList.add("dark");
      }

      localStorage.setItem("moodflow-theme", theme);
      // Automatic Mode-Aware Aura Rule: OFF in Dark Mode, ON in Light Mode
      setStoredMoodReactive(theme === "light");
      applyAppearanceTokens({
        ...getStoredAppearance(),
        theme,
        moodReactive: theme === "light",
      });
      dispatchAppearanceChange();

      const currentSession = getSession();
      const currentUserId = currentSession?.userId ?? "guest";

      queryClient.setQueryData(
        ["user-settings", currentUserId],
        (old: UserSettings | undefined) => {
          const updated = {
            ...(old || localSettings),
            theme,
          };
          if (currentUserId !== "guest") {
            memorySettingsCache.set(currentUserId, updated);
          }
          return updated;
        }
      );

      if (currentSession) {
        bffFetch("/api/settings", {
          method: "PATCH",
          body: JSON.stringify({ theme }),
        }).catch(() => {});
      }
    },
    [localSettings, queryClient]
  );

  // Update settings mutation (single PATCH request — no duplicate theme PATCH)
  const updateSettingsMutation = useMutation({
    mutationFn: async (updates: Partial<UserSettings>) => {
      if (updates.theme !== undefined) {
        changeTheme(updates.theme);
      }

      const body: Record<string, unknown> = {};
      if (updates.notifications !== undefined)
        body.notifications = updates.notifications;
      if (updates.reminderTime !== undefined) {
        body.reminder_time = updates.reminderTime;
        body.reminderTime = updates.reminderTime;
      }
      if (updates.language !== undefined) body.language = updates.language;
      if (updates.exportFormat !== undefined) {
        body.export_format = updates.exportFormat;
        body.exportFormat = updates.exportFormat;
      }

      if (Object.keys(body).length === 0) {
        return null;
      }

      const { data, error } = await bffFetch<Record<string, unknown>>(
        "/api/settings",
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data) {
        queryClient.invalidateQueries({ queryKey: ["user-settings", userId] });
      }
    },
  });

  // Clear all data (with offline queue support)
  const clearAllData = useCallback(async () => {
    if (!isOnlineRef.current) {
      const nextQueue = enqueueOfflineMutation(userId, {
        id: generateId(),
        type: "CLEAR_ALL",
        createdAt: new Date().toISOString(),
      });
      setPendingSyncCount(nextQueue.length);
      clearCachedEntries(userId);
      memoryEntriesCache.set(userId, []);
      queryClient.setQueryData(["mood-entries", userId], []);
      return;
    }

    const { error, isNetworkError } = await bffFetch("/api/entries", {
      method: "DELETE",
    });

    if (isNetworkError) {
      const nextQueue = enqueueOfflineMutation(userId, {
        id: generateId(),
        type: "CLEAR_ALL",
        createdAt: new Date().toISOString(),
      });
      setPendingSyncCount(nextQueue.length);
      clearCachedEntries(userId);
      memoryEntriesCache.set(userId, []);
      queryClient.setQueryData(["mood-entries", userId], []);
      return;
    }

    if (error) throw error;

    clearCachedEntries(userId);
    memoryEntriesCache.set(userId, []);
    queryClient.setQueryData(["mood-entries", userId], []);
    queryClient.invalidateQueries({ queryKey: ["mood-entries", userId] });
  }, [queryClient, userId]);

  // Memoize stats so calculateStreak and getLongestStreak are not recalculated on every render
  const stats = useMemo<MoodStats>(() => {
    const data = entries;

    if (data.length === 0) {
      return {
        totalEntries: 0,
        currentStreak: 0,
        longestStreak: 0,
        averageMood: 0,
        mostCommonMood: "Calm" as MoodType,
        entriesThisWeek: 0,
        moodDistribution: {
          Happy: 0,
          Calm: 0,
          Sad: 0,
          Frustrated: 0,
          Tired: 0,
        },
      };
    }

    const moodDistribution: Record<MoodType, number> = {
      Happy: 0,
      Calm: 0,
      Sad: 0,
      Frustrated: 0,
      Tired: 0,
    };

    let totalScore = 0;
    data.forEach((entry) => {
      totalScore += moodToScore[entry.mood] || 3;
      if (moodDistribution[entry.mood] !== undefined) {
        moodDistribution[entry.mood]++;
      }
    });

    const averageMood = totalScore / data.length;
    const mostCommonMood = Object.entries(moodDistribution).reduce<
      [MoodType, number]
    >((a, b) => (b[1] > a[1] ? (b as [MoodType, number]) : a), ["Calm", 0])[0];

    const currentStreak = calculateStreak(data);
    const longestStreak = Math.max(currentStreak, getLongestStreak(data));

    const weekAgo = new Date();
    weekAgo.setHours(0, 0, 0, 0);
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoStr = toLocalDateStr(weekAgo);
    const entriesThisWeek = data.filter((e) => e.date >= weekAgoStr).length;

    return {
      totalEntries: data.length,
      currentStreak,
      longestStreak,
      averageMood,
      mostCommonMood,
      entriesThisWeek,
      moodDistribution,
    };
  }, [entries]);

  const getStats = useCallback((): MoodStats => stats, [stats]);

  const getWeeklyDataFn = useCallback(() => {
    const weekData: { day: string; score: number }[] = [];
    const today = new Date();
    const isArabic =
      typeof window !== "undefined"
        ? document.documentElement.dir === "rtl"
        : false;

    const arabicDays = [
      "أحد",
      "إثنين",
      "ثلاثاء",
      "أربعاء",
      "خميس",
      "جمعة",
      "سبت",
    ];
    const englishDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateStr = toLocalDateStr(date);
      const dayOfWeek = date.getDay();
      const dayName = isArabic ? arabicDays[dayOfWeek] : englishDays[dayOfWeek];

      const dayEntries = entries.filter((e) => e.date === dateStr);
      const avgScore =
        dayEntries.length > 0
          ? dayEntries.reduce((sum, e) => sum + (moodToScore[e.mood] || 3), 0) /
            dayEntries.length
          : 0;

      weekData.push({
        day: dayName,
        score: Math.round(avgScore * 10) / 10,
      });
    }

    return weekData;
  }, [entries]);

  const exportData = useCallback(
    (format: "json" | "csv") => {
      const { content, mimeType } =
        format === "json" ? buildJsonExport(entries) : buildCsvExport(entries);

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mood-journal-${toLocalDateStr(new Date())}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    [entries]
  );

  return {
    entries,
    settings,
    isLoading: entriesLoading || settingsLoading,
    error: entriesError,
    isOnline,
    pendingSyncCount,
    flushOfflineQueue,
    addEntry: createEntryMutation.mutate,
    createEntry: createEntryMutation.mutateAsync,
    deleteEntry: deleteEntryMutation.mutateAsync,
    updateEntry: updateEntryMutation.mutateAsync,
    updateSettings: updateSettingsMutation.mutate,
    changeTheme,
    getStats,
    getWeeklyData: getWeeklyDataFn,
    isCreating: createEntryMutation.isPending,
    isDeleting: deleteEntryMutation.isPending,
    isUpdating: updateEntryMutation.isPending,
    clearAllData,
    exportData,
  };
}
