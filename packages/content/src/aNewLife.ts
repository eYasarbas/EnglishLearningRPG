import type { Beat, Expression } from "@rpg/contracts";
import type { AuthoredBeats, DocumentCard, GameEvent, Opening, Reply, World } from "@rpg/engine";

const say = (characterId: string, expression: Expression, text: string): Beat =>
  ({ kind: "line", characterId, expression, text });
const tell = (text: string): Beat => ({ kind: "narration", characterId: null, expression: null, text });
const sound = (text: string): Beat => ({ kind: "sound", characterId: null, expression: null, text });
const beats = (list: Beat[], hintStarters?: string[]): AuthoredBeats => ({ beats: list, hintStarters });

const MERCHANT = "merchant_01";
const merchant = (expression: Expression, text: string) => say(MERCHANT, expression, text);
const trust = (delta: number): GameEvent => ({ type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta });
const flag = (key: string): GameEvent => ({ type: "flag_set", key, value: true });
const reply = (outcome: string, says: AuthoredBeats[], rest: Partial<Reply> = {}): Reply => ({ outcome, says, ...rest });

const COME_HINTS = ["Yes, I'll come.", "No, thank you.", "First, tell me..."];
const PRICE_HINTS = ["I want... because...", "All right, I'll take...", "What is in...?"];

const wrongLine = (text: string) => reply("The line the player chose is normal for a merchant. Time is running out.", [beats([tell(text)])]);

/** The merchant hands over the list. What he says first depends on how the deal was made. */
function handover(when: Opening["when"], first: Beat, note: string): Opening {
  return {
    when,
    outcome:
      `${note} The merchant gives the player his list to carry. He says the sacks must arrive before noon and that nobody ` +
      "may open them. Then he turns away to pay for his horse, and the player has a moment to read the list.",
    events: [
      { type: "fact_revealed", factId: "sacks_due_before_noon", knowerId: "player" },
      { type: "fact_revealed", factId: "sacks_forbidden", knowerId: "player" },
      { type: "item_added", itemId: "cargo_list", count: 1 },
    ],
    fallback: beats([
      first,
      merchant("suspicious", "Take this list to the warehouse with you. Before noon. And you mustn't open the sacks. Not one."),
      tell("He turns away to pay for his horse. You have a moment to read."),
    ]),
  };
}

const theList: DocumentCard = {
  id: "ch1.a_suspicious_offer",
  title: "A Suspicious Offer",
  interaction: "document",
  tension: 4,
  priority: 10,
  requires: [{ flag: "hired" }],
  locationId: "village_market",
  cast: [MERCHANT],
  situation: "The player reads the merchant's cargo list and looks for the line that is strange.",
  deflect: [],
  promptTr: "Listede tuhaf olan satırı bul.",
  document: {
    title: "Cargo list",
    lines: [
      { id: "grain", text: "Six sacks of grain for the warehouse" },
      { id: "water", text: "Water for the last sack, twice a day" },
      { id: "salt", text: "Two barrels of salt, already paid" },
      { id: "noon", text: "Everything must arrive before noon" },
    ],
  },
  suspiciousLineId: "water",
  maxMistakes: 2,
  openings: [
    handover([{ flag: "asked_about_sack" }], merchant("suspicious", "Six sacks of grain. You saw six sacks of grain. Understand?"),
      "The player asked about the sack that moved, and the merchant has not forgotten it."),
    handover([{ flag: "was_rude" }], merchant("angry", "You have a quick mouth. Today it stays shut."),
      "The merchant still remembers that the player was rude."),
    handover([{ var: "agreed_pay", min: 5 }], merchant("neutral", "For that money, you carry AND you keep quiet."),
      "The merchant pays more than he wanted to."),
    handover([{ not: { var: "agreed_pay", min: 4 } }], merchant("surprised", "Three coins. You didn't even try. Interesting."),
      "The merchant is surprised that the player took his first price."),
    handover(undefined, merchant("neutral", "Good. Now we work."), "The deal is done."),
  ],
  found: reply("The player finds the strange line: one sack needs water twice a day. Grain does not need water. Then a whisper comes from the sacks.", [beats([
    tell("Water? Grain doesn't need water. Animals need water. People need water."),
    sound("A whisper, very close. It comes from the sacks."),
  ])], { ends: "found", events: [{ type: "fact_revealed", factId: "sack_needs_water", knowerId: "player" }] }),
  wrong: {
    grain: wrongLine("Six sacks, and you can see six sacks. That is right. Read again. He is counting his coins."),
    salt: wrongLine("Salt is expensive, but it's only salt. Read again. He is counting his coins."),
    noon: wrongLine("He is in a hurry. You knew that. Read again. He is counting his coins."),
  },
  missed: reply("The merchant comes back and takes the list before the player understands it. A small sound comes from a sack.", [beats([
    merchant("concerned", "Give me that. You carry, I read."),
    sound("Behind you, something in a sack makes a small sound."),
  ])], { ends: "missed", events: [{ type: "item_removed", itemId: "cargo_list", count: 1 }] }),
  outcomes: { found: [flag("found_the_line")], missed: [flag("missed_the_line")] },
};

const theLetter: DocumentCard = {
  id: "ch1.the_dropped_paper",
  title: "The Dropped Paper",
  interaction: "document",
  tension: 3,
  priority: 5,
  requires: [{ flag: "refused_job" }],
  locationId: null,
  cast: [],
  situation: "The player reads a letter that the merchant lost and looks for the line that is strange.",
  deflect: [],
  promptTr: "Mektupta tuhaf olan satırı bul.",
  document: {
    title: "A letter",
    lines: [
      { id: "salt", text: "Thank you for the good salt last month" },
      { id: "noon", text: "Bring the six sacks before noon" },
      { id: "air", text: "Make a small hole in the last sack, for air" },
      { id: "pay", text: "I will pay you when I see them" },
    ],
  },
  suspiciousLineId: "air",
  maxMistakes: 2,
  openings: [
    {
      when: [{ done: "ch1.the_deal" }],
      outcome: "The merchant is gone. The player picks up the paper he lost next to the wall. It is a letter to him.",
      events: [{ type: "item_added", itemId: "letter", count: 1 }],
      fallback: beats([tell("The paper is still there, next to the wall."), tell("You pick it up. It is a letter, and it isn't for you.")]),
    },
    {
      outcome: "The merchant is gone. The player picks up the paper he lost in the mud. It is a letter to him.",
      events: [{ type: "item_added", itemId: "letter", count: 1 }],
      fallback: beats([tell("The cart is gone. The paper is still there, half in the mud."), tell("You pick it up. It is a letter, and it isn't for you.")]),
    },
  ],
  found: reply("The player finds the strange line: one sack has a hole for air. Grain does not need air. Something in that sack is alive.", [beats([
    tell("A hole, for air. You read it again, slowly."),
    tell("Grain doesn't need air. Something in that sack is alive."),
  ])], { ends: "found", events: [{ type: "fact_revealed", factId: "sack_needs_air", knowerId: "player" }] }),
  wrong: {
    salt: wrongLine("He sells salt. Merchants sell salt. Read it again."),
    noon: wrongLine("Six sacks before noon. He is in a hurry, but that is not strange. Read it again."),
    pay: wrongLine("Nobody pays before they see the goods. That is normal. Read it again."),
  },
  missed: reply("The player cannot make sense of the letter and puts it away.", [beats([
    tell("The words swim in front of your eyes. You are too hungry to think. You keep the letter."),
  ])], { ends: "missed" }),
  outcomes: { found: [flag("found_the_line")], missed: [flag("missed_the_line")] },
};

export const aNewLife: World = {
  id: "a_new_life",
  title: "A New Life",
  characters: [
    {
      id: MERCHANT,
      name: "The merchant",
      defaultExpression: "neutral",
      persona:
        "A travelling merchant, about fifty, with a grey beard and a good brown coat. Friendly on the surface, " +
        "always counting. Speaks in short, dry sentences. Dislikes questions and looks over his shoulder often. " +
        "He never begs and rarely says thank you.",
    },
  ],
  locations: [
    { id: "village_road", name: "Village road", description: "a muddy road between bare fields, early morning, cold" },
    { id: "village_market", name: "Village market", description: "a small market square with a loaded cart and six sacks" },
  ],
  facts: [
    { id: "sacks_due_before_noon", statement: "The sacks must reach the warehouse before noon.", secret: false, leakWords: [] },
    { id: "sacks_forbidden", statement: "The merchant does not want anyone to open the sacks.", secret: false, leakWords: [] },
    { id: "sack_needs_water", statement: "The cargo list says that one sack needs water twice a day.", secret: true, leakWords: ["twice a day", "water for", "needs water"] },
    { id: "sack_needs_air", statement: "A letter says that one sack has a hole for air.", secret: true, leakWords: ["for air", "needs air", "breathe"] },
    { id: "child_in_sack", statement: "There is a child in one of the sacks.", secret: true, leakWords: ["child", "boy", "girl", "kid", "brother", "sister", "baby"] },
  ],
  initialState: {
    worldId: "a_new_life",
    money: 10,
    day: 1,
    slot: "morning",
    locationId: "village_road",
    inventory: {},
    relationships: { [MERCHANT]: { trust: 0, fear: 0, respect: 0 } },
    knowledge: { player: [] },
    quests: {},
    flags: {},
    vars: {},
  },
  askBack: reply("The character did not understand the player and asks, in simple words, what they mean.", [
    beats([merchant("neutral", "Say that again, stranger. Slowly.")], ["I mean...", "I want to...", "Yes, I...", "No, I..."]),
    beats([merchant("concerned", "I don't follow you. What do you want to say?")], ["I want...", "I don't want...", "Can you...?"]),
    beats([merchant("suspicious", "Finish your sentence. I'm listening.")], ["I mean...", "Yes, because...", "No, because..."]),
  ]),
  notEnglish: reply("The player spoke a language the character does not know. He looks around nervously and asks for English.", [
    beats([merchant("concerned", "What language is that? Say it in English, before someone hears you.")], ["I want...", "Where...?", "I don't understand..."]),
    beats([merchant("suspicious", "I don't know those words. English, please, and quietly.")], ["Yes, I...", "No, I...", "How much...?"]),
  ]),
  ending: {
    titleTr: "1. bölümün başı bitti",
    nextTr: "Çuvalın içindekiyle tanışacağın sahneler sırada.",
    traces: [
      { when: [{ flag: "hired" }], textTr: "Tüccarla {agreed_pay} gümüşe anlaştın, birini peşin aldın." },
      { when: [{ flag: "refused_job" }], textTr: "Tüccarın işini almadın." },
      { when: [{ flag: "asked_about_sack" }], textTr: "Kıpırdayan çuvalı sordun." },
      { when: [{ done: "ch1.the_deal" }, { flag: "asked_about_sack", is: false }], textTr: "Kıpırdayan çuvalı hiç sormadın." },
      { when: [{ flag: "found_the_line" }], textTr: "Kâğıttaki tuhaf satırı buldun." },
      { when: [{ flag: "missed_the_line" }], textTr: "Kâğıttaki tuhaf satırı kaçırdın." },
      { when: [{ flag: "confronted" }], textTr: "Bildiğini tüccarın yüzüne söyledin." },
      { when: [{ flag: "hid_it" }], textTr: "Bildiğini tüccardan sakladın." },
      { when: [{ flag: "gave_it_back" }], textTr: "Mektubu tüccara geri verdin." },
    ],
  },
  glossary: {
    mud: "çamur", cart: "at arabası", beard: "sakal", stranger: "yabancı", lost: "kaybolmuş; kaybetti", dangerous: "tehlikeli",
    strong: "güçlü", arms: "kollar", sack: "çuval", sacks: "çuvallar", wind: "rüzgâr", warehouse: "depo", carry: "taşımak",
    pay: "ödemek", coin: "madeni para", coins: "madeni paralar", meal: "yemek", soup: "çorba", grain: "tahıl", rats: "sıçanlar",
    guards: "muhafızlar", church: "kilise", heavy: "ağır", cargo: "yük", barrels: "fıçılar", salt: "tuz", noon: "öğle",
    whisper: "fısıltı", voice: "ses", warm: "ılık", donkey: "eşek", patience: "sabır", hunger: "açlık", hungry: "aç",
    knife: "bıçak", fool: "aptal", folded: "katlanmış", letter: "mektup", hole: "delik", hurry: "acele", mustn: "(yap)mamalı",
    alive: "canlı", twice: "iki kez", market: "pazar", village: "köy", lift: "kaldırmak", quiet: "sessiz", shut: "kapalı",
    truth: "gerçek", price: "fiyat", expensive: "pahalı", goods: "mallar", already: "zaten, çoktan", arrive: "varmak",
    english: "İngilizce", englishmen: "İngilizler", offer: "teklif", war: "savaş", nervous: "gergin", neighbour: "komşu",
  },
  cards: [
    {
      id: "ch1.the_stranger",
      title: "The Stranger",
      interaction: "conversation",
      tension: 2,
      priority: 10,
      requires: [],
      locationId: "village_road",
      cast: [MERCHANT],
      situation: "The player has just woken up near a village in Normandy in 1451, hungry and alone. A merchant offers work.",
      deflect: ["If asked why everyone speaks English, say that words can be dangerous here since the war."],
      openings: [{
        outcome:
          "The player wakes up beside a road in Normandy in 1451, cold and hungry, with ten silver coins. " +
          "A merchant with a cart stops, looks the player over, notices the English, and asks if the player is looking for work.",
        fallback: beats([
          tell("Cold mud. Grey sky. You wake up beside a road, and you don't know this place."),
          tell("A cart stops. A man with a grey beard looks down at you."),
          merchant("suspicious", "You look lost, stranger. And you speak English. That's a dangerous thing in Normandy."),
          merchant("neutral", "I need two strong arms today. Are you looking for work?"),
        ], ["Yes, I'm looking for...", "Where am I?", "What kind of work is it?"]),
      }],
      topics: [
        {
          id: "no_memory", hint: "The player does not remember what happened or who they are.",
          pattern: /\b(not|no|never|lost my) (\w+ )?(remember|memory)\b|what happened/,
          replies: [reply("The merchant finds it useful that the player remembers nothing. He asks again about the work.", [beats([
            merchant("neutral", "No memory? Good. Then you can't talk about me."), merchant("suspicious", "But you have two arms. Are you coming?"),
          ], COME_HINTS)])],
        },
        {
          id: "why_english", hint: "The player asks why English is dangerous, or about the war.",
          pattern: /\b(dangerous|danger|the war|english|englishm[ae]n)\b/,
          replies: [reply("The merchant explains quietly: the English lost the war here last year, and people remember.", [beats([
            tell("He looks at the empty road before he answers."),
            merchant("concerned", "The English lost the war here last year. People remember. So speak quietly. Are you coming?"),
          ], COME_HINTS)])],
        },
        {
          id: "where", hint: "The player asks where they are, or what year it is.",
          pattern: /\bwhere (am|are|is)\b|\bwhat (is )?(this|the) (place|year|country|village|day|date)|\bwhat (place|year|country) |\bwhich (country|year|village|place)\b|\bwhen (am|are|is)\b|\bi am lost\b/,
          replies: [
            reply("The merchant says this is Normandy and the year is 1451, and wonders if the player hit their head.", [beats([
              merchant("surprised", "Normandy. The year is 1451. Did you hit your head?"), merchant("neutral", "So. Do you want the work?"),
            ], COME_HINTS)]),
            reply("The merchant points at the village and says the player will find nothing else here for a day's walk.", [beats([
              merchant("neutral", "See that church? That's the village. After that, nothing, for a day. So. Are you coming?"),
            ], COME_HINTS)]),
          ],
        },
        {
          id: "who", hint: "The player asks who the merchant is.",
          pattern: /\bwho are you\b|\byour name\b|\bwhat do you do\b|\bare you (a|the) /,
          replies: [
            reply("The merchant does not want to give his name.", [beats([
              merchant("suspicious", "A man with a cart. That's enough for today. Do you want the work?"),
            ], COME_HINTS)]),
            reply("The merchant still gives no name. He says he buys and sells, and pays honest money.", [beats([
              merchant("neutral", "I buy. I sell. I pay. My name costs extra."),
            ], COME_HINTS)]),
          ],
        },
        {
          id: "food", hint: "The player is hungry, poor, cold or hurt, or asks for food or help.",
          pattern: /\b(hungry|food|bread|eat|meal|thirsty|water|cold|hurts?|sick|ill|help me|no (money|home|house|family)|poor|homeless|starving)\b/,
          replies: [
            reply("The merchant has no pity, but he promises food after the work.", [beats([
              merchant("neutral", "Everyone here is cold and hungry. Work first. Then you eat. Are you coming?"),
            ], COME_HINTS)]),
            reply("The merchant breaks off a small piece of old bread and throws it to the player. The rest comes after the work.", [beats([
              tell("He throws you a piece of bread. It is as hard as a stone."), merchant("neutral", "There. The rest comes after the work."),
            ], COME_HINTS)], { events: [trust(1)] }),
          ],
        },
        {
          id: "pay", hint: "The player asks about the pay.",
          pattern: /\bhow much\b|\b(will|do|can) you pay\b|\b(pay|money|coins?|salary)\b/,
          replies: [reply("The merchant says they will talk about money in the village.", [beats([
            merchant("happy", "Still in the mud, and already talking about money. I like that. We do that in the village. Come?"),
          ], COME_HINTS)])],
        },
        {
          id: "work", hint: "The player asks what the work is, how long it takes, or wants to know more.",
          pattern: /\b(what|which|kind|sort|tell me|more about|how (long|many|hard)|explain)\b.*\b(work|job|do|carry|it|more|sacks?|hours?|need)\b/,
          replies: [
            reply("The merchant explains the work: six heavy sacks, from the market to a warehouse.", [beats([
              merchant("neutral", "Six sacks. Heavy ones. From the market to a warehouse. You carry, I count. Well?"),
            ], COME_HINTS)]),
            reply("The merchant says it is only one morning and he has told enough.", [beats([
              merchant("suspicious", "One morning, two arms, no questions. That's the work. Yes or no?"),
            ], COME_HINTS)]),
          ],
        },
        {
          id: "dont_understand", hint: "The player does not understand the merchant.",
          pattern: /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\brepeat\b|\bagain\b/,
          replies: [reply("The merchant repeats his offer in very simple words.", [beats([
            merchant("neutral", "Slowly, then. I have work. You have no work. You come with me. Yes?"),
          ], ["Yes, I...", "No, I...", "What is...?"])])],
        },
        {
          id: "introduces", hint: "The player says hello or tells their name or where they come from.",
          pattern: /^(hello|hi|hey|good (morning|day))\b|\bmy name\b|\bi am from\b|\bi come from\b/,
          replies: [reply("The merchant nods, tells the player not to say much about themselves here, and asks about the work again.", [beats([
            merchant("suspicious", "Good morning. Don't tell people here too much about yourself. Now, the work. Yes or no?"),
          ], COME_HINTS)])],
        },
      ],
      pressed: reply("The merchant has already answered that. He is losing patience and asks if the player wants the work.", [
        beats([merchant("concerned", "I told you that already. Are you coming, or not?")], COME_HINTS),
        beats([merchant("suspicious", "You ask, I answer, and the sun gets higher. Yes or no?")], COME_HINTS),
      ]),
      patience: {
        turns: 4,
        warning: reply("The merchant picks up the reins. He asks one last time if the player is coming.", [beats([
          tell("He picks up the reins. The horse lifts its head."), merchant("concerned", "Last time, stranger. Are you coming with me?"),
        ], COME_HINTS)]),
        closing: reply("The merchant gives up and drives away without the player. A folded paper falls from his cart.", [beats([
          merchant("neutral", "No answer is also an answer."), tell("The cart rolls away. Something white falls from it into the mud."),
        ])], { ends: "refused" }),
      },
      reactions: [
        {
          id: "threat", when: { intents: ["threaten"] }, ends: "refused",
          events: [trust(-4), { type: "relationship_changed", npcId: MERCHANT, axis: "fear", delta: 3 }],
          ...reply("The player threatens the merchant. He steps back, calls the player a fool, and drives away. A folded paper falls from his cart.", [beats([
            tell("The merchant's hand moves to his knife. Then he laughs, but his eyes don't."),
            merchant("angry", "Last year people here killed Englishmen for less. Good luck, fool."),
            tell("The cart rolls away. Something white falls from it into the mud."),
          ])]),
        },
        {
          id: "rude", when: { tones: ["rude"] }, events: [trust(-2), flag("was_rude")],
          ...reply("The player is rude. The merchant is not impressed, but he still needs a worker and asks once more, coldly.", [
            beats([merchant("neutral", "Maybe. And you are the one in the mud. Do you want the work or not?")], ["I'm sorry. I...", "Yes, I want...", "No, I don't..."]),
            beats([merchant("angry", "Careful. I can find another pair of arms.")], ["I'm sorry. I...", "Yes, I'll come.", "No, thank you."]),
          ]),
        },
        {
          id: "accepts", when: { intents: ["accept"] }, ends: "interested", events: [trust(1)],
          ...reply("The player wants the work. The merchant nods and leads the player to the market, where the sacks are waiting.", [beats([
            merchant("happy", "Good. You don't waste time."),
            tell("You follow his cart into the village. People stop talking when you pass."),
          ])]),
        },
        {
          id: "refuses", when: { intents: ["refuse", "leave"] }, ends: "refused",
          ...reply("The player says no. The merchant shrugs and drives on. A folded paper falls from his cart.", [beats([
            merchant("neutral", "As you like. Hunger will change your mind."),
            tell("The cart rolls away. Something white falls from it into the mud."),
          ])]),
        },
        {
          id: "names_price", when: { intents: ["offer"] },
          ...reply("The player already names a price. The merchant is amused and says they will talk about money in the village, if the player comes.", [
            beats([merchant("happy", "Still in the mud, and already naming a price! We talk about money in the village. Are you coming?")], COME_HINTS),
            beats([merchant("neutral", "Money comes later. First your feet. Are you coming?")], COME_HINTS),
          ]),
        },
        {
          id: "unclear",
          ...reply("The merchant cannot tell if that was a yes or a no. He asks for a clear answer.", [
            beats([merchant("neutral", "Is that a yes? I can't tell.")], COME_HINTS),
            beats([merchant("suspicious", "Many words, no answer. Do you want the work?")], COME_HINTS),
            beats([merchant("concerned", "Yes or no, stranger. It's a small word.")], COME_HINTS),
          ]),
        },
      ],
      outcomes: { interested: [flag("met_merchant")], refused: [flag("refused_job")] },
    },
    {
      id: "ch1.the_deal",
      title: "The Deal",
      interaction: "negotiation",
      tension: 3,
      priority: 10,
      requires: [{ flag: "met_merchant" }],
      locationId: "village_market",
      cast: [MERCHANT],
      npcId: MERCHANT,
      situation: "The player negotiates the pay for carrying six heavy sacks to a warehouse. The merchant offered three silver coins.",
      deflect: ["If asked what is in the sacks, say it is only grain.", "If asked why a sack moved, say it was rats."],
      rules: { limits: [3, 5, 6], patience: 3, payVar: "agreed_pay" },
      openings: [{
        outcome:
          "In the market the merchant shows six heavy sacks. He offers 3 coins and hot food for carrying them to the warehouse. " +
          "The player sees one of the sacks move, only for a moment.",
        fallback: beats([
          tell("Six big sacks lie next to a wall. One of them moves. Or was it the wind?"),
          merchant("neutral", "Six sacks. You carry them to the warehouse. I pay 3 coins and a hot meal. What do you say?"),
        ], ["3 coins aren't enough, because...", "That sack is...", "How far is it?"]),
      }],
      topics: [
        {
          id: "guards", hint: "The player wants the truth about the sacks or threatens to tell the guards.",
          pattern: /\b(guards?|police|the truth|you (are|re) (lying|hiding)|i (will )?tell (everyone|people|them|somebody|someone))\b/,
          replies: [{
            leverage: true, events: [flag("asked_about_sack"), trust(-1)],
            ...reply("The player wants the truth or speaks of the guards. The merchant gets nervous, lowers his voice and offers {offer} coins for no more questions.", [beats([
              tell("He looks left. He looks right."),
              merchant("concerned", "The guards don't like Englishmen, my friend. {offer} coins, and no more questions."),
            ], PRICE_HINTS)]),
          }],
        },
        {
          id: "look_inside", hint: "The player wants to look into a sack, touch it or open it.",
          pattern: /\b(look|see|open|touch|check|show)\b.*\b(inside|in|sacks?|it|them|one)\b|\bopen\b/,
          replies: [reply("The merchant steps in front of the sacks and forbids it. His hand is shaking a little.", [beats([
            merchant("angry", "Touch that sack and you get nothing."), tell("He says it quietly. But his hand is shaking."),
          ], PRICE_HINTS)], { events: [flag("asked_about_sack")] })],
        },
        {
          id: "moved", hint: "The player noticed that a sack moved or made a noise, or thinks something is alive in it.",
          pattern: /\b(mov(e|es|ed|ing)|noise|sound|voice|alive|living|animals?|cat|dog|somebody|someone|person|people in|child|breath\w*|wind)\b/,
          replies: [
            reply("The merchant says it was rats that love grain, and moves in front of the sack.", [beats([
              merchant("neutral", "Rats. They love grain."), tell("He moves, only one step. Now he is between you and that sack."),
            ], PRICE_HINTS)], { events: [flag("asked_about_sack")] }),
            {
              leverage: true, events: [flag("asked_about_sack")],
              ...reply("The player does not believe the story about rats. The merchant offers {offer} coins if the player forgets it.", [beats([
                merchant("suspicious", "You have good eyes. Too good. {offer} coins, and you saw nothing."),
              ], PRICE_HINTS)]),
            },
          ],
        },
        {
          id: "contents", hint: "The player asks what is in the sacks.",
          pattern: /\bwhat (is|are|do you have|have you got|do i carry|will i carry|am i carrying)\b.*\b(in|inside|sacks?|carry|this|these|that|them|it)\b|\bin(side)? (the|that|this|these|those) sacks?\b|\bgrain\b/,
          replies: [
            reply("The merchant says it is only grain and asks why the player wants to know.", [beats([
              merchant("suspicious", "Grain. Only grain. Why do you ask?"),
            ], ["Because one of them...", "I want... because...", "All right, I'll take..."])], { events: [flag("asked_about_sack")] }),
            reply("The merchant repeats that it is grain, sharply, and goes back to the price of {offer} coins.", [beats([
              merchant("angry", "I said grain. My price is {offer} coins, not a story."),
            ], PRICE_HINTS)]),
          ],
        },
        {
          id: "meal", hint: "The player asks about the food.",
          pattern: /\b(meal|food|soup|bread|eat)\b/,
          replies: [reply("The merchant promises hot soup after the work, made by his wife. He says it is not good.", [beats([
            merchant("neutral", "Hot soup, after the work. My wife makes it. It's not good, but it's hot."),
          ], PRICE_HINTS)])],
        },
        {
          id: "distance", hint: "The player asks where the warehouse is, or how far or how long it is.",
          pattern: /\bhow (far|long|many (minutes|hours|km|kilometers|miles))\b|\b(is|are) (it|the warehouse|they) (very |too )?(far|near|close)\b|\bwhere\b|\bwarehouse\b/,
          replies: [reply("The warehouse is behind the church, ten minutes away.", [beats([
            merchant("neutral", "Behind the church. Ten minutes. More, if you talk."),
          ], PRICE_HINTS)])],
        },
        {
          id: "weight", hint: "The player asks how heavy the sacks are, how many there are, or whether someone helps.",
          pattern: /\bhow (heavy|many|big)\b|\balone\b|\b(help|with) me\b|\bwho (else|helps|carries)\b|\bare (they|the sacks) heavy\b/,
          replies: [reply("Six heavy sacks, and the player carries them alone. The merchant has a bad back, he says.", [beats([
            merchant("neutral", "Six. Heavy. And you carry them alone. My back is old."),
          ], ["They are heavy, so...", "I want... because...", "All right, I'll take..."])])],
        },
        {
          id: "when_paid", hint: "The player asks when they get the money.",
          pattern: /\bwhen\b.*\b(pay|money|coins?|paid)\b|\b(pay|money|coins?) (me )?(now|first|before)\b/,
          replies: [reply("The merchant pays one coin now and the rest after the work.", [beats([
            merchant("neutral", "One coin now, so you don't run. The rest when the work is done."),
          ], PRICE_HINTS)])],
        },
        {
          id: "dont_understand", hint: "The player does not understand the merchant.",
          pattern: /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\brepeat\b|\bagain\b/,
          replies: [reply("The merchant repeats his offer of {offer} coins in very simple words.", [beats([
            merchant("neutral", "Simple words, then. You carry six sacks. I give you {offer} coins. Good?"),
          ], ["Yes, that's...", "No, it's not...", "I want..."])])],
        },
      ],
      pressed: reply("The merchant has said all he wants to say about that. He goes back to his offer of {offer} coins.", [
        beats([merchant("suspicious", "You ask too much. {offer} coins. Yes or no?")], PRICE_HINTS),
        beats([merchant("angry", "Enough about that. We were talking about {offer} coins.")], PRICE_HINTS),
      ]),
      echoes: {
        effort: merchant("neutral", "Heavy, yes. That's why I don't carry them."),
        risk: merchant("suspicious", "Dangerous? Who told you that?"),
        fairness: merchant("neutral", "Fair! Nobody in this market is fair."),
        need: merchant("concerned", "Everyone is hungry this year."),
        friendship: merchant("surprised", "Friends? I met you in the mud."),
      },
      moves: {
        agreed: reply("They agree on {offer} coins. The merchant shakes the player's hand and pays 1 coin now. The rest comes after the work.", [beats([
          merchant("neutral", "{offer} coins, then. Here is one of them. The rest when the work is done."),
          tell("His hand is cold, and he holds yours a little too long."),
        ])], { ends: "agreed" }),
        counter: reply("The player gave a reason. The merchant raises his offer to {offer} coins.", [
          beats([merchant("neutral", "Hm. {offer} coins.")], ["I also need more because...", "All right, {offer} coins.", "Why did that sack...?"]),
          beats([merchant("concerned", "You are expensive. {offer} coins, then.")], ["All right, {offer} coins.", "One more, because...", "What is in...?"]),
        ]),
        needs_reason: reply("The player asks for more but gives no reason. The merchant stays at {offer} coins and asks why he should pay more.", [
          beats([merchant("suspicious", "Anyone can say a number. Why should I pay more than {offer} coins?")], ["Because the sacks are...", "Because it's...", "Because I need..."]),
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
        ], ["{offer} coins isn't enough, because...", "I don't want the work.", "I want..."])]),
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
        walked_away: [flag("refused_job")],
        npc_left: [flag("refused_job"), trust(-1)],
      },
    },
    theList,
    {
      id: "ch1.is_something_wrong",
      title: "Is Something Wrong?",
      interaction: "conversation",
      tension: 5,
      priority: 10,
      requires: [{ done: theList.id }],
      locationId: null,
      cast: [MERCHANT],
      situation: "The merchant asks the player if something is wrong. The player may hide what they know, or talk about the sacks and the list.",
      deflect: [],
      openings: [
        {
          when: [{ flag: "found_the_line" }],
          outcome: "The merchant is back. He looks at the list in the player's hand, then at the player's face, and asks if something is wrong.",
          fallback: beats([
            tell("A shadow falls on the paper. He is back."), tell("He looks at the list. Then he looks at your face."),
            merchant("suspicious", "Is something wrong?"),
          ], ["No, nothing. I'm...", "Why does a sack need...?", "Who is in...?"]),
        },
        {
          outcome: "The merchant noticed that the player heard the small sound. He asks if something is wrong.",
          fallback: beats([
            tell("You heard it. And he saw that you heard it."), merchant("suspicious", "Is something wrong?"),
          ], ["No, nothing. I'm...", "I heard something in...", "What was that...?"]),
        },
      ],
      topics: [
        {
          id: "calm", hint: "The player says that nothing is wrong, or hides what they know.",
          pattern: /\b(nothing|no problem|everything is|all (is )?(good|ok|okay|fine|right)|i am (fine|ok|okay|good|ready|just tired|tired)|(did|do|have) not (hear|see|heard|seen|know|understand)|not wrong)\b|^no[.! ]*$/,
          replies: [reply(
            "The player hides what they know. The merchant says good, but does not believe it. The player lifts the first sack. It is warm. " +
            "A very small voice whispers: please.",
            [beats([
              merchant("neutral", "Good."), tell("He doesn't believe you. But the sun is high, and he has no time."),
              tell("You lift the first sack. It is heavy. And it is warm."), sound("A very small voice, close to your ear: \"Please.\""),
            ])], { ends: "covered" })],
        },
        {
          id: "confront", hint: "The player talks about the sacks, the water, the list, a noise, or says that the merchant hides something.",
          pattern: /\b(sacks?|water|lists?|paper|line|inside|noise|sound|voice|whisper|mov\w+|alive|someone|somebody|who|hear|heard|read|know|truth|secret|hid\w*|lying|liar|grain|help|open|yes)\b/,
          replies: [reply(
            "The player shows that they know something. The merchant stops smiling and says the player can read. He looks at the road. " +
            "Nobody is there. Behind him, one of the sacks is standing up.",
            [beats([
              tell("He stops smiling."), merchant("suspicious", "So you can read."),
              tell("He looks at the road behind you. Nobody is there."), tell("Behind him, one of the sacks is standing up."),
            ])], { ends: "confronted" })],
        },
      ],
      pressed: reply("The merchant waits for an answer.", [beats([merchant("suspicious", "Well?")])]),
      patience: null,
      reactions: [
        {
          id: "attack", when: { intents: ["threaten"] }, ends: "confronted",
          ...reply("The player threatens the merchant. He takes one step back, right against the sacks. Something in the sack takes hold of his coat.", [beats([
            tell("He takes one step back. Now the sacks are right behind him."), merchant("concerned", "Easy. Easy, stranger."),
            tell("Then he looks down. Five small fingers are holding his coat."),
          ])]),
        },
        {
          id: "says_little", ends: "covered",
          ...reply(
            "The merchant looks at the player for a long time and decides to let it go. The player lifts the first sack. It is warm. " +
            "A very small voice whispers: please.",
            [beats([
              tell("He looks at you for a long time."), merchant("neutral", "Strange people, the English. Come. The sacks."),
              tell("You lift the first one. It is heavy. And it is warm."), sound("A very small voice, close to your ear: \"Please.\""),
            ])]),
        },
      ],
      outcomes: { covered: [flag("hid_it")], confronted: [flag("confronted"), trust(-2)] },
    },
    theLetter,
    {
      id: "ch1.he_comes_back",
      title: "He Comes Back",
      interaction: "conversation",
      tension: 5,
      priority: 10,
      requires: [{ done: theLetter.id }],
      locationId: null,
      cast: [MERCHANT],
      situation: "The merchant comes back and asks if the player saw a paper. The player has his letter and may lie, give it back, or talk about it.",
      deflect: [],
      openings: [{
        outcome: "The merchant's cart stops far away. He walks back, looking at the ground. Then he looks at the player and asks if they saw a paper.",
        fallback: beats([
          tell("Far away, the cart stops. He walks back, slowly, and looks at the ground."), tell("Then he looks at you."),
          merchant("suspicious", "I lost a paper. Did you see it?"),
        ], ["No, I didn't see...", "Yes, here is...", "What is in...?"]),
      }],
      topics: [
        {
          id: "confront", hint: "The player talks about what the letter says, the sack, the hole, the air, or something alive.",
          pattern: /\b(sacks?|holes?|air|alive|inside|living|someone|somebody|breath\w*|who is|truth|secret|i read)\b/,
          replies: [reply(
            "The player shows that they read the letter. The merchant stops smiling. He looks at the road, nobody is there. " +
            "On the cart behind him, one of the sacks is sitting up.",
            [beats([
              tell("He stops smiling."), merchant("suspicious", "So you can read. That is bad luck. For you."),
              tell("He looks at the road behind you. Nobody is there."), tell("Far behind him, on the cart, one of the sacks is sitting up."),
            ])], { ends: "confronted" })],
        },
        {
          id: "denies", hint: "The player says they saw nothing, or asks what paper he means.",
          pattern: /^no\b|\b(did|do|have) not (see|have|know|find|seen|saw)\b|\bnothing\b|\bwhat paper\b|\bwhich paper\b|\bno paper\b|\bnever\b/,
          replies: [reply(
            "The player says they did not see a paper. The merchant looks at the player's hands, then goes back to his cart. " +
            "From a hole in the last sack on the cart, one small finger points at the player.",
            [beats([
              tell("He looks at your hands. You keep them still."), merchant("neutral", "If you find it, don't read it."),
              tell("He walks back to the cart. From a hole in the last sack, one small finger points at you."),
            ])], { ends: "covered" })],
        },
        {
          id: "gives", hint: "The player gives the paper back or says that they have it.",
          pattern: /\b(yes|here|take it|i (have|found|saw|picked)|this|give|your (paper|letter))\b/,
          replies: [reply(
            "The player gives the letter back. The merchant asks if they read it, does not wait for the answer, and leaves quickly. " +
            "From a hole in the last sack on the cart, one small finger points at the player.",
            [beats([
              tell("He takes it fast. Too fast."), merchant("concerned", "Did you read it?"),
              tell("He doesn't wait for your answer. He almost runs."), tell("On the cart, from a hole in the last sack, one small finger points at you."),
            ])], { ends: "gave", events: [{ type: "item_removed", itemId: "letter", count: 1 }] })],
        },
      ],
      pressed: reply("The merchant waits for an answer.", [beats([merchant("suspicious", "Well?")])]),
      patience: null,
      reactions: [
        {
          id: "attack", when: { intents: ["threaten"] }, ends: "confronted",
          ...reply("The player threatens the merchant. He runs back to his cart, but the cart is moving, and nobody is on it. Only sacks.", [beats([
            tell("He steps back, turns, and runs to his cart."), tell("But the cart is moving. And there is nobody on it. Only sacks."),
          ])]),
        },
        {
          id: "says_little", ends: "covered",
          ...reply("The merchant gets no clear answer. He looks at the player's hands and goes back to his cart. From a hole in the last sack, one small finger points at the player.", [beats([
            merchant("suspicious", "You talk, and you say nothing. I will remember your face."),
            tell("He walks back to the cart. From a hole in the last sack, one small finger points at you."),
          ])]),
        },
      ],
      outcomes: { covered: [flag("hid_it")], confronted: [flag("confronted"), trust(-2)], gave: [flag("gave_it_back"), trust(1)] },
    },
  ],
};
