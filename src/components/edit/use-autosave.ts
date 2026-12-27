import { useEffect, useRef, useState } from "react";
import type { Cv } from "@/lib/cv/schema";
import { saveCv } from "@/lib/cv/storage";

const DELAY_MS = 500;

export type SaveStatus = "saving" | "saved" | "failed";

/** Saves the CV shortly after the last change. */
export function useAutosave(cv: Cv): SaveStatus {
  const [last, setLast] = useState<{ cv: Cv; ok: boolean } | null>(null);
  const latest = useRef(cv);

  useEffect(() => {
    latest.current = cv;
    const timer = setTimeout(
      () => setLast({ cv, ok: saveCv(localStorage, cv) }),
      DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [cv]);

  // Closing the page or leaving the editor must not lose the last keystrokes.
  useEffect(() => {
    const saveNow = () => saveCv(localStorage, latest.current);
    window.addEventListener("pagehide", saveNow);
    return () => {
      window.removeEventListener("pagehide", saveNow);
      saveNow();
    };
  }, []);

  if (last?.cv !== cv) return "saving";
  return last.ok ? "saved" : "failed";
}
