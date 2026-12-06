import { describe, it, expect } from "vitest";
import { shuffle } from "@/lib/random";

describe("shuffle", () => {
  it("returns a new array with the same elements", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(input);
    expect(out).not.toBe(input);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });
  it("does not change the input", () => {
    const input = Object.freeze(["a", "b", "c", "d"]);
    expect(() => shuffle(input)).not.toThrow();
    expect(input).toEqual(["a", "b", "c", "d"]);
  });
  it("handles empty and single-item arrays", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle([1])).toEqual([1]);
  });
});
