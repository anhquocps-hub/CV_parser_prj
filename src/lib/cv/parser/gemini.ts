import { z } from "zod";
import type { AiConfig } from "@/lib/ai-config";

const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** For all attempts together. The API routes may run for 30 seconds. */
export const TIMEOUT_MS = 25_000;
/** The wait before each new attempt. */
const RETRY_DELAYS_MS = [1000, 2000, 4000];

export type GeminiInput =
  | string
  | (
      | { type: "text"; text: string }
      | { type: "image"; data: string; mime_type: "image/jpeg" }
    )[];

const responseSchema = z.object({
  steps: z.array(
    z.object({
      type: z.string(),
      content: z
        .array(z.object({ type: z.string(), text: z.string().optional() }))
        .optional(),
    }),
  ),
});

/** Tries again when Gemini is overloaded, which is often over quickly. */
async function send(
  apiKey: string,
  body: string,
  signal: AbortSignal,
): Promise<Response> {
  const post = () =>
    fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Api-Revision": "2026-05-20",
        "x-goog-api-key": apiKey,
      },
      body,
      signal,
    });
  let response = await post();
  for (const delay of RETRY_DELAYS_MS) {
    if (response.status < 500) break;
    await new Promise((resolve) => setTimeout(resolve, delay));
    response = await post();
  }
  return response;
}

/** Throws when the request fails or the answer does not match the schema. */
export async function askGemini<T extends z.ZodType>(
  { apiKey, model }: AiConfig,
  input: GeminiInput,
  schema: T,
  signal = AbortSignal.timeout(TIMEOUT_MS),
): Promise<z.infer<T>> {
  const response = await send(
    apiKey,
    JSON.stringify({
      model,
      store: false,
      input,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: z.toJSONSchema(schema),
      },
      generation_config: { thinking_level: "low" },
    }),
    signal,
  );
  if (!response.ok) throw new Error(`Gemini returned ${response.status}`);

  const { steps } = responseSchema.parse(await response.json());
  const output = steps
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .map((block) => block.text ?? "")
    .join("");
  return schema.parse(JSON.parse(output));
}
