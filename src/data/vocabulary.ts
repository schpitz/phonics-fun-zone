// ===== UNIFIED VOCABULARY SYSTEM =====
// Single source of truth for all words across all sections.
//
// Defaults ship in defaultVocabulary.ts / defaultSentences.ts. Only the admin's changes
// (added / edited / deleted) are stored in localStorage under `abc_fun_overrides_v2`.

import { shuffle } from "@/lib/random";
import { getSpellingConfig } from "./gameRules";
import { defaultVocabulary } from "./defaultVocabulary";
import { defaultSentences } from "./defaultSentences";
import { getDefaultImage } from "./wordImages";
import { isPictorialEmoji, normalizeToken, pickDistractors, slugify } from "./vocabularyUtils";

export interface UnifiedWord {
  id: string;
  english: string;
  hebrew: string;
  category: string;
  emoji: string;
  difficulty: 1 | 2 | 3 | 4 | 5; // 1=easiest (2-3 letters), 5=hardest (7+ letters)
  vowelType: "short" | "long" | "none";
  enabledForABC: boolean;
  enabledForWords: boolean;
  enabledForMatching: boolean;
  enabledForSorting: boolean;
  enabledForListening: boolean;
  enabledForSpelling: boolean;
  // Photo: a path under /images/words, "idb:<word id>" (uploaded, stored in IndexedDB), or "" (no photo, use emoji)
  image?: string;
}

export interface SentenceData {
  id: string;
  english: string;
  hebrew: string;
  words: string[];
  enabledForBuilder?: boolean;
}

// Re-exports so existing imports keep working
export { normalizeToken, isPictorialEmoji, pickDistractors, getDifficultyFromLength } from "./vocabularyUtils";
export { letters, letterSounds } from "./letters";
export type { LetterData } from "./letters";

// Franchise/fictional categories that should not appear in the matching game
export const FRANCHISE_CATEGORIES = ["Mario", "Sonic", "Paw Patrol", "Star Wars"];

// ===== STORAGE =====
export type VocabularyStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const OVERRIDES_STORAGE_KEY = "abc_fun_overrides_v2";
// Old format (whole list copied into storage); migrated once, then removed
const V1_VOCABULARY_KEY = "unified_vocabulary";
const V1_SENTENCES_KEY = "unified_sentences";

export interface ItemOverrides<T extends { id: string }> {
  added: T[];
  edited: Record<string, Partial<T>>;
  deleted: string[];
}

export interface VocabularyOverrides {
  words: ItemOverrides<UnifiedWord>;
  sentences: ItemOverrides<SentenceData>;
}

const emptyItemOverrides = <T extends { id: string }>(): ItemOverrides<T> => ({ added: [], edited: {}, deleted: [] });
const emptyOverrides = (): VocabularyOverrides => ({ words: emptyItemOverrides(), sentences: emptyItemOverrides() });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const readItemOverrides = <T extends { id: string }>(raw: unknown): ItemOverrides<T> => {
  const result = emptyItemOverrides<T>();
  if (!isObject(raw)) return result;
  if (Array.isArray(raw.added)) result.added = raw.added.filter((x): x is T => isObject(x) && typeof x.id === "string");
  if (isObject(raw.edited)) {
    for (const [id, patch] of Object.entries(raw.edited)) {
      if (isObject(patch)) result.edited[id] = patch as Partial<T>;
    }
  }
  if (Array.isArray(raw.deleted)) result.deleted = raw.deleted.filter((x): x is string => typeof x === "string");
  return result;
};

const readOverrides = (raw: unknown): VocabularyOverrides => {
  if (!isObject(raw)) return emptyOverrides();
  return { words: readItemOverrides<UnifiedWord>(raw.words), sentences: readItemOverrides<SentenceData>(raw.sentences) };
};

// ===== DEFAULTS WITH STABLE IDS =====
// id = prefix + slug(english); a repeated slug gets "-2", "-3", ... in list order (deterministic)
const withStableIds = <T extends { english: string }>(items: T[], prefix: string): (T & { id: string })[] => {
  const seen = new Map<string, number>();
  return items.map(item => {
    const slug = slugify(item.english) || "item";
    const n = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, n);
    return { ...item, id: n === 1 ? `${prefix}${slug}` : `${prefix}${slug}-${n}` };
  });
};

// enabledForSorting / enabledForListening fall back to enabledForMatching
const withFlagDefaults = (w: Omit<UnifiedWord, "enabledForSorting" | "enabledForListening"> & Partial<UnifiedWord>): UnifiedWord => ({
  ...w,
  enabledForSorting: w.enabledForSorting ?? w.enabledForMatching ?? true,
  enabledForListening: w.enabledForListening ?? w.enabledForMatching ?? true,
});

const withDefaultImage = (w: UnifiedWord): UnifiedWord => {
  const image = getDefaultImage(w.english);
  return image ? { ...w, image } : w;
};

export const getDefaultWords = (): UnifiedWord[] =>
  withStableIds(defaultVocabulary, "w-").map(withFlagDefaults).map(withDefaultImage);
export const getDefaultSentences = (): SentenceData[] => withStableIds(defaultSentences, "s-");

const generateId = (prefix: string, taken: (id: string) => boolean): string => {
  let id: string;
  do {
    id = `${prefix}${Math.random().toString(36).substring(2, 9)}`;
  } while (taken(id));
  return id;
};

const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

// ===== MIGRATION FROM THE OLD FORMAT =====
// Match stored items to defaults by english (case-insensitive). Differing fields -> edited,
// unknown items -> added, defaults missing from the stored list -> deleted.
const diffAgainstDefaults = <T extends { id: string; english: string }>(
  stored: T[],
  defaults: T[],
  normalize: (item: T) => T
): ItemOverrides<T> => {
  const result = emptyItemOverrides<T>();
  const byEnglish = new Map<string, T[]>();
  for (const d of defaults) {
    const key = d.english.toLowerCase();
    byEnglish.set(key, [...(byEnglish.get(key) ?? []), d]);
  }
  const matched = new Set<string>();
  for (const raw of stored) {
    if (!isObject(raw) || typeof raw.english !== "string") continue;
    const item = normalize(raw);
    const candidate = (byEnglish.get(item.english.toLowerCase()) ?? []).find(d => !matched.has(d.id));
    if (!candidate) {
      result.added.push(item);
      continue;
    }
    matched.add(candidate.id);
    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(item)) {
      if (key === "id") continue;
      if (!sameValue(value, (candidate as Record<string, unknown>)[key])) patch[key] = value;
    }
    if (Object.keys(patch).length > 0) result.edited[candidate.id] = patch as Partial<T>;
  }
  result.deleted = defaults.filter(d => !matched.has(d.id)).map(d => d.id);
  return result;
};

const migrateFromV1 = (storedVocab: string | null, storedSentences: string | null): VocabularyOverrides => {
  const overrides = emptyOverrides();
  // A list that was never stored is not "everything deleted": only diff lists that exist
  if (storedVocab) {
    const list: unknown = JSON.parse(storedVocab);
    if (!Array.isArray(list)) throw new Error("v1 vocabulary is not a list");
    overrides.words = diffAgainstDefaults<UnifiedWord>(list, getDefaultWords(), w => withFlagDefaults(w));
  }
  if (storedSentences) {
    const list: unknown = JSON.parse(storedSentences);
    if (!Array.isArray(list)) throw new Error("v1 sentences is not a list");
    overrides.sentences = diffAgainstDefaults<SentenceData>(list, getDefaultSentences(), s => s);
  }
  return overrides;
};

// ===== VOCABULARY MANAGER =====
export const createVocabularyManager = (storage: VocabularyStorage) => {
  const defaultWords = getDefaultWords();
  const defaultSentenceList = getDefaultSentences();
  const defaultWordById = new Map(defaultWords.map(w => [w.id, w]));
  const defaultSentenceById = new Map(defaultSentenceList.map(s => [s.id, s]));

  let overrides = emptyOverrides();
  let vocabulary: UnifiedWord[] = [];
  let sentences: SentenceData[] = [];

  // Effective list = defaults - deleted + edits applied + added
  const buildList = <T extends { id: string }>(defaults: T[], o: ItemOverrides<T>): T[] => {
    const deleted = new Set(o.deleted);
    const kept = defaults.filter(d => !deleted.has(d.id)).map(d => (o.edited[d.id] ? { ...d, ...o.edited[d.id] } : d));
    return [...kept, ...o.added];
  };

  const rebuild = (): void => {
    // Blank out non-pictorial icons ("=", arrows, outline shapes) from any word source
    vocabulary = buildList(defaultWords, overrides.words)
      .map(w => withFlagDefaults(w))
      .map(w => (isPictorialEmoji(w.emoji) ? w : { ...w, emoji: "" }));
    sentences = buildList(defaultSentenceList, overrides.sentences);
  };

  const isOverridesEmpty = (): boolean =>
    [overrides.words, overrides.sentences].every(o => !o.added.length && !o.deleted.length && !Object.keys(o.edited).length);

  const save = (): boolean => {
    try {
      if (isOverridesEmpty()) storage.removeItem(OVERRIDES_STORAGE_KEY);
      else storage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
      return true;
    } catch (error) {
      console.error("Error saving vocabulary to storage:", error);
      return false;
    }
  };

  const load = (): void => {
    try {
      const stored = storage.getItem(OVERRIDES_STORAGE_KEY);
      if (stored) {
        overrides = readOverrides(JSON.parse(stored));
        return;
      }
      const v1Vocab = storage.getItem(V1_VOCABULARY_KEY);
      const v1Sentences = storage.getItem(V1_SENTENCES_KEY);
      if (!v1Vocab && !v1Sentences) return;
      // One-time migration. Any failure leaves the v1 keys untouched and uses defaults for now,
      // so the owner's old edits are never lost.
      overrides = migrateFromV1(v1Vocab, v1Sentences);
      storage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
      if (storage.getItem(OVERRIDES_STORAGE_KEY) !== JSON.stringify(overrides)) {
        throw new Error("v2 write could not be verified");
      }
      storage.removeItem(V1_VOCABULARY_KEY);
      storage.removeItem(V1_SENTENCES_KEY);
    } catch (error) {
      console.error("Error loading vocabulary from storage:", error);
      // Keep whatever overrides were safely computed only if v2 exists; otherwise defaults
      overrides = emptyOverrides();
      try {
        const v2 = storage.getItem(OVERRIDES_STORAGE_KEY);
        if (v2) overrides = readOverrides(JSON.parse(v2));
      } catch {
        overrides = emptyOverrides();
      }
    }
  };

  load();
  rebuild();

  // Merge an update into a default item's `edited` entry, keeping only fields that differ from the default
  const editDefault = <T extends { id: string }>(o: ItemOverrides<T>, base: T, updates: Partial<T>): void => {
    const merged: Record<string, unknown> = { ...(o.edited[base.id] ?? {}), ...updates };
    for (const key of Object.keys(merged)) {
      if (key === "id" || sameValue(merged[key], (base as Record<string, unknown>)[key])) delete merged[key];
    }
    if (Object.keys(merged).length > 0) o.edited[base.id] = merged as Partial<T>;
    else delete o.edited[base.id];
  };

  const updateItem = <T extends { id: string }>(
    o: ItemOverrides<T>,
    defaultsById: Map<string, T>,
    list: T[],
    id: string,
    updates: Partial<T>
  ): boolean => {
    if (!list.some(x => x.id === id)) return false;
    const base = defaultsById.get(id);
    if (base) {
      editDefault(o, base, updates);
    } else {
      const index = o.added.findIndex(x => x.id === id);
      if (index === -1) return false;
      o.added[index] = { ...o.added[index], ...updates, id };
    }
    return true;
  };

  const deleteItem = <T extends { id: string }>(
    o: ItemOverrides<T>,
    defaultsById: Map<string, T>,
    list: T[],
    id: string
  ): boolean => {
    if (!list.some(x => x.id === id)) return false;
    if (defaultsById.has(id)) {
      if (!o.deleted.includes(id)) o.deleted.push(id);
      delete o.edited[id];
    } else {
      o.added = o.added.filter(x => x.id !== id);
    }
    return true;
  };

  const commit = (): void => {
    rebuild();
    save();
  };

  const usedId = (id: string): boolean => defaultWordById.has(id) || defaultSentenceById.has(id) ||
    vocabulary.some(w => w.id === id) || sentences.some(s => s.id === id);

  return {
    // Get all vocabulary
    getAllWords(): UnifiedWord[] {
      return [...vocabulary];
    },

    // Get all sentences
    getAllSentences(): SentenceData[] {
      return [...sentences];
    },

    // Get all unique categories
    getCategories(): string[] {
      return Array.from(new Set(vocabulary.map(w => w.category))).sort();
    },

    // Add a new word
    addWord(word: Omit<UnifiedWord, "id">): UnifiedWord {
      const newWord: UnifiedWord = { ...word, id: generateId("a-", usedId) };
      overrides.words.added.push(newWord);
      commit();
      return vocabulary.find(w => w.id === newWord.id) ?? newWord;
    },

    // Update a word
    updateWord(id: string, updates: Partial<Omit<UnifiedWord, "id">>): boolean {
      if (!updateItem<UnifiedWord>(overrides.words, defaultWordById, vocabulary, id, updates)) return false;
      commit();
      return true;
    },

    // Restore a default word's photo: drop the `image` override (no-op for added words)
    restoreDefaultImage(id: string): boolean {
      if (!defaultWordById.has(id) || !vocabulary.some(w => w.id === id)) return false;
      const patch = overrides.words.edited[id];
      if (patch && "image" in patch) {
        delete patch.image;
        if (Object.keys(patch).length === 0) delete overrides.words.edited[id];
        commit();
      }
      return true;
    },

    // Delete a word
    deleteWord(id: string): boolean {
      if (!deleteItem(overrides.words, defaultWordById, vocabulary, id)) return false;
      commit();
      return true;
    },

    // Add a sentence
    addSentence(sentence: Omit<SentenceData, "id">): SentenceData {
      const newSentence: SentenceData = { ...sentence, id: generateId("a-", usedId) };
      overrides.sentences.added.push(newSentence);
      commit();
      return newSentence;
    },

    // Update a sentence
    updateSentence(id: string, updates: Partial<Omit<SentenceData, "id">>): boolean {
      if (!updateItem<SentenceData>(overrides.sentences, defaultSentenceById, sentences, id, updates)) return false;
      commit();
      return true;
    },

    // Delete a sentence
    deleteSentence(id: string): boolean {
      if (!deleteItem(overrides.sentences, defaultSentenceById, sentences, id)) return false;
      commit();
      return true;
    },

    // Reset to defaults: drop every override (and any leftover v1 copy)
    resetToDefaults(): void {
      overrides = emptyOverrides();
      rebuild();
      try {
        storage.removeItem(OVERRIDES_STORAGE_KEY);
        storage.removeItem(V1_VOCABULARY_KEY);
        storage.removeItem(V1_SENTENCES_KEY);
      } catch (error) {
        console.error("Error resetting vocabulary storage:", error);
      }
    },

    // === HELPER FUNCTIONS FOR SCREENS ===

    // For ABC screen - get words containing a letter
    getWordsForLetter(letter: string, count: number = 10): UnifiedWord[] {
      const filtered = vocabulary.filter(w =>
        w.enabledForABC &&
        w.english.toLowerCase().includes(letter.toLowerCase())
      );
      return shuffle(filtered).slice(0, count);
    },

    // For Words screen - get words by category
    getWordsForWordsScreen(category?: string, count: number = 10): UnifiedWord[] {
      let filtered = vocabulary.filter(w => w.enabledForWords);
      if (category && category !== "All") {
        filtered = filtered.filter(w => w.category === category);
      }
      return shuffle(filtered).slice(0, count);
    },

    // For Matching screen - get random pairs
    getWordsForMatching(count: number = 6): UnifiedWord[] {
      const filtered = vocabulary.filter(w => w.enabledForMatching && (!!w.image || isPictorialEmoji(w.emoji)));
      return shuffle(filtered).slice(0, count);
    },

    // For Sorting screen - get words enabled for sorting
    getWordsForSorting(): UnifiedWord[] {
      return vocabulary.filter(w => w.enabledForSorting);
    },

    // For Spelling screen - get words by difficulty
    getWordsForSpelling(difficulty: number, count: number = 10): UnifiedWord[] {
      const config = getSpellingConfig(difficulty);
      const filtered = vocabulary.filter(w => {
        if (!w.enabledForSpelling) return false;
        const len = w.english.replace(/\s/g, "").length;
        return len >= config.minLength && len <= config.maxLength;
      });
      return shuffle(filtered).slice(0, count);
    },

    // For Listen & Pick - words enabled for listening that have a picture
    getWordsForListening(): UnifiedWord[] {
      return vocabulary.filter(w => w.enabledForListening && isPictorialEmoji(w.emoji));
    },

    // Wrong-answer options for a target word (never the target, unique emoji)
    getDistractors(target: UnifiedWord, count: number, sameCategory: boolean | null, pool?: UnifiedWord[]): UnifiedWord[] {
      return pickDistractors(target, pool ?? this.getWordsForListening(), count, sameCategory);
    },

    // Sentences of an exact word length, enabled for the Sentence Builder
    getSentencesByLength(n: number, count: number = 5): SentenceData[] {
      return shuffle(sentences.filter(s => s.enabledForBuilder !== false && s.words.length === n)).slice(0, count);
    },

    // Find a vocabulary word ignoring case and punctuation
    findWord(english: string): UnifiedWord | undefined {
      const key = normalizeToken(english);
      if (!key) return undefined;
      return vocabulary.find(w => w.english.toLowerCase() === key);
    },

    // For Sentences screen - get random sentences
    getRandomSentences(count: number = 3): SentenceData[] {
      return shuffle(sentences).slice(0, count);
    },
  };
};

export type VocabularyManager = ReturnType<typeof createVocabularyManager>;

// ===== SINGLETON INSTANCE =====
// localStorage can throw (blocked storage); fall back to memory so the app still works
const memoryStorage = (): VocabularyStorage => {
  const data = new Map<string, string>();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: key => void data.delete(key),
  };
};
const browserStorage = (): VocabularyStorage => {
  try {
    if (typeof localStorage?.getItem === "function") return localStorage;
    return memoryStorage();
  } catch {
    return memoryStorage();
  }
};

export const vocabularyManager = createVocabularyManager(browserStorage());
