import { describe, expect, it } from "vitest";
import {
  applyEvent, applyEvents, buildNarrateRequest, findNarrationProblem, initialState, pickNextCard,
  readLocally, resolve, RuleError,
} from "@rpg/engine";
import type { GameState, SceneCard } from "@rpg/engine";
import type { InterpretResponse } from "@rpg/contracts";
import { aNewLife as world } from "./aNewLife";
import { reading } from "./testKit";

const card = (id: string) => world.cards.find((c) => c.id === id)!;
const inScene = (id: string): GameState =>
  applyEvents(initialState(world), [{ type: "scene_started", cardId: id }]);
const deal = card("ch1.the_deal");

function negotiate(...answers: Partial<InterpretResponse>[]) {
  let state = inScene(deal.id);
  let last;
  for (const a of answers) {
    last = resolve(state, deal, { kind: "say", reading: reading(a) });
    state = applyEvents(state, last.events);
  }
  return { state, last: last! };
}

describe("world state", () => {
  it("never lets money go below zero", () => {
    const state = initialState(world);
    expect(() => applyEvent(state, { type: "money_changed", amount: -15, reason: "sword" })).toThrow(RuleError);
    expect(applyEvent(state, { type: "money_changed", amount: -10, reason: "bread" }).money).toBe(0);
    expect(state.money).toBe(10);
  });

  it("rolls the day over after the evening", () => {
    const state = applyEvent({ ...initialState(world), slot: "evening" }, { type: "time_advanced", slots: 2 });
    expect([state.day, state.slot]).toEqual([2, "noon"]);
  });
});

describe("negotiation", () => {
  it("accepts a fair number with a reason", () => {
    const { state, last } = negotiate({ intent: "offer", offerAmount: 5, argument: "effort" });
    expect(last.ended).toBe("agreed");
    expect(state.vars.agreed_pay).toBe(5);
    expect(state.flags.hired).toBe(true);
  });

  it("asks for a reason when only a number is given", () => {
    const { state, last } = negotiate({ intent: "offer", offerAmount: 5 });
    expect(last.ended).toBeNull();
    expect(state.scene?.vars).toEqual({ offer: 3, patience: 2 });
  });

  it("never pays more than the ceiling", () => {
    for (let asked = 1; asked <= 20; asked++) {
      for (const argument of ["none", "effort"] as const) {
        const { state } = negotiate({ intent: "offer", offerAmount: asked, argument });
        expect(state.vars.agreed_pay ?? 0).toBeLessThanOrEqual(6);
      }
    }
  });

  it("raises the offer for a reason without a number, then the player can accept it", () => {
    const { state } = negotiate({ argument: "fairness" }, { intent: "accept" });
    expect(state.vars.agreed_pay).toBe(4);
  });

  it("ends when patience runs out, and the story goes on elsewhere", () => {
    const { state, last } = negotiate({ tone: "rude" }, { tone: "rude" });
    expect(last.ended).toBe("npc_left");
    const history = [{ cardId: "ch1.the_stranger", outcome: "interested" }, ...state.history];
    expect(pickNextCard({ ...state, history }, world.cards)?.id).toBe("ch1.the_dropped_paper");
  });

  it("does not punish an answer it could not understand", () => {
    const { state, last } = negotiate({ confidence: "low", tone: "rude" });
    expect(last.events).toEqual([]);
    expect(state.scene?.vars).toEqual({});
  });
});

describe("scene selection", () => {
  const make = (id: string, over: Partial<SceneCard>): SceneCard =>
    ({ ...card("ch1.the_stranger"), id, requires: [], priority: 1, ...over }) as SceneCard;
  const played = (...ids: string[]): GameState =>
    ({ ...initialState(world), history: ids.map((cardId) => ({ cardId, outcome: "x" })) });

  it("does not repeat an interaction when there is another choice", () => {
    const cards = [
      make("a", { interaction: "negotiation" } as Partial<SceneCard>),
      make("b", { interaction: "negotiation", priority: 9 } as Partial<SceneCard>),
      make("c", { interaction: "document" } as Partial<SceneCard>),
    ];
    expect(pickNextCard(played("a"), cards)?.id).toBe("c");
  });

  it("gives a calm scene after two tense ones", () => {
    const cards = [
      make("a", { tension: 5 }), make("b", { tension: 4 }),
      make("tense", { tension: 5, priority: 9 }), make("calm", { tension: 1 }),
    ];
    expect(pickNextCard(played("a", "b"), cards)?.id).toBe("calm");
  });
});

describe("what the narrator may know", () => {
  const request = (state: GameState, c: SceneCard) =>
    buildNarrateRequest(world, state, c, {
      requestId: "request-1", level: "A2", outcome: c.opening.outcome, recentLines: [], playerText: null,
    });

  it("is never told a secret or the merchant's limit", () => {
    for (const c of world.cards) {
      const sent = JSON.stringify(request(inScene(c.id), c));
      for (const fact of world.facts.filter((f) => f.secret)) {
        expect(sent).not.toContain(fact.statement);
        for (const word of fact.leakWords) expect(sent.toLowerCase()).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
      expect(sent).not.toMatch(/ceiling|patience|suspiciousLineId/);
    }
  });

  const check = (text: string, characterId: string | null = "merchant_01", outcome = "He offers 4 coins.") =>
    findNarrationProblem(world, inScene(deal.id), deal, outcome, "I want five coins", "A2", {
      beats: [{ kind: characterId ? "line" : "narration", characterId, expression: null, text }], hintStarters: [],
    });

  it("is rejected for a leak, a wrong price or a stranger speaking", () => {
    expect(check("Four coins. Take it.")).toBeNull();
    expect(check("Five coins? No. 4 coins.")).toBeNull();
    expect(check("I would go up to six coins.")).toMatch(/price 6/);
    expect(check("There is a boy in the sack.")).toMatch(/must not know/);
    expect(check("There is a boy in the sack.")).not.toMatch(/boy/);
    expect(check("Hello.", "isabelle")).toMatch(/may speak/);
    expect(check("word ".repeat(120))).toMatch(/Too long/);
  });
});

describe("reading answers without a model", () => {
  it.each([
    ["Three coins aren't enough. I want five, the sacks are heavy.", { intent: "offer", offerAmount: 5, argument: "effort" }],
    ["Three coins aren't enough.", { offerAmount: null, argument: "fairness" }],
    ["Yes, please.", { intent: "accept", tone: "polite" }],
    ["No, thank you.", { intent: "refuse" }],
    ["Where am I?", { intent: "ask" }],
    ["You stupid old man", { tone: "rude" }],
    ["asdf 9", { intent: "offer" }],
    ["...", { intent: "other", confidence: "low" }],
  ])("%s", (text, expected) => {
    expect(readLocally(text)).toMatchObject(expected);
  });

  it("corrects a missing 'am' and leaves correct sentences alone", () => {
    expect(readLocally("Nothing. I just looking.").language.corrected).toBe("Nothing. I'm just looking.");
    for (const ok of ["I'm just looking.", "I like working.", "I bring food.", "I sing.", "I need nothing."]) {
      expect(readLocally(ok).language.corrected).toBeNull();
    }
  });
});
