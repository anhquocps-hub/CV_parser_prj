import { readFileSync } from "node:fs";
import { cvSchema, type Cv } from "@/lib/cv/schema";

export const SAMPLE_NAMES = ["english", "vietnamese", "two-column"] as const;
export type SampleName = (typeof SAMPLE_NAMES)[number];

export function readSamplePdf(name: SampleName): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`${name}.pdf`, import.meta.url)));
}

export function readExpectedCv(name: SampleName): Cv {
  const file = new URL(`${name}.expected.json`, import.meta.url);
  return cvSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}
