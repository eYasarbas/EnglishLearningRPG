import type { CefrLevel, NarrateRequest, NarrateResponse } from "@rpg/contracts";
import { NUMBERS } from "./localReader";
import type { GameState, SceneCard, World } from "./types";

export interface NarrationContext {
  requestId: string;
  level: CefrLevel;
  outcome: string;
  recentLines: string[];
  playerText: string | null;
  previousProblem?: string | null;
  /** Speakers besides the cast of the scene. */
  cast?: string[];
}

/** The only place that decides which game knowledge leaves the phone. */
export function buildNarrateRequest(
  world: World, state: GameState, card: SceneCard, ctx: NarrationContext,
): NarrateRequest {
  const playerKnows = new Set(state.knowledge.player ?? []);
  const location = world.locations.find((l) => l.id === state.locationId);
  return {
    requestId: ctx.requestId,
    worldId: world.id,
    level: ctx.level,
    location: location ? `${location.name}: ${location.description}` : state.locationId,
    timeOfDay: state.slot,
    castIds: [...card.cast, ...(ctx.cast ?? [])],
    outcome: ctx.outcome,
    deflect: card.deflect,
    knownFacts: world.facts.filter((f) => playerKnows.has(f.id)).map((f) => f.statement).slice(-12),
    recentLines: ctx.recentLines.slice(-8).map((l) => l.slice(0, 400)),
    playerText: ctx.playerText,
    previousProblem: ctx.previousProblem ?? null,
  };
}

const MAX_BEATS = 6;
const MAX_WORDS: Record<CefrLevel, number> = { A1: 60, A2: 80, B1: 110, B2: 150, C1: 200, C2: 240 };
const NUMBER = `(\\d+|${Object.keys(NUMBERS).join("|")})`;
const PRICE = new RegExp(
  `\\b${NUMBER}\\s+(?:more\\s+)?(?:silver\\s+)?(?:coins?|silver|pieces)\\b` +
  `|\\b(?:pay|pay you|give you|offer|offer you|price is|make it|say)\\s+(?:a\\s+)?${NUMBER}\\b(?=\\s*(?:[.,!?;:]|$|(?:and|or|but|for|now|then|if|because|today|tomorrow|per|each|every|a\\s+(?:day|sack)|to\\s+carry|altogether|in all|in total|before|after|when|only|more\\s+(?:coins?|silver))\\b))`, "gi");

const coinAmounts = (text: string) => [...text.matchAll(PRICE)].map((m) => {
  const word = (m[1] ?? m[2]!).toLowerCase();
  return NUMBERS[word] ?? Number(word);
});

/** Finds a leak word also in its other forms. */
const mentions = (text: string, word: string) => new RegExp(`\\b${word}(s|es|ren|e|ing)?\\b`, "i").test(text);
const isDenied = (sentence: string) => /\?\W*$|\b(no|not|nothing|nobody|never)\b|n['’]t\b/i.test(sentence);

/** A character may repeat a word the player used, but only to ask about it or to deny it. */
function leaks(text: string, word: string, playerText: string): boolean {
  const sentences = (text.match(/[^.!?…]+[.!?…]*/g) ?? []).filter((s) => mentions(s, word));
  // "A child? No." denies in the sentence after it.
  return sentences.length > 0 && (!mentions(playerText, word) || sentences.some((s) => !isDenied(s)));
}

/** Returns why a generated scene cannot be used, or null when it is fine. */
export function findNarrationProblem(
  world: World, state: GameState, card: SceneCard, outcome: string,
  playerText: string | null, level: CefrLevel, response: NarrateResponse, extraCast: string[] = [],
): string | null {
  const { beats } = response;
  const cast = [...card.cast, ...extraCast];
  if (beats.length === 0) return "The scene has no beats.";
  if (beats.length > MAX_BEATS) return `Use at most ${MAX_BEATS} beats.`;
  for (const beat of beats) {
    if (!beat.text.trim()) return "A beat has no text.";
    if (beat.kind === "line" && !cast.includes(beat.characterId ?? "")) {
      return `Only these characters may speak: ${cast.join(", ")}.`;
    }
  }
  const text = beats.map((b) => b.text).join(" ");
  const words = text.split(/\s+/).length;
  if (words > MAX_WORDS[level]) return `Too long: ${words} words. Use at most ${MAX_WORDS[level]}.`;

  const known = new Set(state.knowledge.player ?? []);
  const everything = [text, ...response.hintStarters].join(". ");
  for (const fact of world.facts) {
    if (fact.secret && !known.has(fact.id) && fact.leakWords.some((w) => leaks(everything, w, playerText ?? ""))) {
      // Naming the word here would hand the secret to the model.
      return "The scene hints at something the player must not know yet. Stay with the given outcome.";
    }
  }
  // Wherever a price is named it comes from the rules, not from the model.
  if (card.interaction === "negotiation" || card.prices) {
    const decided = coinAmounts(outcome);
    const allowed = new Set([...decided, ...(card.prices ?? []), ...coinAmounts(playerText ?? "")]);
    const prices = coinAmounts(text);
    // The player's number may be repeated, but the last word on the price is the outcome's.
    const last = prices.at(-1);
    const wrong = [...prices, ...coinAmounts(response.hintStarters.join(". "))].find((n) => !allowed.has(n)) ?? (card.interaction === "negotiation" && last !== undefined && !decided.includes(last) ? last : undefined);
    if (wrong !== undefined) return `The price ${wrong} is not in the outcome. Use only the given numbers.`;
  }
  return null;
}
