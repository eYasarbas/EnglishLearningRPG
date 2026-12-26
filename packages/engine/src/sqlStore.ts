import type { SavedCampaign, Store, Turn } from "./session";
import type { GameEvent, GameState } from "./types";

type Param = string | number | null;

/** The part of expo-sqlite the store needs. Tests run the same SQL on node:sqlite. */
export interface SqlDatabase {
  exec(sql: string): Promise<void>;
  run(sql: string, params: Param[]): Promise<void>;
  all<T>(sql: string, params: Param[]): Promise<T[]>;
  transaction(work: () => Promise<void>): Promise<void>;
}

/** Append only. Never edit a migration that has shipped. */
const MIGRATIONS = [
  `CREATE TABLE campaign (
     id TEXT PRIMARY KEY, world_id TEXT NOT NULL, updated_at INTEGER NOT NULL
   );
   CREATE TABLE game_event (
     campaign_id TEXT NOT NULL REFERENCES campaign(id), seq INTEGER NOT NULL,
     turn_id TEXT NOT NULL, type TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL,
     PRIMARY KEY (campaign_id, seq)
   );
   CREATE TABLE state_snapshot (
     campaign_id TEXT NOT NULL REFERENCES campaign(id), turn_no INTEGER NOT NULL, state TEXT NOT NULL,
     PRIMARY KEY (campaign_id, turn_no)
   );
   CREATE TABLE scene_log (
     id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES campaign(id),
     turn_no INTEGER NOT NULL, turn TEXT NOT NULL, UNIQUE (campaign_id, turn_no)
   );
   CREATE TABLE user_mistake (
     id INTEGER PRIMARY KEY, turn_id TEXT NOT NULL, topic_id TEXT, original TEXT NOT NULL,
     corrected TEXT NOT NULL, severity TEXT NOT NULL, source TEXT NOT NULL, created_at INTEGER NOT NULL
   );`,
];

export async function openStore(db: SqlDatabase, now: () => number = Date.now): Promise<Store> {
  // One connection has one transaction at a time, so writes wait for each other.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const run = last.then(work, work);
    last = run.catch(() => undefined);
    return run;
  };
  const [row] = await db.all<{ user_version: number }>("PRAGMA user_version", []);
  for (let v = row?.user_version ?? 0; v < MIGRATIONS.length; v++) {
    await db.transaction(async () => {
      await db.exec(MIGRATIONS[v]!);
      await db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }

  const count = async (table: "game_event" | "scene_log", campaignId: string) =>
    (await db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE campaign_id = ?`, [campaignId]))[0]!.n;

  return {
    latest: (worldId) => inTurn(async (): Promise<SavedCampaign | null> => {
      const [campaign] = await db.all<{ id: string; world_id: string }>(
        "SELECT id, world_id FROM campaign WHERE world_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT 1", [worldId]);
      if (!campaign) return null;
      const [snapshot] = await db.all<{ state: string }>(
        "SELECT state FROM state_snapshot WHERE campaign_id = ? ORDER BY turn_no DESC LIMIT 1", [campaign.id]);
      const turns = await db.all<{ turn: string }>(
        "SELECT turn FROM scene_log WHERE campaign_id = ? ORDER BY turn_no", [campaign.id]);
      return {
        id: campaign.id,
        worldId: campaign.world_id,
        state: JSON.parse(snapshot!.state) as GameState,
        turns: turns.map((t) => JSON.parse(t.turn) as Turn),
      };
    }),

    create: ({ id, worldId, state }) => inTurn(async () => {
      await db.transaction(async () => {
        await db.run("INSERT INTO campaign (id, world_id, updated_at) VALUES (?, ?, ?)", [id, worldId, now()]);
        await db.run("INSERT INTO state_snapshot (campaign_id, turn_no, state) VALUES (?, 0, ?)",
          [id, JSON.stringify(state)]);
      });
    }),

    commitTurn: (campaignId, turnNo, turn, events, state) => inTurn(async () => {
      await db.transaction(async () => {
        const time = now();
        let seq = await count("game_event", campaignId);
        if ((await count("scene_log", campaignId)) !== turnNo - 1) throw new Error(`turn ${turnNo} is not the next one`);
        for (const event of events) {
          await db.run(
            "INSERT INTO game_event (campaign_id, seq, turn_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            [campaignId, ++seq, turn.id, event.type, JSON.stringify(event), time]);
        }
        await db.run("INSERT INTO scene_log (id, campaign_id, turn_no, turn) VALUES (?, ?, ?, ?)",
          [turn.id, campaignId, turnNo, JSON.stringify(turn)]);
        await db.run("INSERT INTO state_snapshot (campaign_id, turn_no, state) VALUES (?, ?, ?)",
          [campaignId, turnNo, JSON.stringify(state)]);
        await db.run("DELETE FROM state_snapshot WHERE campaign_id = ? AND turn_no < ?",
          [campaignId, turnNo]);
        for (const issue of turn.language?.issues ?? []) {
          await db.run(
            `INSERT INTO user_mistake (turn_id, topic_id, original, corrected, severity, source, created_at)
             VALUES (?, ?, ?, ?, ?, 'text', ?)`,
            [turn.id, issue.topicId, issue.quote, issue.fix, issue.severity, time]);
        }
        await db.run("UPDATE campaign SET updated_at = ? WHERE id = ?", [time, campaignId]);
      });
    }),

    saveBeats: (turn) => inTurn(() =>
      db.run("UPDATE scene_log SET turn = ? WHERE id = ?", [JSON.stringify(turn), turn.id])),
  };
}
