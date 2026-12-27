import { z } from "zod";

/**
 * The shape of a CV. This is the single data model shared by the parser, the
 * API, the editor, Local Storage and the PDF export.
 *
 * It checks structure only. A mistyped email is still a valid `Cv`, so the user
 * can see it, save it and fix it. Content rules live in `validation.ts`.
 */

/** "" (unknown), "YYYY" or "YYYY-MM". */
const dateText = z.string();

const dateRange = {
  startDate: dateText,
  /** Stays "" while `isCurrent` is true. */
  endDate: dateText,
  isCurrent: z.boolean(),
};

/** Stable key, so entries keep their identity when they are reordered. */
const id = z.string().min(1);

export const contactSchema = z.object({
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
  links: z.array(z.string()),
});

export const experienceSchema = z.object({
  id,
  title: z.string(),
  company: z.string(),
  location: z.string(),
  ...dateRange,
  bullets: z.array(z.string()),
});

export const educationSchema = z.object({
  id,
  school: z.string(),
  degree: z.string(),
  ...dateRange,
  details: z.array(z.string()),
});

export const skillGroupSchema = z.object({
  id,
  /** "" when the CV lists skills without grouping them. */
  category: z.string(),
  items: z.array(z.string()),
});

export const projectSchema = z.object({
  id,
  name: z.string(),
  role: z.string(),
  link: z.string(),
  ...dateRange,
  bullets: z.array(z.string()),
});

export const cvSchema = z.object({
  contact: contactSchema,
  summary: z.string(),
  experience: z.array(experienceSchema),
  education: z.array(educationSchema),
  skills: z.array(skillGroupSchema),
  projects: z.array(projectSchema),
  /** Lines the parser could not place. Kept so that no text is lost. */
  unclassified: z.array(z.string()),
});

export type Contact = z.infer<typeof contactSchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type Education = z.infer<typeof educationSchema>;
export type SkillGroup = z.infer<typeof skillGroupSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Cv = z.infer<typeof cvSchema>;

export function createEmptyCv(): Cv {
  return {
    contact: { fullName: "", email: "", phone: "", location: "", links: [] },
    summary: "",
    experience: [],
    education: [],
    skills: [],
    projects: [],
    unclassified: [],
  };
}
