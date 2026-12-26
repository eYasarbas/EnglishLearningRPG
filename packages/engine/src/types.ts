import type { Beat, Expression, InterpretResponse } from "@rpg/contracts";

export type Slot = "morning" | "noon" | "evening";
export type Axis = "trust" | "fear" | "respect";
export type Interaction =
  | "conversation" | "negotiation" | "document" | "overheard"
  | "observation" | "contradiction" | "day_plan" | "decision";

/** Every change to the world is one of these. Only the rules create them. */
export type GameEvent =
  | { type: "money_changed"; amount: number; reason: string }
  /** Pays what a variable says, without the part that was paid before. */
  | { type: "paid"; var: string; minus: number }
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
  | { var: string; min: number }
  /** At least this many coins in the purse. */
  | { money: number }
  | { not: Condition }
  | { done: string }
  /** The scene ended with this outcome. */
  | { ended: string; outcome: string }
  | { anyOf: Condition[] };

/** Text written by hand. Used when no model is available or its answer is rejected. */
export interface AuthoredBeats {
  beats: Beat[];
  hintStarters?: string[];
}

/** Something a character can answer with. Texts are used in turn, so none is heard twice in a row. */
export interface Reply {
  /** Told to the narrator. Must not contain secrets. */
  outcome: string;
  events?: GameEvent[];
  /** Ends the scene with this outcome. */
  ends?: string;
  says: AuthoredBeats[];
  /** Said at the end of the last beat to get an answer. Left out when the player has already given one. */
  question?: string;
  /** Who speaks in it besides the cast of the scene. */
  cast?: string[];
}

export interface Reaction extends Reply {
  id: string;
  when?: {
    intents?: InterpretResponse["intent"][];
    tones?: InterpretResponse["tone"][];
  };
}

/** Something the player can bring up. Each reply is given once, then "pressed" takes over. */
export interface Topic {
  id: string;
  /** Tells the interpreter what belongs here. No secrets. */
  hint: string;
  /** Finds the topic without a model. Matched against lowercase text without contractions. */
  pattern: RegExp;
  /** Fits only while all of these hold. */
  when?: Condition[];
  /** Fits only after he has answered this other topic in the same scene. */
  after?: string;
  /** Open only for the answer that comes right after this topic. */
  replyTo?: string;
  /** The topic does not fit when this is found too. */
  unless?: RegExp;
  /** "leverage" makes the topic count as a reason in a negotiation. "all" gets the highest price at once. */
  replies: (Reply & { leverage?: true | "all" })[];
}

export interface Opening {
  /** The first opening that fits is used. The last one must have no "when". */
  when?: Condition[];
  outcome: string;
  events?: GameEvent[];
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
  /** null stays where the last scene was. */
  locationId: string | null;
  cast: string[];
  /** The player's aim, shown to the interpreter. No secrets. */
  situation: string;
  /** Prices that hold in this scene. A model may name no other. */
  prices?: number[];
  openings: Opening[];
  deflect: string[];
  /** Applied when the scene ends, by outcome. */
  outcomes: Record<string, GameEvent[]>;
}

/** What a character says when an answer cannot be read. */
export interface Misheard {
  askBack: Reply;
  unfinished: Reply;
  notEnglish: Reply;
}

interface TalkBase extends CardBase {
  /** Left out when the world's own replies fit the character. */
  misheard?: Misheard;
  topics: Topic[];
  /** When a topic has no replies left. */
  pressed: Reply;
}

export interface ConversationCard extends TalkBase {
  interaction: "conversation";
  /** First match wins. The last one must have no "when". */
  reactions: Reaction[];
  /**
   * After this many answers that lead nowhere the scene closes, one warning before.
   * Questions are free.
   */
  patience: { turns: number; warning: Reply; closing: Reply };
  /** Time runs out after this many answered topics. The last one is still answered. */
  limit?: { answers: number; closing: Reply };
}

export type Argument = Exclude<InterpretResponse["argument"], "none">;

export interface NegotiationCard extends TalkBase {
  interaction: "negotiation";
  npcId: string;
  /** Never sent to a model. limits[n] is the most he pays after n different reasons. */
  rules: { limits: number[]; patience: number; payVar: string };
  /** "{offer}" is replaced with the price the rules decided. */
  moves: Record<NegotiationMove, Reply>;
  /** What he says to a reason he has not heard before. */
  echoes: Record<Argument, Beat>;
}

export type NegotiationMove =
  | "agreed" | "counter" | "needs_reason" | "holds_price" | "heard_that" | "too_high" | "offended"
  | "question" | "no_answer" | "refused_price" | "not_the_price" | "too_low" | "last_call" | "walked_away" | "npc_left";

export interface DocumentCard extends CardBase {
  interaction: "document";
  document: { title: string; lines: { id: string; text: string }[] };
  /** Never sent to a model. */
  suspiciousLineId: string;
  promptTr: string;
  maxMistakes: number;
  found: Reply;
  /** One for each line that is not suspicious. */
  wrong: Record<string, Reply>;
  missed: Reply;
}

export interface Place {
  id: string;
  /** Shown on the button, in simple English. */
  label: string;
  teaser: string;
  when?: Condition[];
  events: GameEvent[];
}

/** The player chooses where to go. The scene there begins at once. */
export interface PlanCard extends CardBase {
  interaction: "day_plan";
  promptTr: string;
  places: Place[];
}

export type SceneCard = ConversationCard | NegotiationCard | DocumentCard | PlanCard;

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
  /** Lowercase words and phrases that would give the secret away in generated text. */
  leakWords: string[];
}

/** A common sentence in Turkish, and what the player could say instead. */
export interface Phrase {
  /** Matched against lowercase text without Turkish letters. */
  pattern: RegExp;
  english: string;
}

/** Another natural way to say something. */
export interface Saying {
  english: string;
  /** Matched against what the player said, in lowercase and without contractions. It must mean the same. */
  like: RegExp;
}

/** One way the chapter can end. */
export interface Ending {
  id: string;
  when: Condition[];
  titleTr: string;
  textTr: string;
  nextTr: string;
  /** How to find it. Shown while the player has not seen it. */
  hintTr: string;
}

export interface World {
  id: string;
  title: string;
  introTr: string;
  cover: { locationId: string; characterId: string; mood: Expression };
  characters: CharacterDef[];
  locations: { id: string; name: string; description: string }[];
  facts: FactDef[];
  cards: SceneCard[];
  misheard: Misheard;
  phrases: Phrase[];
  /** Shown when no scene is left. */
  ending: { titleTr: string; traces: { when: Condition[]; textTr: string }[]; variants: Ending[] };
  /** Tells the player at once that the story will remember something. */
  marks: { flag: string; textTr: string }[];
  /** A natural way to say it, by card and then by topic id or "@intent". */
  sayings: Record<string, Record<string, Saying>>;
  /** Expressions that mean something else than their words. Lowercase, without the last punctuation mark. */
  expressions: Record<string, string>;
  /** Word forms worth learning and their Turkish meaning. They are marked in the text. */
  glossary: Record<string, string>;
  /** Everyday words. They can be looked up too, but are not marked. */
  basics: Record<string, string>;
  initialState: Omit<GameState, "scene" | "history">;
}

/** What the rules decided for one player action. */
export interface Resolution {
  outcome: string;
  events: GameEvent[];
  fallback: AuthoredBeats;
  ended: string | null;
  cast?: string[];
}
