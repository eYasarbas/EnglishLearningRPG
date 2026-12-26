import { describe, expect, it } from "vitest";
import { allHold, applyEvents, initialState, pickNextCard, pickOpening, resolve } from "@rpg/engine";
import type { GameState, PlayerAction, SceneCard } from "@rpg/engine";
import type { InterpretResponse } from "@rpg/contracts";
import { worlds } from "./index";
import { reading } from "./testKit";

/** Small seeded generator, so a failing game can be replayed from its number. */
function random(seed: number) {
  let s = seed + 1;
  const next = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  return { pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]! };
}

const INTENTS = ["ask", "answer", "offer", "accept", "refuse", "threaten", "lie", "leave", "other"] as const;
const ARGUMENTS = ["effort", "distance", "health", "risk", "fairness", "need", "skill", "friendship", "rival", "other", "none"] as const;

function randomAction(card: SceneCard, state: GameState, r: ReturnType<typeof random>): PlayerAction {
  if (card.interaction === "document") return { kind: "tap_line", lineId: r.pick(card.document.lines).id };
  if (card.interaction === "day_plan") return { kind: "go", placeId: r.pick(card.places.filter((p) => allHold(p.when, state))).id };
  if (r.pick([true, false, false, false, false, false])) return { kind: "unfinished" };
  const answer: Partial<InterpretResponse> = {
    intent: r.pick(INTENTS), argument: r.pick(ARGUMENTS), tone: r.pick(["polite", "neutral", "neutral", "rude"]),
    offerAmount: r.pick([null, null, -3, 0, 2, 4.5, 5, 7, 1000]),
    confidence: r.pick(["high", "high", "high", "low"]), inEnglish: r.pick([true, true, true, false]),
    topicId: r.pick([null, null, "no_such_topic", ...card.topics.map((t) => t.id)]),
  };
  return { kind: "say", reading: reading(answer) };
}

describe.each(Object.values(worlds))("1,000 random games in $id", (world) => {
  it("never break the rules and always reach the end", () => {
    const paths = new Set<string>();
    const endings = new Set<string>();
    const seen = new Set<string>();
    for (let game = 0; game < 1000; game++) {
      const r = random(game);
      let state = initialState(world);
      for (let card = pickNextCard(state, world.cards); card; card = pickNextCard(state, world.cards)) {
        state = applyEvents(state, [{ type: "scene_started", cardId: card.id }, ...(pickOpening(state, card).events ?? [])]);
        let turns = 0;
        while (state.scene) {
          const result = resolve(world, state, card, randomAction(card, state, r));
          expect(JSON.stringify(result), `game ${game}`).not.toContain("{offer}");
          state = applyEvents(state, result.events);
          expect(++turns, `game ${game} is stuck in ${card.id}`).toBeLessThan(200);
          expect(state.money).toBeGreaterThanOrEqual(0);
        }
        seen.add(card.id);
      }
      expect(state.history.length).toBeGreaterThanOrEqual(2);
      paths.add(state.history.map((h) => `${h.cardId}:${h.outcome}`).join(" > "));
      const ending = world.ending.variants.find((v) => allHold(v.when, state));
      expect(ending, `game ${game} has no ending`).toBeDefined();
      endings.add(ending!.id);
    }
    expect([...endings].sort(), "every ending is reachable").toEqual(world.ending.variants.map((v) => v.id).sort());
    expect(seen.size, "every card is reachable").toBe(world.cards.length);
    expect(paths.size).toBeGreaterThanOrEqual(10);
  });
});
