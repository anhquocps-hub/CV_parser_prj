import { z } from "zod";
import {
  contactSchema,
  cvSchema,
  educationSchema,
  experienceSchema,
  projectSchema,
  type Cv,
} from "./schema";

/** Content rules shown next to each field in the editor. */

const DATE_PATTERN = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
const LINK_PATTERN = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]\S*)?$/i;
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;

export function isLink(text: string): boolean {
  return LINK_PATTERN.test(text);
}

/** Allows "" because a missing value is not the same as a wrong one. */
function optional(check: (value: string) => boolean, message: string) {
  return z.string().refine((value) => value === "" || check(value), message);
}

const email = optional(
  (value) => z.email().safeParse(value).success,
  "Email không hợp lệ.",
);

const phone = optional((value) => {
  const digitCount = value.replace(/\D/g, "").length;
  return PHONE_PATTERN.test(value) && digitCount >= 8 && digitCount <= 15;
}, "Số điện thoại không hợp lệ.");

const link = optional(isLink, "Đường dẫn không hợp lệ.");

const date = optional(
  (value) => DATE_PATTERN.test(value),
  "Hãy nhập ngày dạng MM/YYYY hoặc YYYY.",
);

const dates = { startDate: date, endDate: date };

interface DateRange {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

/**
 * Compares only the precision both dates share: "2024-06" to "2024" is fine,
 * because the end month is unknown.
 */
function isDateRangeValid({ startDate, endDate, isCurrent }: DateRange) {
  if (isCurrent) return true;
  if (!DATE_PATTERN.test(startDate) || !DATE_PATTERN.test(endDate)) return true;

  const length = Math.min(startDate.length, endDate.length);
  return endDate.slice(0, length) >= startDate.slice(0, length);
}

const dateRangeError = {
  message: "Ngày kết thúc phải sau hoặc trùng ngày bắt đầu.",
  path: ["endDate"],
};

const validCvSchema = cvSchema.extend({
  contact: contactSchema.extend({
    fullName: z.string().trim().min(1, "Hãy nhập họ tên."),
    email,
    phone,
    links: z.array(link),
  }),
  experience: z.array(
    experienceSchema.extend(dates).refine(isDateRangeValid, dateRangeError),
  ),
  education: z.array(
    educationSchema.extend(dates).refine(isDateRangeValid, dateRangeError),
  ),
  projects: z.array(
    projectSchema
      .extend({ ...dates, link })
      .refine(isDateRangeValid, dateRangeError),
  ),
});

/** Error messages by field path, for example "experience.0.endDate". */
export type CvErrors = Record<string, string>;

export function validateCv(cv: Cv): CvErrors {
  const result = validCvSchema.safeParse(cv);
  if (result.success) return {};

  const errors: CvErrors = {};
  for (const issue of result.error.issues) {
    // Keep the first message when a field breaks more than one rule.
    errors[issue.path.join(".")] ??= issue.message;
  }
  return errors;
}
