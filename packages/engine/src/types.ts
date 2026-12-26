import type { Beat, Expression, InterpretResponse } from "@rpg/contracts";

export type Slot = "morning" | "noon" | "evening";
export type Axis = "trust" | "fear" | "respect";
export type Interaction =
  | "conversation" | "negotiation" | "document" | "overheard"
  | "observation" | "contradiction" | "day_plan" | "decision";

/** Every change to the world is one of these. Only the rules create them. */
export type GameEvent =
  | { type: "money_changed"; amount: number; reason: string }
  | { type: "item_added" | "item_removed"; itemId: string; count: number }
  | { type: "relationship_changed"; npcId: string; axis: Axis; delta: number }
  | { type: "fact_revealed"; factId: string; knowerId: string }
  | { type: "quest_updated"; questId: string; status: "active" | "done" | "failed" }
  | { type: "location_changed"; locationId: string }
  | { type: "time_advanced"; slots: number }
  | { type: "flag_set"; key: string; value: boolean }
  | { type: "var_set"; key: string; value: number }
  | { type: "scene_started"; cardId: string }
  | { type: "scene_var_set"; key: string; value: number }
  | { type: "scene_ended"; cardId: string; outcome: string };

export interface SceneProgress {
  cardId: string;
  vars: Record<string, number>;
}

export interface GameState {
  worldId: string;
  money: number;
  day: number;
  slot: Slot;
  locationId: string;
  inventory: Record<string, number>;
  relationships: Record<string, Record<Axis, number>>;
  /** knowerId -> factIds. The player is "player". */
  knowledge: Record<string, string[]>;
  quests: Record<string, "active" | "done" | "failed">;
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  scene: SceneProgress | null;
  history: { cardId: string; outcome: string }[];
}

export type Condition =
  | { flag: string; is?: boolean }
  | { fact: string }
  | { done: string }
  | { anyOf: Condition[] };

/** Text written by hand. Used when no model is available or its answer is rejected. */
export interface AuthoredBeats {
  beats: Beat[];
  hintStarters?: string[];
}

export interface Reaction {
  id: string;
  when?: {
    intents?: InterpretResponse["intent"][];
    tones?: InterpretResponse["tone"][];
  };
  /** Told to the narrator. Must not contain secrets. */
  outcome: string;
  events?: GameEvent[];
  /** Ends the scene with this outcome. */
  ends?: string;
  fallback: AuthoredBeats;
}

interface CardBase {
  id: string;
  /** Scene title shown to the player. */
  title: string;
  tension: 1 | 2 | 3 | 4 | 5;
  requires: Condition[];
  /** Higher wins when several cards are equally suitable. */
  priority: number;
  locationId: string;
  cast: string[];
  /** The player's aim, shown to the interpreter. No secrets. */
  situation: string;
  opening: { outcome: string; events?: GameEvent[]; fallback: AuthoredBeats };
  deflect: string[];
  /** Applied when the scene ends, by outcome. */
  outcomes: Record<string, GameEvent[]>;
}

export interface ConversationCard extends CardBase {
  interaction: "conversation";
  /** First match wins. The last one must have no "when". */
  reactions: Reaction[];
  /** The scene closes with this reaction id after this many answers. */
  maxTurns: number;
  closingReactionId: string;
}

export interface NegotiationCard extends CardBase {
  interaction: "negotiation";
  npcId: string;
  /** Never sent to a model. */
  rules: { opening: number; ceiling: number; patience: number; payVar: string };
  /** "{offer}" is replaced with the price the rules decided. */
  lines: Record<NegotiationMove, { outcome: string; fallback: AuthoredBeats }>;
}

export type NegotiationMove =
  | "agreed" | "counter" | "needs_reason" | "holds_price" | "too_high" | "offended"
  | "question" | "walked_away" | "npc_left";

export interface DocumentCard extends CardBase {
  interaction: "document";
  document: { title: string; lines: { id: string; text: string }[] };
  /** Never sent to a model. */
  suspiciousLineId: string;
  promptTr: string;
  maxMistakes: number;
  found: Reaction;
  wrong: Reaction;
  missed: Reaction;
}

export type SceneCard = ConversationCard | NegotiationCard | DocumentCard;

export interface CharacterDef {
  id: string;
  name: string;
  /** Sent to the narrator. No secrets. */
  persona: string;
  defaultExpression: Expression;
}

export interface FactDef {
  id: string;
  /** Full truth. Leaves the phone only after the player or a speaker may know it. */
  statement: string;
  secret: boolean;
  /** Lowercase words that would give the secret away in generated text. */
  leakWords: string[];
}

export interface World {
  id: string;
  title: string;
  characters: CharacterDef[];
  locations: { id: string; name: string; description: string }[];
  facts: FactDef[];
  cards: SceneCard[];
  initialState: Omit<GameState, "scene" | "history">;
}

/** What the rules decided for one player action. */
export interface Resolution {
  outcome: string;
  events: GameEvent[];
  fallback: AuthoredBeats;
  ended: string | null;
}
