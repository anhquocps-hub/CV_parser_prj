import { z } from "zod";
import { createRateLimiter } from "@/lib/api/rate-limit";
import { fail, limitRequests } from "@/lib/api/respond";
import { cvSchema } from "@/lib/cv/schema";
import { renderCvPdf } from "@/lib/export/cv-document";

export const maxDuration = 30;

/** Far more than any CV needs. Protects the server from huge documents. */
const MAX_BODY_LENGTH = 200_000;

const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

const requestSchema = z.object({
  cv: cvSchema,
  language: z.enum(["vi", "en"]),
});

export async function POST(request: Request) {
  const limited = limitRequests(request, limiter);
  if (limited) return limited;

  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) {
    return fail(413, "too-long", "CV quá dài để xuất PDF.");
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "invalid-request", "Dữ liệu CV không hợp lệ.");
  }

  const pdf = await renderCvPdf(parsed.data.cv, parsed.data.language);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="cv.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
