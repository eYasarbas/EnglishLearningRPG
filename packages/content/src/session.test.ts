import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { allHold, GameSession, openStore } from "@rpg/engine";
import type { GameState, Performer, SavedCampaign, SessionOptions, SqlDatabase } from "@rpg/engine";
import { InterpretRequest, NarrateRequest } from "@rpg/contracts";
import type { NarrateResponse } from "@rpg/contracts";
import { aNewLife as world } from "./aNewLife";
import { newId, nodeDatabase, reading } from "./testKit";

async function options(db: SqlDatabase, performer: Performer | null = null): Promise<SessionOptions> {
  return { world, store: await openStore(db), performer, level: "A2", newId, grammarTopicIds: [] };
}
const good: NarrateResponse = {
  beats: [{ kind: "line", characterId: "merchant_01", expression: "neutral", text: "Come with me." }],
  hintStarters: ["Yes, I..."],
};

const folders = mkdtempSync(join(tmpdir(), "rpg-"));
afterAll(() => rmSync(folders, { recursive: true }));

describe("a whole game without a model", () => {
  it("plays to the end and survives a restart after every turn", async () => {
    const db = nodeDatabase();
    const reopen = async () => GameSession.resumeOrStart(await options(db));

    let game = await reopen();
    expect(game.card?.id).toBe("ch1.the_stranger");
    await game.say("Yes, I need work.");

    game = await reopen();
    expect(game.card).toBeNull();
    await game.continueStory();
    expect(game.card?.id).toBe("ch1.the_village");
    await expect(game.goTo("castle")).rejects.toThrow("needs a place");
    await game.goTo("well");
    expect(game.turns.at(-1)).toMatchObject({ cardId: "ch1.the_well" });
    game = await reopen();
    const why = await game.say("Why did you stop singing?");
    expect(why.changes?.marks).toHaveLength(1);
    expect(why.saying).toBeDefined();
    await game.say("Can I carry the buckets for you?");
    await game.say("Thank you. Goodbye.");
    await game.continueStory();
    await game.goTo("market");
    expect(game.card?.id).toBe("ch1.the_deal");
    await game.say("Three coins aren't enough. I want four, the sacks are heavy.");
    expect(game.state.vars.agreed_pay).toBe(4);

    game = await reopen();
    await game.continueStory();
    await game.tapLine("salt");
    game = await reopen();
    expect(game.state.scene?.vars.mistakes).toBe(1);
    await game.tapLine("water");

    game = await reopen();
    await game.continueStory();
    await game.say("Why does grain need water?");

    game = await reopen();
    const { locationId, day, slot, money } = game.state;
    await game.continueStory();
    expect(game.turns.at(-1)!.from, "an opening that is not told yet does not show where it leads").toEqual({ locationId, day, slot, money });
    await game.say("I'm sorry, I can't help you.");
    expect(game.card?.id, "a sad end is asked about twice").toBe("ch1.the_last_sack");
    await game.say("No, I'll take you to the guards.");
    expect(game.turns.at(-1)!.fallback.beats[0]!.text, "he knows too much, so Rolf is at the door").toMatch(/at the door/);
    await game.say("Colette told me about another door.");
    expect(game.state.flags.way_out).toBe(true);
    await game.say("I'll take you to the guards.");
    await game.say("Yes, I'll show them the paper.");

    game = await reopen();
    expect(game.chapterOver).toBe(true);
    expect(game.turns.at(-1)!.from, "the picture changes with the text").toMatchObject({ locationId: "warehouse_guarded", money: 11 });
    expect(game.state.flags).toMatchObject({ hired: true, knows_back_door: true, found_the_line: true, confronted: true });
    expect(world.ending.variants.find((v) => allHold(v.when, game.state))?.id).toBe("guards_yes");
    // Ten, and one paid before the work.
    expect(game.state.money).toBe(11);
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
      const db = nodeDatabase(join(folders, `${failAt}.db`));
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

  it("asks for the same answer again under the same id, so it is not paid twice", async () => {
    const ids: string[] = [];
    let online = false;
    const performer: Performer = {
      interpret: async (r) => { ids.push(r.requestId); if (!online) throw new Error("timeout"); return reading({ intent: "accept" }); },
      narrate: async (r) => { ids.push(r.requestId); return good; },
    };
    const game = await GameSession.start(await options(nodeDatabase(), performer));
    await game.say("Yes").catch(() => undefined);
    online = true;
    const turn = await game.say("Yes");
    expect(ids[1]).toBe(ids[2]);
    expect(ids).toContain(`${turn.id}:0`);
    expect(new Set(ids).size).toBe(ids.length - 1);
  });

  it("can play one turn without the model when asked to", async () => {
    const performer: Performer = { interpret: () => Promise.reject(new Error("budget")), narrate: () => Promise.reject(new Error("budget")) };
    const game = await GameSession.start(await options(nodeDatabase(), performer));
    const turn = await game.say("Where am I?", "offline");
    expect(turn.beats?.[0]?.text).toMatch(/Normandy/);
  });

  it("pays for no model when an answer is unfinished or a line was tapped", async () => {
    let calls = 0;
    const performer: Performer = {
      interpret: async () => { calls++; return reading({ intent: "accept" }); },
      narrate: async () => { calls++; return good; },
    };
    const game = await GameSession.start(await options(nodeDatabase(), performer));
    const before = game.turns[0]!.hintStarters;
    calls = 0;
    const turn = await game.say("I want to come, because");
    expect([calls, game.card?.id]).toEqual([1, "ch1.the_stranger"]); // Only the narration.
    expect(before.length).toBeGreaterThan(0);
    await game.say("Yes");
    await game.continueStory();
    await game.goTo("market");
    await game.say("Yes");
    await game.continueStory();
    calls = 0;
    expect((await game.tapLine("salt")).source).toBe("authored");
    expect(calls).toBe(0);
    expect(turn.outcome).toMatch(/stopped in the middle/);
  });

  it("keeps the hints when the character only asks again", async () => {
    const game = await GameSession.start(await options(nodeDatabase()));
    const hints = game.turns[0]!.hintStarters;
    expect((await game.say("asdf")).hintStarters).toEqual(hints);
    expect((await game.say("evet")).hintStarters).toEqual(["Yes.", ...hints].slice(0, 3));
  });

  it("records only mistakes that the player made", async () => {
    const db = nodeDatabase();
    const issue = { quote: "I has", fix: "I have", topicId: "made_up", severity: "grammar", noteTr: "x" } as const;
    const performer: Performer = {
      interpret: async () => reading({ language: { meaningClear: true, corrected: null, issues: [issue, { ...issue, quote: "not there" }] } }),
      narrate: async () => good,
    };
    const game = await GameSession.start(await options(db, performer));
    await game.say("I has a question");
    expect(db.raw.prepare("SELECT original, topic_id FROM user_mistake").all()).toEqual([{ original: "I has", topic_id: null }]);
  });

  it("goes on without the model when the player does not want to wait", async () => {
    const never = (signal: AbortSignal) => new Promise<never>((_resolve, reject) => { signal.addEventListener("abort", () => reject(new Error("stopped"))); });
    let interpreted = false;
    const reads: Performer = { interpret: (_, signal) => { interpreted = true; return never(signal); }, narrate: async () => good };
    const game = await GameSession.start(await options(nodeDatabase(), reads));
    const answer = game.say("Yes");
    game.skipModel();
    expect(await answer).toMatchObject({ source: "authored", playerText: "Yes" });
    expect([interpreted, game.canContinue]).toEqual([true, true]);
    // Only that turn was cut short.
    await game.continueStory();
    expect(game.turns.at(-1)!.source).toBe("model");
  });

  it("hurries a game that is still opening", async () => {
    const waits: Performer = {
      interpret: async () => reading(),
      narrate: (_, signal) => new Promise((_resolve, reject) => { signal.addEventListener("abort", () => reject(new Error("stopped"))); }),
    };
    let early: GameSession | null = null;
    const opening = GameSession.start({ ...(await options(nodeDatabase(), waits)), onSession: (s) => { early = s; } });
    while (!early || !(early as GameSession).turns.length) await new Promise((r) => setTimeout(r, 1));
    (early as GameSession).skipModel();
    expect((await opening).turns[0]).toMatchObject({ source: "authored" });
  });

  it("sends only requests that the proxy accepts, and ignores a topic that does not fit yet", async () => {
    for (const card of world.cards.filter((c) => "topics" in c)) {
      const sent: unknown[] = [];
      const performer: Performer = {
        interpret: async (request) => { InterpretRequest.parse(request); sent.push(request); return reading({ topicId: "sells" }); },
        narrate: async (request) => { NarrateRequest.parse(request); sent.push(request); return good; },
      };
      const saved = await options(nodeDatabase(), performer);
      const game = await GameSession.start({ ...saved, world: { ...world, cards: [{ ...card, requires: [] }] } });
      const turn = await game.say("Let me think about it.");
      expect(sent.length, card.id).toBeGreaterThan(2);
      expect(turn.outcome).not.toMatch(/sells the letter/);
    }
  });

  it("stops a running call when the game is closed", async () => {
    const performer: Performer = {
      interpret: (_, signal) => new Promise((_resolve, reject) => { signal.addEventListener("abort", () => reject(new Error("stopped"))); }),
      narrate: async () => good,
    };
    const game = await GameSession.start(await options(nodeDatabase(), performer));
    const answer = game.say("Yes").catch((e: Error) => e.message);
    await game.close();
    expect(await answer).toBe("stopped");
  });

  it("keeps the turn when only its text cannot be saved", async () => {
    const saved = await options(nodeDatabase());
    const store = { ...saved.store, saveBeats: () => Promise.reject(new Error("disk full")) };
    const game = await GameSession.start({ ...saved, store });
    expect(game.turns[0]?.beats).not.toBeNull();
  });

  it("lets nothing from a closed game reach the new one", async () => {
    const db = nodeDatabase();
    let answer = (_: ReturnType<typeof reading>) => {};
    const slow: Performer = { interpret: () => new Promise((resolve) => { answer = resolve; }), narrate: async () => good };
    const old = await GameSession.start(await options(db, slow));
    const late = old.say("Yes").catch((e: Error) => e.message);
    const closing = old.close();
    answer(reading({ intent: "accept" }));
    await closing;
    expect(await late).toMatch(/closed/);
    const fresh = await GameSession.start(await options(db));
    expect((await GameSession.resume(await options(db)))!.campaignId).toBe(fresh.campaignId);
  });

  it("does not let two sessions write the same turn", async () => {
    const db = nodeDatabase();
    const shared = await options(db);
    const one = await GameSession.start(shared);
    const two = (await GameSession.resume(shared))!;
    const results = await Promise.allSettled([one.say("Yes"), two.say("No")]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const back = (await GameSession.resume(shared))!;
    expect(back.turns).toHaveLength(2);
    expect(back.state.history).toHaveLength(1);
  });

  it("opens a save made by an older version", async () => {
    const db = nodeDatabase();
    const start = await options(db);
    await GameSession.start(start);
    const change = (edit: (s: Partial<GameState>) => void) => {
      const row = db.raw.prepare("SELECT rowid AS id, state FROM state_snapshot ORDER BY turn_no DESC").get() as { id: number; state: string };
      const state = JSON.parse(row.state) as Partial<GameState>;
      edit(state);
      db.raw.prepare("UPDATE state_snapshot SET state = ? WHERE rowid = ?").run(JSON.stringify(state), row.id);
    };
    change((s) => { delete s.vars; });
    expect((await GameSession.resume(start))!.state.vars).toEqual({});
    change((s) => { s.scene = { cardId: "a_card_that_was_removed", vars: {} }; });
    const game = (await GameSession.resume(start))!;
    expect(game.canContinue).toBe(true);
    await game.continueStory();
    expect(game.card?.id).toBe("ch1.the_stranger");
  });

  it("keeps a separate save for each story", async () => {
    const db = nodeDatabase();
    const first = await GameSession.start(await options(db));
    const other = { ...(await options(db)), world: { ...world, id: "other_story" } };
    await GameSession.start(other);
    expect((await GameSession.resume(await options(db)))!.campaignId).toBe(first.campaignId);
  });

  it("does not play two turns for a double tap", async () => {
    const game = await GameSession.start(await options(nodeDatabase()));
    const results = await Promise.allSettled([game.say("Yes"), game.say("Yes")]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(game.turns).toHaveLength(2);
  });
});

/** Real saves, written by the engine and the content of version 0.3.0. */
describe("a save from 0.3.0", () => {
  const saves = JSON.parse(readFileSync(new URL("./saves-0.3.0.json", import.meta.url), "utf8")) as Record<string, SavedCampaign>;
  it.each(Object.keys(saves))("goes on to an ending: %s", async (name) => {
    const store = await openStore(nodeDatabase());
    const { id, worldId, state, turns } = saves[name]!;
    await store.create({ id, worldId, state });
    for (const [i, turn] of turns.entries()) await store.commitTurn(id, i + 1, turn, [], state);
    const game = (await GameSession.resume({ world, store, performer: null, level: "A2", newId, grammarTopicIds: [] }))!;
    expect(game.turns).toHaveLength(turns.length);
    for (let i = 0; i < 80 && !game.chapterOver; i++) {
      const { card } = game;
      if (!card) await game.continueStory();
      else if (card.interaction === "document") await game.tapLine(card.document.lines[i % card.document.lines.length]!.id);
      else if (card.interaction === "day_plan") await game.goTo(game.places.at(-1)!.id);
      else await game.say(["Ok, deal.", "No, nothing. Goodbye.", "Let's run to the forest.", "I'll tell Rolf that there is a fire."][i % 4]!);
    }
    expect(game.chapterOver).toBe(true);
    expect(world.ending.variants.some((v) => allHold(v.when, game.state))).toBe(true);
  });
});

describe("while the text of a saved result is on its way", () => {
  it("says where the player was, so that the screen gives nothing away", async () => {
    const db = nodeDatabase();
    let told: () => void = () => undefined;
    const waiting = new Promise<NarrateResponse>((resolve) => { told = () => resolve(good); });
    const game = await GameSession.start(await options(db));
    await game.say("Yes, I need work.");
    game.configure({ level: "A2", performer: { interpret: async () => reading({ intent: "accept" }), narrate: () => waiting } });
    const going = game.continueStory();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(game.turns.at(-1)!.beats).toBeNull();
    told();
    await going;
    expect(game.turns.at(-1)!.beats).not.toBeNull();
  });
});
