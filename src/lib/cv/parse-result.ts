import { z } from "zod";
import { cvSchema } from "./schema";

/** The answer of POST /api/parse, shared by the server and the browser. */
export const parseResultSchema = z.object({
  cv: cvSchema,
  source: z.enum(["ai", "rules"]),
  /** The AI failed or was not reliable, so the rules were used instead. */
  aiFailed: z.boolean(),
  /** Paths of fields the user should check, such as "experience.0.company". */
  needsReview: z.array(z.string()),
});

export type ParseResult = z.infer<typeof parseResultSchema>;
