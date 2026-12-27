import { describe, expect, it } from "vitest";
import { createEmptyCv, cvSchema } from "@/lib/cv/schema";

describe("cvSchema", () => {
  it("accepts an empty CV", () => {
    expect(cvSchema.safeParse(createEmptyCv()).success).toBe(true);
  });

  it("accepts wrong content so that the user can fix it", () => {
    const cv = createEmptyCv();
    cv.contact.email = "not-an-email";
    expect(cvSchema.safeParse(cv).success).toBe(true);
  });

  it("rejects a CV with a missing section", () => {
    const cv: Record<string, unknown> = { ...createEmptyCv() };
    delete cv.experience;
    expect(cvSchema.safeParse(cv).success).toBe(false);
  });

  it("rejects a field of the wrong type", () => {
    const cv = { ...createEmptyCv(), summary: 42 };
    expect(cvSchema.safeParse(cv).success).toBe(false);
  });

  it("returns a new object each time", () => {
    createEmptyCv().contact.links.push("example.com");
    expect(createEmptyCv().contact.links).toEqual([]);
  });
});
