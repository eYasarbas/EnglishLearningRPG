/** A word or an expression the player looked up. */
export interface WordNote {
  key: string;
  meaning: string;
  /** Where the player met it the last time. */
  sentence: string;
  looked: number;
  /** How often it was remembered since it was last forgotten or looked up. */
  known: number;
  /** How often the player went on without an answer. */
  passed?: number;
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

/** The player went on without an answer, so other words come first now. */
export const notePassed = (book: Wordbook, key: string): Wordbook =>
  book.map((w) => (w.key === key ? { ...w, passed: (w.passed ?? 0) + 1 } : w));

/** Puts back a word that was removed by mistake. */
export const putBack = (book: Wordbook, word: WordNote): Wordbook => (book.some((w) => w.key === word.key) ? book : [word, ...book]);

export const isLearned = (word: WordNote): boolean => word.known >= LEARNED;

/** What happened with words in one game. Scenes are counted from its start. */
export interface WordLog {
  campaignId: string;
  /** The scene after which a word was brought back. */
  asked: Record<string, number>;
  /** The scene in which a word was looked up the last time. */
  lookedAt: Record<string, number>;
}
export const emptyLog = (campaignId: string): WordLog => ({ campaignId, asked: {}, lookedAt: {} });

/** More than this in one game feels like school. */
const RECALLS = 2;
/** Two whole scenes lie between. Asked sooner, a word is still in the head and proves nothing. */
const SCENES_BETWEEN = 3;

/** The word to bring back after this scene: the one looked up most, then the one waiting longest. Never one from a sentence just read. */
export function wordToRecall(book: Wordbook, log: WordLog, scene: number, justRead: (sentence: string) => boolean = () => false): WordNote | null {
  if (Object.keys(log.asked).length >= RECALLS || Object.values(log.asked).includes(scene)) return null;
  const waiting = book.filter((w) => !isLearned(w) && !(w.key in log.asked) && !justRead(w.sentence) && scene - (log.lookedAt[w.key] ?? -SCENES_BETWEEN) >= SCENES_BETWEEN);
  const weight = (w: WordNote) => w.looked - (w.passed ?? 0) * 2;
  return waiting.reduce<WordNote | null>((best, w) => (!best || weight(w) > weight(best) ? w : best), null);
}

export function parseLog(text: string | null): WordLog {
  try {
    const saved = JSON.parse(text ?? "null") as WordLog | null;
    return typeof saved?.campaignId === "string" && saved.asked && saved.lookedAt ? saved : emptyLog("");
  } catch { return emptyLog(""); }
}

export const forgetWord = (book: Wordbook, key: string): Wordbook => book.filter((w) => w.key !== key);

/** Reads a saved book. Anything damaged is left out. */
export function parseWordbook(text: string | null): Wordbook {
  try {
    const saved: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(saved) ? saved.filter((w): w is WordNote =>
      typeof w?.key === "string" && typeof w.meaning === "string" && typeof w.sentence === "string"
      && typeof w.looked === "number" && typeof w.known === "number") : [];
  } catch { return []; }
}
