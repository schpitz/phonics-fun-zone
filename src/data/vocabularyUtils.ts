import { shuffle } from "@/lib/random";
import type { UnifiedWord } from "./vocabulary";

export const normalizeToken = (t: string): string =>
  t.toLowerCase().replace(/[^a-z0-9' -]/g, "").trim();

// True when the emoji is an actual picture, not a plain text sign ("=", "▬", outline shapes).
// Anything with explicit emoji presentation (variation selector, keycap, ZWJ, flags, skin tones) counts.
export const isPictorialEmoji = (emoji?: string): boolean => {
  if (!emoji) return false;
  if (/[\u{FE0F}\u{200D}\u{20E3}]|[\u{1F1E6}-\u{1F1FF}]|[\u{1F3FB}-\u{1F3FF}]/u.test(emoji)) return true;
  const textSymbolRanges: Array<[number, number]> = [
    [0x20, 0x7e],     // ASCII signs like "="
    [0x2010, 0x2015], // dashes
    [0x2190, 0x21ff], // arrows
    [0x2500, 0x25ff], // box drawing & geometric shapes ("▬")
    [0x2b00, 0x2b1a], // outline shapes ("⬠", "⬡")
    [0x2b1d, 0x2b4f],
  ];
  const chars = Array.from(emoji);
  return !chars.every(ch => {
    const code = ch.codePointAt(0) ?? 0;
    return textSymbolRanges.some(([lo, hi]) => code >= lo && code <= hi);
  });
};

// Pick wrong options: sameCategory true = same category, false = other categories, null = any
export const pickDistractors = (
  target: UnifiedWord,
  pool: UnifiedWord[],
  count: number,
  sameCategory: boolean | null
): UnifiedWord[] => {
  const base = pool.filter(
    w => w.id !== target.id && w.english.toLowerCase() !== target.english.toLowerCase() && w.emoji !== target.emoji
  );
  const preferred = sameCategory === null ? base : base.filter(w => (w.category === target.category) === sameCategory);
  const ordered = [...shuffle(preferred), ...shuffle(base.filter(w => !preferred.includes(w)))];
  const result: UnifiedWord[] = [];
  const emojis = new Set<string>([target.emoji]);
  for (const w of ordered) {
    if (result.length >= count) break;
    if (emojis.has(w.emoji)) continue;
    emojis.add(w.emoji);
    result.push(w);
  }
  return result;
};

// Difficulty based on word length
export const getDifficultyFromLength = (word: string): 1 | 2 | 3 | 4 | 5 => {
  const len = word.replace(/\s/g, '').length;
  if (len <= 3) return 1;
  if (len <= 4) return 2;
  if (len <= 5) return 3;
  if (len <= 6) return 4;
  return 5;
};

// Stable id from an English text: lowercase, non-alphanumerics become "-"
export const slugify = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
