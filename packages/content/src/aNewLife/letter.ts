import type { DocumentCard } from "@rpg/engine";
import { tell, beats, merchant, flag, reply, wrongLine } from "./kit";

export const theLetter: DocumentCard = {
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
