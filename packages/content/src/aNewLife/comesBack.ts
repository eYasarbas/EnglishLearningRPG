import type { ConversationCard } from "@rpg/engine";
import { tell, beats, MERCHANT, merchant, trust, flag, reply, POINTING } from "./kit";
import { theLetter } from "./letter";
import { NOT_VISITING, VILLAGE_DONE } from "./village";

/** The player does not give the letter back. */
const KEEPS = reply(`The player has the letter and keeps it. The merchant looks around. There are people on the road now, so he lets it go for today. ${POINTING.outcome}`, [beats([
  tell("He takes one step. Then two women come down the road, and he stops."), merchant("angry", "Keep it, then. And keep your mouth shut."), ...POINTING.beats,
])], { ends: "kept" });

const NO_MORE_COINS = reply("The player wants more. The merchant does not go above two coins.", [beats([
  merchant("suspicious", "It's paper, not gold. Two coins. Yes or no?"),
], ["Yes, here is...", "No, I'll keep...", "Why is it...?"])]);

const DID_NOT_READ = reply("The player says they did not or cannot read it. So the merchant knows that the player has the paper. He holds out his hand.", [beats([
  merchant("neutral", "Good. People who don't read live longer."), tell("He holds out his hand. So he knows that you have it."),
], ["Here, take...", "I won't give...", "What will you pay...?"])]);

const READ_THE_LETTER = reply(
  "The player shows that they read the letter. The merchant stops smiling. He looks at the road, nobody is there. " +
  "On the cart behind him, one of the sacks is sitting up. A small hand comes out of it and waves. Do not say whose hand it is.",
  [beats([
    tell("He stops smiling."), merchant("suspicious", "So you can read. That is bad luck. For you."),
    tell("He looks at the road behind you. Nobody is there."), tell("Behind him, on the cart, one of the sacks is sitting up."),
    tell("A small hand comes out of it. It waves at you."),
  ])], { ends: "confronted" });

export const heComesBack: ConversationCard = {
  id: "ch1.he_comes_back",
  title: "He Comes Back",
  interaction: "conversation",
  tension: 5,
  priority: 10,
  requires: [{ done: theLetter.id }, NOT_VISITING, { anyOf: [VILLAGE_DONE, { done: "ch1.the_deal" }] }],
  locationId: "village_street",
  cast: [MERCHANT],
  situation: "The merchant comes back and asks if the player saw a paper. The player has his letter and may lie, give it back, or talk about it.",
  deflect: [],
  openings: [{
    outcome: "The merchant's cart stops a little down the road. He walks back, looking at the ground. Then he looks at the player and asks if they saw a paper.",
    fallback: beats([
      tell("The cart stops, not far down the road. He walks back, slowly, and looks at the ground."), tell("Then he looks at you."),
      merchant("suspicious", "I lost a paper. Did you see it?"),
    ], ["No, I didn't see any...", "Yes, here is...", "What will you pay...?"]),
  }],
  topics: [
    {
      id: "sells", after: "trade", hint: "The player accepts two coins for the paper, or gives it now.",
      // The whole answer must be a yes, because it ends the story.
      pattern: new RegExp(`^(?!.*\\?\\W*$)(?!(?:(?:well|please|sir|then|and|thanks|thank you|because|i need (?:the )?money|i do not (?:need|want) it)(?:[.,! ]+|$))+$)(?:(?:${[
        "yes", "yeah", "yep", "ok", "deal", "it is a deal", "fine", "sure", "good", "agreed", "all right", "of course", "here you go", "that is (?:fine|ok|good)", "i agree with (?:you|the price|that)", "(?:that |it )?sounds good", "i do not (?:need|want) it", "well", "please", "sir", "then", "and", "no problem",
        "thanks", "thank you", "here", "here it is", "here you are", "here is (?:your|the) (?:paper|letter)", "because", "i need (?:the )?money",
        "i (?:will |want to |can )?(?:agree|accept(?: (?:it|your offer|the offer|your price))?|sell (?:it(?: to you)?|the (?:paper|letter)|you the (?:paper|letter))|take (?:it|them|your (?:offer|coins|money)|(?:the )?(?:(?:two|2) )?(?:coins|money)))",
        "take", "(?:you can )?take (?:it|the paper|the letter|your paper|your letter)", "i (?:will )?give (?:it to you|you the (?:paper|letter)|it)", "give me (?:the |my )?(?:two |2 )?(?:coins|money)", "(?:for )?(?:two|2)(?: coins)?",
        "(?:two|2)(?: coins)? (?:is|are) (?:ok|good|fine|enough)",
      ].join("|")})(?:[.,!? ]+|$))+$`),
      replies: [reply(`The player sells the letter. The merchant throws two coins in the mud and takes the letter. ${POINTING.outcome}`, [beats([
        tell("He throws two coins in the mud and takes the letter."), merchant("angry", "Now we never met."), ...POINTING.beats,
      ])], { ends: "sold", events: [{ type: "item_removed", itemId: "letter", count: 1 }, { type: "money_changed", amount: 2, reason: "sold the letter" }] })],
    },
    {
      id: "haggles", after: "trade", hint: "The player wants more than two coins for the paper.",
      pattern: /\b(more|not (\w+ )?enough|too (little|low|few|cheap|small)|cheap|(?!2\b)\d+|three|four|five|six|seven|eight|nine|ten|twenty|hundred|(bad|better|good) price|very (little|low)|money first|i (want|need) (?!to (keep|sell|go|leave|read)\b|(it|this|that|my|nothing|no|the (paper|letter)|(the |your )?(two )?(coins|money)(?! first))\b))\b/,
      unless: /\b(keep|sacks?|holes?|air|tell me|take (it|the|your)|not (\w+ )?(sell|sale)|child|kid|someone|somebody|alive|i (have )?read|guards?|no more|any ?more|here (it )?(is|you are))\b|\?|\b(?<!not )enough\b/,
      replies: [
        NO_MORE_COINS,
        reply("The player still wants more. The merchant says it is his last word: two coins.", [beats([
          merchant("angry", "Two. That's my last word. Yes or no?"),
        ], ["Yes, here is...", "No, I'll keep...", "Why is it...?"])]),
        KEEPS,
      ],
    },
    {
      id: "no_sale", after: "trade", hint: "The player does not want two coins and keeps the paper.",
      pattern: /^(no|nope|never)\b|\bnot (enough|sell|give)\b/, unless: /\b(coins?|\d+|three|four|five|six|ten|more|no problem|take (it|the|your)|here|sacks?|holes?|air|can not\W*$|(not|never) (\w+ )?(see|seen|saw|have|find))\b|\bcan not\W*$|\?/,
      replies: [KEEPS],
    },
    {
      id: "why_give", hint: "The player asks why they should give the paper, why he wants it or if it is important.",
      pattern: /\bwhy (should|would|must|do|will) i\b|\bwhy (do you|you) (want|need)\b|\bis (it|this|that|the (paper|letter)) (very |so )?important\b/,
      replies: [reply("The merchant says that the paper is his, and wants to know if the player can read.", [beats([
        merchant("suspicious", "Because it's mine. And you can't read it. Or can you?"),
      ], ["Here, take...", "I won't give...", "What will you pay...?"])])],
    },
    {
      id: "can_read", replyTo: "why_give", hint: "The player says that they can read it.",
      pattern: /^(yes\W+)?(of course )?i can( read)?( it)?\W*$/,
      replies: [READ_THE_LETTER],
    },
    {
      id: "cant", replyTo: "why_give", hint: "The player says that they cannot read it.",
      pattern: /^(?=.*[a-z])(no|nope)?\W*(sir\W+)?(i can not( read( it)?)?)?\W*$/,
      replies: [DID_NOT_READ],
    },
    {
      id: "wind", hint: "The player says that the wind, a dog or someone took the paper, or that it is gone.",
      pattern: /\b(wind|flew|fly away|river|(dog|horse|bird|someone|somebody|boy|man) (has |have )?(took|take|taken|ate|has it)|i (ate|burned|lost|threw) it|it is gone)\b/,
      replies: [reply(`The player says the paper is gone. The merchant does not believe it and looks at the player's pocket. ${POINTING.outcome}`, [beats([
        merchant("suspicious", "Gone. Of course."), tell("He looks at your pocket for a long time."), ...POINTING.beats,
      ])], { ends: "covered" })],
    },
    {
      id: "refuses", hint: "The player has the paper but does not want to give it back.",
      pattern: /\b(not|never) (\w+ ){0,3}(give|giving|sell|selling|return|returning)\b|\bi need (it|(this|the) (paper|letter))\b|\b(i will |i want to |i am going to )?keep(ing)? (it|the|your|this)\b|\bit is mine\b|\bmy (letter|paper)\b/,
      replies: [KEEPS],
    },
    {
      id: "trade", hint: "The player wants money or something else for the paper.",
      pattern: /\b(coins?|money|silver|pay|reward|sell|buy|price|how much|what will you give)\b/, unless: /\bnot want (your |any )?money\b/,
      replies: [
        reply("The player wants something for the letter. The merchant offers two coins and holds out his hand.", [beats([
          tell("He takes two coins out of his coat."), merchant("angry", "Two coins. Give it to me."),
        ], ["All right, take...", "No, I want...", "First, tell me..."])]),
        NO_MORE_COINS,
      ],
    },
    {
      id: "shows", after: "saw_it", hint: "The player says yes to showing it, but does not give it yet.",
      pattern: /^(yes|yeah|ok|sure|fine|all right|of course(?! not))( (sir|please|it is in my pocket))?\W*$|\bin my pocket\b/,
      replies: [reply("The player says yes, but holds nothing out. The merchant wants to have the paper in his hand.", [beats([
        tell("He holds out his hand. It stays empty."), merchant("suspicious", "I want paper, not words. Give it to me."),
      ], ["Here, take...", "I won't give...", "What will you pay...?"])]), reply("The merchant keeps his hand out and waits.", [beats([
        tell("His hand is still there, in front of you."), merchant("angry", "Then give it. Now."),
      ], ["Here, take...", "I won't give...", "What will you pay...?"])])],
    },
    {
      id: "what_is_in_it", after: "saw_it", hint: "The player asks what the paper says.", pattern: /\bwhat (is|does) (in it|on it|in the (paper|letter)|it say|the (paper|letter) say)\b/,
      replies: [reply("The merchant says that there are only numbers on it.", [beats([
        merchant("suspicious", "Numbers. Names. Nothing for you. Give it here."),
      ], ["Here, take...", "I won't give...", "What will you pay...?"])])],
    },
    {
      id: "why_show", replyTo: "saw_it", hint: "The player asks why.", pattern: /^why\b/,
      replies: [reply("The merchant says that the paper is his, and wants to know if the player can read.", [beats([
        merchant("suspicious", "Because it's mine. And you can't read it. Or can you?"),
      ], ["Here, take...", "I won't give...", "What will you pay...?"])])],
    },
    {
      id: "cant_read", hint: "The player says that they cannot read or did not read it.",
      pattern: /\b(can not|not know how to|never learned to|did not) read\b/, unless: /\b(take it|here)\b/,
      replies: [DID_NOT_READ],
    },
    {
      id: "confront", hint: "The player talks about what the letter says, the sack, the hole, the air, or something alive.",
      pattern: /\b(sacks?|holes?|air|alive|inside|living|someone|somebody|child|kid|breath\w*|who is|truth|secret|i (have )?read|guards?|soldiers)\b/,
      unless: /\bnot (\w+ )?read\b/,
      replies: [READ_THE_LETTER],
    },
    {
      id: "gives", hint: "The player gives the paper back.",
      pattern: /\b(here (it )?(is|you are)|here$|here[.,!]|take (it(?! easy)|this|(your|the) (paper|letter))|give (it|you)|(paper|letter|it) is yours|this is (your|the) (paper|letter)|is this (it|yours|(your|the) (paper|letter)))\b|^here\b|^yes\W+take\b|^(is it |do you mean |you mean |maybe )?this (one|paper|letter)\W*$/,
      unless: /\b(not|never) (\w+ )?(have|found|find|see|seen|saw|here|take|took|give)\b|\b(can|could|should|may|will|must|do) i\b|\bi (have|found) it (funny|strange|(at|in) (home|the (house|village)))\b|\bnot (think|know|believe|sure)\b.*\byours\b|^(?!.*\b(is this|do you mean|you mean|is it|this (one|paper|letter)\W*$|here (it )?(is|you are)|take it)\b).*\?|\bno paper\b|\bnothing\b/,
      replies: [reply(
        `The player gives the letter back. The merchant asks if they read it, does not wait for the answer, and leaves quickly. ${POINTING.outcome}`,
        [beats([
          tell("He takes it fast. Too fast."), merchant("concerned", "Did you read it?"),
          tell("He doesn't wait for your answer. He almost runs."), ...POINTING.beats,
        ])], { ends: "gave", events: [{ type: "item_removed", itemId: "letter", count: 1 }] })],
    },
    {
      id: "bare_no", after: "trade", hint: "The player says no to two coins in passing.",
      pattern: /^no\b|\bno\W*$/, unless: /\b(not|never) (\w+ )?(see|seen|saw|have|find)\b/,
      replies: [NO_MORE_COINS, KEEPS],
    },
    {
      id: "which", hint: "The player asks what paper he means.",
      pattern: /\b(what|which) (kind of |sort of )?(paper|letter)\b/,
      replies: [reply("The merchant explains: one page, folded, white. He asks again if the player saw it.", [beats([
        merchant("suspicious", "One page. Folded. White. Did you see it, or not?"),
      ], ["No, I didn't see any...", "Yes, here is...", "What will you pay...?"])])],
    },
    {
      id: "denies", hint: "The player says they saw nothing, or asks what paper he means.",
      pattern: /^no\b(?!\W+(problem|i (have|found|saw)(?! (nothing|no)\b)))|\b(did|do|have) not (see|have|know|find|found|seen|saw|your)\b|\b(saw|found|see) nothing\b|^nothing\b|\bno paper\b|\bnever\b|\bnot (here|find|take|took|know this)\b|\bno\W*$/,
      replies: [reply(
        `The player says they did not see a paper. The merchant looks at the player's hands, then goes back to his cart. ${POINTING.outcome}`,
        [beats([
          tell("He looks at your hands. You keep them still."), merchant("neutral", "If you find it, don't read it."), ...POINTING.beats,
        ])], { ends: "covered" })],
    },
    {
      id: "saw_it", hint: "The player says yes, or that they saw it or perhaps know something, but does not give it back yet.",
      pattern: /\b(yes|maybe|perhaps|i saw|i (have )?found|i picked|i have (it|this|your|the|a (paper|letter))|i know|look like|my pocket)\b/,
      replies: [reply("The player knows something about the paper. The merchant comes closer and wants to see it.", [beats([
        tell("He comes closer. You can smell his wet coat."), merchant("concerned", "Where is it? Show me."),
      ], ["Here, take...", "The wind...", "What will you pay...?"])])],
    },
  ],
  pressed: reply("The merchant waits for an answer.", [
    beats([merchant("suspicious", "Well?")]), beats([merchant("angry", "The paper, stranger.")]),
  ]),
  patience: {
    turns: 2,
    warning: reply("That was no answer. The merchant asks again about his paper.", [beats([
      tell("He doesn't move."), merchant("suspicious", "I asked about a paper. Yes or no?"),
    ], ["No, I didn't see any...", "Yes, here is...", "What will you pay...?"])]),
    closing: reply(`The merchant gets no clear answer. He looks at the player's hands and goes back to his cart. ${POINTING.outcome}`, [beats([
      merchant("suspicious", "You talk, and you say nothing. I will remember your face."), ...POINTING.beats,
    ])], { ends: "covered" }),
  },
  reactions: [
    {
      id: "attack", when: { intents: ["threaten"] }, ends: "confronted",
      ...reply("The player threatens the merchant. He runs back to his cart, but the cart is moving, and nobody is on it. Only sacks. A small hand waves from one of them. Do not say whose hand it is.", [beats([
        tell("He steps back, turns, and runs to his cart."), tell("But the cart is moving. And there is nobody on it. Only sacks."),
        tell("From one of them, a small hand waves at you."),
      ])]),
    },
    {
      id: "asks", when: { intents: ["ask"] },
      ...reply("The player answers with a question. The merchant wants to hear about his paper first.", [
        beats([merchant("suspicious", "First my paper. Did you see it?")]),
        beats([merchant("concerned", "You ask a lot, and your hand is in your pocket. The paper?")]),
      ]),
    },
    {
      id: "says_little",
      ...reply("The merchant gets no clear answer and waits.", [
        beats([merchant("suspicious", "That's not an answer.")]), beats([merchant("suspicious", "Well?")]),
      ]),
    },
  ],
  outcomes: {
    covered: [flag("hid_it")], confronted: [flag("confronted"), trust(-2)], gave: [flag("gave_it_back"), trust(1)],
    sold: [flag("sold_it"), trust(-1)], kept: [flag("kept_it"), trust(-2)],
  },
};
