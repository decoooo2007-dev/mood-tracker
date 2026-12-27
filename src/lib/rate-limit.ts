// Hybrid Supabase RPC (UNLOGGED buckets) / Bounded In-Memory Rate Limiter

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 5000;
const memoryBuckets = new Map<string, BucketEntry>();

function pruneBuckets(now: number): void {
  if (memoryBuckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of memoryBuckets.entries()) {
    if (now > bucket.resetAt) {
      memoryBuckets.delete(key);
    }
  }
  if (memoryBuckets.size >= MAX_BUCKETS) {
    const oldestKey = memoryBuckets.keys().next().value;
    if (oldestKey !== undefined) {
      memoryBuckets.delete(oldestKey);
    }
  }
}

export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const existing = memoryBuckets.get(key);

  if (!existing || now > existing.resetAt) {
    pruneBuckets(now);
    const resetAt = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetAt,
    };
  }

  // Refresh LRU order
  memoryBuckets.delete(key);
  if (existing.count >= limit) {
    memoryBuckets.set(key, existing);
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.resetAt,
    };
  }

  existing.count += 1;
  memoryBuckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

function canUseSupabaseRpc(): boolean {
  if (process.env.NODE_ENV === "test" || process.env.VITEST === "true") {
    return false;
  }
  return Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  );
}

export async function checkRateLimit(
  key: string,
  limit: number = 10,
  windowMs: number = 15 * 60_000
): Promise<RateLimitResult> {
  if (canUseSupabaseRpc()) {
    try {
      const { supabaseAdmin } = await import("@/lib/server-supabase");
      const { data, error } = await supabaseAdmin.rpc("check_rate_limit_rpc", {
        p_key: key,
        p_limit: limit,
        p_window_ms: windowMs,
      });

      if (!error && data) {
        const row = (Array.isArray(data) ? data[0] : data) as
          | { allowed?: boolean; remaining?: number; reset_at?: number | string }
          | undefined;
        if (row && typeof row.allowed === "boolean") {
          const parsedReset =
            typeof row.reset_at === "number"
              ? row.reset_at
              : row.reset_at
              ? Number(new Date(row.reset_at).getTime()) || Date.now() + windowMs
              : Date.now() + windowMs;

          return {
            allowed: row.allowed,
            remaining:
              typeof row.remaining === "number"
                ? Math.max(0, row.remaining)
                : 0,
            resetAt: parsedReset,
          };
        }
      }
      // Fall back gracefully on 42883 (undefined function) / PGRST202 / RPC error
    } catch {
      // Fall back gracefully to bounded in-memory sliding-window limiter
    }
  }

  return checkMemoryRateLimit(key, limit, windowMs);
}

export function clearRateLimitBuckets(): void {
  memoryBuckets.clear();
}
