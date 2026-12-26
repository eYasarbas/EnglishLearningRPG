import { describe, expect, it } from "vitest";
import {
  applyEvent, applyEvents, buildNarrateRequest, findNarrationProblem, initialState, pickNextCard, pickOpening,
  resolve, RuleError,
} from "@rpg/engine";
import type { GameState, SceneCard } from "@rpg/engine";
import { NarrateRequest } from "@rpg/contracts";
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
    last = resolve(world, state, deal, { kind: "say", reading: reading(a) });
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
  it("accepts a fair number with enough reasons", () => {
    const { state, last } = negotiate({ argument: "need" }, { intent: "offer", offerAmount: 5, argument: "effort" });
    expect(last.ended).toBe("agreed");
    expect(state.vars.agreed_pay).toBe(5);
    expect(state.flags.hired).toBe(true);
    expect(state.money).toBe(11);
  });

  it("asks for a reason when only a number is given", () => {
    const { state, last } = negotiate({ intent: "offer", offerAmount: 5 });
    expect(last.ended).toBeNull();
    expect(state.scene?.vars).toMatchObject({ offer: 3, patience: 2 });
  });

  it.each([
    { intent: "refuse", offerAmount: 3 }, { intent: "ask", offerAmount: 3 }, { intent: "refuse", argument: "fairness" },
    { intent: "ask", offerAmount: 2, argument: "effort" }, { intent: "offer", offerAmount: 2 }, { intent: "accept", offerAmount: 1 }, { intent: "refuse" }, { intent: "answer" }, { intent: "lie" },
  ] as Partial<InterpretResponse>[])("never closes on %o", (answer) => {
    expect(negotiate(answer).last.ended).toBeNull();
  });

  it("never pays more than the ceiling", () => {
    for (let asked = 1; asked <= 20; asked++) {
      const { state } = negotiate(
        { argument: "need" }, { argument: "risk" }, { intent: "offer", offerAmount: asked, argument: "effort" });
      expect(state.vars.agreed_pay ?? 0).toBeLessThanOrEqual(6);
    }
  });

  it("raises the offer for a reason without a number, then the player can accept it", () => {
    const { state } = negotiate({ argument: "fairness" }, { intent: "accept" });
    expect(state.vars.agreed_pay).toBe(4);
  });

  it("warns, then ends, and the story goes on elsewhere", () => {
    const { state, last } = negotiate({ tone: "rude" }, { tone: "rude" }, { tone: "rude" });
    expect(last.ended).toBe("npc_left");
    const history = [{ cardId: "ch1.the_stranger", outcome: "interested" }, ...state.history];
    expect(pickNextCard({ ...state, history }, world.cards)?.id).toBe("ch1.the_dropped_paper");
  });

  it("does not punish an answer it could not understand", () => {
    for (const answer of [{ confidence: "low", tone: "rude" }, { inEnglish: false, intent: "leave" }] as const) {
      const { state, last } = negotiate(answer);
      expect(last.ended).toBeNull();
      expect(state.relationships).toEqual(initialState(world).relationships);
      expect(state.scene?.vars.patience).toBeUndefined();
    }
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
      requestId: "request-1", level: "A2", outcome: pickOpening(state, c).outcome, recentLines: [], playerText: null,
    });

  it("is never told a secret or the merchant's limit", () => {
    for (const c of world.cards) {
      const state = inScene(c.id);
      const sent = JSON.stringify(request(state, c));
      const told = applyEvents(state, pickOpening(state, c).events ?? []).knowledge.player!;
      for (const fact of world.facts.filter((f) => f.secret && !told.includes(f.id))) {
        expect(sent).not.toContain(fact.statement);
        for (const word of fact.leakWords) expect(sent.toLowerCase()).not.toMatch(new RegExp(`\\b${word}\\b`));
        expect(NarrateRequest.safeParse(request(inScene(c.id), c)).success).toBe(true);
      }
      expect(sent).not.toMatch(/limits|patience|suspiciousLineId/);
    }
  });

  const check = (text: string, characterId: string | null = "merchant_01", hint = "Yes, I...", said = "I want five coins") =>
    findNarrationProblem(world, inScene(deal.id), deal, "He offers 4 coins.", said, "A2", {
      beats: [{ kind: characterId ? "line" : "narration", characterId, expression: null, text }], hintStarters: [hint],
    });

  it("is rejected for a leak, a wrong price or a stranger speaking", () => {
    expect(check("Four coins. Take it.")).toBeNull();
    expect(check("Five coins? No. 4 coins.")).toBeNull();
    expect(check("I would go up to six coins.")).toMatch(/price 6/);
    expect(check("There is a boy in the sack.")).toMatch(/must not know/);
    expect(check("There is a boy in the sack.")).not.toMatch(/boy/);
    expect(check("Five coins. Done.")).toMatch(/price 5/);
    expect(check("Six silver pieces.")).toMatch(/price 6/);
    expect(check("Three children sleep.")).toMatch(/must not know/);
    expect(check("Four coins.", "merchant_01", "There is a child in...")).toMatch(/must not know/);
    expect(check("A child? No.", "merchant_01", "Yes, I...", "Is there a child inside?")).toBeNull();
    expect(check("Yes, there is a child in the sack.", "merchant_01", "Yes, I...", "Is there a child inside?")).toMatch(/must not know/);
    expect(check("There is a breathing hole.")).toMatch(/must not know/);
    expect(check("The merchant took Anne's son. Her daughter too.")).toMatch(/must not know/);
    expect(check("She holds her breath.")).toBeNull();
    for (const wrong of ["Fifteen coins.", "A hundred coins.", "I'll pay six.", "Six more coins."]) expect(check(wrong), wrong).toMatch(/price/);
    expect(check("Four coins.", "merchant_01", "All right, 6 coins...")).toMatch(/price 6/);
    expect(check("Four coins for six sacks. Ten minutes.")).toBeNull();
    expect(check("Hello.", "isabelle")).toMatch(/may speak/);
    expect(check("word ".repeat(120))).toMatch(/Too long/);
  });
});
