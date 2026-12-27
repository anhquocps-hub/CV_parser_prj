import { z } from "zod";
import { getAiConfig } from "@/lib/ai-config";
import { createRateLimiter } from "@/lib/api/rate-limit";
import { fail, limitRequests } from "@/lib/api/respond";
import { parseCv } from "@/lib/cv/parser/parse-cv";
import { lineText, textLineSchema } from "@/lib/pdf/lines";

/** Seconds. Leaves room for a slow answer from the AI. */
export const maxDuration = 30;

/** About ten full pages. Keeps one request from using up the AI quota. */
const MAX_CHARACTERS = 30_000;

const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

const requestSchema = z.object({
  lines: z.array(textLineSchema).min(1).max(2000),
  /** False when the user does not want the CV text to go to Google. */
  useAi: z.boolean(),
});

export async function POST(request: Request) {
  const limited = limitRequests(request, limiter);
  if (limited) return limited;

  const body: unknown = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "invalid-request", "Dữ liệu CV không hợp lệ.");
  }

  const { lines, useAi } = parsed.data;
  const length = lines.reduce((sum, line) => sum + lineText(line).length, 0);
  if (length > MAX_CHARACTERS) {
    return fail(413, "too-long", "CV quá dài để phân tích.");
  }

  const result = await parseCv(lines, useAi ? getAiConfig() : null);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
