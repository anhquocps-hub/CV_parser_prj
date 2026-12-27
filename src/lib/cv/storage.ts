import { z } from "zod";
import { cvSchema, type Cv } from "./schema";

const KEY = "cv-editor";

/** The version lets a later release recognise data in an older shape. */
const savedSchema = z.object({ version: z.literal(1), cv: cvSchema });

type Store = Pick<Storage, "getItem" | "setItem">;

/** Returns null when nothing usable is stored. */
export function loadCv(storage: Store): Cv | null {
  try {
    const text = storage.getItem(KEY);
    if (!text) return null;
    return savedSchema.parse(JSON.parse(text)).cv;
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses, for example when it is full. */
export function saveCv(storage: Store, cv: Cv): boolean {
  try {
    storage.setItem(KEY, JSON.stringify({ version: 1, cv }));
    return true;
  } catch {
    return false;
  }
}
