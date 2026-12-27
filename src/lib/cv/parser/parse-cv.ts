import type { AiConfig } from "@/lib/ai-config";
import type { TextLine } from "@/lib/pdf/lines";
import type { Cv } from "../schema";
import { parseWithAi } from "./ai-parser";
import { findBodySize, parseWithRules } from "./rule-parser";
import { findMissingLines, findUnsupportedFields } from "./source-check";

export interface ParseResult {
  cv: Cv;
  source: "ai" | "rules";
  /** The AI was asked but failed, so the rules were used instead. */
  aiFailed: boolean;
  /** Paths of fields the user should check, such as "experience.0.company". */
  needsReview: string[];
}

/** Uses the AI when there is a config, and the rules otherwise. */
export async function parseCv(
  lines: TextLine[],
  ai: AiConfig | null,
): Promise<ParseResult> {
  let cv: Cv | null = null;
  if (ai) {
    try {
      cv = await parseWithAi(lines, ai);
    } catch (error) {
      // Log the kind of error only. The message could contain CV text.
      const name = error instanceof Error ? error.name : "unknown";
      console.warn(`AI parser failed (${name}), using the rules.`);
    }
  }

  const source = cv ? "ai" : "rules";
  cv ??= parseWithRules(lines);
  cv.unclassified.push(...findMissingLines(cv, lines, findBodySize(lines)));
  return {
    cv,
    source,
    aiFailed: ai !== null && source === "rules",
    needsReview: source === "ai" ? findUnsupportedFields(cv, lines) : [],
  };
}
