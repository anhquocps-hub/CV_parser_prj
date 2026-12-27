import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/api/rate-limit";

function setUp() {
  let time = 0;
  const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 }, () => time);
  return { limiter, wait: (ms: number) => (time += ms) };
}

describe("createRateLimiter", () => {
  it("allows calls up to the limit and then says how long to wait", () => {
    const { limiter, wait } = setUp();
    expect(limiter.check("a")).toBe(0);
    wait(20_000);
    expect(limiter.check("a")).toBe(0);
    expect(limiter.check("a")).toBe(40);
  });

  it("allows a call again once the oldest one has expired", () => {
    const { limiter, wait } = setUp();
    limiter.check("a");
    wait(20_000);
    limiter.check("a");
    wait(40_000);
    expect(limiter.check("a")).toBe(0);
    expect(limiter.check("a")).toBe(20);
  });

  it("counts every visitor separately", () => {
    const { limiter } = setUp();
    limiter.check("a");
    limiter.check("a");
    expect(limiter.check("b")).toBe(0);
  });
});
