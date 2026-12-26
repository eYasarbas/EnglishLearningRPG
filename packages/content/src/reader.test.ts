import { describe, expect, it } from "vitest";
import { applyEvents, askedWord, findMistakes, initialState, isUnfinished, openTopics, readLocally, resolve } from "@rpg/engine";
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
      topics: openTopics(card, state),
      offer: card.interaction === "negotiation" ? state.scene?.vars.offer ?? card.rules.limits[0]! : null,
      phrases: world.phrases,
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

// The sentences below come from play tests in which an earlier reader failed.

describe("The Stranger", () => {
  it.each([
    "Yes.", "Yes, I need work.", "Of course", "yeah", "OK, let's go", "I can do it", "I will come with you",
    "Sorry, I was only scared. I want to work.", "I am going to work with you", "I have no choice, I will come.",
    "yes i looking for work", "I am looking for a job", "Sounds good, lead the way", "Why not?", "Take me with you", "okey",
    "I would love to.", "Absolutely!", "I must work", "Give me a job", "I am searching for a job", "Can I come with you?",
    "Yes, I do not have work", "yes, but I can't carry heavy things", "No problem, I can work.", "No, I'm not lost. I need work.",
    "No, wait! I will come.", "No, but I can help you", "I WİLL COME", "Yes. I don't know where I am.", "Do you have a job for me?", "No worries, I come", "I need money so yes",
    "Yes, but my English is not so good", "Yes, but my back is not so good", "I am agree with you",
  ])("accepts: %s", (text) => expect(stranger(text).ended).toBe("interested"));

  it.each([
    "No.", "No, thank you.", "I'm not looking for work.", "I am not looking for work.", "I do not want to work for you.",
    "I'm sorry, but I can't trust you.", "I am sorry, I can not work today", "I don't want to come.", "Goodbye.", "Leave me alone.",
    "Thanks, but no", "Not today", "No, I am not.", "I already have a job", "I refuse",
  ])("refuses: %s", (text) => expect(stranger(text).ended).toBe("refused"));

  it.each([
    "Hello", "I am hungry.", "My name is Ali.", "I'm not sure.", "I have no money and no home", "Tell me more about the work.",
    "I don't understand.", "How much will you pay me for one day?", "Can I ask one question?", "I want 100 coins",
    "I'm hurt. Where am I?", "Are you going to kill me?", "I will not hurt you.", "evet iş arıyorum", "Çok ağır", "zz", "asdf",
    "you are ugly old man lol", "I am not a fool", "Where am I?", "Who are you?", "What happens if I say no?",
    "No, where am I?", "No, I don't understand.", "I don't trust you but I need money.", "Yes and no", "Yes, but not today", "I'm fine",
    "I am in pain", "I am in trouble", "I agree with you, it's cold", "That's all right, I'll walk", "I can cut wood", "I can fight for you",
    "I want to cut my hair", "I will hit the road", "Shut up", "I don't trust you",
    "I was sleeping and now I am here", "Okay but no", "I want to work but not with you", "I want to come but I must go home", "Thank you",
    "Do not go away", "Please don't leave me", "See you there", "I like your beard",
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
    const { replies } = stranger("I like horses", "The sky is grey", "I like horses", "The sky is grey", "I like horses");
    expect(replies.map((r) => r.ended)).toEqual([null, null, null, null, "refused"]);
    expect(replies[3]!.fallback.beats.at(-1)!.text).toMatch(/Say yes, or say no/);
  });

  it("never leaves because of questions", () => {
    const { replies } = stranger("Who am I?", "How can I go home?", "When will I start?", "Is it hard?", "Do you like horses?", "Do you like rain?", "Do you like me?");
    expect(replies.every((r) => r.ended === null)).toBe(true);
  });

  it("drops his question when the answer already holds a yes", () => {
    expect(stranger("Good morning sir. My name is Emre. I am looking for work.").said).toMatch(/yourself\. Good\. You don't/);
    expect(stranger("Good morning sir. My name is Emre.").said).toMatch(/yourself\. Now, the work/);
  });
});

describe("The Deal", () => {
  it.each([
    ["Yes.", 3], ["It's a deal.", 3], ["OK, 3 coins.", 3], ["Let's shake hands", 3],
    ["I want four coins for six sacks because they are heavy.", 4], ["No, it is not enough. I want 4 coins, the sacks are heavy.", 4],
    ["I want 4 coins because I am hungry", 4], ["Can you pay four coins? The sacks are heavy.", 4], ["3 coins is good", 3], ["I will work for 3 coins", 3], ["I'm hungry, so 3 coins is ok", 3], ["3 coins sounds good", 3], ["It's okay for me", 3], ["I take the job", 3], ["Yes. Thank you very much.", 3],
    ["Yes, I'll carry them. When do we start?", 3], ["Yes, I can carry six sacks", 3], ["That is not a bad price", 3], ["All right, I'll take it.", 3],
    ["That is a good price", 3], ["It's fair.", 3], ["No problem, I'll carry them", 3], ["I don't like it but ok", 3],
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
    ["six coins or nothing", 3], ["No", 3], ["I am sick", 4],
    ["You said 3 coins but it is not enough", 4], ["You said 3 coins but it is not", 3], ["Can you give me one coin now?", 3],
    ["I want two coins now", 3], ["Can you give me two coins now and two coins later?", 3], ["One coin per sack because they are heavy", 4],
    ["Six sacks six coins, one coin for one sack.", 4], ["I'll come back in two hours", 3], ["Yes, but only two sacks", 3],
    ["I can't carry them alone", 4], ["I will not work without food", 3], ["I don't want to carry that sack", 3], ["I have ten coins.", 3],
    ["Can I have four coins?", 3], ["I want twenty five coins", 3], ["I want 5 coins because it is hard", 4], ["I'll take 2 coins", 3],
    ["OK but what is in the sacks?", 3], ["Yes. Can you repeat that slowly, please?", 3], ["Another trader pays me more", 4],
    ["I will not carry them for less than 5 coins", 3], ["I can't.", 3], ["3 coins?", 3], ["Yes, but pay me first", 3],
    ["It is a lot of work for 3 coins", 4], ["I won't do it unless you pay 5", 3], ["3 is low", 4], ["3 coins is low", 4], ["3 coins is few", 4], ["Ok, what is in the sacks?", 3], ["Fine. Why did that sack move?", 3], ["Yes, I saw that sack move", 3],
    ["Yes it is heavy", 4], ["Okay, I will think", 3], ["Ok maybe", 3], ["You have a child in the sack!", 4], ["I don't trust you", 3], ["You pay 3 coins but I need more", 3], ["nobody works for 3 coins", 4], ["for 3 coins I will not do it", 3],
    ["I accept 3 coins but I don't carry the moving sack", 3], ["3 coins maybe", 3], ["I am strong, I can work fast", 4], ["my english is not good", 3],
    ["I have a child, 3 coins isn't enough", 4], ["You are lying", 4], ["Three coins? No way!", 3], ["Hello", 3], ["asdf", 3], ["Can I open them?", 3], ["3 coins aren't...", 3],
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
    expect(texts[2]).toMatch(/You hit your head/);
    expect(texts[3]).toMatch(/shaking/);
    expect(offer).toBe(4);
    expect(deal("Tell me the truth or I go to the guards").said).toMatch(/4 coins, and no more questions/);
  });

  it("never charges for questions", () => {
    const { ended, offer } = deal("How long is the way?", "How many sacks?", "Is it far?", "How much?", "Is it far?", "Why?");
    expect([ended, offer]).toEqual([null, 3]);
  });

  it("pays the highest price only for three different reasons", () => {
    expect(deal("I want 6 coins because the sacks are heavy")).toMatchObject({ ended: null, offer: 4 });
    const six = ["I want 6 coins because the sacks are heavy", "I want 6 coins because I am hungry"];
    expect(deal(...six)).toMatchObject({ ended: null, offer: 5 });
    expect(deal(...six, "I want 6 coins because it is far").state.vars.agreed_pay).toBe(6);
  });

  it("warns before he leaves, and warns again after a better price", () => {
    const { replies } = deal("I want 9 coins", "I want 9 coins", "I want 9 coins", "I want 9 coins because it is heavy", "I want 9 coins", "I want 9 coins");
    expect(replies.map((r) => r.ended)).toEqual([null, null, null, null, null, "npc_left"]);
    for (const i of [2, 4]) expect(replies[i]!.fallback.beats.at(-1)!.text).toMatch(/Last time/);
  });

  it("understands what a second no is about", () => {
    for (const price of ["No", "No to 3 coins", "To 3 coins", "No to 3 coins, yes to the work", "No to the coins", "No, I want the work", "No, but I want to work", "no, more"]) {
      expect(deal("No", price).ended, price).toBeNull();
    }
    for (const work of ["No to the work", "no to work", "To the work", "The work", "Both", "I don't want the work"]) {
      expect(deal("No", work).ended, work).toBe("walked_away");
    }
  });

  it("answers the good lines", () => {
    expect(deal("I saw a hand!").said).toMatch(/hit your head/);
    expect(deal("I will tell to soldiers").said).toMatch(/guards don't like/);
    expect(deal("Make it 5 and I will not tell anyone about the moving sack").said).toMatch(/Quiet! 4 coins/);
    expect(deal("it is far").said).toMatch(/grandmother/);
    expect(deal("I'll take 2 coins").said).toMatch(/less than I said/);
    expect(deal("You know the sack moves").state.flags.asked_about_sack).toBe(true);
  });

  it("never shows an unfilled price", () => {
    for (const line of ["Yes. Where is the money? Tell me the truth.", "OK, deal. What is in the sacks?"]) {
      const { replies } = deal("What is in the sacks?", line);
      expect(JSON.stringify(replies)).not.toContain("{offer}");
    }
  });
});

describe("the last answers", () => {
  it.each([
    ["No, nothing. I'm just tired.", "covered"], ["No", "covered"], ["Everything is fine", "covered"], ["I heard nothing", "covered"],
    ["Why does grain need water?", "confronted"], ["Who is in the sack?", "confronted"], ["I read the list.", "confronted"],
    ["You are hiding something", "confronted"], ["I can't read", "covered"], ["Everything is not fine", "confronted"],
    ["No, everything is not okay. There is someone in the sack.", "confronted"], ["I will call the guards", "confronted"], ["Let him go!", "confronted"],
    ["No, I can help you with the sacks", "covered"], ["I need water", null], ["I like the weather", null], ["Why?", null], ["I think you hide something", "confronted"], ["Everything's perfect", "covered"],
    ["Everything is fine. But silence costs money.", "bought"], ["Yes, there is a problem", "confronted"], ["There is something wrong", "confronted"],
    ["Of course not", "covered"], ["Yes, I'm fine", "covered"], ["My English is not good", null], ["Please open the sack", "confronted"], ["What is wrong?", null], ["can i drink water", null], ["Fine", "covered"],
  ])("Is Something Wrong: %s", (text, ended) => expect(play("ch1.is_something_wrong", text).ended).toBe(ended));

  it.each([
    ["No, I didn't see it.", "covered"], ["What paper?", null], ["Which paper?", null], ["Yes, here is your paper.", "gave"], ["I have it. Take it.", "gave"],
    ["Yes, I have it", null], ["I found a letter", null], ["I have it", null],
    ["Why is there a hole in the sack?", "confronted"], ["Is something alive in there?", "confronted"], ["I like the weather", null], ["Yes", null], ["Is it important?", null],
    ["I will not give it to you", "kept"], ["Yes, I saw it but wind took it", "covered"], ["Maybe. What will you give me?", null],
    ["Give me 10 coins and I give you the letter", null], ["I have a question.", null], ["Is this your cart?", null], ["I didn't take it.", "covered"],
    ["I will not sell it.", "kept"], ["I don't want to give it", "kept"], ["Why should I give it to you?", null], ["Sorry, no", "covered"], ["I have your paper but I am not giving it", "kept"], ["What is this paper?", null], ["Take it easy", null],
    ["I don't know this paper", "covered"], ["Here is your paper", "gave"], ["Not here", "covered"], ["This is not my problem", null], ["Can you give me some food?", null],
    ["I didn't see anything here", "covered"], ["I can't read", null],
  ])("He Comes Back: %s", (text, ended) => expect(play("ch1.he_comes_back", text).ended).toBe(ended));
});

describe("the letter has a price", () => {
  const letter = (...texts: string[]) => play("ch1.he_comes_back", ...texts);
  it("changes hands only after a yes", () => {
    expect(letter("What will you pay for it?")).toMatchObject({ ended: null, said: expect.stringMatching(/Two coins/) });
    expect(letter("What will you pay for it?", "Yes")).toMatchObject({ ended: "sold", state: { money: 12 } });
    expect(letter("What will you pay for it?", "No, ten coins")).toMatchObject({ ended: null });
    expect(letter("What will you pay for it?", "No").ended).toBe("kept");
    const after = (text: string) => letter("What will you pay for it?", text).ended;
    for (const yes of ["All right, take it", "No problem, take the paper", "Two coins", "Ok, give me the coins", "Deal. Here is your letter."]) expect(after(yes), yes).toBe("sold");
    for (const open of ["Two coins is low", "Two coins?", "Ok, five coins", "Yes but three coins", "OK, but first tell me what it is", "Who else is here?"]) expect(after(open), open).toBeNull();
    expect(after("OK, I will keep it")).toBe("kept");
    expect(after("Yes, I will tell the guards")).toBe("confronted");
  });
});

it("says yes in a new way after a long talk", () => {
  expect(stranger("Where am I?", "Yes").said).toMatch(/You ask first/);
  expect(stranger("Where am I?", "Who are you?", "Yes").said).toMatch(/Finally!/);
});

it("finds the word a player asks about", () => {
  for (const text of ["What does arms mean?", "what is the meaning of arms", "What's arms mean?", "what mean arms?", "What does arms mean in Turkish?"]) expect(askedWord(text), text).toBe("arms");
  for (const text of ["What do you mean?", "What is in the sack?", "Mean man!"]) expect(askedWord(text), text).toBeNull();
});

it("reads a long repeated answer quickly", () => {
  const start = Date.now();
  deal("is a ".repeat(60));
  deal(`3 coins ${"me ".repeat(80)}x`);
  deal(`3 coins, ${"1".repeat(200)} x`);
  play("ch1.he_comes_back", "What will you pay?", `${"yes ".repeat(70)}x`);
  expect(Date.now() - start).toBeLessThan(500);
});

describe("Turkish and unfinished answers", () => {
  it.each([
    ["Daha fazla para istiyorum", "I want more money."], ["Ben iş istemiyorum", "I don't want the work."], ["is ariyorum", "Yes, I'm looking for work."],
    ["ben iş arıyorum", "Yes, I'm looking for work."], ["Çuvalda ne var", "What is in the sack?"], ["tamam", "Yes."],
    ["merhaba ben türküm ingilizcem az", "My English is not good."], ["çok uzak", "It is very far."], ["kabul ediyorum", "Yes, I accept."], ["hayır görmedim", "No, I didn't see it."], ["nerdeyim", "Where am I?"],
  ])("%s gets a hint: %s", (text, english) => {
    const result = deal(text);
    expect(result.said).toMatch(/English/);
    expect(result.replies[0]!.fallback.hintStarters).toEqual([english]);
  });

  it("takes a Turkish name in an English sentence for English", () => {
    expect(stranger("My name is Çağlar. Yes!").ended).toBe("interested");
  });

  it("notices a hint that was sent without its end", () => {
    const hints = ["Yes, I'm looking for...", "Is there...?", "Yes, I'll come."];
    for (const text of ["Yes, I'm looking for", "Is there", "3 coins aren't enough, because", "I am..."]) expect(isUnfinished(text, hints), text).toBe(true);
    for (const text of ["Yes, I'll come.", "What are you looking at?", "Is there?", "Is this what you are looking for?", "Yes, I want", "No"]) expect(isUnfinished(text, hints), text).toBe(false);
  });
});

describe("corrections without a model", () => {
  it.each([
    ["yes i looking for work", ["i looking", "I'm looking"]], ["Nothing. I just looking.", ["I just looking", "I'm just looking"]],
    ["How much you pay?", ["How much you pay", "How much do you pay"]], ["I am agree", ["I am agree", "I agree"]],
    ["I have 25 years old", ["I have 25 years old", "I'm 25 years old"]], ["I didn't wanted this", ["didn't wanted", "didn't want"]],
    ["because I hungry", ["I hungry", "I'm hungry"]], ["He have a gun?", ["He have", "He has"]], ["Where I am?", ["Where I am", "Where am I"]],
    ["I want five coin.", ["five coin", "five coins"]], ["I can to carry them", ["can to carry", "can carry"]],
    ["I no understand", ["I no understand", "I don't understand"]], ["What I doing here?", ["What I doing", "What am I doing"]],
    ["Why I doing this?", ["Why I doing", "Why am I doing"]], ["Do he have a gun?", ["Do he have", "Does he have"]],
    ["I don't remember nothing", ["don't remember nothing", "don't remember anything"]], ["because sacks is heavy", ["sacks is", "sacks are"]],
    ["Are there a man inside?", ["Are there a", "Is there a"]], ["How much heavy", ["How much heavy", "How heavy"]], ["I dont know", ["dont", "don't"]],
    ["i am look for work", ["i am look", "I'm looking"]], ["I am looking for a work", ["a work", "a job"]], ["How far it is?", ["How far it is", "How far is it"]], ["He is bad man", ["He is bad man", "He is a bad man"]], ["becouse I am tired", ["becouse", "Because"]],
    ["i want go home", ["i want go", "I want to go"]], ["i am not understand", ["i am not understand", "I don't understand"]],
    ["Sack is move", ["Sack is move", "Sack is moving"]], ["I not remember", ["I not remember", "I don't remember"]],
    ["The sacks very heavy", ["The sacks very heavy", "The sacks are very heavy"]],
    ["Why you didnt help me?", ["Why you didnt help", "Why didn't you help"]], ["Where we can go?", ["Where we can go", "Where can we go"]],
    ["Where the church is?", ["Where the church is", "Where is the church"]], ["Why people afraid?", ["Why people afraid", "Why are people afraid"]],
    ["There is six sacks", ["There is six sacks", "There are six sacks"]], ["There is child", ["There is child", "There is a child"]],
    ["Did you saw it?", ["Did you saw", "Did you see"]], ["I don't saw it", ["I don't saw", "I didn't see"]], ["Are you know him?", ["Are you know", "Do you know"]],
    ["I have hungry", ["I have hungry", "I'm hungry"]], ["I'm looking a job", ["I'm looking a job", "I'm looking for a job"]], ["Its heavy", ["Its", "It's"]],
    ["My name Ali", ["My name Ali", "My name is Ali"]], ["He sell salt", ["He sell", "He sells"]], ["Why you stop singing?", ["Why you stop singing", "Why did you stop singing"]],
    ["Why he don't sleep?", ["Why he don't sleep", "Why doesn't he sleep"]], ["You sing very beautiful", ["sing very beautiful", "sing very beautifully"]],
  ])("%s", (text, [quote, fix]) => {
    const { corrected, issues } = findMistakes(text);
    expect(corrected).toBeNull();
    expect(issues[0]).toMatchObject({ quote, fix });
  });

  it.each([
    "What am I doing here?", "Am I seeing things?", "I evening work", "I'm just looking.", "I like working.", "I bring food.",
    "I need nothing.", "Did he want money?", "Does she have a name?", "I don't know how much you pay.", "I know where I am.",
    "I lost my money.", "I want five coins.", "One coin more, please.", "Am I hungry? Yes.", "I didn't want this.", "He has a gun.",
    "Let him go.", "I was coming home.", "Should I be sorry?", "I have two sacks.", "I am working hard.", "I'm like a brother to you.",
    "This is a three coin job.", "I have a 5 years old son", "One of the sacks is moving.", "What is in the sacks is my business.",
    "I want him to stay and he wants money", "When I am tired, I sleep.", "There are a lot of sacks.", "I want to help.",
    "Can you tell me what I'm doing here?", "That is why I am asking", "Do you know who I am working for?", "How many heavy sacks?", "He come yesterday",
    "I know how far it is.", "You have a good horse.", "You have a horse, right?", "He is a bad man.", "It is a work of art.", "I am going.", "This is poor man's bread.", "I need help.", "I'm not like you.",
    "What I can do is help.", "I know where the church is.", "I know why you didn't help.", "Tell me what I can do.", "What you say is right.", "Priest, help us!",
    "I can help him carry it.", "When you see him, run.", "Its leg is broken.", "I have cold hands.", "I don't want it.", "Make him go.", "Who do you want?",
    "Are you like him?", "I have hungry children at home.", "I have tired arms.", "I have cold fingers.",
    "Is your work bad?", "When you hear the bell, will you come?", "There is horse meat in the soup.", "There is letter paper on the table.",
    "They put him there.", "He put it in the sack.", "I want to help you.", "I want help.",
    "I need work.", "I need sleep.", "I want to know what you are doing.", "Tell me where you are going.",
    "Tell me where you are from.", "I saw him yesterday.", "I will come when you go.", "He is not cold.",
    "You not only sell sacks.", "I know they are going.", "If they want to come, OK.", "One of the sacks is moving.",
    "One sack's hole is big.", "What is good here?", "Is he a bad man?", "Why did he put him there?",
    "How do we go to Rouen?", "When we go to the church, be quiet.", "Where we go is a secret.", "I see him every day, yesterday too.",
    "Did you see him yesterday?", "Did I see you yesterday?", "You look cold.", "It looks bad.",
    "I made it heavy.", "Is it cold?", "Make it big.", "I think it bad manners.",
    "He will leave tomorrow.", "They need help.", "I need work with sacks.", "Was it cold?",
    "Who is he? Bad man?", "Do you want talk or silence?", "What happened to you?", "I want that, you know.",
    "Do you like me?",
    "It scared me.", "I heard it and it scared me.", "One of you knows.", "The man beside you wants money.", "I hear that he left yesterday.",
    "Can I see what you bought yesterday?", "When we go, will you come?", "Are you like my mother?", "Are you like the merchant?", "Is he live music?",
    "Does the sack need water?", "Did Colette know him?", "I have mother's letter", "Does everybody know him?", "I let Rolf sleep here.", "I saw everybody go home.", "Perrin look at me!", "Rolf help him!", "When we go will you come?",
  ])("leaves alone: %s", (text) => expect(findMistakes(text).issues).toEqual([]));
  it.each([
    ["I go to church yesterday", "I went to church yesterday"],
    ["We going now", "We are going"],
    ["They is afraid", "They are"],
    ["He bad man", "He is a bad man"],
    ["It heavy", "It is heavy"],
    ["Is heavy.", "It is heavy"],
    ["Is he live?", "Is he alive"],
    ["What is happened?", "What happened"],
    ["Where we go?", "Where do we go"],
    ["What means this?", "What does this mean"],
    ["How much costs it?", "How much does it cost"],
    ["Do you can help me?", "Can you"],
    ["I want to working", "want to work"],
    ["I will going", "I will go"],
    ["I wants money", "I want"],
    ["She doesn't sells", "doesn't sell"],
    ["I want pray", "want to pray"],
    ["I want that you help me", "I want you to help"],
    ["I have 20 years", "I'm 20 years old"],
    ["I am not thief", "I am not a thief"],
    ["one coins", "One coin"],
    ["Many sack", "Many sacks"],
    ["six heavy sack", "Six heavy sacks"],
    ["I search a job", "look for a job"],
    ["I listen music", "listen to music"],
    ["Thanks you", "Thank you"],
    ["I'am here", "I'm"],
    ["Is he bad man?", "Is he a bad man"],
    ["I didnt saw it", "didn't see"], ["Everybody know him", "Everybody knows"], ["We was afraid", "We were"], ["I have wife", "have a wife"],
    ["Yesterday I go to church", "Yesterday I went"], ["The last sack need water", "The last sack needs"], ["We must to run", "must run"],
  ])("corrects: %s", (text, fix) => expect(findMistakes(text).issues[0]?.fix).toBe(fix));
});

// The game offers hints without an end. However the player finishes one, the scene must not end against the words.
describe("finishing the game's own hints", () => {
  const wrong = (...texts: string[]) => play("ch1.is_something_wrong", ...texts);
  const back = (...texts: string[]) => play("ch1.he_comes_back", ...texts);

  it.each([
    "Yes, I'm looking for my home", "Yes, I'm lost. Where am I?", "Yes, I want to go home", "Yes, I'm looking for my family",
    "Yes, I'm looking for a doctor", "Yes, I need help", "Yes, I have a question", "Ok, is it dangerous?",
    "If I take the job, how much?", "I take it back", "I was looking for work but now I want to go home",
    "Yes, I want to know more", "Yes, I don't know where I am", "Yes, please help me", "No, I don't have a job",
  ])("is no yes to the work: %s", (text) => expect(stranger(text).ended).toBeNull());

  it("explains the danger of English when asked about it", () => {
    for (const text of ["Why is it dangerous?", "Is it dangerous?", "Why is it dangerous to speak English?"]) expect(stranger(text).said, text).toContain("lost the war");
  });

  it.each(["I can't carry them, they are too heavy", "I can't carry the sacks", "I can't, it's too heavy", "sorry sir I can't carry them"])("asks for more, and does not leave: %s", (text) =>
    expect(deal(text)).toMatchObject({ ended: null, offer: 4 }));
  it.each(["Ok, I have a question", "Ok, one question", "Okay, I have one condition", "Ok, I'm listening", "OK, but no tricks", "Ok let me see"])("is no deal yet: %s", (text) =>
    expect(deal(text).ended).toBeNull());
  it.each(["3 coins? Yes.", "Very good", "I like it, 3 coins", "My answer is yes", "Ok, no problem"])("is a deal: %s", (text) =>
    expect(deal(text).ended).toBe("agreed"));

  it("laughs only at a price far above the limit", () => {
    const texts = ["I am poor, 8 coins", "I am tired, 7 coins", "The way is long, 7 coins"];
    expect(deal(...texts, "One more, because I am strong").said).toContain("still 6 coins");
    expect(deal(...texts, "20 coins, because I am strong").said).toContain("donkey");
  });

  it.each([
    "No, nothing. I'm reading the list", "No, the list is fine", "I don't think anything is wrong", "Here is your list",
    "Yes, let's go", "Yes, I can carry them", "I'm not afraid", "No, I don't have a problem", "I don't understand the list",
    "I won't open the sack", "No, nothing. I'm afraid of rats", "No, nothing. I'm thinking about the money",
  ])("hides it: %s", (text) => expect(wrong(text).ended).toBe("covered"));
  it.each(["Yes, I don't understand", "Is there a problem?", "The road is strange"])("does not end on: %s", (text) => expect(wrong(text).ended).toBeNull());
  it.each(["Yes", "Yes, there is.", "The list is strange", "There is a problem with the list", "No, but why does a sack need water?", "No. Who is in the sack?", "What was that?", "No. The list is strange", "No, I can read", "I don't understand the list. Why does grain need water?"])(
    "says it openly: %s", (text) => expect(wrong(text).ended).toBe("confronted"));

  it.each(["No, I want more", "No, I want 5", "No, 3", "No, give me more", "Two? No", "It's not enough", "Two is not enough", "Too little", "Thanks", "I need the money", "No, I want a better price", "No, I want food", "No, that's a bad price"])(
    "goes on bargaining for the letter: %s", (text) => {
      expect(back("How much?", text).ended).toBeNull();
      expect(back("How much?", text, "Yes").ended).toBe("sold");
    });
  it.each(["ok take", "take", "I'll take the two coins", "I accept your offer", "Two coins is good, I need the money", "Two is enough", "ok 2", "Of course", "OK, here you go", "Two coins? Ok", "I'll sell it to you"])(
    "sells the letter: %s", (text) => expect(back("How much?", text).ended).toBe("sold"));
  it("lets the player keep the letter after his last word", () => {
    expect(back("How much?", "No, I want five", "No, I want four", "No, I want three").ended).toBe("kept");
    expect(back("How much?", "No").ended).toBe("kept");
  });
  it("hears if the player can read", () => {
    expect(back("Why do you want it?", "No, I can't")).toMatchObject({ ended: null, said: expect.stringContaining("don't read") as string });
    expect(back("Why do you want it?", "Yes, I can").ended).toBe("confronted");
    // "I can" answers his last question, not an older one.
    expect(back("Why do you want it?", "How much?", "Yes, I can").ended).toBeNull();
    expect(back("I don't think it is yours").ended).toBeNull();
  });

  it("reads a long, senseless answer quickly", () => {
    const start = performance.now();
    for (const word of ["thank", "thanks", "yes", "no", "take", "coins", "two", "i", "not", "please", "good", "the"]) {
      for (const go of [stranger, deal, wrong, (t: string) => back("How much?", t)]) go(`${`${word} `.repeat(300 / (word.length + 1))}x`);
    }
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
