import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GameSession, openStore } from "@rpg/engine";
import type { Performer, SessionOptions, SqlDatabase } from "@rpg/engine";
import type { NarrateRequest, NarrateResponse } from "@rpg/contracts";
import { aNewLife as world } from "./aNewLife";
import { newId, nodeDatabase, reading } from "./testKit";

async function options(db: SqlDatabase, performer: Performer | null = null): Promise<SessionOptions> {
  return { world, store: await openStore(db), performer, level: "A2", newId, grammarTopicIds: [] };
}
const good: NarrateResponse = {
  beats: [{ kind: "line", characterId: "merchant_01", expression: "neutral", text: "Come with me." }],
  hintStarters: ["Yes, I..."],
};

describe("a whole game without a model", () => {
  it("plays three scenes and survives a restart after every turn", async () => {
    const db = nodeDatabase();
    const reopen = async () => GameSession.resumeOrStart(await options(db));

    let game = await reopen();
    expect(game.card?.id).toBe("ch1.the_stranger");
    await game.say("Yes, I need work.");

    game = await reopen();
    expect(game.card).toBeNull();
    await game.continueStory();
    await game.say("Three coins aren't enough. I want five, the sacks are heavy.");
    expect(game.state.vars.agreed_pay).toBe(5);

    game = await reopen();
    await game.continueStory();
    await game.tapLine("salt");
    game = await reopen();
    expect(game.state.scene?.vars.mistakes).toBe(1);
    await game.tapLine("seventh");

    game = await reopen();
    expect(game.chapterOver).toBe(true);
    expect(game.state.flags.suspects_merchant).toBe(true);
    expect(game.turns).toHaveLength(7);
  });

  it("records the player's mistakes once", async () => {
    const db = nodeDatabase();
    const game = await GameSession.start(await options(db));
    await game.say("I just looking for work.");
    expect(db.raw.prepare("SELECT original, corrected, topic_id FROM user_mistake").all())
      .toEqual([{ original: "I just looking", corrected: "I'm just looking", topic_id: "present_continuous" }]);
  });
});

describe("when something goes wrong", () => {
  it("keeps no half turn if the app dies at any database write", async () => {
    for (let failAt = 1; failAt < 40; failAt++) {
      const db = nodeDatabase(join(mkdtempSync(join(tmpdir(), "rpg-")), "game.db"));
      const game = await GameSession.start(await options(db));
      let writes = 0;
      let died = false;
      const dying: SqlDatabase = {
        ...db,
        async run(sql, params) {
          if (++writes === failAt) { died = true; throw new Error("killed"); }
          return db.run(sql, params);
        },
      };
      const doomed = (await GameSession.resume(await options(dying)))!;
      await doomed.say("I just looking. Yes, OK, I want work.").catch(() => undefined);

      const back = (await GameSession.resume(await options(db)))!;
      const events = db.raw.prepare("SELECT COUNT(DISTINCT turn_id) AS n FROM game_event").get() as { n: number };
      expect(back.turns.length, `write ${failAt}`).toBe(events.n);
      expect(back.turns.every((t) => t.beats !== null)).toBe(true);
      expect(back.turns.length === 1).toBe(back.state.scene !== null);
      expect(game.campaignId).toBe(back.campaignId);
      if (!died) return;
    }
    throw new Error("the turn never completed");
  });

  it("changes nothing when the answer cannot be read, so it can be sent again", async () => {
    let online = false;
    const performer: Performer = {
      interpret: async () => { if (!online) throw new Error("offline"); return reading({ intent: "accept" }); },
      narrate: async () => good,
    };
    const game = await GameSession.start(await options(nodeDatabase(), performer));
    await expect(game.say("Yes")).rejects.toThrow("offline");
    expect(game.turns).toHaveLength(1);
    online = true;
    await game.say("Yes");
    expect(game.turns).toHaveLength(2);
  });

  it("retries a bad narration once with the reason, then uses the authored text", async () => {
    const asked: NarrateRequest[] = [];
    const leak = { ...good, beats: [{ ...good.beats[0]!, text: "There is a child in the sack." }] };
    const performer = (answers: NarrateResponse[]): Performer => ({
      interpret: async () => reading(),
      narrate: async (r) => { asked.push(r); return answers[asked.length - 1]!; },
    });
    const fixed = await GameSession.start(await options(nodeDatabase(), performer([leak, good])));
    expect(asked[1]?.previousProblem).toMatch(/must not know/);
    expect(fixed.turns[0]?.source).toBe("model");

    asked.length = 0;
    const failed = await GameSession.start(await options(nodeDatabase(), performer([leak, leak, good])));
    expect(asked).toHaveLength(2);
    expect(failed.turns[0]?.source).toBe("authored");
    expect(JSON.stringify(failed.turns[0]?.beats)).not.toContain("child");
  });

  it("does not play two turns for a double tap", async () => {
    const game = await GameSession.start(await options(nodeDatabase()));
    const results = await Promise.allSettled([game.say("Yes"), game.say("Yes")]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(game.turns).toHaveLength(2);
  });
});
