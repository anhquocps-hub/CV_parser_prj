import { z } from "zod";
import type { AiConfig } from "@/lib/ai-config";

const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** For both attempts together. The API routes may run for 30 seconds. */
const TIMEOUT_MS = 25_000;
const RETRY_DELAY_MS = 1000;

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

/** Tries once more when Gemini is overloaded, which is often over quickly. */
async function send(apiKey: string, body: string): Promise<Response> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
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
  const response = await post();
  if (response.status < 500) return response;
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return post();
}

/** Throws when the request fails or the answer does not match the schema. */
export async function askGemini<T extends z.ZodType>(
  { apiKey, model }: AiConfig,
  input: GeminiInput,
  schema: T,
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
