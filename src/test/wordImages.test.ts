import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { createVocabularyManager, OVERRIDES_STORAGE_KEY, VocabularyStorage } from "@/data/vocabulary";
import { defaultWordImages } from "@/data/wordImages";

const makeStorage = () => {
  const data = new Map<string, string>();
  const storage: VocabularyStorage & { data: Map<string, string> } = {
    data,
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: k => void data.delete(k),
  };
  return storage;
};

const base = {
  hebrew: "x", category: "Test", emoji: "", difficulty: 3 as const, vowelType: "short" as const,
  enabledForABC: true, enabledForWords: true, enabledForMatching: true,
  enabledForSorting: true, enabledForListening: true, enabledForSpelling: true,
};

describe("word photos", () => {
  it("default words get their image path and every mapped file exists", () => {
    const m = createVocabularyManager(makeStorage());
    expect(m.getAllWords().find(w => w.id === "w-dog")?.image).toBe("/images/words/dog.jpg");
    for (const path of Object.values(defaultWordImages)) {
      expect(existsSync(`public${path}`), path).toBe(true);
    }
  });

  it("an empty-string override removes the photo; restoreDefaultImage brings it back", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    m.updateWord("w-dog", { image: "" });
    expect(m.getAllWords().find(w => w.id === "w-dog")?.image).toBe("");
    expect(JSON.parse(storage.data.get(OVERRIDES_STORAGE_KEY)!).words.edited["w-dog"]).toEqual({ image: "" });
    expect(m.restoreDefaultImage("w-dog")).toBe(true);
    expect(m.getAllWords().find(w => w.id === "w-dog")?.image).toBe("/images/words/dog.jpg");
    expect(storage.data.has(OVERRIDES_STORAGE_KEY)).toBe(false);
  });

  it("restoring keeps other edits of the same word", () => {
    const m = createVocabularyManager(makeStorage());
    m.updateWord("w-dog", { hebrew: "כלבלב", image: "idb:w-dog" });
    m.restoreDefaultImage("w-dog");
    const dog = m.getAllWords().find(w => w.id === "w-dog");
    expect(dog?.hebrew).toBe("כלבלב");
    expect(dog?.image).toBe("/images/words/dog.jpg");
  });

  it("an uploaded photo is stored as an idb: override", () => {
    const m = createVocabularyManager(makeStorage());
    m.updateWord("w-cat", { image: "idb:w-cat" });
    expect(m.getAllWords().find(w => w.id === "w-cat")?.image).toBe("idb:w-cat");
  });

  it("getWordsForMatching accepts a word with a photo and no emoji, rejects one with neither", () => {
    const m = createVocabularyManager(makeStorage());
    for (const w of m.getAllWords()) m.updateWord(w.id, { enabledForMatching: false });
    const withPhoto = m.addWord({ ...base, english: "Photoonly", image: "idb:x" });
    m.addWord({ ...base, english: "Nothing" });
    expect(m.getWordsForMatching(10).map(w => w.id)).toEqual([withPhoto.id]);
  });
});
