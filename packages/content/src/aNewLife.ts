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
/** After he has said something about the work. */
const JOB_HINTS = ["How much will you...?", "I'm not strong, but...", "OK, I'll come."];
/** After he has said something about the place or the player. */
const LOST_HINTS = ["I need help because...", "Do you know...?", "All right, I'll come."];
const PRICE_HINTS = ["I want more because...", "All right, I'll take it.", "What is in...?"];
/** After he has said something strange about the sacks. */
const SACK_HINTS = ["I think there is...", "I don't believe...", "All right, {offer} coins."];
/** After he has said something about the work. */
const WORK_HINTS = ["That is hard, so...", "I need more because...", "Yes, I'll carry them."];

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

/** How the last scenes close. Each one shows the other half of the bird. */
const WARM_SACK = {
  outcome: "The player lifts the first sack. It is warm. A very small voice whispers: please. A small hand holds out half of a wooden bird. It fits the player's half. Do not say whose hand it is.",
  beats: [
    tell("You lift the first sack. It is heavy. And it is warm."), sound("A very small voice, close to your ear: \"Please.\""),
    tell("A small hand holds something out. Half of a wooden bird. Your half fits."),
  ],
};
const STANDING_SACK = {
  outcome: "He looks at the road. Nobody is there. Behind him, one of the sacks is standing up. A small hand holds out half of a wooden bird. It fits the player's half. Do not say whose hand it is.",
  beats: [
    tell("He looks at the road behind you. Nobody is there."), tell("Behind him, one of the sacks is standing up."),
    tell("A small hand holds something out. Half of a wooden bird. Your half fits."),
  ],
};
const POINTING = {
  outcome: "He goes back to his cart. From a hole in the last sack on the cart, one small finger points at the player. Then the hand shows half of a wooden bird, like the player's. Do not say whose hand it is.",
  beats: [
    tell("He goes back to the cart. From a hole in the last sack, one small finger points at you."),
    tell("Then the hand opens. In it is half of a wooden bird. Like yours."),
  ],
};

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
  "On the cart behind him, one of the sacks is sitting up. A small hand holds out half of a wooden bird. Do not say whose hand it is.",
  [beats([
    tell("He stops smiling."), merchant("suspicious", "So you can read. That is bad luck. For you."),
    tell("He looks at the road behind you. Nobody is there."), tell("Behind him, on the cart, one of the sacks is sitting up."),
    tell("A small hand comes out of it. It is holding half of a wooden bird. Like yours."),
  ])], { ends: "confronted" });

export const aNewLife: World = {
  id: "a_new_life",
  title: "A New Life",
  introTr: "Normandiya, 1451. Çamurun içinde uyanıyorsun. Cebinde on gümüş ve yarım bir tahta kuş var.",
  cover: { locationId: "village_road", mood: "suspicious" },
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
    { id: "village_market_empty", name: "Village market", description: "a small market square, the sacks are gone, the merchant's cart waits at the end of the road" },
  ],
  facts: [
    { id: "sacks_due_before_noon", statement: "The sacks must reach the warehouse before noon.", secret: false, leakWords: [] },
    { id: "sacks_forbidden", statement: "The merchant does not want anyone to open the sacks.", secret: false, leakWords: [] },
    { id: "sack_needs_water", statement: "The cargo list says that one sack needs water twice a day.", secret: true, leakWords: ["twice a day", "water for", "needs water"] },
    { id: "sack_needs_air", statement: "A letter says that one sack has a hole for air.", secret: true, leakWords: ["for air", "needs air", "breath"] },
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
    beats([merchant("neutral", "Say that again, stranger. Slowly.")]),
    beats([merchant("concerned", "I don't follow you. Is that a yes or a no?")]),
    beats([merchant("suspicious", "Your words go left and right. Say it in a short sentence.")]),
  ]),
  unfinished: reply("The player stopped in the middle of a sentence. The character waits for the rest.", [
    beats([merchant("neutral", "Finish your sentence. I'm listening.")]),
    beats([merchant("suspicious", "And? I'm waiting for the end.")]),
  ]),
  notEnglish: reply("The player spoke a language the character does not know. He looks around nervously and asks for English.", [
    beats([merchant("concerned", "I don't know that language. English, and quietly.")]),
    beats([merchant("suspicious", "Those words mean nothing to me. Try again, in English.")]),
  ]),
  phrases: [
    { pattern: /\b(is|calismak|calisma\w*)\b.*\b(istemi\w+|istemem|yapmam)\b/, english: "I don't want the work." },
    { pattern: /\bingilizce\w*\b.*\b(az|kotu|yok|iyi degil|bilmiyorum|bilmem|zayif)\b|\baz (biliyorum|konusuyorum|ingilizce)\b/, english: "My English is not good." },
    { pattern: /\b(gormedim|gormedi)\b/, english: "No, I didn't see it." },
    { pattern: /\b(gordum)\b/, english: "I saw it." },
    { pattern: /\b(duydum)\b/, english: "I heard something." },
    { pattern: /\b(bir sey yok|hicbir sey|sorun yok)\b/, english: "No, nothing is wrong." },
    { pattern: /\bkabul (etmiyorum|etmem)\b/, english: "No, that is not enough." },
    { pattern: /\bkabul\b|\banlastik\b/, english: "Yes, I accept." },
    { pattern: /\bev(e|ime|imize)\b.*\b(gitmek|donmek) isti(yorum|yom)\b/, english: "I want to go home." },
    { pattern: /\bne kadar uzak\b|\buzak mi\b/, english: "How far is it?" },
    { pattern: /\buzak\w*\b/, english: "It is very far." },
    { pattern: /\b(ne|nasil bir) is\b|\bis ne(dir)?\b/, english: "What kind of work is it?" },
    { pattern: /\b(su|susadim)\b.*\b(istiyorum|lazim|var mi|ver\w*)\b|\bsusadim\b/, english: "Can I have some water?" },
    { pattern: /^hayir$/, english: "No." },
    { pattern: /^(evet|tamam|olur|peki)$/, english: "Yes." },
    { pattern: /\b(istemi\w+|istemem|olmaz|hayir|gelmem|gelmi\w+)\b/, english: "No, I don't want that." },
    { pattern: /\b(daha fazla|daha cok|fazla para|yetmez)\b/, english: "I want more money." },
    { pattern: /\bne kadar\b|\bkac (para|gumus)\b/, english: "How much will you pay?" },
    { pattern: /\bpara\w*\b/, english: "I need money." },
    { pattern: /\b(is|calismak)\b.*\b(ariyorum|istiyorum|isterim|lazim)\b|\bcalisirim\b/, english: "Yes, I'm looking for work." },
    { pattern: /\bagir\w*\b/, english: "The sacks are heavy." },
    { pattern: /\b(kipirda|hareket|oynadi|canli)\w*\b/, english: "That sack moved." },
    { pattern: /\bcuval\w*\b/, english: "What is in the sack?" },
    { pattern: /\bnere?de\w*\b|\bneresi\b/, english: "Where am I?" },
    { pattern: /\bkim(sin|siniz|dir|)\b/, english: "Who are you?" },
    { pattern: /\b(anlamadim|anlamiyorum)\b/, english: "I don't understand." },
    { pattern: /\b(bilmiyorum|hatirlamiyorum)\b/, english: "I don't know." },
    { pattern: /\b(acim|aciktim|yemek)\b/, english: "I'm hungry." },
    { pattern: /\byardim\b/, english: "Can you help me?" },
    { pattern: /\b(yorgunum|hastayim)\b/, english: "I'm tired." },
    { pattern: /\b(neden|niye|nicin)\b/, english: "Why?" },
    { pattern: /\b(tamam|evet|olur|peki|geliyorum|gelirim)\b/, english: "Yes, I'll come." },
    { pattern: /\b(merhaba|selam)\b/, english: "Hello. Where am I?" },
  ],
  ending: {
    titleTr: "1. bölümün başı bitti",
    nextTr: "Çuvalın içindekiyle tanışacağın sahneler sırada. Kuşun yarısı neden sende?",
    traces: [
      { when: [{ flag: "hired" }], textTr: "Tüccarla {agreed_pay} gümüşe anlaştın, birini peşin aldın." },
      { when: [{ flag: "refused_job" }], textTr: "Tüccarın işini almadın." },
      { when: [{ flag: "asked_about_sack" }], textTr: "Kıpırdayan çuvalı sordun." },
      { when: [{ done: "ch1.the_deal" }, { flag: "asked_about_sack", is: false }], textTr: "Kıpırdayan çuvalı hiç sormadın." },
      { when: [{ flag: "called_liar" }], textTr: "Tüccara yalancı dedin." },
      { when: [{ flag: "found_the_line" }], textTr: "Kâğıttaki tuhaf satırı buldun." },
      { when: [{ flag: "missed_the_line" }], textTr: "Kâğıttaki tuhaf satırı kaçırdın." },
      { when: [{ flag: "confronted" }], textTr: "Bildiğini tüccarın yüzüne söyledin." },
      { when: [{ flag: "hid_it" }], textTr: "Bildiğini tüccardan sakladın." },
      { when: [{ flag: "took_hush_money" }], textTr: "Susmak için iki gümüş aldın." },
      { when: [{ flag: "gave_it_back" }], textTr: "Mektubu tüccara geri verdin." },
      { when: [{ flag: "sold_it" }], textTr: "Mektubu tüccara iki gümüşe sattın." },
      { when: [{ flag: "kept_it" }], textTr: "Mektubu vermedin. Tüccar bunu biliyor." },
      { when: [], textTr: "Yarım tahta kuşun öbür yarısı çuvaldakinde." },
    ],
  },
  glossary: {
    mud: "çamur", cart: "at arabası", beard: "sakal", stranger: "yabancı", lost: "kaybolmuş; kaybetti", dangerous: "tehlikeli",
    strong: "güçlü", arms: "kollar", sack: "çuval", sacks: "çuvallar", wind: "rüzgâr", warehouse: "depo", carry: "taşımak",
    pay: "ödemek", coin: "madeni para", coins: "madeni paralar", meal: "yemek", soup: "çorba", grain: "tahıl", rats: "sıçanlar",
    guards: "muhafızlar", church: "kilise", heavy: "ağır", cargo: "yük", barrels: "fıçılar", salt: "tuz", noon: "öğle",
    whisper: "fısıltı", voice: "ses", warm: "ılık", donkey: "eşek", patience: "sabır", hunger: "açlık", hungry: "aç",
    knife: "bıçak", fool: "aptal", folded: "katlanmış", letter: "mektup", hole: "delik", hurry: "acele", "mustn't": "(yap)mamalısın, yasak",
    alive: "canlı", twice: "iki kez", market: "pazar", village: "köy", lift: "kaldırmak", quiet: "sessiz", shut: "kapalı",
    truth: "gerçek", price: "fiyat", expensive: "pahalı", goods: "mallar", already: "zaten, çoktan", arrive: "varmak",
    bird: "kuş", wooden: "tahtadan", pocket: "cep", cloth: "bez", half: "yarım", finger: "parmak", fingers: "parmaklar",
    shadow: "gölge", counting: "sayıyor", month: "ay", reins: "dizginler", ditch: "hendek", soldiers: "askerler",
    english: "İngilizce", priest: "rahip", suspicious: "şüpheli", road: "yol", horse: "at", king: "kral", boots: "çizmeler", trust: "güven", englishmen: "İngilizler", offer: "teklif", war: "savaş", nervous: "gergin", neighbour: "komşu",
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
          "The player wakes up beside a road in Normandy in 1451, cold and hungry, with ten silver coins and half of a wooden bird in a pocket. " +
          "A merchant with a cart stops, looks the player over, says that the player talked in their sleep, in English, and asks if the player is looking for work.",
        fallback: beats([
          tell("Cold mud. Grey sky. You wake up beside a road, and you don't know this place. In your pocket: ten silver coins, and half of a wooden bird."),
          tell("A cart stops. A man with a grey beard looks down at you."),
          merchant("suspicious", "You look lost, stranger. And you talk in your sleep, in English. That's a dangerous thing in Normandy."),
          merchant("neutral", "I need two strong arms today. Are you looking for work?"),
        ], ["Yes, I'm looking for...", "Where am I?", "What kind of work is it?"]),
      }],
      topics: [
        {
          id: "dont_understand", hint: "The player does not understand the merchant.",
          pattern: /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\brepeat\b|\b(say|tell) (it |that |me )*again\b|^(sorry |ok )?(what|pardon|excuse me|sorry|huh)\W*$/,
          replies: [reply("The merchant repeats his offer in very simple words.", [beats([
            merchant("neutral", "Slowly, then. I have work. You have no work. You come with me."),
          ], ["Yes, I...", "No, I...", "What is...?"])], { question: "Yes?" })],
        },
        {
          id: "bird", hint: "The player shows or mentions the half of a wooden bird from their pocket.",
          pattern: /\b(bird|wooden|toy|my pocket)\b/,
          replies: [reply("The merchant calls the bird a broken toy, but he looks at it a little too long.", [beats([
            tell("You show him the half bird. He looks at it a little too long."), merchant("suspicious", "A broken toy. Put it away."),
          ], LOST_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "no_memory", hint: "The player does not remember what happened or who they are.",
          pattern: /\b(not|no|never|lost my) (\w+ )?(remember|memory)\b|\bwhat happened\b|\bwho am i\b|\bnot know (my name|who i am)\b/,
          replies: [reply("The merchant finds it useful that the player remembers nothing.", [beats([
            merchant("neutral", "No memory? Good. Then you can't talk about me."), merchant("suspicious", "But you have two arms."),
          ], LOST_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "dream", hint: "The player thinks this is a dream, a joke, or not real.",
          pattern: /\b(dream|dreaming|joke|joking|not real|a film|a movie|a game)\b/,
          replies: [reply("The merchant answers dryly that his feet are too cold for a dream.", [beats([
            merchant("neutral", "If this is a dream, why are my feet so cold?"),
          ], LOST_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "trust", hint: "The player asks if the merchant or the work is honest, legal or safe.",
          pattern: /\b(trust|legal|illegal|honest|safe|thief|kill me|hurt me|police|guards?|(work|job) dangerous|(bad|dangerous) (man|person))\b/, unless: /\bi am (not )?a thief\b|\benglish\b/,
          replies: [reply("The merchant says that he pays and asks no questions, which is more than most people here do.", [beats([
            merchant("suspicious", "I pay, and I ask no questions. Most people here do neither."),
          ], JOB_HINTS)], { question: "Are you coming?" }), reply("The merchant says that honest men are poor, and he is not poor.", [beats([
            merchant("neutral", "Honest men walk. I have a cart."),
          ], JOB_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "bad_english", hint: "The player says that their English is not good.",
          pattern: /\benglish( \w+){0,3} (good|well|bad|little|enough)\b|\b(bad|little) english\b|\bnot speak (good |much )?english\b/,
          replies: [reply("The merchant does not mind the player's weak English. Sacks do not talk.", [beats([
            merchant("neutral", "Good enough. My sacks don't talk."),
          ], COME_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "why_english", hint: "The player asks why English is dangerous, or about the war or languages.",
          pattern: /\b(dangerous|danger|the war|english|englishm[ae]n|speak (turkish|french))\b/, unless: /\bi am (not english|turkish|dangerous)\b/,
          replies: [reply("The merchant explains quietly: the English lost the war here last year, and people remember.", [beats([
            tell("He looks at the empty road before he answers."),
            merchant("concerned", "The English lost the war here last year. People remember. So speak quietly."),
          ], COME_HINTS)], { question: "Are you coming?" }), reply("The merchant says it again: the war. A quiet person lives longer.", [beats([
            merchant("suspicious", "The war, stranger. I told you. Quiet people live longer."),
          ], COME_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "home", hint: "The player wants to go home, to a city, a doctor or to their family.",
          pattern: /\b(go|get|way|back|take me) (back )?home\b|\bmy (home|family|house|friend|phone|brother|sister|wife|husband)\b|\blooking for a (home|house)\b|\b(hospital|doctor|city|town)\b/, unless: /\bmoney\b/,
          replies: [reply("The merchant does not know the player's home. He knows only the way to the market.", [beats([
            merchant("neutral", "I don't know where that is. I know where the market is."),
          ], LOST_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "his_home", hint: "The player asks where the merchant comes from or lives.",
          pattern: /\bwhere (are|do|did) you (come |live|from)|\bwhere is your (home|house|village)\b/,
          replies: [reply("The merchant is always on the road. He comes from the last village.", [beats([
            merchant("neutral", "From the last village. And tomorrow, from this one."),
          ], LOST_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "where", hint: "The player asks where they are, or what year it is.",
          pattern: /\bwhere (am|are|is)\b|\bwhere i am\b|\bwhat (is )?(this|the) (place|year|country|village|day|date)|\bwhat (place|year|country|day|time|is normandy)\b|\bwhich (country|year|village|place)\b|\bwhen (am|are|is)\b|\bi am lost\b|\bfrance\b|\bthis place\b|\bwoke up\b/,
          replies: [
            reply("The merchant says this is Normandy and the year is 1451, and wonders if the player hit their head.", [beats([
              merchant("surprised", "Normandy. The year is 1451. Did you hit your head?"),
            ], LOST_HINTS)], { question: "Well. Do you want the work?" }),
            reply("The merchant points at the village and says the player will find nothing else here for a day's walk.", [beats([
              merchant("neutral", "See that church? That's the village. After that, nothing, for a day."),
            ], LOST_HINTS)], { question: "Are you coming?" }),
          ],
        },
        {
          id: "who", hint: "The player asks who the merchant is or what he does.",
          pattern: /\bwho are you\b|\bwho you are\b|\byour (name|job)\b|\bwhat do you (do|sell)\b|\bare you (a|the) |\babout yourself\b|\bdo you know me\b|\bwho sent you\b|\bold are you\b/,
          replies: [
            reply("The merchant does not want to give his name.", [beats([
              merchant("suspicious", "A man with a cart. That's enough for today."),
            ], JOB_HINTS)], { question: "Do you want the work?" }),
            reply("The merchant still gives no name. He says he buys and sells, and that his name costs extra.", [beats([
              merchant("neutral", "I buy. I sell. I pay. My name costs extra."),
            ], JOB_HINTS)], { question: "Are you coming?" }),
          ],
        },
        {
          id: "too_weak", hint: "The player says that they are too weak, hurt or sick for heavy work.",
          pattern: /\bnot (strong|carry)\b|\b(weak|sick|ill|hurts?)\b|\bmy (arms?|legs?|back|head)\b/, unless: /\bhurt you\b/,
          replies: [reply("The merchant looks at the player's arms and says that two arms are enough.", [beats([
            tell("He looks you up and down, like a horse in a market."), merchant("neutral", "Two arms, two legs. That's enough."),
          ], JOB_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "food", hint: "The player is hungry, poor, tired or cold, or asks for food or help.",
          pattern: /\b(hungry|food|bread|eat|meal|thirsty|water|cold|tired|sleep|help me|need (some )?help|looking for help|no (money|home|house|family)|poor|homeless|starving)\b/,
          replies: [
            reply("The merchant has no pity, but he promises food after the work.", [beats([
              merchant("neutral", "Everyone here is cold and hungry. Work first. Then you eat."),
            ], LOST_HINTS)], { question: "Are you coming?" }),
            reply("The merchant breaks off a small piece of old bread and throws it to the player. The rest comes after the work.", [beats([
              tell("He throws you a piece of bread. It is as hard as a stone."), merchant("neutral", "There. The rest comes after the work."),
            ], LOST_HINTS)], { events: [trust(1)] }),
          ],
        },
        {
          id: "pay", hint: "The player asks about the pay.",
          pattern: /\bhow much\b|\b(will|do|can) you pay\b|\b(pay|money|coins?|salary)\b/,
          replies: [reply("The merchant says they will talk about money in the village.", [beats([
            merchant("happy", "Still in the mud, and already talking about money. I like that. We do that in the village."),
          ], COME_HINTS)], { question: "Coming?" })],
        },
        {
          id: "work", hint: "The player asks what the work is, how hard or long it is, when it starts, or wants to know more.",
          pattern: /\b(what|which|kind|sort|tell me|more about|how (long|many|hard)|explain|is it)\b.*\b(work|job|do|carry|it|more|sacks?|hours?|need|hard|details)\b|\bwhen (will|do|can) (i|we) (start|begin)\b|\bwhat should i do\b/,
          unless: /\bwant from me\b|\bmean\b/,
          replies: [
            reply("The merchant explains the work: six heavy sacks, from the market to a warehouse, this morning.", [beats([
              merchant("neutral", "Six sacks. Heavy ones. From the market to a warehouse, now. You carry, I count."),
            ], JOB_HINTS)], { question: "Well?" }),
            reply("The merchant says it is only one morning and he has told enough.", [beats([
              merchant("suspicious", "One morning, two arms, no questions. That's the work."),
            ], JOB_HINTS)], { question: "Yes or no?" }),
          ],
        },
        {
          id: "why_me", hint: "The player asks why the merchant wants them, or why they should come.",
          pattern: /\bwhy (me|should i|do you (need|want)|are you asking)\b|\bwhat do you want\b/,
          replies: [reply("The merchant says the player is here and has two arms, and nobody else is on the road.", [beats([
            merchant("neutral", "You are here, you have two arms, and nobody will ask about you."),
          ], JOB_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "thinking", hint: "The player hesitates, wants to think, or is not sure.",
          pattern: /\b(think|not sure|maybe|perhaps|depends|wait|not know|yes and no)\b/,
          replies: [reply("The merchant tells the player to think while walking.", [beats([
            merchant("neutral", "Think with your feet. It's warmer."),
          ], COME_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "thanks", hint: "The player only thanks the merchant.",
          pattern: /^(ok |oh )?(thank you|thanks?)\b/,
          replies: [reply("The merchant wants to be thanked after the work.", [beats([
            merchant("neutral", "Thank me after the work."),
          ], COME_HINTS)], { question: "Are you coming?" })],
        },
        {
          id: "may_ask", hint: "The player says that they have a question, but does not ask it yet.",
          pattern: /\b(have|one|ask) (a |one |you |some |another )*(questions?|condition)\b|\bask (you )?something\b|\bi am listening\b/, unless: /\b(not|never) (\w+ ){0,2}questions?\b|\bgood condition\b/,
          replies: [reply("The merchant lets the player ask one question.", [beats([
            merchant("neutral", "Ask. Quickly."),
          ], ["What is in...?", "How much...?", "Where...?"])])],
        },
        {
          id: "introduces", hint: "The player says hello, thanks him, or tells their name or where they come from.",
          pattern: /^(hello|hi|hey|good (morning|day|evening))\b|\bmy name\b|\bi am (from|turkish|not from|a|an)\b|\bi (come|came) from\b|\bnice to meet\b|\bhow are you\b/,
          replies: [reply("The merchant nods and tells the player not to say much about themselves here.", [beats([
            merchant("suspicious", "Good morning. Don't tell people here too much about yourself."),
          ], COME_HINTS)], { question: "Now, the work. Yes or no?" })],
        },
      ],
      pressed: reply("The merchant does not want more questions. He is losing patience and asks if the player wants the work.", [
        beats([merchant("concerned", "Enough questions. Are you coming, or not?")], COME_HINTS),
        beats([merchant("suspicious", "You ask, I answer, and the sun gets higher. Yes or no?")], COME_HINTS),
      ]),
      patience: {
        turns: 5,
        warning: reply("The merchant picks up the reins. He is leaving, and wants to hear a yes or a no.", [beats([
          tell("He picks up the reins. The horse lifts its head."), merchant("concerned", "I'm leaving, stranger. Say yes, or say no."),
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
          ]), beats([
            merchant("neutral", "Good. You ask first, and then you work. I can live with that."),
            tell("You follow his cart into the village. People stop talking when you pass."),
          ]), beats([
            merchant("happy", "Finally! My horse was falling asleep."),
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
          id: "asks", when: { intents: ["ask"] },
          ...reply("The merchant has no answer to that question, or does not want to give one.", [
            beats([merchant("neutral", "Ask me on the road.")], COME_HINTS),
            beats([merchant("suspicious", "I sell salt, not answers.")], COME_HINTS),
            beats([merchant("concerned", "That's a question for a priest.")], COME_HINTS),
          ], { question: "Are you coming?" }),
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
      rules: { limits: [3, 4, 5, 6], patience: 3, payVar: "agreed_pay" },
      openings: [{
        outcome:
          "In the market the merchant shows six heavy sacks. He offers 3 coins and hot food for carrying them to the warehouse. " +
          "The player sees one of the sacks move, only for a moment.",
        fallback: beats([
          tell("Six big sacks lie next to a wall. One of them moves. Or was it the wind?"),
          merchant("neutral", "Six sacks. You carry them to the warehouse. I pay 3 coins and a hot meal. What do you say?"),
        ], ["3 coins aren't enough, because...", "I think that sack...", "How far is it?"]),
      }],
      topics: [
        {
          id: "dont_understand", hint: "The player does not understand the merchant.",
          pattern: /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\brepeat\b|\b(say|tell) (it |that |me )*again\b|^(sorry |ok )?(what|pardon|excuse me|sorry|huh)\W*$/,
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
          id: "word_warehouse", hint: "The player asks what a warehouse is.",
          pattern: /\bwhat (is|does|means?) (a |the )?warehouse( mean)?\W*$/,
          replies: [reply("The merchant explains the word: a big house for goods, not for people.", [beats([
            merchant("neutral", "A big house. Nobody lives in it. Only sacks."),
          ], WORK_HINTS)])],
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
            leverage: true, events: [flag("asked_about_sack")],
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
          pattern: /\b(you (are )?(lying|lie|a liar|hide|hiding)|not (true|the truth)|not believe (you|that|it|this)|your secret)\b/,
          replies: [{
            leverage: true, events: [flag("called_liar")],
            ...reply("The player says that the merchant is lying. He does not deny it. He offers {offer} coins if the player stops saying that.", [beats([
              merchant("suspicious", "Everyone lies before noon. {offer} coins, and you stop saying that."),
            ], SACK_HINTS)]),
          }],
        },
        {
          id: "guards", hint: "The player wants the truth about the sacks or threatens to tell the guards or other people.",
          pattern: /\b(guards?|police|soldiers?|the truth|tell (to )?(every(one|body)|people|them|somebody|someone|the \w+))\b/,
          unless: /\btell them\b.*\bcarry\b/,
          replies: [{
            leverage: true, events: [flag("asked_about_sack"), trust(-1)],
            ...reply("The player wants the truth or speaks of the guards. The merchant gets nervous, lowers his voice and offers {offer} coins for no more questions.", [beats([
              tell("He looks left. He looks right."),
              merchant("concerned", "The guards don't like Englishmen, my friend. {offer} coins, and no more questions."),
            ], SACK_HINTS)]),
          }],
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
          pattern: /\b(look|see|open|touch|check|show)\b.*\b(inside|in (the|that|it)|sacks?|them)\b|\bopen\b/, unless: /\bnot (open|look|touch)\b/,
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
          pattern: /\bhow (much |many )?(heavy|many|big|kilos?)\b|\balone\b|\b(help|with) me\b|\bwho (else|helps|carries)\b|\b(are (they|the sacks|these)|is (it|this|that)) (very |too |so )?heavy\b|\bonly (\d+|one|two|three|four|five) sacks?\b|\bcarry (only )?([1-57-9]|one|two|three|four|five)\b|\bwhy do not you\b|\b(your|the|a) (horse|cart)\b/,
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
          id: "cant_read", hint: "The player says that they cannot read.",
          pattern: /\b(can not|not know how to|never learned to|could not) read\b|\bnot understand (the|this|your) (list|paper|words?)\b/, unless: /\b(water|twice)\b/,
          replies: [reply(
            `The player says they cannot read. The merchant likes that. ${WARM_SACK.outcome}`,
            [beats([merchant("neutral", "Good. People who can't read live longer."), ...WARM_SACK.beats])], { ends: "covered" })],
        },
        {
          id: "silence_costs", hint: "The player wants money for keeping quiet or for going on.",
          pattern: /\b(coins?|money|silver|costs?|price|pay me)\b/, unless: /\bnot (want|need) (your |any |the )?(money|coins?)\b|\bwhen\b|\b(guards?|soldiers|police|truth)\b|^(no\W+)?nothing\b/,
          replies: [reply(
            `The player wants money for silence. The merchant understands that at once and pays two coins. ${WARM_SACK.outcome}`,
            [beats([merchant("neutral", "So you have a price too. Good. I know people with a price."), tell("He puts two coins in your hand and closes your fingers."), ...WARM_SACK.beats])],
            { ends: "bought", events: [{ type: "money_changed", amount: 2, reason: "kept quiet" }] })],
        },
        {
          id: "wants_out", hint: "The player wants to leave or stop the work.",
          pattern: /\bi (want to|will|am going to|must|have to|need to) (leave|go( home| away)?|stop|quit)\W*$|\bi am (leaving|going)\W*$|\bnot want (to (do|carry) )?(this|the|your|that|it|them)( (job|work|sacks))?\W*$|\b(good ?bye|i quit)\b/,
          unless: /\bgo to (work|the warehouse)\b/,
          replies: [reply(
            `The player wants to leave. The merchant does not allow it now and points at the sacks. ${WARM_SACK.outcome}`,
            [beats([tell("He puts his arm in front of you."), merchant("angry", "Nobody leaves now. First the sacks."), ...WARM_SACK.beats])], { ends: "covered" })],
        },
        {
          id: "open_it", hint: "The player wants to open the sack or look inside.",
          pattern: /\bopen\b|\b(look|see) (in|inside|into)\b|\bshow me\b/, unless: /\b(not|never) (\w+ )?open\b/,
          replies: [reply(
            `The player wants to open the sack. The merchant forbids it. ${STANDING_SACK.outcome}`,
            [beats([tell("He stops smiling."), merchant("angry", "Touch it, and you lose the hand."), ...STANDING_SACK.beats])], { ends: "confronted" })],
        },
        {
          id: "accuses", hint: "The player says that something is wrong, calls him a bad man, wants the guards, or wants someone to be free.",
          pattern: /\b(guards?|soldiers|police|let (him|her|them|it|the \w+) (go|out)|you (are )?(a |an )?(\w+ )?(monster|bad|evil|thief|liar|lying|lie|hide|hiding)|not (fine|ok|good|all right|right)|(is|are) (very |not )?(strange|wrong)|truth|secret|bad man|(a |big )problem|something (is )?wrong|scared|afraid)\b|^(yes|yeah|yep)([, ]+(sir|there is|it is|very|a lot|i think so|i think))*\W*$/,
          unless: /^(no|nope)\b(?!.*\b(but|you|guards?|truth|secret|let|strange|wrong|not right)\b)|\b(nothing|not) (is )?wrong\b|^(what|is something|is anything) (is )?wrong\b|\bno problem\b|\bnot a problem\b|\bmy (\w+ )?\w+ (is|are) not\b|^(?!.*\b(you|guards?|truth|secret)\b).*\?|\b(not|never) (\w+ ){0,2}(afraid|scared|problem)\b|\bnot (think|see|feel|know|find) (\w+ ){0,2}wrong\b|\bare you (afraid|scared)\b|\bproblem with my\b|\bdo you have a (big )?problem\b|\b(road|weather|village|day|horse) (is|are)\b|^(yes|yeah|yep)\b.*\b((?<!not )(fine|good|ok|all right|ready)|nothing|help|tired|hungry)\b|^i am (?!not\b).*\b(fine|ok)\b|\b(list|read|water|heard?|noise|voice|who is|someone|somebody|child)\b/,
          replies: [reply(
            `The player says openly that something is wrong. The merchant stops smiling and warns the player. ${STANDING_SACK.outcome}`,
            [beats([tell("He stops smiling."), merchant("suspicious", "Be careful with your next word."), ...STANDING_SACK.beats])], { ends: "confronted" })],
        },
        {
          id: "heard", hint: "The player heard or saw something, or thinks someone is in the sack.",
          pattern: /^what was (that|it)\W*$|\b(noise|sound|voice|whisper\w*|heard?|mov(e|es|ed|ing)|alive|someone|somebody|who|person|child|kid|boy|girl|hand|crying|(saw|see) (something|it)|something (is )?(in|inside))\b/,
          unless: /\b(not|never) (\w+ )?(hear|heard|see)\b|\bheard nothing\b|\bwho are you\b/,
          replies: [reply(
            `The player heard or saw something in the sacks. The merchant says that good ears are bad luck. ${STANDING_SACK.outcome}`,
            [beats([tell("He stops smiling."), merchant("suspicious", "You have good ears. That is bad luck."), ...STANDING_SACK.beats])], { ends: "confronted" })],
        },
        {
          id: "confront", hint: "The player talks about the list, the water, or what is in the sacks.",
          pattern: /\b((why|needs?|for|grain|sack|drink).* water|water (for|in)|twice a day|(lists?|paper|line)\b.*\b(strange|wrong|odd|weird|funny|not|says?|why)|(strange|wrong|odd|weird|what|why|saw|something|problem|questions?)\b.*\b(list|paper|line)|i (can )?read|(in|inside|open|last|that) (the |a |last |that |this )*sacks?|what is (inside|in)|grain)\b/,
          unless: /^(no|nope|nothing)\b(?!.*\b(water|sacks?|twice|who|why|but|strange|odd|weird|not right|i (can )?read)\b)|^(no\W+)?nothing\b(?!.*\b(water|twice|who|why|but|strange|odd|weird|not right)\b)|\bi (will|did|do|would|can) not (open|look|touch)\b|\b(not|never) (\w+ )?read\b|\bnot (think|see) (\w+ ){0,2}wrong\b|\bjust (reading|read)\b|\b(can|could|may) (i|we) (drink|have|get) (some |a |any )?water\b|\bgive me (some )?water\b|\bnot know (anything )?about\b|\bnot (the |my )?(list|paper)\b|^i (need|want) (some )?water/,
          replies: [reply(
            `The player shows that they read the list. The merchant stops smiling and says so. ${STANDING_SACK.outcome}`,
            [beats([tell("He stops smiling."), merchant("suspicious", "So you can read."), ...STANDING_SACK.beats])], { ends: "confronted" })],
        },
        {
          id: "calm", hint: "The player says that nothing is wrong, or hides what they know.",
          pattern: /\b(i (will|did|do|would|can) not (open|look|touch)|nothing|no problem|everything (is )?(fine|ok|good|perfect|all right)|never mind|all (is )?(good|ok|fine|right)|(it|that) is (ok|fine|all right)|i am (just |very |only )?(fine|ok|good|ready|tired|hungry|reading)|(did|do|have|can) not (hear|see|heard|seen|know)|not wrong|not (think|see|feel|know|find) (\w+ ){0,2}wrong|not have (a |any )?problems?|not afraid|(list|paper) is (fine|ok|good|all right)|here is (your|the) (list|paper)|not at all|(help|carry) (you|the|them)|let us (go|work|start|carry)|not really|not my (business|problem)|just (read|reading))\b|^no\W*(sir|sorry)?\W*$|^(sorry )?(no|nope|of course not|not at all)\b(?!.*\?)|^(i am |yes |yes, )?(fine|ok|good|all good)\W*$/, unless: /\blet (him|her|them) (go|out)\b|\byou are (a |an )?(\w+ )?(liar|thief|monster|lying)\b/,
          replies: [reply(
            `The player hides what they know. The merchant says good, but does not believe it. ${WARM_SACK.outcome}`,
            [beats([merchant("neutral", "Good."), tell("He doesn't believe you. But the sun is high, and he has no time."), ...WARM_SACK.beats])], { ends: "covered" })],
        },
      ],
      pressed: reply("The merchant waits for an answer.", [
        beats([merchant("suspicious", "Well?")]), beats([merchant("suspicious", "I'm still waiting.")]),
      ]),
      patience: {
        turns: 2,
        warning: reply("That was no answer. The merchant comes one step closer and asks again if something is wrong.", [beats([
          tell("He comes one step closer."), merchant("suspicious", "That's not an answer. Is something wrong?"),
        ], ["No, nothing. I'm...", "I heard...", "Why does...?"])]),
        closing: reply(
          `The merchant looks at the player for a long time and decides to let it go. ${WARM_SACK.outcome}`,
          [beats([tell("He looks at you for a long time."), merchant("neutral", "Strange people, the English. Come. The sacks."), ...WARM_SACK.beats])],
          { ends: "covered" }),
      },
      reactions: [
        {
          id: "attack", when: { intents: ["threaten"] }, ends: "confronted",
          ...reply("The player threatens the merchant. He takes one step back, right against the sacks. A small hand comes out of a sack and takes hold of his coat. In its other hand is half of a wooden bird. Do not say whose hand it is.", [beats([
            tell("He takes one step back. Now the sacks are right behind him."), merchant("concerned", "Easy. Easy, stranger."),
            tell("Then he looks down. Five small fingers are holding his coat. In the other hand: half of a wooden bird. Your half fits."),
          ])]),
        },
        {
          id: "asks", when: { intents: ["ask"] },
          ...reply("The player answers with a question. The merchant does not like that and asks again if something is wrong.", [
            beats([merchant("suspicious", "I ask, you answer. Is something wrong?")]),
            beats([merchant("concerned", "You look at the sacks when you talk. Why?")]),
          ]),
        },
        {
          id: "says_little",
          ...reply("The merchant gets no clear answer and waits.", [
            beats([merchant("suspicious", "That's not an answer.")]), beats([merchant("suspicious", "Well?")]),
          ]),
        },
      ],
      outcomes: { covered: [flag("hid_it")], bought: [flag("took_hush_money")], confronted: [flag("confronted"), trust(-2)] },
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
          pattern: /\b(here (it )?(is|you are)|here$|here[.,!]|take (it(?! easy)|this|(your|the) (paper|letter))|give (it|you)|i (have|found|picked( up)?) (it|this|(your|a|the|this) (paper|letter))|(paper|letter|it) is yours|this is (your|the) (paper|letter)|is this (it|yours|(your|the) (paper|letter)))\b|^here\b|^yes\W+take\b|^(is it |do you mean |you mean |maybe )?this (one|paper|letter)\W*$/,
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
          id: "denies", hint: "The player says they saw nothing, or asks what paper he means.",
          pattern: /^no\b(?! (problem|i have))|\b(did|do|have) not (see|have|know|find|found|seen|saw|your)\b|\b(saw|found|see) nothing\b|^nothing\b|\bwhat (kind of )?paper\b|\bwhich paper\b|\bno paper\b|\bnever\b|\bnot (here|find|take|took|know this)\b|\bno\W*$/,
          replies: [reply(
            `The player says they did not see a paper. The merchant looks at the player's hands, then goes back to his cart. ${POINTING.outcome}`,
            [beats([
              tell("He looks at your hands. You keep them still."), merchant("neutral", "If you find it, don't read it."), ...POINTING.beats,
            ])], { ends: "covered" })],
        },
        {
          id: "saw_it", hint: "The player says yes, or that they saw it or perhaps know something, but does not give it back yet.",
          pattern: /\b(yes|maybe|perhaps|i saw|i found|i have it|i know|look like|my pocket)\b/,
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
          ...reply("The player threatens the merchant. He runs back to his cart, but the cart is moving, and nobody is on it. Only sacks. One of them holds out half of a wooden bird. Do not say whose hand it is.", [beats([
            tell("He steps back, turns, and runs to his cart."), tell("But the cart is moving. And there is nobody on it. Only sacks."),
            tell("From one of them, a small hand holds out half of a wooden bird. Like yours."),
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
    },
  ],
};
