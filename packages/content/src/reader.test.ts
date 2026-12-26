import { describe, expect, it } from "vitest";
import { applyEvents, findMistake, initialState, readLocally, resolve } from "@rpg/engine";
import type { GameState, Resolution } from "@rpg/engine";
import { aNewLife as world } from "./aNewLife";

/** Types sentences into a scene without a model and returns what came back. */
function play(cardId: string, ...texts: string[]) {
  const card = world.cards.find((c) => c.id === cardId)!;
  let state: GameState = applyEvents(initialState(world), [
    { type: "scene_started", cardId }, { type: "item_added", itemId: "letter", count: 1 },
  ]);
  const replies: Resolution[] = [];
  for (const text of texts) {
    const scene = {
      topics: "topics" in card ? card.topics : [],
      offer: card.interaction === "negotiation" ? state.scene?.vars.offer ?? card.rules.limits[0]! : null,
    };
    const result = resolve(world, state, card, { kind: "say", reading: readLocally(text, scene) });
    replies.push(result);
    state = applyEvents(state, result.events);
  }
  const last = replies.at(-1)!;
  return { state, replies, ended: last.ended, said: last.fallback.beats.map((b) => b.text).join(" "), offer: state.scene?.vars.offer ?? 3 };
}
const stranger = (...texts: string[]) => play("ch1.the_stranger", ...texts);
const deal = (...texts: string[]) => play("ch1.the_deal", ...texts);

// The sentences below come from play tests in which the first reader failed.

describe("The Stranger", () => {
  it.each([
    "Yes.", "Yes, I need work.", "Of course", "yeah", "OK, let's go", "I can do it", "I will come with you",
    "Sorry, I was only scared. I want to work.", "I am going to work with you", "I have no choice, I will come.",
    "yes i looking for work", "I am looking for a job",
  ])("accepts: %s", (text) => expect(stranger(text).ended).toBe("interested"));

  it.each([
    "No.", "No, thank you.", "I'm not looking for work.", "I am not looking for work.", "I do not want to work for you.",
    "I'm sorry, but I can't trust you.", "I am sorry, I can not work today", "I don't want to come.", "Goodbye.", "Leave me alone.",
  ])("refuses: %s", (text) => expect(stranger(text).ended).toBe("refused"));

  it.each([
    "Hello", "I am hungry.", "My name is Ali.", "I'm not sure.", "I have no money and no home", "Tell me more about the work.",
    "I don't understand.", "How much will you pay me for one day?", "Can I ask one question?", "I want 100 coins",
    "I'm hurt. Where am I?", "Are you going to kill me?", "I will not hurt you.", "evet iş arıyorum", "Çok ağır", "zz", "asdf",
    "you are ugly old man lol", "I am not a fool", "Where am I?", "Who are you?", "What happens if I say no?", "Yes, I'm looking for...",
    "I was sleeping and now I am here", "I like your beard",
  ])("goes on after: %s", (text) => {
    const { ended, state } = stranger(text);
    expect(ended).toBeNull();
    expect(state.relationships.merchant_01!.fear).toBe(0);
  });

  it("answers what was asked", () => {
    expect(stranger("Where am I?").said).toMatch(/Normandy/);
    expect(stranger("Who are you?").said).toMatch(/man with a cart/);
    expect(stranger("Why is English dangerous?").said).toMatch(/lost the war/);
    expect(stranger("I'm hungry, do you have some bread?").said).toMatch(/you eat/);
    expect(stranger("Yes, I'm looking for work. Where am I?")).toMatchObject({ ended: "interested", said: expect.stringMatching(/Normandy.*waste time/) });
    expect(stranger("Çok ağır").said).toMatch(/English/);
  });

  it("warns once and then leaves when the answers lead nowhere", () => {
    const { replies } = stranger("I like horses", "The sky is grey", "I like horses", "The sky is grey");
    expect(replies.map((r) => r.ended)).toEqual([null, null, null, "refused"]);
    expect(replies[2]!.fallback.beats.at(-1)!.text).toMatch(/Last time/);
  });
});

describe("The Deal", () => {
  it.each([
    ["Yes.", 3], ["It's a deal.", 3], ["OK, 3 coins.", 3], ["Let's shake hands", 3],
    ["I want five coins for six sacks because they are heavy.", 5],
    ["No, it is not enough. I want 5 coins, the sacks are heavy.", 5],
    ["I want 4 coins because I am hungry", 4], ["Can you pay five coins? The sacks are heavy.", 5],
    ["Give me one more coin because it's hard.", 4],
  ])("closes: %s", (text, pay) => {
    const { ended, state } = deal(text);
    expect([ended, state.vars.agreed_pay]).toEqual(["agreed", pay]);
  });

  it.each([
    ["No, I won't do it for three coins.", 3], ["I don't want three coins.", 3], ["No, that is not enough.", 4], ["No, the sacks are heavy.", 4],
    ["No, 3 coins is too low", 4], ["I can't accept 3 coins", 3], ["3 coins isn't fair, it is a long way.", 4], ["I want one more coin.", 3],
    ["I don't agree.", 3], ["It's not a deal.", 3], ["Yes, but I want more money.", 3], ["Is one of them alive?", 3],
    ["One of the sacks moved. What is inside?", 3], ["What is in that one?", 3], ["Can you pay two more?", 3], ["When do we leave?", 3],
    ["What happens if I say no?", 3], ["I no understand what you say", 3], ["Çok ağır", 3], ["anlamadım", 3], ["ne kadar vereceksin", 3],
    ["Where will I eat the hot meal?", 3], ["How far is the warehouse?", 3], ["How many sacks?", 3], ["I want more money because work is hard", 4],
    ["six coins or nothing", 3], ["No", 3], ["I am sick", 4], ["Hello", 3], ["asdf", 3], ["Can I open them?", 3], ["3 coins aren't...", 3],
    ["I want 100 coins", 3], ["Is it 3 coins?", 3], ["I need more coins", 3],
  ])("stays open: %s (offer %i)", (text, offer) => {
    const result = deal(text);
    expect([result.ended, result.offer]).toEqual([null, offer]);
  });

  it.each(["I'm not looking for work", "I can't work, my leg hurts", "I don't want this job.", "No, thank you.", "Goodbye"])(
    "walks away: %s", (text) => expect(deal(text).ended).toBe("walked_away"));

  it("reacts to curiosity in different ways, and curiosity can pay", () => {
    const { replies, offer } = deal("What is in the sacks?", "Why did the sack move?", "I heard a noise. Is somebody in there?", "Can I look inside?");
    const texts = replies.map((r) => r.fallback.beats.map((b) => b.text).join(" "));
    expect(texts[0]).toMatch(/Grain/);
    expect(texts[1]).toMatch(/Rats/);
    expect(texts[2]).toMatch(/you saw nothing/);
    expect(texts[3]).toMatch(/shaking/);
    expect(offer).toBe(4);
    expect(deal("Tell me the truth or I go to the guards").said).toMatch(/4 coins, and no more questions/);
  });

  it("never charges for questions", () => {
    const { ended, offer } = deal("How long is the way?", "How many sacks?", "Is it far?", "How much?", "Is it far?", "Why?");
    expect([ended, offer]).toEqual([null, 3]);
  });

  it("pays the highest price only for two different reasons", () => {
    expect(deal("I want 6 coins because the sacks are heavy")).toMatchObject({ ended: null, offer: 4 });
    expect(deal("I want 6 coins because the sacks are heavy", "I want 6 coins because I am hungry").state.vars.agreed_pay).toBe(6);
  });

  it("warns before he leaves, and never leaves after a new reason", () => {
    const { replies } = deal("I want 9 coins", "I want 9 coins", "I want 9 coins", "I want 9 coins because it is heavy", "I want 9 coins");
    expect(replies.map((r) => r.ended)).toEqual([null, null, null, null, "npc_left"]);
    expect(replies[2]!.fallback.beats.at(-1)!.text).toMatch(/Last time/);
  });

  it("says no twice before a bare no ends the talk", () => {
    expect(deal("No", "No").ended).toBe("walked_away");
  });
});

describe("the last answers", () => {
  it.each([
    ["No, nothing. I'm just tired.", "covered"], ["No", "covered"], ["Everything is fine", "covered"], ["I heard nothing", "covered"],
    ["Why does grain need water?", "confronted"], ["Who is in the sack?", "confronted"], ["I read the list.", "confronted"],
    ["You are hiding something", "confronted"], ["I like the weather", "covered"],
  ])("Is Something Wrong: %s", (text, ended) => expect(play("ch1.is_something_wrong", text).ended).toBe(ended));

  it.each([
    ["No, I didn't see it.", "covered"], ["What paper?", "covered"], ["Yes, here is your paper.", "gave"], ["I have it. Take it.", "gave"],
    ["Why is there a hole in the sack?", "confronted"], ["Is something alive in there?", "confronted"], ["I like the weather", "covered"],
  ])("He Comes Back: %s", (text, ended) => expect(play("ch1.he_comes_back", text).ended).toBe(ended));
});

describe("corrections without a model", () => {
  it.each([
    ["yes i looking for work", "Yes, I'm looking for work."], ["Nothing. I just looking.", "Nothing. I'm just looking."],
    ["i am want five coin", "I want five coin."], ["How much you pay?", "How much do you pay?"], ["I am agree", "I agree."],
    ["I have 25 years old", "I'm 25 years old."], ["I didn't wanted this", "I didn't want this."],
    ["because I hungry", "Because I'm hungry."], ["He have a gun?", "He has a gun?"], ["Where I am?", "Where am I?"],
    ["I want five coin.", "I want five coins."], ["I can to carry them", "I can carry them."], ["I no understand", "I don't understand."],
  ])("%s", (text, corrected) => expect(findMistake(text).corrected).toBe(corrected));

  it.each([
    "What am I doing here?", "Am I seeing things?", "I evening work", "I'm just looking.", "I like working.", "I bring food.",
    "I need nothing.", "Did he want money?", "Does she have a name?", "I don't know how much you pay.", "I know where I am.",
    "I lost my money.", "I want five coins.", "One coin more, please.", "Am I hungry? Yes.", "I didn't want this.", "He has a gun.",
    "Let him go.", "I was coming home.", "Should I be sorry?", "I have two sacks.", "I am working hard.",
  ])("leaves alone: %s", (text) => expect(findMistake(text).corrected).toBeNull());
});
