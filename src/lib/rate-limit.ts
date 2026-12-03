/**
 * Fixed-window rate limiter for the edge middleware.
 *
 * This is intentionally in-process: it protects a single Node/edge instance
 * from runaway clients. Behind multiple instances, replace the store with
 * Redis/Upstash so limits are shared; the interface stays the same.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  now = Date.now()
): RateLimitResult {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) {
      // Bound memory: drop the oldest expired entries, then clear if needed.
      for (const [entryKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(entryKey);
      }
      if (buckets.size >= MAX_KEYS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: windowSeconds };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: limit - existing.count,
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
  };
}

/** Test helper: forget all counters. */
export function resetRateLimits(): void {
  buckets.clear();
}
