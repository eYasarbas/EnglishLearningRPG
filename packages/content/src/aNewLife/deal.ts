import type { Beat } from "@rpg/contracts";
import type { NegotiationCard, Opening } from "@rpg/engine";
import { beats, flag, merchant, MERCHANT, PRICE_HINTS, reply, SACK_HINTS, SAY_AGAIN, sound, tell, trust, WORK_HINTS } from "./kit";
import { NOT_VISITING, VILLAGE_DONE } from "./village";

/** What he says first, and what he offers, depends on what the player did in the village. */
const offer = (when: Opening["when"], first: Beat[], note: string, coins: 3 | 4 = 3): Opening => ({
  when,
  // Four coins are his price after one good reason.
  ...(coins === 4 && { events: [{ type: "scene_var_set", key: "offer", value: 4 }, { type: "scene_var_set", key: "reasons", value: 1 }] }),
  outcome:
    `${note} In the market he shows six heavy sacks. He offers ${coins} coins and hot food for carrying them to the warehouse. ` +
    "The player sees one of the sacks move, only for a moment.",
  fallback: beats([
    ...first,
    tell("Six big sacks lie next to a wall. One of them moves. Or was it the wind?"),
    merchant("neutral", `Six sacks. You carry them to the warehouse. I pay ${coins} coins and a hot meal. What do you say?`),
  ], [`${coins} coins aren't enough, because...`, "I think that sack...", "How far is it?"]),
});

export const theDeal: NegotiationCard = {
  id: "ch1.the_deal",
  title: "The Deal",
  interaction: "negotiation",
  tension: 3,
  priority: 10,
  requires: [{ flag: "met_merchant" }, NOT_VISITING, VILLAGE_DONE],
  locationId: "village_market",
  cast: [MERCHANT],
  npcId: MERCHANT,
  situation: "The player negotiates the pay for carrying six heavy sacks to a warehouse. The merchant offered three silver coins.",
  deflect: ["If asked what is in the sacks, say it is only grain.", "If asked why a sack moved, say it was rats."],
  rules: { limits: [3, 4, 5, 6], patience: 3, payVar: "agreed_pay" },
  openings: [
    offer([{ flag: "talked_to_people" }], [sound("The bell. One long, cold note."), merchant("suspicious", "I said: don't talk to people. This village has eyes, and I pay for them.")],
      "The merchant knows that the player talked to people in the village, and he does not like it."),
    offer([{ flag: "in_a_hurry" }], [merchant("happy", "Before the bell! I like people who don't look around. I pay for that, too.")],
      "The player came straight to the market. The merchant likes that and pays more.", 4),
    offer(undefined, [sound("The bell rings. He is already here.")], "The bell rings."),
  ],
  topics: [
    {
      id: "rumour", hint: "The player tells the merchant what the village says about him: people stop singing, are afraid, or cry when he comes.",
      pattern: /\b(village|people|everybody|everyone|they|women|woman|priest|somebody|someone)\b.*\b(sing(ing)?|quiet|silent|afraid|scared|cry|cries|crying|talk(ing|ed|s)? about|say|said|told|know|knows|hate)\b|\b(anne|colette)\b|\bknow what you (did|do)\b|\byour secret\b|\bin your sleep\b|\bsix sacks\b.*\bsix sacks\b/,
      unless: /\bknow where\b/, when: [{ flag: "knows_rumour" }],
      replies: [{
        leverage: true, events: [flag("used_rumour")],
        ...reply("The player says what the village says about the merchant. He does not like it at all, and offers {offer} coins for silence.", [beats([
          tell("For a moment he forgets to smile."), merchant("concerned", "Who said that? {offer} coins, and you forget it."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "weakness", hint: "The player says that the merchant is afraid, or that he pays double when he is afraid.",
      pattern: /\byou (are )?(\w+ )?(afraid|scared|nervous)\b|\b(pay|paid|pays) (me )?(double|twice|more when)\b|\bdouble\b/, when: [{ flag: "knows_weakness" }],
      replies: [{
        leverage: "all", events: [flag("used_weakness")],
        ...reply("The player knows that the merchant pays double when he is afraid. He offers {offer} coins at once, double.", [beats([
          merchant("angry", "Jeanne talks too much."), tell("But his hand is already in his bag."), merchant("concerned", "{offer} coins. Double. Now be quiet."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "sorry", hint: "The player says sorry for being rude.",
      pattern: /\bsorry\b|\bnot mean\b|\bapologi/, when: [{ flag: "was_rude" }],
      replies: [reply("The merchant takes the sorry and goes back to his offer of {offer} coins.", [beats([
        merchant("neutral", "Hm. Sorry is cheap, but it's a good word."),
      ], PRICE_HINTS)], { question: "{offer} coins. Well?" })],
    },
    {
      id: "same_price", hint: "The player asks if the offered price is all right, or repeats it as a question.",
      pattern: /^(so |ok )*(is |are )?(it )?(\d+|three|four|five|six)( coins?)? (is |are )?(ok|good|fine|right|enough|all right)\W*\?/,
      replies: [reply("The merchant says yes, {offer} coins, and wants to shake hands.", [beats([
        merchant("neutral", "{offer} coins. That's what I said."),
      ], ["Yes, it's...", "No, I want...", "What is in...?"])], { question: "Do we have a deal?" })],
    },
    {
      id: "dont_understand", hint: "The player does not understand the merchant.",
      pattern: SAY_AGAIN,
      replies: [reply("The merchant repeats his offer of {offer} coins in very simple words.", [beats([
        merchant("neutral", "Simple words, then. You carry six sacks. I give you {offer} coins."),
      ], ["Yes, that's...", "No, it's not...", "I want..."])], { question: "Good?" })],
    },
    {
      id: "place", hint: "The player asks where they are or what this place is.",
      pattern: /\bwhere (am i|are we)\b|\bwhat (is )?(this|the) (place|village|town|country|year)\b/,
      replies: [reply("The merchant says that the village has long ears, so the player must speak quietly.", [beats([
        merchant("suspicious", "A village with long ears. Speak quietly."),
      ], PRICE_HINTS)], { question: "{offer} coins. Well?" })],
    },
    {
      id: "bad_english", hint: "The player says that their English is not good.",
      pattern: /\benglish( \w+){0,3} (good|well|bad|little|enough)\b|\b(bad|little) english\b|\bnot speak (good |much )?english\b/,
      replies: [reply("The merchant only needs the player's arms, not their English.", [beats([
        merchant("neutral", "I pay for arms, not for words."),
      ], WORK_HINTS)], { question: "{offer} coins. Yes or no?" })],
    },
    {
      id: "bird", hint: "The player shows or mentions the half of a wooden bird from their pocket.",
      pattern: /\b(bird|wooden|toy|my pocket)\b/,
      replies: [reply("The merchant sees the half bird, looks at the sacks for a moment, and tells the player to put it away.", [beats([
        tell("You show him the half bird. For a moment he looks at the sacks."), merchant("concerned", "Where did you get that? No. Don't tell me. Put it away."),
      ], SACK_HINTS)])],
    },
    {
      id: "silence", hint: "The player offers to keep quiet or to ask no questions.",
      pattern: /\b(not|never) (\w+ )?(tell (any|every|some|the)\w*|say anything|ask (\w+ )?questions?)\b|\bno (more )?questions\b|\bkeep (quiet|(the|your|a) secret)\b|\bsay nothing\b|\bsilence\b/,
      replies: [{
        leverage: true,
        ...reply("The player offers to keep quiet. The merchant likes that and offers {offer} coins for it.", [beats([
          tell("He takes you by the arm, away from the other people."),
          merchant("suspicious", "Quiet! {offer} coins. And you saw nothing."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "no_trust", hint: "The player does not trust the merchant.",
      pattern: /\bnot trust\b|\bwhy should i trust\b/,
      replies: [reply("The merchant does not need trust. He pays.", [beats([
        merchant("neutral", "Good. Trust is free. I pay coins."),
      ], SACK_HINTS)], { question: "{offer} coins. Well?" })],
    },
    {
      id: "lying", hint: "The player says that the merchant lies or hides something.",
      pattern: /\b(you (are )?(lying|lie|a liar|hide|hiding)|not (true|the truth)|not believe (you|that|it|this))\b/,
      replies: [{
        leverage: true, events: [flag("called_liar")],
        ...reply("The player says that the merchant is lying. He does not deny it. He offers {offer} coins if the player stops saying that.", [beats([
          merchant("suspicious", "Everyone lies before noon. {offer} coins, and you stop saying that."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "secret", hint: "The player says that they know his secret or know what he does.",
      pattern: /\byour secret\b|\bknow what you (did|do)\b|\b(anne|colette)\b/,
      replies: [{
        leverage: true,
        ...reply("The player says that they know a secret. The merchant wants to hear nothing about it and offers {offer} coins.", [beats([
          tell("His smile stays, but his eyes go somewhere else."), merchant("suspicious", "Everybody has a secret. {offer} coins, and I don't ask about yours."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "guards", hint: "The player wants the truth about the sacks or threatens to tell the guards or other people.",
      pattern: /\b(guards?|police|soldiers?|the truth|tell (to )?(every(one|body)|people|them|somebody|someone|the \w+))\b/,
      unless: /\btell them\b.*\bcarry\b/,
      replies: [{
        leverage: true, events: [trust(-1)],
        ...reply("The player wants the truth or speaks of the guards. The merchant gets nervous, lowers his voice and offers {offer} coins for no more questions.", [beats([
          tell("He looks left. He looks right."),
          merchant("concerned", "The guards don't like Englishmen, my friend. {offer} coins, and no more questions."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "rolf", hint: "The player asks who Rolf is, or says his name.", pattern: /\brolf\b/,
      replies: [reply("Rolf is the merchant's strong man. He carries what does not want to be carried, and he runs after people who run.", [beats([
        merchant("neutral", "My strong man. He runs after people who run away with my coins."),
      ], PRICE_HINTS)], { question: "{offer} coins. Well?" })],
    },
    {
      id: "says_double", hint: "The player says that he pays double, but does not know why.", pattern: /\b(pay|paid|pays|paying) (me )?(double|twice)\b/, when: [{ flag: "knows_weakness", is: false }],
      replies: [reply("The merchant wants to know who says that he pays double.", [beats([
        merchant("suspicious", "Double? Who says that? Jeanne talks too much."),
      ], SACK_HINTS)], { question: "{offer} coins. Well?" })],
    },
    {
      id: "someone", hint: "The player says or asks if a person is in the sack, saw a hand, or says that it is no rat.",
      pattern: /\b(saw a (hand|finger|face|foot|leg)|a (small |little )?hand\b|fingers?|who is|person|people in|human|child|kid|boy|girl|(somebody|someone|man|woman) (is )?(in|there)|not (a |the )?rats?|too big|big (for )?(a )?rat)\b/,
      unless: /\bwho is (he|she|paying|coming|your)\b|\b(my|i have|i had|we have|he has|she has) (\w+ ){0,2}(child|kid|boy|girl)\b|\bone person\b|\bi am (a |an |only a )?(\w+ )?(person|human|boy|girl)\b/,
      replies: [{
        leverage: true, events: [flag("asked_about_sack")],
        ...reply("The player thinks that it is not a rat. The merchant says the player hit their head, pulls a cloth over the sack and offers {offer} coins.", [beats([
          merchant("suspicious", "You hit your head this morning, remember?"),
          tell("He pulls a cloth over the sack. His hands are too fast."),
          merchant("concerned", "{offer} coins. Look at me, not at the sack."),
        ], SACK_HINTS)]),
      }],
    },
    {
      id: "moved", hint: "The player noticed that a sack moved or made a noise, thinks something is alive in it, or does not want to carry that one.",
      pattern: /\b(mov(e|es|ed|ing)|noise|sound|voice|hear something|alive|living|animals?|cat|dog|breath\w*|wind|(that|this) sack (is )?(\w+ )?(strange|warm|different)|something (is )?in|(not|carry) (that|the moving) (sack|one))\b/,
      replies: [
        reply("The merchant says it was rats that love grain, and moves in front of the sack.", [beats([
          merchant("neutral", "Rats. They love grain."), tell("He moves, only one step. Now he is between you and that sack."),
        ], SACK_HINTS)], { events: [flag("asked_about_sack")] }),
        {
          leverage: true, events: [flag("asked_about_sack")],
          ...reply("The player does not believe the story about rats. The merchant offers {offer} coins if the player forgets it.", [beats([
            merchant("suspicious", "You have good eyes. Too good. {offer} coins, and you saw nothing."),
          ], SACK_HINTS)]),
        },
      ],
    },
    {
      id: "look_inside", hint: "The player wants to look into a sack, touch it or open it.",
      pattern: /\b(want to|let me|can i|may i|could i) (see|open|touch|check|look at) (it|that|this|them)\b|\b(look|see|open|touch|check|show)\b.*\b(inside|in (the|that|it)|sacks?|them)\b|\bopen\b/, unless: /\bnot (open|look|touch)\b/,
      replies: [reply("The merchant steps in front of the sacks and forbids it. His hand is shaking a little.", [beats([
        merchant("angry", "Touch that sack and you get nothing."), tell("He says it quietly. But his hand is shaking."),
      ], SACK_HINTS)], { events: [flag("asked_about_sack")] })],
    },
    {
      id: "contents", hint: "The player asks what is in the sacks.",
      pattern: /\bwhat (is|are|do you have|have you got|do i carry|will i carry|am i carrying)\b.*\b(in|inside|sacks?|carry|this|these|that|them|it)\b|\bwhat is really\b|\bin(side)? (the|that|this|these|those) (last |big )?sacks?\b|\bis inside\b|\bgrain\b/,
      replies: [
        reply("The merchant says it is only grain and asks why the player wants to know.", [beats([
          merchant("suspicious", "Grain. Only grain."),
        ], ["Because one of them...", "I want to see...", "All right, I'll take it."])],
        { events: [flag("asked_about_sack")], question: "Why do you ask?" }),
        reply("The merchant repeats that it is grain, sharply, and goes back to the price.", [beats([
          merchant("angry", "I said grain."),
        ], SACK_HINTS)], { question: "My price is {offer} coins, not a story." }),
      ],
    },
    {
      id: "meal", hint: "The player asks about the food.",
      pattern: /\b(meal|food|soup|bread|eat)\b/,
      replies: [reply("The merchant promises hot soup after the work, made by his wife. He says it is not good.", [beats([
        merchant("neutral", "Hot soup, after the work. My wife makes it. It's not good, but it's hot."),
      ], WORK_HINTS)])],
    },
    {
      id: "weight", hint: "The player asks how heavy the sacks are, how many there are, or whether someone or something helps.",
      pattern: /\bhow (much |many )?(heavy|many|big|kilos?)\b|\balone\b|\bhelp me\b|\b(help|carry|come|work|lift)\b.*\bwith me\b|\bwho (else|helps|carries)\b|\b(are (they|the sacks|these)|is (it|this|that)) (very |too |so )?heavy\b|\bonly (\d+|one|two|three|four|five) sacks?\b|\bcarry (only )?([1-57-9]|one|two|three|four|five)\b|\bwhy do not you\b|\b(your|the|a) (horse|cart)\b/,
      unless: /\bhow (much |many )(time|hours|minutes|money)\b/,
      replies: [
        reply("Six heavy sacks, and the player carries them alone. The merchant has a bad back, he says.", [beats([
          merchant("neutral", "Six. Heavy. And you carry them alone. My back is old."),
        ], ["They are heavy, so...", "I can't carry...", "All right, I'll take it."])]),
        reply("The merchant says that the horse is older than his back, and that this is why he pays someone.", [beats([
          merchant("neutral", "The horse is older than my back. That's why I pay you."),
        ], WORK_HINTS)]),
      ],
    },
    {
      id: "start", hint: "The player asks when the work starts.",
      pattern: /\bwhen (do |will |can |should |does )?(we|i|it) (start|leave|go|begin|come)\b/,
      replies: [reply("The merchant wants to start now.", [beats([
        merchant("neutral", "Now. When you stop talking."),
      ], WORK_HINTS)])],
    },
    {
      id: "distance", hint: "The player asks where the warehouse is, or how far or how long it is.",
      pattern: /\bhow (far|long|many (minutes|hours|km|kilometers|miles)|much time)\b|\b(is|are) (it|the warehouse|they) (very |too )?(far|near|close)\b|\bwhere (is|are we|do|will i (go|carry))\b|\bwarehouse\b/,
      replies: [reply("The warehouse is behind the church, ten minutes away.", [beats([
        merchant("neutral", "Behind the church. Ten minutes. More, if you talk."),
      ], WORK_HINTS)])],
    },
    {
      id: "when_paid", hint: "The player asks when they get the money, or wants some of it now.",
      pattern: /\bwhen\b.*\b(pay|money|coins?|paid)\b|\b(pay|money|coins?|paid|half) (me )?(now|first|before)\b|\bpay (me )?(now|first|before)\b|\bin advance\b/,
      replies: [reply("The merchant pays one coin now and the rest after the work.", [beats([
        merchant("neutral", "One coin now, so you don't run. The rest when the work is done."),
      ], PRICE_HINTS)])],
    },
    {
      id: "price", hint: "The player asks how much the merchant pays.",
      pattern: /\bhow much\b|\bwhat (is|was) (the|your) (price|offer)\b|\bwhat do you pay\b/, unless: /\bhow much (heavy|time)\b/,
      replies: [
        reply("The merchant says his price again: {offer} coins and a hot meal.", [beats([
          merchant("neutral", "{offer} coins and a hot meal. Counted, not promised."),
        ], PRICE_HINTS)]),
      ],
    },
    {
      id: "only_that", hint: "The player is surprised that the price is so low.",
      pattern: /\b(only|just) (\d+|three|four|five|six)\b|\bjoking\b|^(\d+|three|four|five|six)( coins?)?\W*\?(?! (yes|ok|deal|sure|fine|good|agreed)\b)/,
      replies: [reply("The merchant does not see why he should pay more than {offer} coins, and waits for a reason.", [beats([
        merchant("neutral", "Yes, {offer}. Tell me why it should be more."),
      ], ["Because the sacks are...", "Because I...", "All right, {offer} coins."])])],
    },
    {
      id: "legal", hint: "The player asks if the work is legal, safe or dangerous.",
      pattern: /\b(is|are) (it|this|the work|they) (\w+ )?(legal|illegal|safe|dangerous)\b/,
      replies: [reply("The merchant says that grain is not dangerous, if nobody asks about it.", [beats([
        merchant("suspicious", "Carrying is safe. Asking is dangerous."),
      ], SACK_HINTS)])],
    },
    {
      id: "who", hint: "The player asks who the merchant is.",
      pattern: /\bwho are you\b|\byour name\b|\bwhere are you from\b/,
      replies: [reply("The merchant does not give his name.", [beats([
        merchant("neutral", "The man with the money. That's my name today."),
      ], PRICE_HINTS)])],
    },
    {
      id: "thinking", hint: "The player hesitates or wants time.",
      pattern: /\b(think about|let me (?:think|see)|need to think|i will think|not sure|maybe|perhaps|wait|give me (a|one|five|two|\d) minutes?|come back|not know)\b/, unless: /\bbecause\b/,
      replies: [reply("The merchant is in a hurry and gives the player no time to think.", [beats([
        merchant("concerned", "Think fast. The sun is climbing."),
      ], PRICE_HINTS)], { question: "{offer} coins. Yes or no?" })],
    },
    {
      id: "free", hint: "The player does not want any money.",
      pattern: /\bfor free\b|\bkeep your money\b|\bnot (want|need) (your |any )?money\b/,
      replies: [reply("The merchant does not trust anyone who works for nothing.", [beats([
        merchant("surprised", "Someone who doesn't want money? Now I'm afraid."),
      ], PRICE_HINTS)], { question: "{offer} coins. Yes or no?" })],
    },
    {
      id: "may_ask", hint: "The player says that they have a question, but does not ask it yet.",
      pattern: /\b(have|one|ask) (a |one |you |some |another )*(questions?|condition)\b|\bask (you )?something\b|\bi am listening\b/, unless: /\b(not|never) (\w+ ){0,2}questions?\b|\bgood condition\b/,
      replies: [reply("The merchant lets the player ask one question.", [beats([
        merchant("neutral", "Ask. Quickly."),
      ], ["What is in...?", "How much...?", "Where...?"])])],
    },
    {
      id: "hello", hint: "The player only says hello or tells their name.",
      pattern: /^(hello|hi|hey|good (morning|day))\b|\bmy name is\b/,
      replies: [reply("The merchant reminds the player that they have already met, in the mud.", [beats([
        merchant("neutral", "We have met. You were in the mud."),
      ], PRICE_HINTS)], { question: "{offer} coins. What do you say?" })],
    },
  ],
  pressed: reply("The merchant has said all he wants to say about that. He goes back to his offer of {offer} coins.", [
    beats([merchant("suspicious", "You ask too much. {offer} coins. Yes or no?")], PRICE_HINTS),
    beats([merchant("angry", "Enough about that. We were talking about {offer} coins.")], PRICE_HINTS),
  ]),
  echoes: {
    effort: merchant("neutral", "Heavy, yes. That's why I don't carry them."),
    distance: merchant("surprised", "Far? It's ten minutes. You walk like my grandmother."),
    health: merchant("neutral", "The day is young, and you talk like an old man."),
    risk: merchant("suspicious", "Dangerous? Who told you that?"),
    fairness: merchant("neutral", "Too low, not fair, too little. Every stranger says that."),
    need: merchant("concerned", "Everyone needs something this year."),
    skill: merchant("suspicious", "Strong words. We'll see about the arms."),
    friendship: merchant("surprised", "Friends? I met you in the mud."),
    rival: merchant("concerned", "Another merchant? Which one?"),
    other: merchant("neutral", "Hm. That's a reason. Not a good one, but a reason."),
  },
  moves: {
    too_low: reply("The player asks for less than the merchant offered. He is surprised and stays at {offer} coins.", [
      beats([merchant("surprised", "That's less than I said. Are you ill? {offer} coins.")], ["All right, {offer} coins.", "I mean...", "What is in...?"]),
      beats([merchant("suspicious", "Nobody asks for less. {offer} coins. Yes or no?")], ["All right, {offer} coins.", "No, I want...", "What is in...?"]),
    ]),
    not_the_price: reply("The player says no again. The merchant understands: yes to the work, no to {offer} coins. He wants a reason to pay more.", [
      beats([merchant("neutral", "So you want the work, but not the price. Then give me a reason. It's {offer} coins now.")], ["Because the sacks are...", "Because I need...", "I don't want the work."]),
      beats([merchant("concerned", "No, no, no. That's not a reason. {offer} coins.")], ["Because it's...", "All right, {offer} coins.", "I don't want the work."]),
    ]),
    no_answer: reply("The merchant has no answer to that question and goes back to his offer of {offer} coins.", [
      beats([merchant("neutral", "I know prices, not answers. {offer} coins. Well?")], PRICE_HINTS),
      beats([merchant("concerned", "Ask my wife. She knows everything. I know {offer} coins.")], PRICE_HINTS),
      beats([merchant("suspicious", "Questions don't carry sacks. {offer} coins.")], PRICE_HINTS),
    ]),
    agreed: reply("They agree on {offer} coins. The merchant shakes the player's hand and pays 1 coin now. The rest comes after the work.", [beats([
      merchant("neutral", "{offer} coins, then. Here is one of them. The rest when the work is done."),
      tell("His hand is cold, and he holds yours a little too long."),
    ])], { ends: "agreed" }),
    counter: reply("The player gave a reason. The merchant raises his offer to {offer} coins.", [
      beats([merchant("neutral", "Hm. {offer} coins.")], ["I also need more because...", "All right, {offer} coins.", "Why did that sack...?"]),
      beats([merchant("concerned", "You are expensive. {offer} coins, then.")], ["All right, {offer} coins.", "One more, because...", "What is in...?"]),
    ]),
    needs_reason: reply("The player asks for more but gives no reason. The merchant stays at {offer} coins and asks why he should pay more.", [
      beats([merchant("suspicious", "A number is not a reason. Why should I pay more than {offer} coins?")], ["Because the sacks are...", "Because it's...", "Because I need..."]),
      beats([merchant("neutral", "More, more. Everybody wants more. Give me a reason.")], ["Because the sacks are...", "Because I'm...", "It's dangerous, because..."]),
    ]),
    holds_price: reply("The merchant hears the reason, but he will not go above {offer} coins now.", [
      beats([merchant("neutral", "I hear you. It's still {offer} coins.")], ["All right, {offer} coins.", "But I also...", "Then what is in...?"]),
      beats([merchant("concerned", "{offer} coins is a good price. Ask anyone here.")], ["All right, {offer} coins.", "No, it's not...", "Tell me the truth about..."]),
    ]),
    heard_that: reply("The player repeats a reason the merchant has already heard. He wants a different one, and stays at {offer} coins.", [
      beats([merchant("suspicious", "You said that already. Do you have another reason? {offer} coins.")], ["Yes. It's also...", "I need the money for...", "All right, {offer} coins."]),
      beats([merchant("concerned", "The same song again. {offer} coins.")], ["All right, {offer} coins.", "Listen, I...", "Tell me the truth about..."]),
    ]),
    too_high: reply("The player asks for far too much. The merchant laughs without joy. His offer is {offer} coins.", [
      beats([merchant("surprised", "For that money I could buy a donkey, and a donkey doesn't talk. {offer} coins.")], ["Then how about...", "All right, {offer} coins.", "But it's hard, because..."]),
      beats([merchant("surprised", "For that, I want your boots too. {offer} coins.")], ["It's too much work, so...", "All right, {offer} coins.", "I need more because..."]),
      beats([merchant("neutral", "Do I look like a king? {offer} coins.")], ["Then how about...", "All right, {offer} coins.", "I need more because..."]),
    ]),
    offended: reply("The player is rude. The merchant is offended and stays at {offer} coins.", [
      beats([merchant("angry", "Watch your mouth. {offer} coins, and I'm being kind.")], ["I'm sorry. I...", "I didn't mean that.", "All right, {offer} coins."]),
      beats([merchant("angry", "You talk like that to the man with the money?")], ["I'm sorry. I...", "All right, {offer} coins.", "I only want..."]),
    ], { events: [trust(-2), flag("was_rude")] }),
    question: reply("The merchant does not know what to say to that. He waits for an answer to his offer of {offer} coins.", [
      beats([merchant("neutral", "Hm. And my {offer} coins? What do you say?")], PRICE_HINTS),
      beats([merchant("concerned", "The sun is climbing. {offer} coins. Yes, no, or a better idea?")], PRICE_HINTS),
      beats([merchant("suspicious", "We can talk all day, or you can work. {offer} coins.")], PRICE_HINTS),
    ]),
    refused_price: reply("The player says no. The merchant asks if that is a no to {offer} coins, or a no to the work.", [beats([
      merchant("concerned", "No to {offer} coins, or no to the work?"),
    ], ["{offer} coins aren't enough, because...", "I don't want the work.", "I want..."])]),
    last_call: reply("The merchant picks up a sack himself. He says this is the last time: {offer} coins, yes or no.", [beats([
      tell("He bends down and picks up a sack himself. He makes a face."), merchant("angry", "Last time, stranger. {offer} coins. Yes or no?"),
    ], ["Yes. {offer} coins.", "No, goodbye.", "Wait! I need more because..."])]),
    walked_away: reply("The player does not want the work. The merchant loads the sacks himself, angry, and loses a folded paper.", [beats([
      merchant("angry", "Then stay hungry!"), tell("He throws the sacks on the cart himself. All but one. That one he puts down very carefully."),
      tell("A folded paper falls to the ground. He doesn't see it."),
    ])], { ends: "walked_away" }),
    npc_left: reply("The merchant has lost his patience. The deal is off. He leaves in a hurry and loses a folded paper.", [beats([
      merchant("angry", "Enough! I'll do it myself."), tell("He leaves so fast that a folded paper falls from his coat."),
    ])], { ends: "npc_left" }),
  },
  outcomes: {
    agreed: [
      flag("hired"), trust(1),
      { type: "quest_updated", questId: "carry_the_sacks", status: "active" },
      { type: "money_changed", amount: 1, reason: "advance" },
    ],
    walked_away: [flag("refused_job"), { type: "location_changed", locationId: "village_market_empty" }],
    npc_left: [flag("refused_job"), trust(-1), { type: "location_changed", locationId: "village_market_empty" }],
  },
};
