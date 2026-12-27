"use client";

import { useState } from "react";
import type { ParseResult } from "@/lib/cv/parse-result";
import { ReviewStep } from "./review-step";
import { StepIndicator } from "./step-indicator";
import { UploadStep } from "./upload-step";

export function CvApp() {
  const [result, setResult] = useState<ParseResult | null>(null);

  return (
    <>
      <StepIndicator current={result ? 1 : 0} />
      {result ? (
        <ReviewStep result={result} onRestart={() => setResult(null)} />
      ) : (
        <UploadStep onParsed={setResult} />
      )}
    </>
  );
}
