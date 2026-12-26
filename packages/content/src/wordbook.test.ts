import { describe, expect, it } from "vitest";
import { noteLookUp, noteRecall, parseWordbook, wordToRecall } from "@rpg/engine";
import type { Wordbook } from "@rpg/engine";

const look = (book: Wordbook, key: string) => noteLookUp(book, { key, meaning: `${key} (tr)`, sentence: `A ${key}.` });

describe("the words the player looked up", () => {
  const book = ["bucket", "bell", "bucket", "mud"].reduce(look, [] as Wordbook);
  it("are counted", () => expect(book.map((w) => [w.key, w.looked])).toEqual([["bell", 1], ["bucket", 2], ["mud", 1]]));
  it("come back, the hardest first, then the oldest", () => {
    expect(wordToRecall(book)?.key).toBe("bucket");
    const once = noteRecall(book, "bucket", true);
    expect(wordToRecall(once)?.key).toBe("bucket");
    expect(wordToRecall(noteRecall(once, "bucket", true))?.key).toBe("bell");
    expect(wordToRecall(book, "bucket")?.key).toBe("bell");
  });
  it("are asked again after they were forgotten", () => {
    const learned = noteRecall(noteRecall(book, "bucket", true), "bucket", true);
    expect(wordToRecall(noteRecall(learned, "bucket", false))?.key).toBe("bucket");
    expect(wordToRecall(look(learned, "bucket"))?.key).toBe("bucket");
  });
  it("survive a damaged note", () => {
    expect(parseWordbook(JSON.stringify(book))).toEqual(book);
    for (const bad of [null, "", "{", "{}", '[1,null,{"key":"x"}]']) expect(parseWordbook(bad)).toEqual([]);
  });
});
