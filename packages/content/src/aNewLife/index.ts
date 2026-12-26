import type { World } from "@rpg/engine";
import { heComesBack } from "./comesBack";
import { theDeal } from "./deal";
import { beats, MERCHANT, merchant, reply } from "./kit";
import { BASICS, EXPRESSIONS, GLOSSARY, PHRASES } from "./language";
import { ENDINGS, MARKS } from "./endings";
import { theLastSack } from "./lastSack";
import { theLetter } from "./letter";
import { theList } from "./list";
import { SAYINGS } from "./sayings";
import { somethingWrong } from "./somethingWrong";
import { theStranger } from "./stranger";
import { theChurch, theInn, theVillage, theVillageAgain, theWell } from "./village";

export const aNewLife: World = {
  id: "a_new_life",
  title: "A New Life",
  introTr: "Normandiya, 1451. Çamurun içinde uyanıyorsun. Cebinde on gümüş ve yarım bir tahta kuş var.",
  cover: { locationId: "village_road", characterId: MERCHANT, mood: "suspicious" },
  characters: [
    {
      id: MERCHANT,
      name: "The merchant",
      persona:
        "A travelling merchant, about fifty, with a grey beard and a good brown coat. Friendly on the surface, " +
        "always counting. Speaks in short, dry sentences. Dislikes questions and looks over his shoulder often. " +
        "He never begs and rarely says thank you.",
    },
    {
      id: "colette_01", name: "Colette",
      persona: "A washerwoman, about thirty, with red hands. She loves to sing. Now she whispers and looks around. Kind to people who help her.",
    },
    {
      id: "martin_01", name: "Father Martin",
      persona: "The old priest of the village, thin, with shaking hands. Gentle and slow, with dry humour. He is ashamed that he stayed silent.",
    },
    {
      id: "jeanne_01", name: "Jeanne",
      persona: "The innkeeper, about forty, loud and quick. She jokes about money and calls people 'love'. She sees everything and says half of it.",
    },
    {
      id: "perrin_01", name: "Perrin",
      persona: "Nine years old, small, brave and very tired. Speaks in very short sentences. Trusts the wooden bird more than people.",
    },
  ],
  locations: [
    { id: "village_road", name: "Village road", description: "a muddy road between bare fields, early morning, cold" },
    { id: "village_street", name: "Village street", description: "a narrow street of stone houses with closed doors, grey morning" },
    { id: "the_well", name: "The well", description: "an old stone well under a bare tree, wet clothes on a line" },
    { id: "the_church", name: "The church", description: "a small cold church, candles, one coloured window" },
    { id: "the_inn", name: "The inn", description: "a warm low room with a fire, a big pot of soup and wooden tables" },
    { id: "warehouse", name: "Warehouse", description: "a dark warehouse full of barrels, light falls through a crack in the wall" },
    { id: "warehouse_guarded", name: "Warehouse", description: "a dark warehouse full of barrels, a very big man near the only open door", sameAs: "warehouse" },
    { id: "village_guards", name: "Village street", description: "a narrow street of stone houses, two guards with spears" },
    { id: "inn_yard", name: "Behind the inn", description: "a dark yard behind the inn in the evening, a cart, one lit window" },
    { id: "forest", name: "The forest", description: "a dark forest at dusk, a narrow path, the village far behind" },
    { id: "cell", name: "A locked room", description: "a small stone room with a barred window" },
    { id: "village_market", name: "Village market", description: "a small market square with a loaded cart and six sacks" },
    { id: "village_market_empty", name: "Village market", description: "a small market square, the sacks are gone, the merchant's cart waits at the end of the road" },
  ],
  facts: [
    { id: "sacks_due_before_noon", statement: "The sacks must reach the warehouse before noon.", secret: false, leakWords: [] },
    { id: "sacks_forbidden", statement: "The merchant does not want anyone to open the sacks.", secret: false, leakWords: [] },
    { id: "sack_needs_water", statement: "The cargo list says that one sack needs water twice a day.", secret: true, leakWords: ["twice a day", "water for", "needs water"] },
    { id: "sack_needs_air", statement: "A letter says that one sack has a hole for air.", secret: true, leakWords: ["for air", "needs air", "breathing hole", "to breathe", "can breathe"] },
    { id: "child_in_sack", statement: "There is a child in one of the sacks.", secret: true, leakWords: ["child", "boy", "girl", "kid", "brother", "sister", "baby", "son", "daughter", "kids", "little one"] },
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
  misheard: {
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
  },
  phrases: PHRASES,
  ending: {
    titleTr: "1. bölüm bitti",
    traces: [
      { when: [{ flag: "hired" }], textTr: "Tüccarla {agreed_pay} gümüşe anlaştın, birini peşin aldın." },
      { when: [{ flag: "refused_job" }], textTr: "Tüccarın işini almadın." },
      { when: [{ flag: "asked_about_sack" }], textTr: "Kıpırdayan çuvalı sordun." },
      { when: [{ done: "ch1.the_deal" }, { flag: "asked_about_sack", is: false }, { flag: "confronted", is: false }], textTr: "Kıpırdayan çuvalı hiç sormadın." },
      { when: [{ flag: "called_liar" }], textTr: "Tüccara yalancı dedin." },
      { when: [{ flag: "found_the_line" }], textTr: "Kâğıttaki tuhaf satırı buldun." },
      { when: [{ flag: "letter_explained" }], textTr: "Mektubun sırrını rahipten öğrendin." },
      { when: [{ flag: "missed_the_line" }], textTr: "Kâğıttaki tuhaf satırı kaçırdın." },
      { when: [{ flag: "confronted" }], textTr: "Bildiğini tüccarın yüzüne söyledin." },
      { when: [{ flag: "hid_it" }], textTr: "Bildiğini tüccardan sakladın." },
      { when: [{ flag: "took_hush_money" }], textTr: "Susmak için iki gümüş aldın." },
      { when: [{ flag: "gave_it_back" }], textTr: "Mektubu tüccara geri verdin." },
      { when: [{ flag: "sold_it" }], textTr: "Mektubu tüccara iki gümüşe sattın." },
      { when: [{ flag: "kept_it" }], textTr: "Mektubu vermedin. Tüccar bunu biliyor." },
      { when: [{ flag: "used_rumour" }], textTr: "Köyde duyduklarını pazarlıkta kullandın." },
      { when: [{ flag: "used_weakness" }], textTr: "Tüccarın korkusunu pazarlıkta kullandın." },
      { when: [{ flag: "in_a_hurry" }, { flag: "looked_around", is: false }], textTr: "Köyde kimseyle konuşmadın." },
    ],
    variants: ENDINGS,
  },
  marks: MARKS,
  sayings: SAYINGS,
  expressions: EXPRESSIONS,
  glossary: GLOSSARY,
  basics: BASICS,
  cards: [
    theStranger, theVillage, theWell, theChurch, theInn, theVillageAgain, theDeal, theList, somethingWrong, theLetter, heComesBack, theLastSack,
  ],
};
