import { noteLookUp, noteRecall, parseWordbook } from "@rpg/engine";
import type { Piece, Wordbook } from "@rpg/engine";
import { useCallback, useMemo, useState } from "react";
import { readNote, writeNote } from "./platform/storage";

const KEY = "wordbook.v1";

/** The words the player looked up. They belong to the player, so starting a story over keeps them. */
export function useWordbook() {
  const [book, setBook] = useState<Wordbook>(() => parseWordbook(readNote(KEY)));
  const change = useCallback((next: (book: Wordbook) => Wordbook) => setBook((before) => {
    const after = next(before);
    writeNote(KEY, JSON.stringify(after));
    return after;
  }), []);
  const lookUp = useCallback((word: Required<Piece>, sentence: string) =>
    change((b) => noteLookUp(b, { key: word.key, meaning: word.meaning, sentence })), [change]);
  const recall = useCallback((key: string, remembered: boolean) => change((b) => noteRecall(b, key, remembered)), [change]);
  const looked = useMemo(() => new Set(book.map((w) => w.key)), [book]);
  return { book, looked, lookUp, recall };
}
