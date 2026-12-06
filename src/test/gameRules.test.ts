import { describe, it, expect } from "vitest";
import { MATCHING_LEVELS, SPELLING_LEVELS, SORTING_LEVELS, SORTABLE_CATEGORIES, getSpellingConfig } from "@/data/gameRules";

// These numbers are copied from the screens before they moved into gameRules.ts.
describe("Matching levels", () => {
  it("keeps pairs, columns and labels", () => {
    expect(MATCHING_LEVELS).toEqual({
      easy: { pairs: 8, cols: 4, label: "Easy (4×4)" },
      medium: { pairs: 10, cols: 4, label: "Medium (4×5)" },
      hard: { pairs: 12, cols: 4, label: "Hard (4×6)" },
      expert: { pairs: 15, cols: 5, label: "Expert (5×6)" },
    });
  });
});

describe("Spelling levels", () => {
  it("keeps missing letters, length ranges and labels", () => {
    const pick = (l: 1 | 2 | 3 | 4 | 5) => {
      const { missingLetters, minLength, maxLength, label } = SPELLING_LEVELS[l];
      return { missingLetters, minLength, maxLength, label };
    };
    expect(pick(1)).toEqual({ missingLetters: 1, minLength: 2, maxLength: 4, label: "Easy" });
    expect(pick(2)).toEqual({ missingLetters: 1, minLength: 4, maxLength: 5, label: "Medium" });
    expect(pick(3)).toEqual({ missingLetters: 2, minLength: 4, maxLength: 5, label: "Hard" });
    expect(pick(4)).toEqual({ missingLetters: 2, minLength: 5, maxLength: 6, label: "Expert" });
    expect(pick(5)).toEqual({ missingLetters: 3, minLength: 7, maxLength: 20, label: "Master" });
  });
  it("unlocks 5 / 10 letters on Easy / Medium and all letters after that", () => {
    expect(SPELLING_LEVELS[1].unlockedLetters).toBe(5);
    expect(SPELLING_LEVELS[2].unlockedLetters).toBe(10);
    expect([3, 4, 5].every((l) => SPELLING_LEVELS[l as 3 | 4 | 5].unlockedLetters === null)).toBe(true);
  });
  it("falls back to Easy for an unknown level", () => {
    expect(getSpellingConfig(99)).toBe(SPELLING_LEVELS[1]);
  });
});

describe("Sorting levels", () => {
  it("keeps basket counts, words per category and labels", () => {
    expect(SORTING_LEVELS).toEqual({
      easy: { baskets: 2, wordsPerCategory: 5, label: "Easy (2)" },
      hard: { baskets: 3, wordsPerCategory: 4, label: "Hard (3)" },
    });
  });
  it("keeps the sortable categories", () => {
    expect(SORTABLE_CATEGORIES).toEqual([
      "Animals", "Food", "Clothes", "Vehicles", "Sports",
      "Nature", "Objects", "Colors", "Body", "Family", "Places", "Technology",
    ]);
  });
});
