import type { RateLimiter } from "./rate-limit";

export function fail(
  status: number,
  code: string,
  message: string,
  headers?: HeadersInit,
): Response {
  return Response.json({ error: { code, message } }, { status, headers });
}

/** Returns an error response when this visitor has called too often. */
export function limitRequests(
  request: Request,
  limiter: RateLimiter,
): Response | null {
  // Vercel sets this header itself, so a caller cannot invent an address.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return null;

  const seconds = limiter.check(ip);
  if (seconds === 0) return null;
  return fail(
    429,
    "too-many-requests",
    `Bạn thao tác quá nhanh. Hãy thử lại sau ${seconds} giây.`,
    { "Retry-After": String(seconds) },
  );
}
