import { describe, expect, it } from "vitest";
import { createEmptyCv, type Cv } from "@/lib/cv/schema";
import { loadCv, saveCv } from "@/lib/cv/storage";
import { readExpectedCv } from "../fixtures/cv";

function createStore(initial?: string) {
  let text = initial ?? null;
  return {
    getItem: () => text,
    setItem: (_: string, value: string) => {
      text = value;
    },
  };
}

describe("CV storage", () => {
  it("reads a CV that was saved before extra sections existed", () => {
    const old: Partial<Cv> = createEmptyCv();
    delete old.extra;
    const store = createStore();
    store.setItem("cv-editor", JSON.stringify({ version: 1, cv: old }));
    expect(loadCv(store)).toEqual(createEmptyCv());
  });

  it("returns the CV that was saved", () => {
    const store = createStore();
    const cv = readExpectedCv("vietnamese");
    expect(saveCv(store, cv)).toBe(true);
    expect(loadCv(store)).toEqual(cv);
  });

  it("keeps a CV with a wrong email", () => {
    const store = createStore();
    const cv = readExpectedCv("english");
    cv.contact.email = "alex@";
    saveCv(store, cv);
    expect(loadCv(store)?.contact.email).toBe("alex@");
  });

  it.each([
    ["nothing", undefined],
    ["text that is not JSON", "{oops"],
    ["another version", '{"version":2,"cv":{}}'],
    ["an incomplete CV", '{"version":1,"cv":{"summary":""}}'],
  ])("returns null for %s", (_, text) => {
    expect(loadCv(createStore(text))).toBeNull();
  });

  it("reports when the browser refuses to save", () => {
    const store = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    };
    expect(saveCv(store, readExpectedCv("english"))).toBe(false);
  });
});
