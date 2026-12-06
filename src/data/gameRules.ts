// Difficulty rules for all games
export type ThreeLevel = 1 | 2 | 3;

export interface ListenConfig {
  label: string;
  options: number;
  maxDifficulty: number;
  /** true = distractors from same category, false = other categories, null = any */
  sameCategory: boolean | null;
}

export const getListenConfig = (level: ThreeLevel): ListenConfig => {
  switch (level) {
    case 2: return { label: "Medium", options: 4, maxDifficulty: 3, sameCategory: null };
    case 3: return { label: "Hard", options: 6, maxDifficulty: 5, sameCategory: true };
    default: return { label: "Easy", options: 3, maxDifficulty: 2, sameCategory: false };
  }
};

export interface BuilderConfig {
  label: string;
  sentenceLength: number;
  prefillFirst: boolean;
  extraTiles: number;
  showPictures: boolean;
}

export const getBuilderConfig = (level: ThreeLevel): BuilderConfig => {
  switch (level) {
    case 2: return { label: "Medium", sentenceLength: 4, prefillFirst: true, extraTiles: 0, showPictures: true };
    case 3: return { label: "Hard", sentenceLength: 5, prefillFirst: false, extraTiles: 2, showPictures: false };
    default: return { label: "Easy", sentenceLength: 3, prefillFirst: true, extraTiles: 0, showPictures: true };
  }
};

export const LISTEN_ROUND = 10;
export const BUILDER_ROUND = 5;

export const THREE_LEVELS: { value: ThreeLevel; label: string; icon: string }[] = [
  { value: 1, label: "Easy", icon: "🌟" },
  { value: 2, label: "Medium", icon: "⭐" },
  { value: 3, label: "Hard", icon: "🔥" },
];

// ===== Matching =====
export type MatchingLevel = "easy" | "medium" | "hard" | "expert";

export const MATCHING_LEVELS: Record<MatchingLevel, { pairs: number; cols: number; label: string }> = {
  easy: { pairs: 8, cols: 4, label: "Easy (4×4)" },
  medium: { pairs: 10, cols: 4, label: "Medium (4×5)" },
  hard: { pairs: 12, cols: 4, label: "Hard (4×6)" },
  expert: { pairs: 15, cols: 5, label: "Expert (5×6)" },
};

export const MATCHING_LEVEL_OPTIONS = (Object.keys(MATCHING_LEVELS) as MatchingLevel[]).map((value) => ({
  value,
  label: MATCHING_LEVELS[value].label,
}));

// ===== Spelling =====
export type SpellingLevel = 1 | 2 | 3 | 4 | 5;

export interface SpellingConfig {
  missingLetters: number;
  /** Word length range (letters, spaces ignored) used to pick words */
  minLength: number;
  maxLength: number;
  label: string;
  /** Short label for the level picker */
  shortLabel: string;
  icon: string;
  /** How many keyboard letters stay unlocked (null = all letters) */
  unlockedLetters: number | null;
}

export const SPELLING_LEVELS: Record<SpellingLevel, SpellingConfig> = {
  1: { missingLetters: 1, minLength: 2, maxLength: 4, label: "Easy", shortLabel: "Easy", icon: "🌟", unlockedLetters: 5 },
  2: { missingLetters: 1, minLength: 4, maxLength: 5, label: "Medium", shortLabel: "Med", icon: "⭐", unlockedLetters: 10 },
  3: { missingLetters: 2, minLength: 4, maxLength: 5, label: "Hard", shortLabel: "Hard", icon: "🔥", unlockedLetters: null },
  4: { missingLetters: 2, minLength: 5, maxLength: 6, label: "Expert", shortLabel: "Pro", icon: "💪", unlockedLetters: null },
  5: { missingLetters: 3, minLength: 7, maxLength: 20, label: "Master", shortLabel: "Max", icon: "🏆", unlockedLetters: null },
};

export const getSpellingConfig = (level: number): SpellingConfig =>
  SPELLING_LEVELS[level as SpellingLevel] ?? SPELLING_LEVELS[1];

export const SPELLING_LEVEL_OPTIONS = (Object.keys(SPELLING_LEVELS) as unknown as string[]).map((k) => {
  const value = Number(k) as SpellingLevel;
  return { value, label: SPELLING_LEVELS[value].shortLabel, icon: SPELLING_LEVELS[value].icon };
});

// ===== Sorting =====
export type SortingLevel = "easy" | "hard";

/** Categories suitable for sorting (must have enough words) */
export const SORTABLE_CATEGORIES = [
  "Animals", "Food", "Clothes", "Vehicles", "Sports",
  "Nature", "Objects", "Colors", "Body", "Family", "Places", "Technology",
];

export const SORTING_LEVELS: Record<SortingLevel, { baskets: number; wordsPerCategory: number; label: string }> = {
  easy: { baskets: 2, wordsPerCategory: 5, label: "Easy (2)" },
  hard: { baskets: 3, wordsPerCategory: 4, label: "Hard (3)" },
};

export const SORTING_LEVEL_OPTIONS = (Object.keys(SORTING_LEVELS) as SortingLevel[]).map((value) => ({
  value,
  label: SORTING_LEVELS[value].label,
}));
