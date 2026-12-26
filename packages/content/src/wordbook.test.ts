import { describe, expect, it } from "vitest";
import { emptyLog, forgetWord, noteLookUp, notePassed, noteRecall, parseLog, parseWordbook, putBack, wordToRecall } from "@rpg/engine";
import type { Wordbook } from "@rpg/engine";

const look = (book: Wordbook, key: string) => noteLookUp(book, { key, meaning: `${key} (tr)`, sentence: `A ${key}.` });

const next = (book: Wordbook) => wordToRecall(book, emptyLog("g"), 0)?.key;

describe("the words the player looked up", () => {
  const book = ["bucket", "bell", "bucket", "mud"].reduce(look, [] as Wordbook);
  it("are counted", () => expect(book.map((w) => [w.key, w.looked])).toEqual([["bell", 1], ["bucket", 2], ["mud", 1]]));
  it("come back, the hardest first, then the oldest", () => {
    expect(next(book)).toBe("bucket");
    const once = noteRecall(book, "bucket", true);
    expect(next(once)).toBe("bucket");
    expect(next(noteRecall(once, "bucket", true))).toBe("bell");
    expect(next(forgetWord(book, "bucket"))).toBe("bell");
  });
  it("come back at most once each and twice in a game, one after a scene", () => {
    const once = { ...emptyLog("g"), asked: { bucket: 3 } };
    expect(wordToRecall(book, once, 3)).toBeNull();
    expect(wordToRecall(book, once, 4)?.key).toBe("bell");
    expect(wordToRecall(book, { ...once, asked: { bucket: 3, bell: 4 } }, 9)).toBeNull();
  });
  it("wait for two scenes after they were looked up", () => {
    const log = { ...emptyLog("g"), lookedAt: { bucket: 2, bell: 1, mud: 2 } };
    expect(wordToRecall(book, log, 3)).toBeNull();
    expect(wordToRecall(book, log, 4)?.key).toBe("bell");
    expect(wordToRecall(book, log, 5)?.key).toBe("bucket");
  });
  it("keep their log over a restart", () => {
    const log = { ...emptyLog("g"), asked: { bucket: 3 } };
    expect(parseLog(JSON.stringify(log))).toEqual(log);
    for (const bad of [null, "{", "3", '{"campaignId":"g"}']) expect(parseLog(bad)).toEqual(emptyLog(""));
  });
  it("are asked again after they were forgotten", () => {
    const learned = noteRecall(noteRecall(book, "bucket", true), "bucket", true);
    expect(next(noteRecall(learned, "bucket", false))).toBe("bucket");
    expect(next(look(learned, "bucket"))).toBe("bucket");
  });
  it("make room for others when the player goes on without an answer", () => expect(next(notePassed(book, "bucket"))).toBe("bell"));
  it("can be put back after they were removed", () => {
    const back = putBack(forgetWord(book, "bucket"), book[1]!);
    expect(back).toHaveLength(3);
    expect(putBack(back, book[1]!)).toEqual(back);
  });
  it("survive a damaged note", () => {
    expect(parseWordbook(JSON.stringify(book))).toEqual(book);
    for (const bad of [null, "", "{", "{}", '[1,null,{"key":"x"}]']) expect(parseWordbook(bad)).toEqual([]);
  });
});
