import { describe, it, expect, vi } from "vitest";
import {
  createVocabularyManager,
  getDefaultSentences,
  getDefaultWords,
  OVERRIDES_STORAGE_KEY,
  VocabularyStorage,
} from "@/data/vocabulary";

const makeStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  const storage: VocabularyStorage & { data: Map<string, string> } = {
    data,
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: k => void data.delete(k),
  };
  return storage;
};

const newWord = {
  english: "Zebracorn",
  hebrew: "זברקורן",
  category: "Animals",
  emoji: "🦄",
  difficulty: 5 as const,
  vowelType: "short" as const,
  enabledForABC: true,
  enabledForWords: true,
  enabledForMatching: true,
  enabledForSorting: true,
  enabledForListening: true,
  enabledForSpelling: true,
};

describe("default ids", () => {
  it("are unique and stable between instances", () => {
    const words = getDefaultWords();
    const sentences = getDefaultSentences();
    expect(new Set(words.map(w => w.id)).size).toBe(words.length);
    expect(new Set(sentences.map(s => s.id)).size).toBe(sentences.length);
    expect(getDefaultWords().map(w => w.id)).toEqual(words.map(w => w.id));
    const a = createVocabularyManager(makeStorage()).getAllWords().map(w => w.id);
    const b = createVocabularyManager(makeStorage()).getAllWords().map(w => w.id);
    expect(a).toEqual(b);
  });
});

describe("overrides storage", () => {
  it("a user with no edits stores nothing and sees every default", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    expect(m.getAllWords().length).toBe(getDefaultWords().length);
    expect(m.getAllSentences().length).toBe(getDefaultSentences().length);
    expect(storage.data.size).toBe(0);
  });

  it("a deleted default word stays deleted after a reload", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    const word = m.getAllWords()[0];
    expect(m.deleteWord(word.id)).toBe(true);
    const reloaded = createVocabularyManager(storage);
    expect(reloaded.getAllWords().some(w => w.id === word.id)).toBe(false);
    expect(reloaded.getAllWords().length).toBe(getDefaultWords().length - 1);
  });

  it("an edited default persists, and reset restores it", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    const word = m.getAllWords()[0];
    m.updateWord(word.id, { hebrew: "שונה" });
    const reloaded = createVocabularyManager(storage);
    expect(reloaded.getAllWords().find(w => w.id === word.id)?.hebrew).toBe("שונה");
    reloaded.resetToDefaults();
    expect(reloaded.getAllWords().find(w => w.id === word.id)?.hebrew).toBe(word.hebrew);
    expect(createVocabularyManager(storage).getAllWords().find(w => w.id === word.id)?.hebrew).toBe(word.hebrew);
  });

  it("an added word persists with its id, can be edited and deleted", () => {
    const storage = makeStorage();
    const added = createVocabularyManager(storage).addWord(newWord);
    const reloaded = createVocabularyManager(storage);
    expect(reloaded.getAllWords().find(w => w.id === added.id)?.english).toBe("Zebracorn");
    reloaded.updateWord(added.id, { hebrew: "x" });
    expect(createVocabularyManager(storage).getAllWords().find(w => w.id === added.id)?.hebrew).toBe("x");
    reloaded.deleteWord(added.id);
    expect(createVocabularyManager(storage).getAllWords().some(w => w.id === added.id)).toBe(false);
  });

  it("sentences: add, edit and delete persist", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    const first = m.getAllSentences()[0];
    m.deleteSentence(first.id);
    const added = m.addSentence({ english: "A new one", hebrew: "חדש", words: ["A", "new", "one"] });
    const reloaded = createVocabularyManager(storage);
    expect(reloaded.getAllSentences().some(s => s.id === first.id)).toBe(false);
    expect(reloaded.getAllSentences().some(s => s.id === added.id)).toBe(true);
  });

  it("stored overrides after one edit are tiny", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    m.updateWord(m.getAllWords()[0].id, { hebrew: "שונה" });
    expect(storage.data.get(OVERRIDES_STORAGE_KEY)!.length).toBeLessThan(2000);
  });

  it("reverting an edit to the default value drops the override", () => {
    const storage = makeStorage();
    const m = createVocabularyManager(storage);
    const word = m.getAllWords()[0];
    m.updateWord(word.id, { hebrew: "שונה" });
    m.updateWord(word.id, { hebrew: word.hebrew });
    expect(storage.data.has(OVERRIDES_STORAGE_KEY)).toBe(false);
  });
});

describe("v1 migration", () => {
  const defaults = getDefaultWords();
  const v1Words = defaults.slice(2).map((w, i) => ({
    ...w,
    id: `old${i}`,
    ...(i === 0 ? { hebrew: "ערוך" } : {}),
  }));
  v1Words.push({ ...defaults[0], id: "extra1", english: "Extraword", hebrew: "תוספת" });

  it("converts edits, extras and missing defaults, then removes the v1 keys", () => {
    const storage = makeStorage({
      unified_vocabulary: JSON.stringify(v1Words),
      unified_sentences: JSON.stringify(getDefaultSentences()),
    });
    const m = createVocabularyManager(storage);
    const words = m.getAllWords();
    expect(words.some(w => w.id === defaults[0].id)).toBe(false);
    expect(words.some(w => w.id === defaults[1].id)).toBe(false);
    expect(words.find(w => w.id === defaults[2].id)?.hebrew).toBe("ערוך");
    expect(words.find(w => w.id === "extra1")?.english).toBe("Extraword");
    expect(words.length).toBe(defaults.length - 2 + 1);
    expect(m.getAllSentences().length).toBe(getDefaultSentences().length);

    expect(storage.data.has("unified_vocabulary")).toBe(false);
    expect(storage.data.has("unified_sentences")).toBe(false);
    const v2 = JSON.parse(storage.data.get(OVERRIDES_STORAGE_KEY)!);
    expect(v2.words.deleted).toEqual([defaults[0].id, defaults[1].id]);
    expect(Object.keys(v2.words.edited)).toEqual([defaults[2].id]);
    expect(v2.words.added.length).toBe(1);
    expect(v2.sentences.deleted).toEqual([]);

    // reload: same result straight from v2
    expect(createVocabularyManager(storage).getAllWords().map(w => w.id)).toEqual(words.map(w => w.id));
  });

  it("a missing v1 sentence list is not treated as 'all deleted'", () => {
    const storage = makeStorage({ unified_vocabulary: JSON.stringify(v1Words) });
    const m = createVocabularyManager(storage);
    expect(m.getAllSentences().length).toBe(getDefaultSentences().length);
  });

  it("malformed v1 data keeps the v1 keys untouched and falls back to defaults", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const storage = makeStorage({ unified_vocabulary: "{not json" });
    const m = createVocabularyManager(storage);
    expect(m.getAllWords().length).toBe(defaults.length);
    expect(storage.data.get("unified_vocabulary")).toBe("{not json");
    expect(storage.data.has(OVERRIDES_STORAGE_KEY)).toBe(false);
    err.mockRestore();
  });

  it("a failing v2 write keeps the v1 keys", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const storage = makeStorage({ unified_vocabulary: JSON.stringify(v1Words) });
    storage.setItem = () => {
      throw new Error("quota");
    };
    createVocabularyManager(storage);
    expect(storage.data.has("unified_vocabulary")).toBe(true);
    err.mockRestore();
  });
});
