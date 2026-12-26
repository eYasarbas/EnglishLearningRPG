import { describe, expect, it } from "vitest";
import { applyEvents, findMistakes, initialState, isUnfinished, openTopics, pickNextCard, pickOpening, readLocally, resolve } from "@rpg/engine";
import type { GameState } from "@rpg/engine";
import { aNewLife as world } from "./aNewLife";

/** Types sentences into a scene without a model. "with" are flags the player already has. */
function play(cardId: string, given: string[], texts: string[], pay?: number) {
  const card = world.cards.find((c) => c.id === cardId)!;
  let state: GameState = applyEvents(initialState(world), [
    { type: "scene_started", cardId }, { type: "item_added", itemId: "letter", count: 1 },
    ...given.map((key) => ({ type: "flag_set", key, value: true }) as const),
    ...(pay ? [{ type: "var_set", key: "agreed_pay", value: pay } as const] : []),
  ]);
  let ended: string | null = null;
  let said = "";
  let hints = pickOpening(state, card).fallback.hintStarters ?? [];
  for (const text of texts) {
    if (ended) throw new Error(`"${text}" comes after the end`);
    const result = resolve(world, state, card, isUnfinished(text, hints) ? { kind: "unfinished" }
      : { kind: "say", reading: readLocally(text, {
        topics: openTopics(card, state), phrases: world.phrases,
        offer: card.interaction === "negotiation" ? state.scene?.vars.offer ?? 3 : null,
      }) });
    state = applyEvents(state, result.events);
    ended = result.ended;
    said = result.fallback.beats.map((b) => b.text).join(" ");
    hints = result.fallback.hintStarters ?? hints;
  }
  return { state, ended, said };
}
const HIRED = ["hired", "found_the_line", "church_safe", "has_room"];
const last = (...texts: string[]) => play("ch1.the_last_sack", HIRED, texts);

describe("The village", () => {
  it.each(["Why did you stop singing?", "Why is everyone so quiet?", "What happened here?", "Everybody closed their doors. Why?"])(
    "the woman explains the silence: %s", (text) => expect(play("ch1.the_well", [], [text]).state.flags.knows_rumour).toBe(true));

  it.each(["Let me help you with the buckets", "Can I carry them?", "I can help", "Do you need help?", "The buckets look heavy, I can take one"])(
    "helping her opens a door: %s", (text) => expect(play("ch1.the_well", [], [text]).state.flags.knows_back_door).toBe(true));
  it.each(["Can you help me?", "I need help", "Hello, can I ask something?"])(
    "asking for help is not helping: %s", (text) => expect(play("ch1.the_well", [], [text]).state.flags.knows_back_door).toBeUndefined());

  it.each(["I am hiding", "Can you help me?", "I have half of a wooden bird", "Is it safe here?", "I am cold"])(
    "the priest offers his door: %s", (text) => expect(play("ch1.the_church", [], [text]).state.flags.church_safe).toBe(true));

  it.each<[number, ...string[]]>([
    [1, "Soup please"], [1, "How much is the soup?", "OK, give me one"], [2, "Do you have a room?", "Yes please"], [2, "I want a room"],
    [3, "I want soup and a room"], [0, "How much is the soup?"], [0, "Do you have a room?"], [0, "What does he say in his sleep?"],
    [0, "I'm not hungry"], [0, "Can I have water?"], [0, "Do you have a room?", "No, it's too expensive"], [1, "Soup please", "More soup please"],
  ])("the inn takes %i coins: %s %s", (coins, ...texts) => expect(play("ch1.the_inn", [], texts).state.money).toBe(10 - coins));

  it("ends a talk after the last answer", () => {
    const { ended, said } = play("ch1.the_well", [], [
      "Why did you stop singing?", "Who is that man?", "Where am I?", "What is your name?", "Can I help you with the buckets?",
    ]);
    expect(ended).toBe("talked");
    expect(said).toMatch(/back door.*better to go/);
  });

  it("offers each place once and then goes on", () => {
    let state = applyEvents(initialState(world), [
      { type: "scene_started", cardId: "ch1.the_stranger" }, { type: "flag_set", key: "met_merchant", value: true },
      { type: "scene_ended", cardId: "ch1.the_stranger", outcome: "interested" },
    ]);
    const seen: string[] = [];
    for (const placeId of ["church", "inn"]) {
      const hub = pickNextCard(state, world.cards)!;
      seen.push(hub.id);
      state = applyEvents(state, [{ type: "scene_started", cardId: hub.id }]);
      state = applyEvents(state, resolve(world, state, hub, { kind: "go", placeId }).events);
      const place = pickNextCard(state, world.cards)!;
      seen.push(place.id);
      state = applyEvents(state, [{ type: "scene_started", cardId: place.id }, ...place.outcomes.talked!, { type: "scene_ended", cardId: place.id, outcome: "talked" }]);
    }
    expect([...seen, pickNextCard(state, world.cards)!.id])
      .toEqual(["ch1.the_village", "ch1.the_church", "ch1.the_village_again", "ch1.the_inn", "ch1.the_deal"]);
  });
});

describe("what the player learned", () => {
  it.each<[string, string, number]>([["rumour", "People stop singing when you come", 4], ["weakness", "I know that you pay double when you are afraid", 6]])(
    "%s raises the price", (known, text, price) => {
      const { state } = play("ch1.the_deal", [`knows_${known}`], [text]);
      expect(state.scene?.vars.offer).toBe(price);
      expect(state.flags[`used_${known}`]).toBe(true);
      expect(play("ch1.the_deal", [], [text]).state.flags[`used_${known}`]).toBeUndefined();
    });
});

describe("The last sack", () => {
  it.each([
    ["church", "We can go to the church"], ["church", "I will take you to Father Martin"], ["church", "Maybe the priest can help us"],
    ["inn", "Come with me to my room"], ["inn", "We can go to the inn"], ["road", "Let's run away"], ["road", "I will take you home"],
    ["road", "Where is your mother?", "I will take you to your mother"], ["road", "Let's go", "Let's run to the forest"],
    ["guards_yes", "I'll tell the guards", "Yes, I'll show them the paper"], ["church", "Let's go to the police", "No, let's go to the church"],
    ["delivered", "I can't help you, because I need money", "Yes, I'm sorry"], ["delivered", "Go back in the sack", "Yes"],
  ])("ends with %s: %s %s", (outcome, ...texts) => expect(last(...texts).ended).toBe(outcome));

  it.each([
    "Let's go", "Follow me", "I will save you", "Can you run?", "Do you know the way to Rouen?", "What should I do?", "Where can we go?", "I can't help you",
    "I don't want to leave you here", "Stay here, I will come back", "I will talk to the merchant", "I'll tell the guards", "Go back in the sack", "Yes", "No",
    "I don't know what to do", "I am sorry, I must go", "It is not my problem", "The priest helps the merchant",
    "I have a room, but it is not safe", "Do we go to the church or the inn?", "You must go to the church alone", "Go away!", "Let's escape",
    "I need to find your mother", "I need money",
  ])("does not end on: %s", (text) => expect(last(text).ended).toBeNull());
  it.each([
    "I don't know what to do", "Of course I won't leave you", "OK, don't cry", "Yes, I will help you", "Yes, stay here", "ok, let's go", "Yes. No! Wait",
    "I don't leave you because you are a child", "I do want to help because I like you", "OK, I'll take you because you are small", "I don't know, because I'm scared", "OK, we have to leave now",
  ])("leaves nobody behind on: %s", (text) => expect(last("I can't help you", text).ended).toBeNull());
  it.each(["Yes, goodbye", "Yes, I am leaving", "I am leaving you here", "Yes, I have no choice", "Yes, because I can't help you", "Yes, I have to go"])(
    "leaves him on: %s", (text) => expect(last("I can't help you", text).ended).toBe("delivered"));
  it("reads a long repeated answer at once", () => {
    const start = Date.now();
    last("I can't help you", "yes " + "I'm sure ".repeat(32));
    last("I'll tell the guards", "yes " + "I'm sure ".repeat(32));
    expect(Date.now() - start).toBeLessThan(500);
  });
  it.each(["OK, not the guards", "OK, let's hide", "Yes, they are bad", "Yes, tell me about them"])(
    "calls no guards on: %s", (text) => expect(last("I'll tell the guards", text).ended).toBeNull());

  it("pays what was agreed, without the coin paid before, only for silence", () => {
    expect(play("ch1.the_last_sack", HIRED, ["I can't help you", "Yes"], 4).state.money).toBe(13);
    expect(play("ch1.the_last_sack", HIRED, ["Let's go to the church"], 4).state.money).toBe(10);
  });

  it("needs a friend for the church and the inn, and a paper for the guards", () => {
    expect(play("ch1.the_last_sack", ["hired"], ["Let's go to the church"]).ended).toBeNull();
    expect(play("ch1.the_last_sack", ["hired"], ["We can hide in the inn"]).ended).toBeNull();
    expect(play("ch1.the_last_sack", ["hired"], ["I'll tell the guards", "Yes"]).ended).toBe("guards_no");
    expect(play("ch1.the_last_sack", ["refused_job", "found_the_line", "sold_it"], ["I'll tell the guards", "Yes"]).ended).toBe("guards_no");
  });

  describe("after a good price Rolf stands at the door", () => {
    const guarded = (given: string[], ...texts: string[]) => play("ch1.the_last_sack", ["hired", "church_safe", ...given], texts, 5);
    it.each([
      [["knows_back_door"], "Is there another door?"], [["knows_rolf"], "Rolf, there is soup at the inn!"], [[], "Rolf, the merchant wants you"],
      [[], "I will send him away"],
    ])("with %j the way out is: %s", (given, text) => {
      expect(guarded(given, "Let's go to the church").ended).toBeNull();
      expect(guarded(given, "Let's go to the church", text, "Let's go to the church").ended).toBe("church");
    });
    it("nobody is stuck there", () => expect(guarded([], "Let's go", "Run", "Go", "Church").ended).toBe("church"));
  });
});

describe("the correction after an answer", () => {
  it.each([
    ["I am stranger here", "I am a stranger"], ["I have question", "I have a question"], ["Why you stopped singing?", "Why did you stop"],
    ["Why he is afraid?", "Why is he"], ["What he do?", "What does he do"], ["Why everybody are silent?", "Why is everybody"],
    ["Can you to help me?", "Can you help"], ["I no have money", "I don't have"], ["I very like this", "I really like"],
    ["This is more heavy", "heavier"], ["Say me the truth", "Tell me"], ["There is too much sacks", "too many sacks"], ["I must go to home", "go home"],
  ])("%s: %s", (text, fix) => expect(findMistakes(text).issues.map((i) => i.fix)).toContain(fix));
  it.each([
    "I know what you want.", "Is this what you are looking for?", "What you did is wrong.", "I am strong.", "I have a question.", "I have no idea.",
    "I want soup.", "I have a home.", "I am at home.", "Everybody is scared.", "I can explain it to you.", "I tell you the truth.",
    "Tell me why he is afraid.", "I will go home.", "I need more.", "How much is it?",
  ])("leaves alone: %s", (text) => expect(findMistakes(text).issues).toEqual([]));
});
