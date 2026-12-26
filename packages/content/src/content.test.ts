import { describe, expect, it } from "vitest";
import { applyEvents, findNarrationProblem, initialState } from "@rpg/engine";
import type { AuthoredBeats, GameEvent, SceneCard } from "@rpg/engine";
import { worlds } from "./index";

/** Every hand-written text in a card, with the events that happen before it is shown. */
function texts(card: SceneCard): { name: string; outcome: string; text: AuthoredBeats; events: GameEvent[] }[] {
  const opening = { name: "opening", outcome: card.opening.outcome, text: card.opening.fallback, events: card.opening.events ?? [] };
  if (card.interaction === "negotiation") {
    return [opening, ...Object.entries(card.lines).map(([name, l]) => ({ name, outcome: l.outcome, text: l.fallback, events: [] }))];
  }
  const reactions = card.interaction === "conversation" ? card.reactions : [card.found, card.wrong, card.missed];
  return [opening, ...reactions.map((r) => ({ name: r.id, outcome: r.outcome, text: r.fallback, events: r.events ?? [] }))];
}

describe.each(Object.values(worlds))("$id", (world) => {
  const ids = new Set(world.cards.map((c) => c.id));
  it("has unique card ids", () => expect(ids.size).toBe(world.cards.length));

  describe.each(world.cards)("$id", (card) => {
    it("points only at things that exist", () => {
      expect(world.locations.map((l) => l.id)).toContain(card.locationId);
      for (const id of card.cast) expect(world.characters.map((c) => c.id)).toContain(id);
      const facts = world.facts.map((f) => f.id);
      for (const e of [...texts(card).flatMap((t) => t.events), ...Object.values(card.outcomes).flat()]) {
        if (e.type === "fact_revealed") expect(facts).toContain(e.factId);
      }
    });

    it("changes something in the world however it ends", () => {
      for (const [outcome, events] of Object.entries(card.outcomes)) expect(events.length, outcome).toBeGreaterThan(0);
    });

    it("has fallback text that passes the same checks as generated text", () => {
      const start = applyEvents(initialState(world), [{ type: "scene_started", cardId: card.id }]);
      for (const t of texts(card)) {
        const state = applyEvents(start, t.events.filter((e) => e.type === "fact_revealed"));
        const fill = (s: string) => s.replaceAll("{offer}", "4");
        const problem = findNarrationProblem(world, state, card, fill(t.outcome), null, "A2", {
          beats: t.text.beats.map((b) => ({ ...b, text: fill(b.text) })), hintStarters: [],
        });
        expect(problem, `${t.name}`).toBeNull();
      }
    });

    if (card.interaction === "conversation") {
      it("always has an answer, and can close", () => {
        expect(card.reactions.at(-1)!.when).toBeUndefined();
        expect(card.reactions.find((r) => r.id === card.closingReactionId)?.ends).toBeDefined();
        for (const r of card.reactions) if (r.ends) expect(Object.keys(card.outcomes)).toContain(r.ends);
      });
    }
    if (card.interaction === "document") {
      it("has the suspicious line", () =>
        expect(card.document.lines.map((l) => l.id)).toContain(card.suspiciousLineId));
    }
  });
});
