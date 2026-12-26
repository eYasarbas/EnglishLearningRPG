import type { CefrLevel, NarrateRequest, NarrateResponse } from "@rpg/contracts";
import type { GameState, SceneCard, World } from "./types";

export interface NarrationContext {
  requestId: string;
  level: CefrLevel;
  outcome: string;
  recentLines: string[];
  playerText: string | null;
  previousProblem?: string | null;
}

/** The only place that decides which game knowledge leaves the phone. */
export function buildNarrateRequest(
  world: World, state: GameState, card: SceneCard, ctx: NarrationContext,
): NarrateRequest {
  const playerKnows = new Set(state.knowledge.player ?? []);
  const location = world.locations.find((l) => l.id === card.locationId);
  return {
    requestId: ctx.requestId,
    worldId: world.id,
    level: ctx.level,
    location: location ? `${location.name}: ${location.description}` : card.locationId,
    timeOfDay: state.slot,
    castIds: card.cast,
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
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve"];

function coinAmounts(text: string): number[] {
  const pattern = new RegExp(`\\b(\\d+|${NUMBER_WORDS.join("|")})\\s+(?:silver\\s+)?coins?\\b`, "gi");
  return [...text.matchAll(pattern)].map((m) => {
    const word = m[1]!.toLowerCase();
    const index = NUMBER_WORDS.indexOf(word);
    return index >= 0 ? index : Number(word);
  });
}

/** Returns why a generated scene cannot be used, or null when it is fine. */
export function findNarrationProblem(
  world: World, state: GameState, card: SceneCard, outcome: string,
  playerText: string | null, level: CefrLevel, response: NarrateResponse,
): string | null {
  const { beats } = response;
  if (beats.length === 0) return "The scene has no beats.";
  if (beats.length > MAX_BEATS) return `Use at most ${MAX_BEATS} beats.`;
  for (const beat of beats) {
    if (!beat.text.trim()) return "A beat has no text.";
    if (beat.kind === "line" && !card.cast.includes(beat.characterId ?? "")) {
      return `Only these characters may speak: ${card.cast.join(", ")}.`;
    }
  }
  const text = beats.map((b) => b.text).join(" ");
  const words = text.split(/\s+/).length;
  if (words > MAX_WORDS[level]) return `Too long: ${words} words. Use at most ${MAX_WORDS[level]}.`;

  const known = new Set(state.knowledge.player ?? []);
  const lower = text.toLowerCase();
  for (const fact of world.facts) {
    if (fact.secret && !known.has(fact.id) && fact.leakWords.some((w) => new RegExp(`\\b${w}\\b`).test(lower))) {
      // Naming the word here would hand the secret to the model.
      return "The scene hints at something the player must not know yet. Stay with the given outcome.";
    }
  }
  if (card.interaction === "negotiation") {
    const allowed = new Set([...coinAmounts(outcome), ...coinAmounts(playerText ?? "")]);
    const wrong = coinAmounts(text).find((n) => !allowed.has(n));
    if (wrong !== undefined) return `The price ${wrong} is not in the outcome. Use only the given numbers.`;
  }
  return null;
}
