import type { Beat } from "@rpg/contracts";
import type { DocumentCard, Opening } from "@rpg/engine";
import { tell, sound, beats, MERCHANT, merchant, flag, reply, wrongLine } from "./kit";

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

export const theList: DocumentCard = {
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
    handover([{ var: "agreed_pay", min: 5 }], merchant("neutral", "For that money, my man Rolf walks with you. He watches my coins. And you."),
      "The merchant pays more than he wanted to, so his strong man Rolf goes with the player."),
    handover([{ not: { var: "agreed_pay", min: 4 } }], merchant("surprised", "Three coins. You didn't even try. So nobody needs to watch you."),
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
