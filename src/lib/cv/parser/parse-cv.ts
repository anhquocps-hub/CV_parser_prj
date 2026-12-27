import type { AiConfig } from "@/lib/ai-config";
import type { TextLine } from "@/lib/pdf/lines";
import type { ParseResult } from "../parse-result";
import type { Cv } from "../schema";
import { parseWithAi } from "./ai-parser";
import { TIMEOUT_MS } from "./gemini";
import { parseWithRules } from "./rule-parser";
import {
  findMissingLines,
  findMissingValues,
  findUnsupportedFields,
  isUnreliable,
} from "./source-check";

/** Counts what is invented or lost. The lower, the better. */
function countProblems(cv: Cv, lines: TextLine[]): number {
  return [findUnsupportedFields, findMissingValues, findMissingLines]
    .map((find) => find(cv, lines).length)
    .reduce((sum, count) => sum + count, 0);
}

/**
 * Asks the AI, and asks once more when dates or links of the PDF are missing
 * from its answer. Returns the better of the two answers.
 */
async function askAi(lines: TextLine[], ai: AiConfig): Promise<Cv> {
  // Shared, so that both requests together stay within the time limit.
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const first = await parseWithAi(lines, ai, { signal });
  const missing = findMissingValues(first, lines);
  if (missing.length === 0) return first;

  try {
    const second = await parseWithAi(lines, ai, { missing, signal });
    return countProblems(second, lines) < countProblems(first, lines)
      ? second
      : first;
  } catch {
    return first;
  }
}

/** Uses the AI when there is a config, and the rules otherwise. */
export async function parseCv(
  lines: TextLine[],
  ai: AiConfig | null,
): Promise<ParseResult> {
  let cv: Cv | null = null;
  let needsReview: string[] = [];
  if (ai) {
    try {
      const answer = await askAi(lines, ai);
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
