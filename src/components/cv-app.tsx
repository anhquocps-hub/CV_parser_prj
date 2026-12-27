"use client";

import { useState, useSyncExternalStore } from "react";
import type { Cv } from "@/lib/cv/schema";
import { loadCv } from "@/lib/cv/storage";
import type { UploadResult } from "@/lib/upload/parse-file";
import { EditStep } from "./edit/edit-step";
import { ExportStep } from "./export-step";
import { ReviewStep } from "./review-step";
import { StepIndicator } from "./step-indicator";
import { UploadStep } from "./upload-step";

const STEPS = ["upload", "review", "edit", "export"] as const;
type Step = (typeof STEPS)[number];

function Steps() {
  /** The CV being edited, which is also the one in Local Storage. */
  const [cv, setCv] = useState<Cv | null>(() => loadCv(localStorage));
  const [result, setResult] = useState<UploadResult | null>(null);
  const [step, setStep] = useState<Step>(cv ? "edit" : "upload");

  return (
    <>
      <StepIndicator current={STEPS.indexOf(step)} />
      {step === "upload" && (
        <UploadStep
          onParsed={(next) => {
            setResult(next);
            setStep("review");
          }}
          onResume={cv ? () => setStep("edit") : undefined}
        />
      )}
      {step === "review" && result && (
        <ReviewStep
          result={result}
          replacesSavedCv={cv !== null}
          onEdit={() => {
            setCv(result.cv);
            setStep("edit");
          }}
          onRestart={() => setStep("upload")}
        />
      )}
      {step === "edit" && cv && (
        <EditStep
          cv={cv}
          onChange={setCv}
          onRestart={() => setStep("upload")}
          onExport={() => setStep("export")}
        />
      )}
      {step === "export" && cv && (
        <ExportStep cv={cv} onBack={() => setStep("edit")} />
      )}
    </>
  );
}

const subscribeToNothing = () => () => {};

export function CvApp() {
  // The server cannot see Local Storage, so it does not know the first step.
  const isBrowser = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  if (!isBrowser) return <p className="min-h-screen">Đang mở ứng dụng…</p>;
  return <Steps />;
}
