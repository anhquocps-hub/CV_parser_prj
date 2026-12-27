import { z } from "zod";
import { getAiConfig } from "@/lib/ai-config";
import { parseCv } from "@/lib/cv/parser/parse-cv";
import { textLineSchema } from "@/lib/pdf/lines";

/** Seconds. Leaves room for a slow answer from the AI. */
export const maxDuration = 30;

const requestSchema = z.object({
  lines: z.array(textLineSchema).min(1).max(2000),
  /** True only when the user agreed to send the CV text to Google. */
  useAi: z.boolean(),
});

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: { code: "invalid-request", message: "Dữ liệu CV không hợp lệ." } },
      { status: 400 },
    );
  }

  const { lines, useAi } = parsed.data;
  const result = await parseCv(lines, useAi ? getAiConfig() : null);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
