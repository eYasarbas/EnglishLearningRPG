/** A word or an expression the player looked up. */
export interface WordNote {
  key: string;
  meaning: string;
  /** Where the player met it the last time. */
  sentence: string;
  looked: number;
  /** How often it was remembered since it was last forgotten or looked up. */
  known: number;
}
/** The word looked up or asked last stands at the end. */
export type Wordbook = readonly WordNote[];

/** Remembered this often in a row, a word is not asked again. */
const LEARNED = 2;

export function noteLookUp(book: Wordbook, word: Pick<WordNote, "key" | "meaning" | "sentence">): Wordbook {
  const before = book.find((w) => w.key === word.key);
  return [...book.filter((w) => w !== before), { ...word, looked: (before?.looked ?? 0) + 1, known: 0 }];
}

export function noteRecall(book: Wordbook, key: string, remembered: boolean): Wordbook {
  const word = book.find((w) => w.key === key);
  if (!word) return book;
  return [...book.filter((w) => w !== word), { ...word, known: remembered ? word.known + 1 : 0 }];
}

export const isLearned = (word: WordNote): boolean => word.known >= LEARNED;

/** The word to bring back now: the one looked up most, then the one waiting longest. Never `passedOver`, the one just left unanswered. */
export function wordToRecall(book: Wordbook, passedOver: string | null = null): WordNote | null {
  return book.filter((w) => !isLearned(w) && w.key !== passedOver).reduce<WordNote | null>((best, w) => (!best || w.looked > best.looked ? w : best), null);
}

/** Reads a saved book. Anything damaged is left out. */
export function parseWordbook(text: string | null): Wordbook {
  try {
    const saved: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(saved) ? saved.filter((w): w is WordNote =>
      typeof w?.key === "string" && typeof w.meaning === "string" && typeof w.sentence === "string"
      && typeof w.looked === "number" && typeof w.known === "number") : [];
  } catch { return []; }
}
