import type { Beat, Expression } from "@rpg/contracts";
import type { AuthoredBeats, World } from "@rpg/engine";

const say = (characterId: string, expression: Expression, text: string): Beat =>
  ({ kind: "line", characterId, expression, text });
const tell = (text: string): Beat => ({ kind: "narration", characterId: null, expression: null, text });
const sound = (text: string): Beat => ({ kind: "sound", characterId: null, expression: null, text });
const beats = (list: Beat[], hintStarters?: string[]): AuthoredBeats => ({ beats: list, hintStarters });

const MERCHANT = "merchant_01";
const merchant = (expression: Expression, text: string) => say(MERCHANT, expression, text);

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
    { id: "list_is_wrong", statement: "The cargo list has one sack more than the merchant talks about, and that sack needs water.", secret: true, leakWords: ["water"] },
    { id: "child_in_sack", statement: "There is a child in one of the sacks.", secret: true, leakWords: ["child", "boy", "girl", "kid", "brother"] },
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
      deflect: [
        "If asked what is in the sacks, say it is grain and change the subject.",
        "If asked why everyone speaks English, say that words can be dangerous here since the war.",
      ],
      opening: {
        outcome:
          "The player wakes up beside a road in Normandy in 1451, cold and hungry, with ten silver coins. " +
          "A merchant with a cart stops, looks the player over, notices the English, and asks if the player is looking for work.",
        fallback: beats([
          tell("Cold mud. Grey sky. You wake up beside a road, and you don't know this place."),
          tell("A cart stops. A man with a grey beard looks down at you."),
          merchant("suspicious", "You look lost, stranger. And you speak English. That's a dangerous thing in Normandy."),
          merchant("neutral", "I need two strong arms today. Are you looking for work?"),
        ], ["Yes, I'm looking for...", "Where am I?", "What kind of work...?"]),
      },
      maxTurns: 4,
      closingReactionId: "impatient",
      reactions: [
        {
          id: "threat",
          when: { intents: ["threaten"] },
          outcome: "The player threatens the merchant. He steps back, calls the player a fool, and drives away.",
          events: [
            { type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta: -4 },
            { type: "relationship_changed", npcId: MERCHANT, axis: "fear", delta: 3 },
          ],
          ends: "refused",
          fallback: beats([
            tell("The merchant's hand moves to his knife. Then he laughs, but his eyes don't."),
            merchant("angry", "Last year people here killed Englishmen for less. Good luck, fool."),
            tell("The cart rolls away. Something white falls from it into the mud."),
          ]),
        },
        {
          id: "rude",
          when: { tones: ["rude"] },
          outcome: "The player is rude. The merchant is offended, but he still needs a worker and asks once more, coldly.",
          events: [{ type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta: -2 }],
          fallback: beats([
            merchant("angry", "Careful. I can find another pair of arms. Do you want the work or not?"),
          ], ["Sorry, I...", "Yes, I want...", "No, I don't..."]),
        },
        {
          id: "accepts",
          when: { intents: ["accept", "offer"] },
          outcome: "The player wants the work. The merchant nods and leads the player to the market, where the sacks are waiting.",
          events: [{ type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta: 1 }],
          ends: "interested",
          fallback: beats([
            merchant("happy", "Good. You don't waste time. I like that."),
            tell("You follow his cart into the village. People stop talking when you pass."),
          ]),
        },
        {
          id: "refuses",
          when: { intents: ["refuse", "leave"] },
          outcome: "The player says no. The merchant shrugs and drives on. A folded paper falls from his cart.",
          ends: "refused",
          fallback: beats([
            merchant("neutral", "As you like. Hunger will change your mind."),
            tell("The cart rolls away. Something white falls from it into the mud."),
          ]),
        },
        {
          id: "asks",
          when: { intents: ["ask"] },
          outcome:
            "The player asks a question. The merchant answers it briefly if he can: this is a village in Normandy, the year is 1451, " +
            "the work is carrying sacks. Then he asks again if the player wants the work.",
          events: [{ type: "relationship_changed", npcId: MERCHANT, axis: "respect", delta: 1 }],
          fallback: beats([
            merchant("neutral", "You ask a lot for someone lying in the mud. This is Normandy. The year is 1451. The work is sacks. Heavy ones."),
            merchant("suspicious", "So. Yes or no?"),
          ], ["Yes, I can...", "How much will you...?", "No, I..."]),
        },
        {
          id: "impatient",
          outcome: "The merchant has no more time to talk. He takes the player's silence as a yes and waves the player to follow him.",
          ends: "interested",
          fallback: beats([
            merchant("concerned", "The sun is getting high and I have no time. Come, or stay in the mud."),
            tell("You are hungry. You follow the cart."),
          ]),
        },
      ],
      outcomes: {
        interested: [{ type: "flag_set", key: "met_merchant", value: true }],
        refused: [{ type: "flag_set", key: "refused_job", value: true }],
      },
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
      situation: "The player negotiates the pay for carrying six heavy sacks to a warehouse. The merchant has offered three silver coins.",
      deflect: ["If asked what is in the sacks, say it is grain and go back to the price."],
      rules: { opening: 3, ceiling: 6, patience: 3, payVar: "agreed_pay" },
      opening: {
        outcome:
          "In the market the merchant shows six heavy sacks. He offers 3 coins and hot food for carrying them to the warehouse. " +
          "The player sees one of the sacks move, only for a moment.",
        fallback: beats([
          tell("Six big sacks lie next to a wall. One of them moves. Or was it the wind?"),
          merchant("neutral", "Six sacks. You carry them to the warehouse. I pay 3 coins and a hot meal."),
          merchant("suspicious", "What do you say?"),
        ], ["3 coins aren't...", "I want... because...", "How far is...?"]),
      },
      lines: {
        agreed: {
          outcome: "They agree on {offer} coins. The merchant shakes the player's hand and will pay after the work.",
          fallback: beats([
            merchant("neutral", "{offer} coins. You get them when the work is done, not before."),
            tell("His hand is cold, and he holds yours a little too long."),
          ]),
        },
        counter: {
          outcome: "The player's reason is fair. The merchant raises his offer to {offer} coins, but he is less patient now.",
          fallback: beats([merchant("concerned", "Hm. All right, there is some truth in that. {offer} coins.")],
            ["I want... because...", "It's a deal.", "Can you pay...?"]),
        },
        needs_reason: {
          outcome: "The player asks for more but gives no reason. The merchant stays at {offer} coins and asks why he should pay more.",
          fallback: beats([merchant("suspicious", "Anyone can say a number. Why should I pay more than {offer} coins?")],
            ["Because the sacks are...", "It's a long...", "I need..."]),
        },
        holds_price: {
          outcome: "The merchant will not go above {offer} coins. It is his last offer.",
          fallback: beats([merchant("angry", "{offer} coins. That is my last word.")], ["All right, I...", "No, I can't..."]),
        },
        too_high: {
          outcome: "The player asks for far too much. The merchant laughs without joy. His offer is {offer} coins.",
          fallback: beats([merchant("surprised", "For that money I could buy a donkey, and a donkey doesn't talk. {offer} coins.")],
            ["Then how about...?", "OK, I'll take..."]),
        },
        offended: {
          outcome: "The player is rude. The merchant is offended and stays at {offer} coins. He is close to leaving.",
          fallback: beats([merchant("angry", "Watch your tongue. {offer} coins, and I'm being kind.")], ["I'm sorry. I...", "I didn't mean to..."]),
        },
        question: {
          outcome:
            "The player does not name a price. The merchant answers briefly: the warehouse is behind the church, not far, and the sacks are heavy. " +
            "His offer is still {offer} coins.",
          fallback: beats([
            merchant("neutral", "The warehouse is behind the church. Six sacks, and yes, they are heavy. {offer} coins. Well?"),
          ], ["The sacks are heavy, so...", "I want...", "It's a deal."]),
        },
        walked_away: {
          outcome: "The player refuses the deal and walks away. The merchant loads the sacks himself, angry, and loses a paper.",
          fallback: beats([
            merchant("angry", "Then stay hungry!"),
            tell("He throws the sacks on the cart himself. A folded paper falls to the ground."),
          ]),
        },
        npc_left: {
          outcome: "The merchant has lost his patience. The deal is off. He leaves in a hurry and loses a paper.",
          fallback: beats([
            merchant("angry", "Enough! I'll do it myself."),
            tell("He leaves so fast that a folded paper falls from his coat."),
          ]),
        },
      },
      outcomes: {
        agreed: [
          { type: "flag_set", key: "hired", value: true },
          { type: "quest_updated", questId: "carry_the_sacks", status: "active" },
          { type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta: 1 },
        ],
        walked_away: [{ type: "flag_set", key: "refused_job", value: true }],
        npc_left: [
          { type: "flag_set", key: "refused_job", value: true },
          { type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta: -1 },
        ],
      },
    },
    {
      id: "ch1.a_suspicious_offer",
      title: "A Suspicious Offer",
      interaction: "document",
      tension: 4,
      priority: 10,
      requires: [{ flag: "hired" }],
      locationId: "village_market",
      cast: [MERCHANT],
      situation: "The player reads the merchant's cargo list and looks for the line that is strange.",
      deflect: ["If the seventh sack comes up, say that the list is old."],
      promptTr: "Listede tuhaf olan satıra dokun.",
      document: {
        title: "Cargo list",
        lines: [
          { id: "grain", text: "Six sacks of grain for the warehouse" },
          { id: "salt", text: "Two barrels of salt, already paid" },
          { id: "seventh", text: "One more sack. Give it water, and keep it quiet" },
          { id: "noon", text: "Everything must arrive before noon" },
        ],
      },
      suspiciousLineId: "seventh",
      maxMistakes: 2,
      opening: {
        outcome:
          "The merchant gives the player his cargo list to carry. He says the sacks must arrive before noon and that nobody may open them. " +
          "Then he turns away to pay for his horse, and the player has a moment to read the list.",
        events: [
          { type: "fact_revealed", factId: "sacks_due_before_noon", knowerId: "player" },
          { type: "fact_revealed", factId: "sacks_forbidden", knowerId: "player" },
          { type: "item_added", itemId: "cargo_list", count: 1 },
        ],
        fallback: beats([
          merchant("neutral", "Take this list. The sacks must be there before noon."),
          merchant("suspicious", "And listen. You mustn't open the sacks. Not one."),
          tell("He turns away to pay for his horse. You have a moment to read."),
        ]),
      },
      found: {
        id: "found",
        outcome: "The player finds the strange line: one more sack that needs water and must stay quiet. Then a whisper comes from the sacks.",
        events: [{ type: "fact_revealed", factId: "list_is_wrong", knowerId: "player" }],
        ends: "found",
        fallback: beats([
          tell("Grain doesn't need water. And nobody tells grain to be quiet."),
          sound("A whisper, very close. It comes from the sacks."),
          merchant("suspicious", "Is something wrong?"),
        ]),
      },
      wrong: {
        id: "wrong",
        outcome: "The line the player chose is normal for a merchant. The merchant will turn around soon.",
        fallback: beats([tell("No, that is normal for a merchant. Read again. He is almost finished with the horse.")]),
      },
      missed: {
        id: "missed",
        outcome: "The merchant comes back and takes the list before the player understands it. He seems nervous.",
        events: [{ type: "item_removed", itemId: "cargo_list", count: 1 }],
        ends: "missed",
        fallback: beats([
          merchant("concerned", "Give me that. You carry, I read."),
          sound("Behind you, something in a sack makes a small sound."),
        ]),
      },
      outcomes: {
        found: [{ type: "flag_set", key: "suspects_merchant", value: true }],
        missed: [{ type: "time_advanced", slots: 1 }],
      },
    },
    {
      id: "ch1.the_dropped_paper",
      title: "The Dropped Paper",
      interaction: "document",
      tension: 3,
      priority: 5,
      requires: [{ flag: "refused_job" }],
      locationId: "village_road",
      cast: [],
      situation: "The player reads a paper that fell from the merchant's cart and looks for the line that is strange.",
      deflect: [],
      promptTr: "Kâğıtta tuhaf olan satıra dokun.",
      document: {
        title: "Cargo list",
        lines: [
          { id: "grain", text: "Six sacks of grain for the warehouse" },
          { id: "salt", text: "Two barrels of salt, already paid" },
          { id: "seventh", text: "One more sack. Give it water, and keep it quiet" },
          { id: "noon", text: "Everything must arrive before noon" },
        ],
      },
      suspiciousLineId: "seventh",
      maxMistakes: 2,
      opening: {
        outcome: "The merchant is gone. The player picks up the paper he lost. It is his cargo list.",
        events: [{ type: "item_added", itemId: "cargo_list", count: 1 }],
        fallback: beats([
          tell("The cart is gone. The paper is still there, half in the mud."),
          tell("You pick it up. It is a list."),
        ]),
      },
      found: {
        id: "found",
        outcome: "The player finds the strange line: one more sack that needs water and must stay quiet. The player understands that something is very wrong.",
        events: [
          { type: "fact_revealed", factId: "list_is_wrong", knowerId: "player" },
          { type: "fact_revealed", factId: "sacks_due_before_noon", knowerId: "player" },
        ],
        ends: "found",
        fallback: beats([
          tell("Grain doesn't need water. And nobody tells grain to be quiet."),
          tell("Before noon, the list says. You look at the sun. There is still time."),
        ]),
      },
      wrong: {
        id: "wrong",
        outcome: "The line the player chose is normal for a merchant.",
        fallback: beats([tell("No, that is normal for a merchant. Read it again.")]),
      },
      missed: {
        id: "missed",
        outcome: "The player cannot make sense of the list and puts it away. Time passes.",
        ends: "missed",
        fallback: beats([tell("The words swim in front of your eyes. You are too hungry to think. You keep the paper.")]),
      },
      outcomes: {
        found: [{ type: "flag_set", key: "suspects_merchant", value: true }],
        missed: [{ type: "time_advanced", slots: 1 }],
      },
    },
  ],
};
