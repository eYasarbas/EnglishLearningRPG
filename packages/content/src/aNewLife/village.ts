import type { Beat, Expression } from "@rpg/contracts";
import type { Condition, ConversationCard, GameEvent, Misheard, Opening, PlanCard, Reply, Topic } from "@rpg/engine";
import { beats, flag, merchant, MERCHANT, reply, say, SAY_AGAIN, tell } from "./kit";

const WELL = "colette_01";
const PRIEST = "martin_01";
const INN = "jeanne_01";
const VISITING: GameEvent = { type: "flag_set", key: "visiting", value: true };
const VISIT_OVER: GameEvent = { type: "flag_set", key: "visiting", value: false };
export const NOT_VISITING: Condition = { flag: "visiting", is: false };
/** The player has seen enough of the village, or went straight to the market. */
export const VILLAGE_DONE: Condition = { anyOf: [{ done: "ch1.the_village_again" }, { flag: "ready" }] };
/** The player has the merchant's letter instead of his work. */
const HAS_LETTER: Condition = { flag: "refused_job" };

// ---------------------------------------------------------- choosing a place

const places = (again: boolean): PlanCard["places"] => [
  { id: "well", label: "The well", teaser: "A woman with two buckets is watching you.", when: [{ flag: "at_well", is: false }], events: [flag("at_well"), VISITING] },
  { id: "church", label: "The church", teaser: "The door is open. A candle is burning.", when: [{ flag: "at_church", is: false }], events: [flag("at_church"), VISITING] },
  { id: "inn", label: "The inn", teaser: "Warm light, and the smell of soup.", when: [{ flag: "at_inn", is: false }], events: [flag("at_inn"), VISITING] },
  { id: "market", label: again ? "Go on" : "Don't look around", teaser: "You don't want to be late.", events: [flag("ready")] },
];

const PLAN: Pick<PlanCard, "interaction" | "tension" | "priority" | "locationId" | "deflect" | "situation" | "outcomes"> = {
  interaction: "day_plan", tension: 2, priority: 10, locationId: "village_street", deflect: [],
  situation: "The player chooses where to go in the village.",
  outcomes: { well: [flag("looked_around")], church: [flag("looked_around")], inn: [flag("looked_around")], market: [flag("in_a_hurry")] },
};

export const theVillage: PlanCard = {
  ...PLAN,
  id: "ch1.the_village",
  title: "The Silent Village",
  cast: [MERCHANT],
  requires: [
    { anyOf: [{ flag: "met_merchant" }, { done: "ch1.the_dropped_paper" }] },
    { not: { done: "ch1.the_deal" } }, { not: { done: "ch1.he_comes_back" } }, NOT_VISITING,
  ],
  promptTr: "Çan çalmadan iki yere gidebilirsin. Nereye?",
  places: places(false),
  openings: [
    {
      when: [{ flag: "met_merchant" }],
      outcome:
        "The cart reaches the village. A woman is singing, sees the cart, and stops. All voices stop, and doors close. The merchant pretends not to notice. " +
        "He gives his horse water and tells the player to be at the market when the bell rings, and not to talk to people.",
      fallback: beats([
        tell("A woman is singing somewhere. Then she sees the cart, and she stops."),
        tell("One by one, all the voices stop. A door closes. Then another."),
        merchant("concerned", "Quiet people here. My horse is thirsty. Be at the market when the bell rings."),
        merchant("suspicious", "And don't talk to anyone."),
      ]),
    },
    {
      outcome: "The player walks into the village with the merchant's letter. A woman is singing, sees the stranger, and stops. All voices stop, and doors close.",
      fallback: beats([
        tell("You walk into the village with his letter in your pocket. A woman is singing somewhere."),
        tell("She sees you, and she stops. One by one, all the voices stop. A door closes. Then another."),
        tell("What are they afraid of? The bell hasn't rung yet. You have a little time."),
      ]),
    },
  ],
};

export const theVillageAgain: PlanCard = {
  ...PLAN,
  id: "ch1.the_village_again",
  title: "Before the Bell",
  cast: [],
  requires: [
    { anyOf: [{ done: "ch1.the_well" }, { done: "ch1.the_church" }, { done: "ch1.the_inn" }] },
    { not: { done: "ch1.the_deal" } }, { not: { done: "ch1.he_comes_back" } }, { flag: "ready", is: false }, NOT_VISITING,
  ],
  promptTr: "Çan çalmadan bir yere daha gidebilirsin.",
  places: places(true),
  openings: [{
    outcome: "The player is back in the street. People look away. The bell has not rung yet, so there is time for one more place.",
    fallback: beats([
      tell("You are back in the street. A man looks at you, and then very quickly at his shoes."),
      tell("The bell is still quiet. You have time for one more place."),
    ]),
  }],
};

// -------------------------------------------------------------- the people

const SILENCE = /^why (did|is) (everybody|everyone)$|\b(why|what)\b.*\b(quiet|silent|silence|stop(ped)?|afraid|scared|close|closed|closing|looking|look|staring|happened|happening|wrong|talk(ing)?|sing(ing)?)\b|\b(everyone|everybody|people|they|you) (is|are|was|were|all )?\s?(so |very )?(quiet|silent|afraid|scared|stopped)\b|\bwhat are (you|they|people) afraid of\b|\bclosed (the|their|all|your)\b|\b(are you|is everyone|are they) (afraid|scared)\b/;
const HIM = /\b(merchant|cart|sacks?|(that|the|this|old) man|who is he|(about|of|know|trust|for|like|with) him|is he|he is|his (name|work|cart|sacks)|the salt|sells?)\b/;
const BIRD = /^(?!.*\b(?:letter|paper)\b).*(?:\b(bird|wooden|toy|my pocket|half(?! (a |of (a |the )?)?(bread|coins?|soup|money)))\b|\b(look at|know|seen|what is) (this|it)\W*$|\blook at this\b)/;
const WHY_NOT = /\bwhy (did|do) not (you|they)\b|\bwhy you (did|do) not\b/;
const LETTER = /\b(letter|paper|air|hole|read)\b|\bwhat does it say\b/;
const THANKS = /^(ok |oh |yes |well )?(thanks|thank you)\b/;
const YES = /^(yes|yeah|yep|ok|sure|please|good|fine|all right|i (will )?(take|want|have) (it|one|that))\b(?!.*\bbut\b)|\bgive me (one|it)\b/;
const BYE = /^((ok|thanks|thank you|well|now)[., ]+)*i (am )?(go|going|leave|leaving)( now)?\W*$|\. i (go|leave) now\b|\b(good ?bye|bye|i (must|have to|need to|should|will|am going to) (go|leave)( now)?|see you|have a (good|nice) day)\b/;
/** She or he tells where Rouen is, because everybody here speaks of it. */
const rouen = (id: string, text: string): Topic => ({
  id: "rouen", hint: "The player asks where Rouen is, how far it is, or what it is.", pattern: /\b(where|how far|what|which way|way to)\b.*\brouen\b/,
  replies: [reply("Rouen is the big town, a day away on the road past the forest.", [beats([say(id, "neutral", text)])])],
});
const HELLO = /^(hello|hi|hey|good (morning|day|evening)|excuse me)\b|\bmy name\b|\bnice to meet\b|\bhow are you\b/;
const WHO = /\bwho are you\b|\byour (name|job|work)\b|\bwhat do you do\b|\bdo you (live|work) here\b|\bwhat are you doing\b/;
const WHERE = /\bwhere am i\b|\bwhat is this place\b|\bwhat (place|village|town|year) is\b|\bwhere is this\b|\bwhat is (this|the) (village|town|name)\b|\b(i am|i was) lost\b|\bwhere (are we|we are)\b|\bwhere is (home|england|turkey)\b/;

interface Person {
  id: string;
  /** For the narrator, such as "The priest". */
  is: string;
  hints: string[];
  again: string;
  unclear: [string, string];
  unfinished: string;
  notEnglish: string;
  pressed: [string, string];
  rude: string;
  rest: [string, string];
  /** Why there is no more time to talk. */
  timeUp: string;
}

/** What a villager does with every answer that is not about a topic. */
function villager(p: Person): Pick<ConversationCard, "misheard" | "pressed" | "reactions" | "patience" | "limit"> & { again: Topic } {
  const line = (expression: Expression, text: string) => beats([say(p.id, expression, text)], p.hints);
  const misheard: Misheard = {
    askBack: reply(`${p.is} did not understand the player and asks what they mean.`, [line("concerned", p.unclear[0]), line("neutral", p.unclear[1])]),
    unfinished: reply(`The player stopped in the middle of a sentence. ${p.is} waits for the rest.`, [beats([say(p.id, "neutral", p.unfinished)])]),
    notEnglish: reply(`The player spoke a language that ${p.is.toLowerCase()} does not know.`, [beats([say(p.id, "surprised", p.notEnglish)])]),
  };
  return {
    again: {
      id: "dont_understand", hint: "The player does not understand what was said.", pattern: SAY_AGAIN,
      replies: [reply(`${p.is} says it again in simpler words.`, [line("neutral", p.again)])],
    },
    misheard,
    pressed: reply(`${p.is} has said everything about that.`, [line("concerned", p.pressed[0]), line("neutral", p.pressed[1])]),
    reactions: [
      { id: "threat", when: { intents: ["threaten"] }, ends: "sent_away", ...reply(`The player threatens ${p.is.toLowerCase()}, who sends them away.`, [beats([say(p.id, "angry", p.rude), tell("People are watching now. You go.")])]) },
      { id: "rude", when: { tones: ["rude"] }, ends: "sent_away", ...reply(`The player is rude. ${p.is} ends the talk.`, [beats([say(p.id, "angry", p.rude), tell("There is nothing more to say. You go.")])]) },
      { id: "asks", when: { intents: ["ask"] }, ...reply(`${p.is} has no answer to that question.`, [line("neutral", p.rest[0]), line("concerned", p.rest[1])]) },
      { id: "listens", ...reply(`${p.is} listens and waits for more.`, [line("neutral", p.rest[1]), line("concerned", p.rest[0])]) },
    ],
    patience: {
      turns: 4,
      warning: reply(`${p.is} has work to do and asks what the player wants.`, [line("concerned", "I have work to do. What do you want to know?")]),
      closing: reply(`${p.is} goes back to work.`, [beats([tell("There is work to do here, and you are only standing in the way. You go.")])], { ends: "talked" }),
    },
    limit: { answers: 5, closing: reply("Then people come, and there is no time to talk. The player goes.", [beats([tell(p.timeUp)])], { ends: "talked" }) },
  };
}

const bye = (id: string, text: string): Topic => ({
  id: "bye", hint: "The player says goodbye and wants to go.", pattern: BYE,
  replies: [reply("They say goodbye.", [beats([say(id, "neutral", text)])], { ends: "talked" })],
});
const topic = (id: string, hint: string, pattern: RegExp, outcome: string, list: Beat[], hints?: string[], rest: Partial<Reply> = {}, more: Partial<Topic> = {}): Topic =>
  ({ id, hint, pattern, replies: [reply(outcome, [beats(list, hints)], rest)], ...more });

const mayAsk = (id: string, text: string): Topic => ({
  id: "may_ask", hint: "The player says that they have a question, but does not ask it yet.",
  pattern: /^((excuse me|hello|hi|sorry|please)[, ]+)*(i (have|want to ask)|(can|may|could) i ask)( you)?( (a|one|some|another|something))*( questions?)?( please)?\W*$/,
  replies: [reply("The player may ask.", [beats([say(id, "neutral", text)])])],
});
/** Word gets around. Somebody who was rude to one person is not welcome at the next door. */
const openings = (id: string, outcome: string, list: Beat[], hints: string[], rude: string): Opening[] => [
  { when: [{ flag: "was_rude" }], outcome: `${outcome} They have heard that the player is rude to people, and want to hear a sorry.`, fallback: beats([list[0]!, say(id, "suspicious", rude)], ["I'm sorry. I...", ...hints.slice(0, 2)]) },
  { outcome, fallback: beats(list, hints) },
];
const sorry = (id: string, text: string): Topic => ({
  id: "sorry", hint: "The player says sorry for being rude.", pattern: /\bsorry\b|\bnot mean\b|\bapologi/, when: [{ flag: "was_rude" }],
  replies: [reply("They accept the sorry and are friendlier now.", [beats([say(id, "neutral", text)])], { events: [{ type: "flag_set", key: "was_rude", value: false }] })],
});
const PLACE = { interaction: "conversation", tension: 2, priority: 20, deflect: ["If asked what is in the sacks, say that you don't know."] } as const;
const TALKED = [VISIT_OVER, flag("talked_to_people")];

// Colette knows about the cart, and about a door.
const COLETTE = ["Why did everybody...?", "Can I help you with...?", "Who is that...?"];
const { again: coletteAgain, ...colette } = villager({
  id: WELL, is: "The woman at the well", hints: COLETTE,
  again: "Bad man. Bad cart. Be careful. Is that easy enough?",
  unclear: ["Say it again. Quietly.", "I don't follow you. Try other words."], unfinished: "Yes? Go on.",
  notEnglish: "What was that? English, please. I learned it from the soldiers.",
  pressed: ["I've said enough about that.", "Please. The walls have ears."],
  rude: "Go away, or I'll call my husband.", rest: ["I only carry water.", "Hm. You talk like nobody I know."],
  timeUp: "Two men come closer, and they are listening. It is better to go now.",
});
export const theWell: ConversationCard = {
  ...PLACE, ...colette, deflect: [...PLACE.deflect],
  id: "ch1.the_well", title: "The Woman Who Stopped Singing", locationId: "the_well", cast: [WELL],
  requires: [{ flag: "at_well" }, { flag: "visiting" }],
  situation: "The player talks to Colette, who stopped singing when the stranger came. She knows why the village is silent.",
  openings: openings(WELL, "The player goes to the well. The woman who was singing holds two heavy buckets. She whispers that they should not talk here.", [
      tell("She is young, with red hands and two heavy buckets. This is the voice you heard."),
      say(WELL, "concerned", "Don't stand so close. People are looking."),
      say(WELL, "suspicious", "What do you want?"),
  ], COLETTE, "You are the loud one. I heard you from here. Say sorry, or go."),
  topics: [
    sorry(WELL, "Good. A sorry costs nothing. Now, quickly: what do you want?"),
    coletteAgain, mayAsk(WELL, "Then ask. Quietly."),
    topic("anne", "The player asks who Anne is or what happened to her.", /\banne\b/, "Anne lives next to the well. She lost somebody last spring, and she does not sing any more.", [
      say(WELL, "sad", "My neighbour. She sang with me every morning. Since last spring I sing alone."),
    ], COLETTE, {}, { after: "who_cries" }),
    topic("sacks", "The player asks what is in the sacks, or if somebody is in them.", /\b(in|inside) (the |his |that |those |these )*(\w+ )?sacks?\b|\bwhat is (inside|in (it|them|there))\b|\b(child|children|people|somebody|someone) in\b/,
      "She does not know what is in the sacks, but one night she heard one of them.", [
        say(WELL, "concerned", "Salt, he says. But salt doesn't make a noise at night."),
      ], ["What kind of...?", "Who is that...?", "Can I help you with...?"], { events: [flag("knows_rumour")] }),
    topic("noise", "The player asks what she heard at night.", /\b(noise|hear|heard|sound|night)\b/, "She heard something small, and then the merchant said: quiet.", [
      say(WELL, "sad", "Something small. Then he said 'quiet', and it was quiet. I closed my window."),
    ], COLETTE, {}, { after: "sacks" }),
    topic("where_priest", "The player asks where the priest is.", /^where (is|can i find) (he|him|father|the priest|this man|it)\b/, "The priest is in the church behind the market.", [
      say(WELL, "neutral", "In the church. Look up, and walk to the cross."),
    ], COLETTE, {}, { after: "bird" }),
    topic("husband", "The player asks about her husband or family.", /\b(husband|married|your (family|children|mother|father))\b/, "Her husband sells fish in Rouen and comes home on Sundays.", [
      say(WELL, "neutral", "He sells fish in Rouen. He comes home on Sundays, and you can smell it."),
    ], COLETTE, {}, { unless: /\bfather martin\b/ }),
    topic("come_along", "The player asks if she wants to come with them.", /\b(come|go) with (me|us)\b/, "She cannot leave. This is her village.", [
      say(WELL, "sad", "And who sings here then? No. You go. You can still go."),
    ], COLETTE),
    topic("silence", "The player asks why everybody stopped talking or singing, or what people are afraid of.", SILENCE,
      "She explains the silence: when the merchant's cart comes, somebody in the village cries the next day.", [
        tell("She looks left. She looks right."), say(WELL, "sad", "When that cart comes, we stop singing."),
        say(WELL, "concerned", "And the next day, somebody in this village cries."),
      ], ["Why do they...?", "Who is that...?", "What is in...?"], { events: [flag("knows_rumour")] }),
    topic("bird", "The player shows or mentions the half of a wooden bird.", BIRD,
      "She covers the bird with her hand and says that the priest has seen one like it.", [
        tell("She puts her wet hand over the bird."), say(WELL, "surprised", "Hide that! Father Martin has seen one. Ask him, not me."),
      ], ["Who is Father...?", "Where is...?", "Why should I hide...?"], { events: [flag("bird_lead")] }),
    topic("letter", "The player shows her the merchant's letter.", /\b(letter|paper)\b/, "She cannot read. She knows the merchant's hand on the paper, and sends the player to the priest.", [
      tell("She doesn't touch it. She knows whose paper it is."), say(WELL, "concerned", "I can't read. Father Martin can. Hide it!"),
    ], COLETTE, {}, { when: [HAS_LETTER] }),
    rouen(WELL, "A day that way, past the forest. A big town. Big enough to lose somebody."),
    topic("father", "The player asks about Father Martin or the church.", /\b(father|martin|priest|church)\b/, "The priest is in the church. His door is always open.", [
      say(WELL, "neutral", "In the church, over there. His door is always open. He hears everything and says nothing."),
    ], COLETTE),
    topic("needs_help", "The player needs help themselves.", /\bhelp me\b|\bneed (some |your )?help\W*$|\byou help\b/, "She cannot help much, but she says that the priest helps strangers.", [
      say(WELL, "sad", "Me? I have two buckets and no power. Father Martin helps strangers. Sometimes."),
    ], COLETTE, {}, { unless: /\bdo you need\b/ }),
    topic("helps", "The player offers to help or to carry the buckets.", /\b(help|carry|take|hold)\b.*\b(you|buckets?|water|that|them|it|those|these|one)\b|\bi can help\b|\bneed (some |any |my )?help\b|\bi (am )?(help|helping|carry|take)\b|\blet me\b|\b(too |very |so )?heavy\b/,
      "The player carries the buckets. She thanks them and tells a secret: the warehouse has a small back door with a broken lock.", [
        tell("You carry the buckets to her door. Your hands hurt, but she smiles for the first time."),
        say(WELL, "happy", "Nobody ever helps. So listen."),
        say(WELL, "suspicious", "His warehouse has a small back door. The lock is broken."),
      ], ["Why are you telling me...?", "What is in...?", "Thank you. I..."], { events: [flag("knows_back_door")] }, { unless: /\bhelp me\b|\byou help\b|\btake (your )?care\b/ }),
    topic("who_cries", "The player asks who cries, why they cry, or what the merchant did.", /\b(cry|cries|crying|cried)\b|\bwhat (did|does|has) he (do|did|done)\b|\bwhat happens\b|\b(bad|dangerous|good|evil) (man|person)\b|\bis he (bad|dangerous)\b/,
      "She tells about Anne. Since last spring, Anne puts one plate too many on the table.", [
        say(WELL, "sad", "Last spring it was Anne. Now she always puts one plate too many on the table."), tell("She doesn't say more. She doesn't have to."),
      ], ["What is in...?", "Who is Anne...?", "Can I help you with...?"], { events: [flag("knows_rumour")] }),
    topic("warehouse", "The player asks about the warehouse.", /\bwarehouse\b/, "She cleans the warehouse sometimes. She may not go behind the barrels.", [
      say(WELL, "suspicious", "Barrels and salt. I clean there, but I mustn't look behind the barrels."),
    ], COLETTE),
    topic("why_tell", "The player asks why she tells them this or why they should listen.", /\bwhy (are|do|did|should|would|must) (you|i) (tell|telling|say|saying|help|helping|trust|hide|listen|care|be careful)\b|\bwhy me\b/,
      "She tells it because nobody told her in time.", [say(WELL, "sad", "Because last spring somebody knew it and didn't tell us. I don't want to be that person.")], COLETTE),
    topic("merchant", "The player asks about the merchant, his cart or his sacks.", HIM,
      "She says that he comes with six sacks and leaves with six sacks, and nobody does that.", [
        say(WELL, "suspicious", "He sells salt, he says. He comes with six sacks, and he leaves with six sacks."), say(WELL, "neutral", "Who does that?"),
      ], ["Are people...?", "What is in...?", "Can I help you with...?"]),
    topic("song", "The player talks about her voice or her song.", /\b(sing|singing|song|voice|heard you|beautiful)\b/, "It is a song about the sea. She will sing it again when the merchant is gone.", [
      tell("For a moment she almost smiles."), say(WELL, "sad", "It's a song about the sea. I'll sing it again when he is gone."),
    ], COLETTE),
    topic("water", "The player asks for water or food.", /\b(water|drink|thirsty|hungry|food|bread|eat)\b/,
      "She gives the player water. It is very cold.", [tell("She holds out a bucket. The water is so cold that your teeth hurt."), say(WELL, "neutral", "Drink. Water is free. Here, only water is free.")], COLETTE),
    topic("english", "The player asks about her English, the war, or says that they are English or a foreigner.", /\b(english|the war|soldiers|dangerous|france|french|turkish|turkey|foreigner)\b/,
      "She learned English from the soldiers who slept in her house.", [say(WELL, "neutral", "Soldiers slept in our house for two years. I learned their words. Then they lost.")], COLETTE),
    topic("where", "The player asks where they are.", WHERE, "She says the village is small and is called Saint-Aubin.", [
      say(WELL, "surprised", "You don't know? Saint-Aubin. Forty houses, one well, no secrets. Almost."),
    ], COLETTE),
    topic("who", "The player asks who she is.", WHO, "She is Colette. She washes clothes and sings.", [
      say(WELL, "neutral", "Colette. I wash clothes, and I sing. Not today."),
    ], ["Why did you stop...?", "Can I help you with...?", "Do you know...?"]),
    topic("work", "The player says that they work for the merchant or need work.", /\b(work|job|looking for|i carry|he pays)\b/,
      "She tells the player to ask for more money, because he is afraid of talk.", [
        say(WELL, "concerned", "For him? Then ask for more. He pays well for silence."),
      ], COLETTE, { events: [flag("knows_rumour")] }),
    topic("thanks", "The player only says thank you.", THANKS, "They take the thanks and wait for more.", [say(WELL, "neutral", "Don't thank me. Thank me when you are far away.")], COLETTE, {}, { unless: BYE }),
    bye(WELL, "Go with God. And don't sleep near that cart."),
    topic("hello", "The player says hello, says sorry, or tells their name.", new RegExp(`${HELLO.source}|\\bsorry\\b`), "She greets back and looks around.", [
      say(WELL, "neutral", "Good morning. Talk quickly."),
    ], COLETTE),
  ],
  outcomes: { talked: TALKED, sent_away: [VISIT_OVER, flag("was_rude")] },
};

// Father Martin knows the bird, and offers a door that is never locked.
const MARTIN = ["I have half of...", "Why is everybody...?", "Can you help...?"];
const { again: martinAgain, ...martin } = villager({
  id: PRIEST, is: "The priest", hints: MARTIN,
  again: "I will say it slowly. My door is open. For you too.",
  unclear: ["My ears are old. Once more?", "I don't follow you, my friend."], unfinished: "Finish your thought. God has time, and so do I.",
  notEnglish: "I know Latin, French and bad English. That was none of them.",
  pressed: ["I have told you what I know.", "Some answers are not mine to give."],
  rude: "Not in this house.", rest: ["That is a question for God. He is slow to answer.", "I'm listening."],
  timeUp: "An old woman comes in and sits down, very near. It is better to go now.",
});
export const theChurch: ConversationCard = {
  ...PLACE, ...martin, deflect: [...PLACE.deflect],
  id: "ch1.the_church", title: "The Open Door", locationId: "the_church", cast: [PRIEST],
  requires: [{ flag: "at_church" }, { flag: "visiting" }],
  situation: "The player talks to Father Martin, an old priest. He knows the wooden bird, and he can offer a safe place.",
  openings: openings(PRIEST, "The player goes into the church. An old priest is lighting candles. He says that strangers come here for warmth, for God, or to hide.", [
      tell("It is cold inside, and very quiet. An old man is lighting a candle with a shaking hand."),
      say(PRIEST, "neutral", "People come in here to get warm, to pray, or to hide."),
      say(PRIEST, "suspicious", "Which one are you?"),
  ], MARTIN, "I heard loud words outside. In here, people start with a sorry."),
  topics: [
    sorry(PRIEST, "That was a small word, and a good one. Sit down. What do you need?"),
    martinAgain, mayAsk(PRIEST, "Ask, my friend. I have time, and I have ears."),
    topic("unlocked", "The player asks why the door is never locked.", /\bwhy\b.*\b(lock|locked|open|close)\b/, "He locked it once, and somebody stood outside all night.", [
      say(PRIEST, "sad", "I locked it once, in the war. In the morning somebody was sitting outside. Cold. Never again."),
    ], MARTIN),
    topic("why_he", "The player asks why the merchant does that.", /\bwhy (does|did|would|is) (he|the merchant)\b/, "The priest thinks that the merchant buys silence with his money.", [
      say(PRIEST, "concerned", "Because a full church box doesn't ask questions. And I didn't ask."),
    ], ["What is in...?", "Can you help...?", "What did you...?"], {}, { after: "merchant" }),
    topic("sacks", "The player asks what is in the sacks, or if somebody is in them.", /\b(in|inside) (the |his |that |those |these )*(\w+ )?sacks?\b|\bwhat is (inside|in (it|them|there))\b|\b(child|children|people|somebody|someone) in\b/,
      "The priest does not know, but one night he heard one of the sacks cough.", [
        say(PRIEST, "sad", "Salt doesn't cough. One night, one of his sacks did. I went to bed."),
      ], ["Why didn't you...?", "Can you help...?", "I have half of..."], { events: [flag("knows_rumour")] }),
    topic("hungry", "The player is hungry or asks for food.", /\b(hungry|food|bread|eat|thirsty)\b/, "The priest has only old bread, and shares it.", [
      tell("He breaks a small bread in two and gives you the bigger half."), say(PRIEST, "neutral", "It is old. So am I. We still work."),
    ], MARTIN, {}, { unless: /\bhalf\b.*\bbird\b/ }),
    topic("bird", "The player shows or mentions the half of a wooden bird.", BIRD,
      "The priest goes white. A mother left a message with him last winter: wait for the person with the other half.", [
        tell("You put the half bird in his hand. The candle stops shaking. So does he."),
        say(PRIEST, "surprised", "There are two halves. A woman showed me the other one last winter."),
        say(PRIEST, "sad", "She said: one day somebody comes with this half. Help them."),
      ], ["Who was...?", "Where is she...?", "Help me with...?"], { events: [flag("church_safe")] }),
    topic("letter", "The player shows the merchant's letter or talks about the paper.", LETTER,
      "The priest reads the letter. He says that grain needs no air, and that his door is always open at night.", [
        tell("He reads the letter twice. Then he holds it far away, like something hot."),
        say(PRIEST, "concerned", "Air? Grain doesn't need air. Keep this paper. The guards must see it."),
        say(PRIEST, "neutral", "And remember: my door is never locked."),
      ], ["Why don't you...?", "Do you know...?", "I have half of..."], { events: [flag("church_safe"), flag("letter_explained"), { type: "fact_revealed", factId: "sack_needs_air", knowerId: "player" }] }, { when: [HAS_LETTER] }),
    topic("she", "The player asks about the woman with the other half of the bird.", /\b(she|her|woman|mother|other half|when did)\b/, "She was ill and very tired. She asked for the road to Rouen and did not say her name.", [
      say(PRIEST, "sad", "She was ill, and very tired. She asked me for the road to Rouen."), say(PRIEST, "neutral", "She didn't tell me her name. She told me to wait for you."),
    ], MARTIN, {}, { after: "bird" }),
    topic("confession", "The player asks what he or the people saw, or why he said nothing.", /\bwhat (did|do|have) (you|they|people)\b|\bwhy (did|do) not (you|they)\b|\bdid you (see|say|know|tell)\b|\bsaw something\b/,
      "One night the priest saw six sacks on the cart. One of them coughed. He told himself that sacks do not cough.", [
        say(PRIEST, "sad", "One night I saw his cart. Six sacks. One of them coughed."), say(PRIEST, "sad", "I told myself: sacks don't cough. And I went to bed."),
      ], ["Why didn't you...?", "What is in...?", "Can you help...?"], { events: [flag("knows_rumour")] }, { unless: WHY_NOT }),
    topic("why_silent", "The player asks why he did not help, tell somebody or call the guards.", WHY_NOT, "He was afraid. The guards drink with the merchant, and the village needs his money.", [
      say(PRIEST, "sad", "The guards drink with him. And I was afraid. That is the whole answer."), say(PRIEST, "concerned", "Next time I will open the door. Tell me when."),
    ], ["Can you help...?", "What is in...?", "I found..."]),
    topic("his_money", "The player asks why the merchant gives money to the church.", /\b(money|coins?|give|gives|candlestick|silver)\b/, "The priest thinks that the merchant buys silence with it.", [
      say(PRIEST, "concerned", "I think he buys something with it. I think he buys quiet."),
    ], MARTIN),
    topic("safe", "The player asks for help, a safe place, a bed, or says that they want to hide or get warm.", /\b(help|hide|hiding|safe|sleep|bed|night|stay|warm|cold|danger|get warm)\b/,
      "The priest says that his door is never locked, by day or by night.", [
        say(PRIEST, "neutral", "This door is never locked. Not at noon, not at night. Remember that."), tell("He says it like a man who has said it before, to somebody who came too late."),
      ], MARTIN, { events: [flag("church_safe")] }, { unless: /\bhelp you\b/ }),
    topic("silence", "The player asks why everybody is silent or afraid.", SILENCE,
      "The priest says that people are ashamed, not only afraid. They saw something and said nothing.", [
        say(PRIEST, "sad", "They are not only afraid. They are ashamed."), say(PRIEST, "concerned", "They saw something, and they said nothing. So did I."),
      ], ["What did you...?", "Who is that...?", "I have half of..."], { events: [flag("knows_rumour")] }),
    topic("merchant", "The player asks about the merchant, his cart or his sacks.", HIM,
      "The merchant gives the church money every month. The priest never asked why, and he should.", [
        say(PRIEST, "concerned", "He gives the church five coins every month. I never asked why."), tell("He looks at the new silver candlestick."), say(PRIEST, "sad", "I should."),
      ], ["Why does he...?", "What is in...?", "Can you help...?"], { events: [flag("knows_rumour")] }),
    topic("no_god", "The player says that they do not believe in God.", /\bnot believe\b|\bno god\b/, "The priest takes it kindly. The door is open for everybody.", [
      say(PRIEST, "happy", "He doesn't mind. And my door is open for everybody."),
    ], MARTIN),
    rouen(PRIEST, "One day that way, past the forest, if nobody stops you."),
    topic("pray", "The player wants to pray, or talks about God.", /\b(pray|god|jesus|church|candle)\b/, "The priest gives the player a candle.", [
      say(PRIEST, "happy", "Then light one. It costs nothing."), tell("Your candle is small, but it doesn't go out."),
    ], MARTIN),
    topic("english", "The player asks about English, the war, or says where they are from.", /\b(english|the war|soldiers|dangerous|france|french|turkish|turkey|foreigner)\b/,
      "The priest buried people from both sides. They were the same size.", [say(PRIEST, "sad", "I buried the French and I buried the English. They needed the same size of hole.")], MARTIN),
    topic("where", "The player asks where they are.", WHERE, "This is Saint-Aubin, a day from Rouen.", [say(PRIEST, "neutral", "Saint-Aubin. Rouen is one day that way, if nobody stops you.")], MARTIN),
    topic("who", "The player asks who he is.", WHO, "He is Father Martin. He has been here for forty years.", [say(PRIEST, "neutral", "Father Martin. Forty years here. I know every face, and I don't know yours.")], MARTIN),
    topic("no_memory", "The player does not remember who they are or how they came here.", /\b(not|no) (\w+ )?(remember|memory|know who i am|know my name)\b|\bwho (am i|i am)\b|\blost my memory\b/,
      "The priest asks what the player has in their pockets, because hands remember more than heads.", [say(PRIEST, "neutral", "Then look in your pockets. Sometimes they remember for us.")], MARTIN),
    topic("no_reason", "The player does not know why they came, or only wants to look or talk.", /\b(not know|nothing|none|just|only|talk|look|maybe)\b/, "The priest says that most people do not know why they come in. The player may sit down.", [
      say(PRIEST, "neutral", "Most people don't know why they come in. Sit down. It comes when you are quiet."),
    ], MARTIN),
    topic("thanks", "The player only says thank you.", THANKS, "They take the thanks and wait for more.", [say(PRIEST, "neutral", "Don't thank me yet. What else is on your mind?")], MARTIN, {}, { unless: BYE }),
    bye(PRIEST, "Go with God. And use the door, my friend. Any time."),
    topic("hello", "The player says hello, says sorry, or tells their name.", new RegExp(`${HELLO.source}|\\bsorry\\b`), "He greets back kindly.", [say(PRIEST, "happy", "Good morning, stranger. Come closer. I don't see well.")], MARTIN),
  ],
  // Whoever has talked to him knows the way in.
  outcomes: { talked: [...TALKED, flag("church_safe")], sent_away: [VISIT_OVER, flag("was_rude")] },
};

// Jeanne sells soup, a room, and what she hears at night.
const JEANNE = ["How much is...?", "Do you know...?", "Can I have...?"];
const NO = /\bdo you (still )?have\b|\bfree\b|\bwithout (money|paying)\b|\b(another|second|more)\b|\bnot (want|hungry|need|like|have)\b|\bhow much\b|\bno (soup|money|room)\b|^no\b/;
const SOUP_PLEASE = /^((the|a|one|some|hot|only|just|yes) ?)*soup( please| for me)?\W*$|\b(want|would like|have|take|get|give me|buy|need|order|bring me)\b (?!to know|to ask|to talk)((a|the|some|one|hot|your|to (eat|have|try)|something|bowl of) )*soup\b|\bsoup\b.*\bplease\b/;
const ROOM_PLEASE = /^((the|a|one|only|just|yes) ?)*(room|bed)( please| for me| for (the |one )?night)?\W*$|\b(want|would like|have|take|get|give me|buy|need|rent|book)\b ((a|the|one|your|to (sleep|rent|have|stay|book|take)|warm) ?)*(room|bed)\b|\b(room|bed)\b.*\bplease\b/;
const PAY = (amount: number, reason: string): GameEvent => ({ type: "money_changed", amount: -amount, reason });
const SOUP = {
  outcome: "The player buys soup for one coin. It is hot and good. Jeanne talks: Rolf, who works for the merchant, can never say no to it.",
  events: [PAY(1, "soup"), flag("ate_soup"), flag("knows_rolf")],
  beats: [
    tell("You pay one coin. The soup is hot, and for a moment nothing hurts."),
    say(INN, "happy", "Good, eh? Big Rolf works for the merchant. He is as strong as a bull, but say 'soup' and he runs to me."),
  ],
  hints: ["Who is that...?", "A room, because...", "Do you know...?"],
};
const ROOM = {
  outcome: "The player pays two coins for a room. Jeanne gives them a key and says that she never counts her guests.",
  events: [PAY(2, "room"), flag("has_room")],
  beats: [
    tell("You put two coins on the table. She puts down a key."), say(INN, "neutral", "The room at the back, with its own stairs."),
    say(INN, "suspicious", "And I never count my guests. Never. Understand?"),
  ],
  hints: ["Why do you say...?", "Can I have...?", "Who is that...?"],
};
const { again: jeanneAgain, ...jeanne } = villager({
  id: INN, is: "The innkeeper", hints: JEANNE,
  again: "Soup, one coin. Room, two coins. My opinion is free.",
  unclear: ["Louder! This is an inn, not a church.", "I don't follow you, love. Again?"], unfinished: "And? Don't stop now, it was getting good.",
  notEnglish: "Pretty words! What do they cost?",
  pressed: ["That song again? Sing another one.", "I told you. Soup makes me talk, not questions."],
  rude: "Out! And wipe your feet on the way.", rest: ["Ask me something easier. Ask me about soup.", "Ha! If you say so."],
  timeUp: "The door opens. Jeanne looks past you and starts to sing to her soup. It is better to go now.",
});
export const theInn: ConversationCard = {
  ...PLACE, ...jeanne, deflect: [...PLACE.deflect],
  prices: [1, 2, 3],
  id: "ch1.the_inn", title: "Soup and Secrets", locationId: "the_inn", cast: [INN],
  requires: [{ flag: "at_inn" }, { flag: "visiting" }],
  situation: "The player talks to Jeanne, a loud innkeeper. Soup costs one coin, a room costs two. She hears everything.",
  openings: openings(INN, "The player goes into the warm inn. The innkeeper Jeanne is the only person in the village who does not stop talking. Soup costs one coin and a room two.", [
      tell("Here, finally, somebody is talking. She is talking to the soup."),
      say(INN, "happy", "A new face! Sit, sit. You look like bad weather."),
      say(INN, "neutral", "Soup is one coin. A room is two. What will it be?"),
  ], JEANNE, "Ah, the one with the mouth! News runs faster than you, love. First a sorry, then soup."),
  topics: [
    sorry(INN, "There! That didn't hurt. Soup is one coin, a room is two."),
    jeanneAgain, mayAsk(INN, "Only one? Ask, love. Talking is free here."),
    topic("free", "The player wants something without paying.", /\bfree\b|\bwithout (money|paying)\b/, "Nothing is free here but water and talk.", [
      say(INN, "happy", "Free? Water is free, and so is my opinion. Soup is one coin."),
    ], JEANNE, {}, { unless: /\bis (it|the talk) free\b/ }),
    topic("weather", "The player asks why they look like bad weather.", /\b(bad )?weather\b/, "The player is grey, wet and cold, says Jeanne.", [
      say(INN, "happy", "Grey, wet, and cold, and nobody invited you. But I like rain."),
    ], JEANNE),
    topic("why_say", "The player asks why she says that.", /\bwhy (do|did) you (say|tell|never|not)\b|\bwhat does that mean\b/, "She says that one night the player may be glad that she does not count.", [
      say(INN, "suspicious", "Because one night a guest may bring somebody. And then I want to know nothing."),
    ], ["Who is that...?", "Do you know...?", "What does he...?"], {}, { after: "room" }),
    topic("why_say_soup", "The player asks why she says that.", /\bwhy (do|did) you (say|tell)\b/, "She talks, because everybody else here is silent.", [
      say(INN, "happy", "Because somebody has to talk in this village."),
    ], JEANNE),
    topic("more_soup", "The player wants more soup, or says something about it.", /\b(soup|food|eat|meal|bread|hungry)\b/, "The pot is nearly empty. The rest is for tonight.", [
      say(INN, "happy", "You ate like a wolf, love. The rest is for tonight."),
    ], JEANNE, {}, { when: [{ flag: "ate_soup" }], unless: /\brolf\b|\b(room|bed)\b/ }),
    topic("has_key", "The player asks for a room, but already has one.", /\b(room|bed|sleep|tired|key|stairs)\b/, "The player already has the key to the room at the back.", [
      say(INN, "neutral", "You have your key. The room at the back, up the stairs. It won't run away."),
    ], JEANNE, {}, { when: [{ flag: "has_room" }], unless: /\b(he|his|merchant)\b|\bsoup\b/ }),
    topic("rolf", "The player asks about Rolf or the merchant's helper.", /\b(rolf|big man|his (man|helper|friend)|works for him)\b/,
      "Rolf works for the merchant. He is as strong as a bull, and he can never say no to her soup.", [
        say(INN, "happy", "Rolf? Strong as a bull, and he thinks like one."), say(INN, "neutral", "But say the word 'soup', and he runs to me."),
      ], JEANNE, { events: [flag("knows_rolf")] }),
    topic("what_soup", "The player asks what is in the soup.", /^what (is|kind)\b/, "Mostly water, she says, and one old chicken.", [
      say(INN, "happy", "Water, love. And one very old chicken. So, yes or no?"),
    ], ["Yes, I'll take...", "No, thank you. But...", "Do you know...?"], {}, { replyTo: "soup_price" }),
    topic("two_soups", "The player wants more than one soup.", /^(two|three|2|3)\b/, "One bowl for everybody, because the pot has to last. She asks again.", [
      say(INN, "neutral", "One bowl for everybody. The pot has to live until tonight. One, then?"),
    ], ["Yes, one...", "No, thank you. But...", "Do you know...?"], {}, { replyTo: "soup_price" }),
    rouen(INN, "A day that way, past the forest. The beds are worse, and the soup is worse."),
    topic("both", "The player buys soup and a room.", /^(ok|yes|sure)\b.*\band (a |the |one )?(room|bed)\b|\bboth\b|\bsoup and (a |the )?(room|bed)\b|\b(room|bed) and (a |some |the )?(hot )?soup\b/, "The player buys soup and a room for three coins.", [
      tell("Three coins. The soup is hot, and next to it she puts down a key."), say(INN, "happy", "The room at the back, with its own stairs. I never count my guests."),
      say(INN, "suspicious", "Only Rolf comes in there sometimes, the merchant's man. He smells my soup from the other side of the village."),
    ], ["Who is that...?", "Why do you say...?", "Do you know...?"], { events: [PAY(3, "soup and a room"), flag("ate_soup"), flag("has_room"), flag("knows_rolf")] },
    { when: [{ flag: "has_room", is: false }, { flag: "ate_soup", is: false }], unless: NO }),
    topic("soup", "The player buys soup or food.", SOUP_PLEASE, SOUP.outcome, SOUP.beats, SOUP.hints, { events: SOUP.events }, { unless: NO, when: [{ flag: "ate_soup", is: false }] }),
    topic("yes_soup", "The player says yes to the soup.", YES, SOUP.outcome, SOUP.beats, SOUP.hints, { events: SOUP.events }, { unless: NO, replyTo: "soup_price", when: [{ flag: "ate_soup", is: false }] }),
    topic("sleep_talk", "The player asks what the merchant says in his sleep.", /\b(he|his|merchant)\b.*\b(sleep|say|says|talk|talks|dreams?)\b|\bwhat\b.*\b(hear|heard|listen)\b|\b(hear|heard)\b.*\bnight\b/, "At night the merchant counts to six. Then he says 'quiet!' and wakes up.", [
      say(INN, "suspicious", "He counts. One, two, three, four, five, six. Then he says 'quiet!' and wakes up."), say(INN, "neutral", "Who says 'quiet' to a sack?"),
    ], JEANNE, { events: [flag("knows_rumour")] }),
    topic("room", "The player takes a room for the night.", ROOM_PLEASE, ROOM.outcome, ROOM.beats, ROOM.hints, { events: ROOM.events }, { unless: NO, when: [{ flag: "has_room", is: false }] }),
    topic("yes_room", "The player says yes to the room.", YES, ROOM.outcome, ROOM.beats, ROOM.hints, { events: ROOM.events }, { unless: NO, replyTo: "room_price", when: [{ flag: "has_room", is: false }] }),
    topic("room_price", "The player asks about a room, or says that they are tired.", /\b(room|bed|tired|sleep|stay|night)\b/, "A room costs two coins. It has its own stairs. She asks if the player wants it.", [
      say(INN, "neutral", "The room at the back. Two coins, with its own stairs. Do you want it?"),
    ], ["Yes, I'll take...", "No, it's too...", "Do you know...?"], {}, { unless: /\bnot (want|need)\b|^no (room|bed)\b/ }),
    topic("soup_price", "The player asks about the soup or the food.", /\b(soup|food|eat|meal|bread|hungry|what do you have)\b/, "There is only soup today, for one coin. She asks if the player wants it.", [
      say(INN, "neutral", "Soup. One coin. It was a chicken yesterday. Do you want it?"),
    ], ["Yes, I'll take...", "No, thank you. But...", "Do you know...?"], {}, { unless: /\bnot (want|hungry|need)\b/ }),
    topic("drink", "The player asks for something to drink.", /\b(water|wine|beer|drink|thirsty)\b/, "The wine is gone, because the French won. Water is free.", [
      say(INN, "neutral", "The wine is gone. The French won, and they were thirsty. Water is free. Here."),
    ], JEANNE),
    topic("talk", "The player only wants to talk or to ask something.", /\b(information|question|talk|talking|ask you|just looking)\b/, "Jeanne loves to talk. She tells the player to ask.", [
      say(INN, "happy", "Talk? That's my favourite dish. Ask!"),
    ], JEANNE),
    topic("nice", "The player says something nice about the inn, the soup or her.", /\b(smells?|nice|beautiful|good|delicious|warm)\b/, "Jeanne likes the kind words, but the price stays the same.", [
      say(INN, "happy", "Say that again! It's still one coin, but say it again."),
    ], JEANNE, {}, { unless: /^good (morning|day|evening)\b|\bnot (\w+ )?(good|nice)\b|\bbye\b/ }),
    topic("silence", "The player asks why everybody is silent or afraid.", SILENCE,
      "Jeanne says people are afraid of the merchant, who pays double when he is afraid himself.", [
        say(INN, "concerned", "Because of his cart, love. They are afraid of him."), say(INN, "happy", "And he is afraid of them! He pays double when people talk."),
      ], ["Who is that...?", "Can I have...?", "What does he...?"], { events: [flag("knows_weakness"), flag("knows_rumour")] }),
    topic("merchant", "The player asks about the merchant, his cart or his sacks.", HIM,
      "The merchant sleeps here. He pays double when he is afraid, and he is afraid of talk.", [
        say(INN, "suspicious", "Him? He sleeps here, and he talks in his sleep."), say(INN, "neutral", "When he is afraid, he pays double. And he is always afraid that people talk."),
      ], ["What does he say...?", "Can I have...?", "Why is everybody...?"], { events: [flag("knows_weakness")] }),
    topic("bird", "The player shows or mentions the half of a wooden bird.", BIRD, "Jeanne thinks half a bird is a bad payment, but says that the priest collects such stories.", [
      say(INN, "surprised", "Half a bird? I don't take that as money."), say(INN, "neutral", "Show it to Father Martin. He likes sad things."),
    ], JEANNE, { events: [flag("bird_lead")] }),
    topic("price", "The player asks what something costs, or says that they have no money.", /\bhow much\b|\b(price|cost|costs|money|coins?|expensive|cheap)\b/, "Soup costs one coin, a room two.", [
      say(INN, "neutral", "One coin for soup, two for a room. I heard your coins when you sat down, so don't tell me stories."),
    ], ["I'll take the...", "Do you know...?", "No, thank you. But..."]),
    topic("work", "The player looks for work.", /\b(work|job)\b/, "Jeanne has no work, but says the merchant always needs arms and never keeps them long.", [
      say(INN, "neutral", "Here? No. He always needs new arms. Funny. Where do the old ones go?"),
    ], JEANNE),
    topic("english", "The player asks about English, the war, or says where they are from.", /\b(english|the war|soldiers|dangerous|france|french|turkish|turkey|foreigner)\b/, "Jeanne served both armies. The English paid, the French sang.", [
      say(INN, "happy", "The English paid, and the French sang. I miss the money."),
    ], JEANNE),
    topic("where", "The player asks where they are.", WHERE, "This is the only inn in Saint-Aubin.", [say(INN, "happy", "In the best inn in Saint-Aubin! There is only one.")], JEANNE),
    topic("who", "The player asks who she is.", WHO, "She is Jeanne. The inn is hers since her husband went to war.", [say(INN, "neutral", "Jeanne. My husband went to war and left me the inn. I got the better half.")], JEANNE),
    topic("thanks", "The player only says thank you.", THANKS, "They take the thanks and wait for more.", [say(INN, "happy", "Thank me with coins, love. Anything else?")], JEANNE, {}, { unless: BYE }),
    bye(INN, "Come back hungry!"),
    topic("no_thanks", "The player does not want to buy anything.", /^no\b|\bnot (want|hungry|need)\b|\bnothing\b/, "The player buys nothing. Jeanne lets them sit anyway.", [say(INN, "neutral", "Then sit and be cold for free.")], ["Do you know...?", "Why is everybody...?", "Who is that...?"]),
    topic("hello", "The player says hello, says sorry, or tells their name.", new RegExp(`${HELLO.source}|\\bsorry\\b`), "She greets the player loudly.", [say(INN, "happy", "Hello, hello! Hungry or tired? Everybody is one of the two.")], JEANNE),
  ],
  outcomes: { talked: TALKED, sent_away: [VISIT_OVER, flag("was_rude")] },
};
