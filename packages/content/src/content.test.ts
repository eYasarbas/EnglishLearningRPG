import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyEvents, findMistakes, findNarrationProblem, initialState, splitWords } from "@rpg/engine";
import type { AuthoredBeats, GameEvent, Reply, SceneCard, World } from "@rpg/engine";
import { worlds } from "./index";

interface Text { name: string; outcome: string; text: AuthoredBeats; events: GameEvent[]; cast?: string[] }

/** Every hand-written text in a card, with the events that happen before it is shown. */
function texts(world: World, card: SceneCard): Text[] {
  const all = (name: string, r: Reply): Text[] =>
    r.says.map((text, i) => ({ name: `${name} ${i}`, outcome: r.outcome, text, events: r.events ?? [], cast: r.cast }));
  const openings = card.openings.map((o, i) =>
    ({ name: `opening ${i}`, outcome: o.outcome, text: o.fallback, events: o.events ?? [] }));
  if (card.interaction === "document") {
    return [...openings, ...all("found", card.found), ...all("missed", card.missed),
      ...Object.entries(card.wrong).flatMap(([id, r]) => all(id, r))];
  }
  if (card.interaction === "day_plan") return openings;
  const misheard = card.misheard ?? world.misheard;
  return [
    ...openings, ...all("pressed", card.pressed),
    ...Object.entries(misheard).flatMap(([name, r]) => all(name, r)),
    ...card.topics.flatMap((t) => t.replies.flatMap((r, i) => all(`${t.id}.${i}`, r))),
    ...(card.interaction === "negotiation"
      ? Object.entries(card.moves).flatMap(([name, r]) => all(name, r))
      : [
        ...card.reactions.flatMap((r) => all(r.id, r)), ...all("warning", card.patience.warning), ...all("closing", card.patience.closing),
        ...(card.limit ? all("limit", card.limit.closing) : []),
      ]),
  ];
}

describe.each(Object.values(worlds))("$id", (world) => {
  const ids = new Set(world.cards.map((c) => c.id));
  it("ends every opening list with one that always fits", () => {
    for (const card of world.cards) expect(card.openings.at(-1)!.when, card.id).toBeUndefined();
  });
  it("has a natural sentence only for topics that exist", () => {
    for (const [id, sayings] of Object.entries(world.sayings)) {
      const card = world.cards.find((c) => c.id === id);
      const topics = card && "topics" in card ? card.topics.map((t) => t.id) : [];
      expect(Object.keys(sayings).filter((k) => !k.startsWith("@") && !topics.includes(k)), id).toEqual([]);
    }
  });
  it("has unique card ids", () => expect(ids.size).toBe(world.cards.length));

  const written = world.cards.flatMap((card) => [
    ...texts(world, card).flatMap((t) => t.text.beats.map((b) => b.text)),
    ...(card.interaction === "document" ? [card.document.title, ...card.document.lines.map((l) => l.text)] : []),
    ...(card.interaction === "day_plan" ? card.places.flatMap((p) => [p.label, p.teaser]) : []),
  ]);
  const suggested = Object.values(world.sayings).flatMap((s) => Object.values(s).map((v) => v.english));
  it("explains every word of its scenes and of the sentences it suggests", () => {
    const names = /^(Anne|Aubin|Colette('s)?|Jeanne|Martin|Normandy|Perrin|Rolf|Rouen|Saint|eh|ha|hm|ok|an)$/i;
    const unknown = [...written, ...suggested].flatMap((text) => splitWords(world, text).filter((p) => !p.meaning)
      .flatMap((p) => p.text.replaceAll("{offer}", "").match(/[A-Za-z]+(?:'[a-z]+)?/g) ?? []).filter((w) => !names.test(w)));
    expect([...new Set(unknown)]).toEqual([]);
  });
  it("finds no mistake in its own sentences", () => {
    expect(written.flatMap((text) => findMistakes(text).issues)).toEqual([]);
  });
  it("takes an expression as a whole", () => {
    expect(splitWords(world, "Hm. I don’t follow you, love.")).toEqual([
      { text: "Hm. " }, { text: "I don’t follow you", key: "i don't follow you", meaning: world.expressions["i don't follow you"], marked: true },
      { text: ", " }, { text: "love", key: "love", meaning: world.basics.love, marked: false }, { text: "." },
    ]);
  });

  describe.each(world.cards)("$id", (card) => {
    it("points only at things that exist", () => {
      if (card.locationId) expect(world.locations.map((l) => l.id)).toContain(card.locationId);
      for (const id of card.cast) expect(world.characters.map((c) => c.id)).toContain(id);
      const facts = world.facts.map((f) => f.id);
      for (const e of [...texts(world, card).flatMap((t) => t.events), ...Object.values(card.outcomes).flat()]) {
        if (e.type === "fact_revealed") expect(facts).toContain(e.factId);
      }
    });

    it("changes something in the world however it ends", () => {
      // The end of the chapter is decided by the way its last scene ended.
      if (world.ending.variants.some((v) => v.when.some((c) => "ended" in c && c.ended === card.id))) return;
      for (const [outcome, events] of Object.entries(card.outcomes)) expect(events.length, outcome).toBeGreaterThan(0);
    });

    it("has fallback text that passes the same checks as generated text", () => {
      // What every opening reveals is known in the rest of the scene.
      const always = (card.openings[0]!.events ?? []).filter((e) => e.type === "fact_revealed"
        && card.openings.every((o) => o.events?.some((other) => other.type === "fact_revealed" && other.factId === e.factId)));
      const start = applyEvents(initialState(world), [{ type: "scene_started", cardId: card.id }, ...always]);
      for (const t of texts(world, card)) {
        const state = applyEvents(start, t.events.filter((e) => e.type === "fact_revealed"));
        const fill = (s: string) => s.replaceAll("{offer}", "4");
        const problem = findNarrationProblem(world, state, card, fill(t.outcome), null, "A2", {
          beats: t.text.beats.map((b) => ({ ...b, text: fill(b.text) })), hintStarters: t.text.hintStarters ?? [],
        }, t.cast);
        expect(problem, `${t.name}`).toBeNull();
      }
    });

    if (card.interaction === "conversation") {
      it("always has an answer, and never ends on an unclear one", () => {
        const last = card.reactions.at(-1)!;
        expect(last.when).toBeUndefined();
        expect(last.ends).toBeUndefined();
        expect(Object.keys(card.outcomes)).toContain(card.patience.closing.ends);
        if (card.limit) expect(Object.keys(card.outcomes)).toContain(card.limit.closing.ends);
      });
    }
    if ("topics" in card) {
      it("ends only with known outcomes and never repeats itself in a row", () => {
        const replies: [string, Reply][] = [
          ["pressed", card.pressed],
          ...(card.interaction === "negotiation" ? Object.entries(card.moves) : card.reactions.map((r) => [r.id, r] as [string, Reply])),
        ];
        for (const [name, r] of replies) {
          if (r.ends) expect(Object.keys(card.outcomes)).toContain(r.ends);
          else if (!["last_call", "refused_price"].includes(name)) {
            expect(r.says.length, name).toBeGreaterThan(1);
          }
        }
        for (const t of card.topics) for (const r of t.replies) if (r.ends) expect(Object.keys(card.outcomes)).toContain(r.ends);
      });
    }
    if (card.interaction === "document") {
      it("has the suspicious line and an answer to every other one", () => {
        const others = card.document.lines.map((l) => l.id).filter((id) => id !== card.suspiciousLineId);
        expect(others).toHaveLength(card.document.lines.length - 1);
        expect(Object.keys(card.wrong).sort()).toEqual(others.sort());
      });
    }
  });
});

/** A missing picture gives an empty screen without any error, so the names are compared here. */
it.each(Object.values(worlds))("$id has a picture for every place and person", (world) => {
  const art = (file: string) => readFileSync(new URL(`../../../apps/mobile/src/art/${file}.tsx`, import.meta.url), "utf8");
  const missing = (ids: string[], source: string) => ids.filter((id) => !new RegExp(`\\b${id}: `).test(source));
  expect(missing(world.locations.map((l) => l.id), art("places"))).toEqual([]);
  expect(missing(world.characters.map((c) => c.id), art("people"))).toEqual([]);
});
