import {
  emptyLog, forgetWord, noteLookUp, notePassed, noteRecall, parseLog, parseWordbook, putBack, wordToRecall,
} from "@rpg/engine";
import type { Piece, Wordbook, WordLog, WordNote } from "@rpg/engine";
import { useCallback, useMemo, useRef, useState } from "react";
import { readNote, writeNote } from "./platform/storage";

const BOOK = "wordbook.v1";
const LOG = "wordlog.v1";

/** A value that is written to the phone with every change. The ref lets a tap use the newest one without drawing the text again. */
function useNote<T>(key: string, load: (text: string | null) => T) {
  const [value, setValue] = useState(() => load(readNote(key)));
  const latest = useRef(value);
  const change = useCallback((next: T) => {
    latest.current = next;
    writeNote(key, JSON.stringify(next));
    setValue(next);
  }, [key]);
  return [value, change, latest] as const;
}

/**
 * The words the player looked up. They belong to the player, so starting a story over keeps them.
 * Only the log of what was asked belongs to one game.
 */
export function useWordbook(campaignId: string, scene: number) {
  const [book, setBook, latest] = useNote<Wordbook>(BOOK, parseWordbook);
  const [saved, setLog, latestLog] = useNote<WordLog>(LOG, parseLog);
  const own = (log: WordLog) => (log.campaignId === campaignId ? log : emptyLog(campaignId));
  const log = own(saved);
  // The same set as long as it holds the same words, so that the text is not drawn again.
  const keys = book.map((w) => w.key).sort().join("\n");
  const looked = useMemo<ReadonlySet<string>>(() => new Set(keys.split("\n")), [keys]);

  /** Returns how often the word was looked up. */
  const lookUp = useCallback((word: Required<Piece>, sentence: string): number => {
    setBook(noteLookUp(latest.current, { key: word.key, meaning: word.meaning, sentence }));
    const before = latestLog.current.campaignId === campaignId ? latestLog.current : emptyLog(campaignId);
    setLog({ ...before, lookedAt: { ...before.lookedAt, [word.key]: scene } });
    return latest.current.at(-1)!.looked;
  }, [campaignId, scene, latest, latestLog, setBook, setLog]);
  /** The word was brought back after this scene. null: the player went on without an answer. */
  const recall = (key: string, remembered: boolean | null) => {
    setBook(remembered === null ? notePassed(latest.current, key) : noteRecall(latest.current, key, remembered));
    const before = own(latestLog.current);
    setLog({ ...before, asked: { ...before.asked, [key]: scene } });
  };
  const forget = (key: string) => setBook(forgetWord(latest.current, key));
  const restore = (word: WordNote) => setBook(putBack(latest.current, word));
  return { book, log, looked, lookUp, recall, forget, restore, toRecall: (justRead: (sentence: string) => boolean) => wordToRecall(book, log, scene, justRead) };
}
