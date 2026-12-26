import type { InterpretResponse } from "@rpg/contracts";

/**
 * Reads simple answers without a model. It keeps the game playable before a
 * proxy is set up, and drives the simulation. It is not a language assessor:
 * it reports only one mistake it can recognise with certainty.
 */
export function readLocally(text: string): InterpretResponse {
  const t = ` ${text.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9'?]+/g, " ")} `;
  const has = (...words: string[]) => words.some((w) => t.includes(` ${w} `) || t.includes(` ${w}?`));

  const numbers = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const found = [...t.matchAll(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/g)].map((m) => {
    const i = numbers.indexOf(m[1]!);
    return i >= 0 ? i + 1 : Number(m[1]);
  });
  // "Three coins aren't enough. I want five." The last number is the wish.
  const rejectsNumber = has("enough", "low", "little") && has("not", "aren't", "isn't", "too");
  const offerAmount = found.length === 0 || (rejectsNumber && found.length === 1) ? null : found.at(-1)!;

  const argument: InterpretResponse["argument"] =
    has("heavy", "hard", "work", "far", "long", "many", "difficult") ? "effort"
    : has("dangerous", "danger", "risk", "risky", "strange") ? "risk"
    : has("fair", "enough", "cheap", "low", "little") ? "fairness"
    : has("hungry", "need", "poor", "food", "eat", "tired") ? "need"
    : has("friend", "friends", "trust") ? "friendship" : "none";

  const tone: InterpretResponse["tone"] =
    has("stupid", "idiot", "shut up", "liar", "thief", "fool") ? "rude"
    : has("please", "sir", "thank you", "thanks", "sorry") ? "polite" : "neutral";

  const intent: InterpretResponse["intent"] =
    has("kill", "hit", "hurt", "punch") ? "threaten"
    : has("goodbye", "bye", "leave", "leaving", "go away") ? "leave"
    : offerAmount !== null ? "offer"
    : has("no", "nope", "not interested", "don't want") && !has("problem") ? "refuse"
    : has("yes", "ok", "okay", "deal", "agreed", "sure", "fine", "accept", "agree", "no problem") ? "accept"
    : text.includes("?") || /^\s*(who|what|where|when|why|how|can|do|are|is)\b/i.test(text) ? "ask"
    : /[a-z]{2,}/.test(t) ? "answer" : "other";

  const missingBe = /\bI\s+(just\s+)?(?!(?:bring|sing|king|ring|thing|nothing|something|anything|string|swing|cling|sting|fling|spring)\b)([a-z]{2,}ing)\b/i.exec(text);
  const quote = missingBe?.[0] ?? "";
  const fix = quote.replace(/^I/i, "I'm");
  return {
    intent, offerAmount, argument, tone,
    confidence: intent === "other" ? "low" : "medium",
    language: {
      meaningClear: intent !== "other",
      corrected: missingBe ? text.replace(quote, fix) : null,
      issues: missingBe ? [{
        quote, fix, topicId: "present_continuous", severity: "grammar",
        noteTr: "Şu an yapılan işlerde özneden sonra am, is veya are gelir.",
      }] : [],
    },
  };
}
