export interface RateLimiter {
  /** Returns 0 when the call is allowed, or the seconds to wait. */
  check(key: string): number;
}

const MAX_KEYS = 10_000;

/**
 * Allows `limit` calls per key in any period of `windowMs`.
 *
 * The counts are in memory, and Vercel can run several copies of the server,
 * each with its own counts. So this slows abuse down but does not replace a
 * limit in the firewall.
 */
export function createRateLimiter(
  { limit, windowMs }: { limit: number; windowMs: number },
  now: () => number = Date.now,
): RateLimiter {
  const calls = new Map<string, number[]>();

  return {
    check(key) {
      const time = now();
      const isRecent = (call: number) => time - call < windowMs;

      // Forget old visitors, so that the memory does not keep growing.
      if (calls.size >= MAX_KEYS) {
        for (const [other, times] of calls) {
          if (!times.some(isRecent)) calls.delete(other);
        }
      }

      const recent = (calls.get(key) ?? []).filter(isRecent);
      if (recent.length >= limit) {
        return Math.ceil((recent[0] + windowMs - time) / 1000);
      }
      calls.set(key, [...recent, time]);
      return 0;
    },
  };
}
