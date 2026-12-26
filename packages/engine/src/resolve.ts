import type { InterpretResponse } from "@rpg/contracts";
import type {
  AuthoredBeats, ConversationCard, DocumentCard, GameEvent, GameState, NegotiationCard,
  NegotiationMove, Reaction, Resolution, SceneCard,
} from "./types";
import { RuleError } from "./state";

export type PlayerAction =
  | { kind: "say"; reading: InterpretResponse }
  | { kind: "tap_line"; lineId: string };

export function resolve(state: GameState, card: SceneCard, action: PlayerAction): Resolution {
  if (state.scene?.cardId !== card.id) throw new RuleError(`scene ${card.id} is not open`);
  if (card.interaction === "document") {
    if (action.kind !== "tap_line") throw new RuleError("this scene needs a tapped line");
    return resolveDocument(state, card, action.lineId);
  }
  if (action.kind !== "say") throw new RuleError("this scene needs an answer");
  if (action.reading.confidence === "low" || !action.reading.language.meaningClear) {
    return askBack(card);
  }
  return card.interaction === "negotiation"
    ? resolveNegotiation(state, card, action.reading)
    : resolveConversation(state, card, action.reading);
}

const sceneVar = (state: GameState, key: string, initial: number) => state.scene?.vars[key] ?? initial;

function finish(card: SceneCard, outcome: string): GameEvent[] {
  return [...(card.outcomes[outcome] ?? []), { type: "scene_ended", cardId: card.id, outcome }];
}

/** Costs nothing: a misunderstanding must never punish the player. */
function askBack(card: SceneCard): Resolution {
  const speaker = card.cast[0]!;
  return {
    outcome: "The character did not understand the player and asks, kindly and in simple words, what they mean.",
    events: [],
    ended: null,
    fallback: {
      beats: [{
        kind: "line", characterId: speaker, expression: "neutral",
        text: "Sorry, I don't follow you. What do you mean?",
      }],
      hintStarters: ["I mean...", "I want to...", "Can you...?"],
    },
  };
}

function fromReaction(card: SceneCard, reaction: Reaction, extra: GameEvent[] = []): Resolution {
  return {
    outcome: reaction.outcome,
    events: [...extra, ...(reaction.events ?? []), ...(reaction.ends ? finish(card, reaction.ends) : [])],
    fallback: reaction.fallback,
    ended: reaction.ends ?? null,
  };
}

function resolveConversation(state: GameState, card: ConversationCard, reading: InterpretResponse): Resolution {
  const turn = sceneVar(state, "turns", 0) + 1;
  const matches = (r: Reaction) =>
    (!r.when?.intents || r.when.intents.includes(reading.intent)) &&
    (!r.when?.tones || r.when.tones.includes(reading.tone));
  let reaction = card.reactions.find(matches);
  if (!reaction) throw new RuleError(`${card.id} has no catch-all reaction`);
  // Do not let the talk go in circles.
  if (!reaction.ends && turn >= card.maxTurns) {
    reaction = card.reactions.find((r) => r.id === card.closingReactionId) ?? reaction;
  }
  return fromReaction(card, reaction, [{ type: "scene_var_set", key: "turns", value: turn }]);
}

function resolveNegotiation(state: GameState, card: NegotiationCard, reading: InterpretResponse): Resolution {
  const { opening, ceiling, patience: startPatience, payVar } = card.rules;
  const offer = sceneVar(state, "offer", opening);
  let patience = sceneVar(state, "patience", startPatience);
  const asked = reading.offerAmount === null ? null : Math.floor(reading.offerAmount);

  const say = (move: NegotiationMove, price: number, events: GameEvent[], ended: string | null): Resolution => ({
    outcome: fill(card.lines[move].outcome, price),
    events: [...events, ...(ended ? finish(card, ended) : [])],
    fallback: fillBeats(card.lines[move].fallback, price),
    ended,
  });
  const agree = (price: number) =>
    say("agreed", price, [{ type: "var_set", key: payVar, value: price }], "agreed");
  /** Continues the talk, unless the character has had enough. */
  const goOn = (move: NegotiationMove, price: number, cost: number, extra: GameEvent[] = []) => {
    patience -= cost;
    if (patience <= 0) return say("npc_left", price, extra, "npc_left");
    return say(move, price, [
      ...extra,
      { type: "scene_var_set", key: "offer", value: price },
      { type: "scene_var_set", key: "patience", value: patience },
    ], null);
  };

  if (reading.intent === "leave" || (reading.intent === "refuse" && asked === null)) {
    return say("walked_away", offer, [], "walked_away");
  }
  if (reading.intent === "threaten" || reading.tone === "rude") {
    return goOn("offended", offer, 2, [
      { type: "relationship_changed", npcId: card.npcId, axis: "trust", delta: -2 },
    ]);
  }
  if (reading.intent === "accept" && asked === null) return agree(offer);
  if (asked !== null && asked > 0) {
    if (asked <= offer) return agree(offer);
    if (asked > ceiling) {
      const raised = reading.argument === "none" ? offer : Math.min(ceiling, offer + 1);
      return goOn("too_high", raised, 1);
    }
    if (reading.argument === "none") return goOn("needs_reason", offer, 1);
    return agree(asked);
  }
  // A reason without a number still moves the price.
  if (reading.argument !== "none") {
    const raised = Math.min(ceiling, offer + 1);
    return goOn(raised > offer ? "counter" : "holds_price", raised, 1);
  }
  return goOn("question", offer, reading.intent === "ask" ? 0 : 1);
}

function resolveDocument(state: GameState, card: DocumentCard, lineId: string): Resolution {
  if (!card.document.lines.some((l) => l.id === lineId)) throw new RuleError(`no line ${lineId}`);
  if (lineId === card.suspiciousLineId) return fromReaction(card, card.found);
  const mistakes = sceneVar(state, "mistakes", 0) + 1;
  const count: GameEvent = { type: "scene_var_set", key: "mistakes", value: mistakes };
  return fromReaction(card, mistakes >= card.maxMistakes ? card.missed : card.wrong, [count]);
}

const fill = (text: string, price: number) => text.replaceAll("{offer}", String(price));
const fillBeats = (a: AuthoredBeats, price: number): AuthoredBeats => ({
  ...a,
  beats: a.beats.map((b) => ({ ...b, text: fill(b.text, price) })),
});
