import { lineText, type TextLine } from "@/lib/pdf/lines";
import type { SkillGroup } from "../schema";

/** Splits on separators, but not inside "(HTML, CSS)". */
function splitItems(text: string): string[] {
  return text
    .split(/\s*[,;|•·]\s*(?![^()]*\))/)
    .map((item) => item.trim().replace(/\.$/, ""))
    .filter(Boolean);
}

/** `category` is the default for skills that have no label of their own. */
export function parseSkills(
  lines: TextLine[],
  category = "",
): Omit<SkillGroup, "id">[] {
  const rows: { text: string; emphasized: boolean }[] = [];
  for (const line of lines) {
    const previous = rows.at(-1);
    // Short lines in a list are separate skills, even if they fill the column.
    const isWrapped = line.continues && /[,;:]/.test(previous?.text ?? "");
    if (isWrapped && previous) previous.text += ` ${lineText(line)}`;
    else rows.push({ text: lineText(line), emphasized: line.emphasized });
  }

  const groups: Omit<SkillGroup, "id">[] = [];
  rows.forEach(({ text, emphasized }, index) => {
    const label = text.match(/^([^:,]{1,40}):\s*(.*)$/);
    if (label) {
      groups.push({ category: label[1].trim(), items: splitItems(label[2]) });
      return;
    }

    // A bold line above plain ones is a label: "Languages" / "Java, SQL".
    const next = rows[index + 1];
    if (emphasized && next && !next.emphasized && !text.includes(",")) {
      groups.push({ category: text, items: [] });
      return;
    }

    if (groups.length === 0) groups.push({ category, items: [] });
    groups.at(-1)!.items.push(...splitItems(text));
  });
  return groups;
}
