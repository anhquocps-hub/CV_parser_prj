import { z } from "zod";
import { getAiConfig } from "@/lib/ai-config";
import { createRateLimiter } from "@/lib/api/rate-limit";
import { fail, limitRequests } from "@/lib/api/respond";
import { readImages } from "@/lib/cv/parser/read-images";
import { MAX_IMAGE_PAGES } from "@/lib/upload/file-rules";

/** Seconds. Leaves room for a slow answer from the AI. */
export const maxDuration = 30;

/** Vercel rejects requests above 4.5 MB. */
const MAX_BODY_LENGTH = 4_000_000;

const limiter = createRateLimiter({ limit: 5, windowMs: 60_000 });

const requestSchema = z.object({
  /** Pages as JPEG images. The user agreed to send them to Google. */
  images: z.array(z.base64().min(1)).min(1).max(MAX_IMAGE_PAGES),
});

export async function POST(request: Request) {
  const limited = limitRequests(request, limiter);
  if (limited) return limited;

  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) {
    return fail(413, "too-long", "Các trang ảnh quá lớn.");
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "invalid-request", "Dữ liệu ảnh không hợp lệ.");
  }

  const ai = getAiConfig();
  if (!ai) return fail(503, "ai-unavailable", "Chưa bật Gemini.");
  try {
    const pages = await readImages(parsed.data.images, ai);
    return Response.json({ pages }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Log the kind of error only. The message could contain CV text.
    const name = error instanceof Error ? error.name : "unknown";
    console.warn(`Reading images failed (${name}).`);
    return fail(502, "ai-failed", "Gemini không đọc được ảnh.");
  }
}
