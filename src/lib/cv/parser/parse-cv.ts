import type { AiConfig } from "@/lib/ai-config";
import type { TextLine } from "@/lib/pdf/lines";
import type { ParseResult } from "../parse-result";
import type { Cv } from "../schema";
import { parseWithAi } from "./ai-parser";
import { parseWithRules } from "./rule-parser";
import {
  findMissingLines,
  findUnsupportedFields,
  isUnreliable,
} from "./source-check";

/** Uses the AI when there is a config, and the rules otherwise. */
export async function parseCv(
  lines: TextLine[],
  ai: AiConfig | null,
): Promise<ParseResult> {
  let cv: Cv | null = null;
  let needsReview: string[] = [];
  if (ai) {
    try {
      const answer = await parseWithAi(lines, ai);
      const unsupported = findUnsupportedFields(answer, lines);
      if (isUnreliable(answer, unsupported)) {
        throw new Error("Too much text that is not in the PDF");
      }
      cv = answer;
      needsReview = unsupported;
    } catch (error) {
      // Log the kind of error only. The message could contain CV text.
      const name = error instanceof Error ? error.name : "unknown";
      console.warn(`AI parser failed (${name}), using the rules.`);
    }
  }

  const source = cv ? "ai" : "rules";
  cv ??= parseWithRules(lines);
  cv.unclassified.push(...findMissingLines(cv, lines));
  return {
    cv,
    source,
    aiFailed: ai !== null && source === "rules",
    needsReview,
  };
}
