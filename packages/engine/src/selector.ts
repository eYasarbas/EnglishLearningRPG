import type { Condition, GameState, Opening, SceneCard } from "./types";

export function holds(condition: Condition, state: GameState): boolean {
  if ("anyOf" in condition) return condition.anyOf.some((c) => holds(c, state));
  if ("flag" in condition) return (state.flags[condition.flag] ?? false) === (condition.is ?? true);
  if ("not" in condition) return !holds(condition.not, state);
  if ("var" in condition) return (state.vars[condition.var] ?? 0) >= condition.min;
  if ("money" in condition) return state.money >= condition.money;
  if ("fact" in condition) return (state.knowledge.player ?? []).includes(condition.fact);
  if ("ended" in condition) return state.history.some((h) => h.cardId === condition.ended && h.outcome === condition.outcome);
  return state.history.some((h) => h.cardId === condition.done);
}

export const allHold = (conditions: Condition[] | undefined, state: GameState) =>
  (conditions ?? []).every((c) => holds(c, state));

export const pickOpening = (state: GameState, card: SceneCard): Opening =>
  card.openings.find((o) => allHold(o.when, state)) ?? card.openings.at(-1)!;

const HIGH_TENSION = 4;
const CALM = 2;

/**
 * Picks the next scene. The pacing rules are preferences: if they would leave
 * the player with nothing to do, the best available card is used anyway.
 */
export function pickNextCard(state: GameState, cards: SceneCard[]): SceneCard | null {
  const played = new Set(state.history.map((h) => h.cardId));
  const open = cards.filter((c) => !played.has(c.id) && allHold(c.requires, state));
  if (open.length === 0) return null;

  const byId = new Map(cards.map((c) => [c.id, c]));
  const recent = state.history.map((h) => byId.get(h.cardId)).filter((c) => c !== undefined);
  const last = recent.at(-1);
  const lastTwo = recent.slice(-2);
  const twoHigh = lastTwo.length === 2 && lastTwo.every((c) => c.tension >= HIGH_TENSION);
  const twoCalm = lastTwo.length === 2 && lastTwo.every((c) => c.tension <= CALM);

  const penalty = (card: SceneCard) => {
    let p = 0;
    if (last && card.interaction === last.interaction && card.interaction !== "conversation") p += 100;
    if (twoHigh && card.tension >= HIGH_TENSION) p += 50;
    if (twoCalm && card.tension <= CALM) p += 50;
    // Prefer an interaction the player has not used lately.
    p += recent.slice(-10).filter((c) => c.interaction === card.interaction).length;
    return p;
  };

  return [...open].sort(
    (a, b) => penalty(a) - penalty(b) || b.priority - a.priority || a.id.localeCompare(b.id),
  )[0]!;
}
