import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractLines } from "@/lib/pdf/extract";
import type { TextLine } from "@/lib/pdf/lines";
import { readSamplePdf, type SampleName } from "./fixtures/cv";

export function readSampleLines(name: SampleName): Promise<TextLine[]> {
  return extractLines(readSamplePdf(name), getDocument);
}

/** Builds a line by hand. A tab in the text starts a new cell. */
export function line(text: string, options: Partial<TextLine> = {}): TextLine {
  return {
    cells: text.split("\t").map((cell, index) => ({ text: cell, x: index * 200 })),
    size: 10,
    emphasized: false,
    bullet: false,
    continues: false,
    ...options,
  };
}

/** The body Gemini sends back for a given answer. */
export function geminiResponse(answer: unknown): Response {
  return Response.json({
    steps: [
      { type: "thought" },
      {
        type: "model_output",
        content: [{ type: "text", text: JSON.stringify(answer) }],
      },
    ],
  });
}
