import { describe, expect, it } from "vitest";
import { insertAt, moveItem, removeAt, replaceAt } from "@/lib/cv/list";

const list = ["a", "b", "c"];

describe("list helpers", () => {
  it.each([
    [0, 1, ["b", "a", "c"]],
    [2, 0, ["c", "a", "b"]],
    [1, 2, ["a", "c", "b"]],
  ])("moves item %i to %i", (from, to, expected) => {
    expect(moveItem(list, from, to)).toEqual(expected);
  });

  it.each([[0, -1], [2, 3], [5, 0]])("does not move %i to %i", (from, to) => {
    expect(moveItem(list, from, to)).toBe(list);
  });

  it("replaces, removes and restores without changing the original", () => {
    expect(replaceAt(list, 1, "x")).toEqual(["a", "x", "c"]);
    expect(insertAt(removeAt(list, 1), 1, "b")).toEqual(list);
    expect(list).toEqual(["a", "b", "c"]);
  });
});
