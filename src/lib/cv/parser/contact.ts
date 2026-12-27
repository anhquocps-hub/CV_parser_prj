import { lineText, type TextLine } from "@/lib/pdf/lines";
import type { Contact } from "../schema";

export const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
/** Vietnamese (0… or +84…) and international numbers, but not "09.2023". */
export const PHONE = /(?<![\w/.])(?!\d{1,2}[\s.-]{1,3}(?:19|20)\d{2}(?!\d))(?:\(?\+\d{1,3}\)?|\(?0\d{1,3}\)?)(?:[\s.-]?\d{2,4}){2,4}(?![\w/])/;
const LINK =
  /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|me|vn|app|co|ai|page|site|tech|info|edu)(?:\/[^\s,|]*)?/i;

const LABEL =
  /^(?:e-?mail|phone|mobile|tel|address|location|website|portfolio|linkedin|github|facebook|họ (?:và )?tên|điện thoại|số điện thoại|sđt|địa chỉ|liên kết)\s*:\s*/i;
const ADDRESS_LABEL = /^(?:address|location|địa chỉ)\s*:/i;
const PLACE =
  /(?<!\p{L})(?:vi[eệ]t\s?nam|h[oồ] ch[ií] minh|hcmc?|tp\.?|h[aà]\s?n[oộ]i|[dđ][aà]\s?n[aẵ]ng|c[aầ]n th[oơ]|h[aả]i ph[oò]ng|qu[aậ]n|ph[uư][oờ]ng|huyện|tỉnh|đường|thành phố|district|ward|city|street|province|singapore|remote)(?!\p{L})/iu;

export function isLocation(text: string) {
  return text.length <= 100 && PLACE.test(text);
}

/** A link inside a sentence counts only with a path, so "ASP.NET" does not. */
export function findLink(text: string): string {
  const match = text.match(LINK)?.[0] ?? "";
  const isWholeText = match === text.replace(/^[^:]{1,20}:\s+/, "").trim();
  return isWholeText || /\/./.test(match) ? match : "";
}

/** Fills the contact fields and returns the text that fits none of them. */
export function parseContact(lines: TextLine[]): {
  contact: Omit<Contact, "fullName">;
  rest: string[];
} {
  const contact = { email: "", phone: "", location: "", links: [] as string[] };
  const rest: string[] = [];

  const texts: string[] = [];
  for (const line of lines) {
    if (line.continues && texts.length > 0) {
      texts[texts.length - 1] += ` ${lineText(line)}`;
    } else {
      texts.push(...line.cells.map((cell) => cell.text));
    }
  }

  for (const chunk of texts.flatMap((text) => text.split(/\s*[|•·]\s*|\s{2,}/))) {
    let text = chunk.trim();
    if (ADDRESS_LABEL.test(text) && !contact.location) {
      contact.location = text.replace(LABEL, "");
      continue;
    }

    const email = text.match(EMAIL)?.[0];
    if (email && !contact.email) {
      contact.email = email;
      text = text.replace(email, "").trim();
    }
    const phone = text.match(PHONE)?.[0];
    if (phone && !contact.phone) {
      contact.phone = phone;
      text = text.replace(phone, "").trim();
    }
    for (let link = findLink(text); link; link = findLink(text)) {
      contact.links.push(link);
      text = text.replace(link, "").trim();
    }

    text = text.replace(LABEL, "").replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "");
    if (!/[\p{L}\d]/u.test(text) || LABEL.test(`${text}:`)) continue;
    if (!contact.location && isLocation(text)) contact.location = text;
    else rest.push(text);
  }
  return { contact, rest };
}
