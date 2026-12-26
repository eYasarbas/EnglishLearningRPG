import { DatabaseSync } from "node:sqlite";
import type { InterpretResponse } from "@rpg/contracts";
import type { SqlDatabase } from "@rpg/engine";

export function nodeDatabase(path = ":memory:"): SqlDatabase & { raw: DatabaseSync } {
  const raw = new DatabaseSync(path);
  return {
    raw,
    async exec(sql) { raw.exec(sql); },
    async run(sql, params) { raw.prepare(sql).run(...params); },
    async all<T>(sql: string, params: (string | number | null)[]) { return raw.prepare(sql).all(...params) as T[]; },
    async transaction(work) {
      raw.exec("BEGIN");
      try { await work(); raw.exec("COMMIT"); } catch (e) { raw.exec("ROLLBACK"); throw e; }
    },
  };
}

export const reading = (over: Partial<InterpretResponse> = {}): InterpretResponse => ({
  inEnglish: true, intent: "answer", topicId: null, offerAmount: null, argument: "none", tone: "neutral", confidence: "high",
  language: { meaningClear: true, corrected: null, issues: [] }, ...over,
});

let counter = 0;
export const newId = () => `test-id-${++counter}`;
