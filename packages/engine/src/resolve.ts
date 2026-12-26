import type { InterpretResponse } from "@rpg/contracts";
import type {
  ConversationCard, DocumentCard, GameEvent, GameState, NegotiationCard,
  NegotiationMove, Reply, Resolution, SceneCard, Topic, World,
} from "./types";
import { allHold } from "./selector";
import { RuleError } from "./state";

export type PlayerAction =
  | { kind: "say"; reading: InterpretResponse }
  /** The answer stops in the middle, so there is nothing to read yet. */
  | { kind: "unfinished" }
  | { kind: "tap_line"; lineId: string }
  | { kind: "go"; placeId: string };

type TalkCard = ConversationCard | NegotiationCard;

/** The topics that make sense at this moment. The first ones win. */
export const openTopics = (card: SceneCard, state: GameState): Topic[] =>
  ("topics" in card ? card.topics.filter((t) =>
    allHold(t.when, state) && (!t.after || state.scene?.vars[`topic.${t.after}`]) && (!t.replyTo || state.scene?.vars[`now.${t.replyTo}`])) : []);

export function resolve(world: World, state: GameState, card: SceneCard, action: PlayerAction): Resolution {
  if (state.scene?.cardId !== card.id) throw new RuleError(`scene ${card.id} is not open`);
  if (card.interaction === "day_plan") {
    const place = action.kind === "go" ? card.places.find((p) => p.id === action.placeId && allHold(p.when, state)) : undefined;
    if (!place) throw new RuleError("this scene needs a place");
    return {
      outcome: `The player goes here: ${place.label}.`, fallback: { beats: [] }, ended: place.id,
      events: [...place.events, ...(card.outcomes[place.id] ?? []), { type: "scene_ended", cardId: card.id, outcome: place.id }],
    };
  }
  const scene = new SceneVars(state.scene.vars);
  if (card.interaction === "document") {
    if (action.kind !== "tap_line") throw new RuleError("this scene needs a tapped line");
    return resolveDocument(scene, card, action.lineId);
  }
  if (action.kind === "tap_line" || action.kind === "go") throw new RuleError("this scene needs an answer");
  const misheard = card.misheard ?? world.misheard;
  // A misunderstanding costs nothing and never ends a scene.
  if (action.kind === "unfinished") return scene.reply(card, "unfinished", misheard.unfinished);
  const { reading } = action;
  if (!reading.inEnglish) {
    const result = scene.reply(card, "notEnglish", misheard.notEnglish);
    const { corrected } = reading.language;
    return corrected ? { ...result, fallback: { ...result.fallback, hintStarters: [corrected] } } : result;
  }
  if (reading.confidence === "low" || !reading.language.meaningClear) {
    return scene.reply(card, "askBack", misheard.askBack);
  }
  return card.interaction === "negotiation"
    ? resolveNegotiation(scene, card, reading)
    : resolveConversation(scene, card, reading);
}

const filled = (text: string, offer: number | undefined) =>
  (offer === undefined ? text : text.replaceAll("{offer}", String(offer)));

/** How many answers about topics the player got in the open scene. */
export const answeredTopics = (vars: Record<string, number>): number =>
  Object.entries(vars).reduce((sum, [key, n]) => (key.startsWith("topic.") ? sum + n : sum), 0);

/** Reads the variables of the open scene and collects the changes to them. */
class SceneVars {
  private readonly changes: GameEvent[] = [];
  private readonly vars: Record<string, number>;

  constructor(vars: Record<string, number>) { this.vars = { ...vars }; }

  get(key: string, initial = 0): number { return this.vars[key] ?? initial; }

  set(key: string, value: number) {
    if (this.vars[key] === value) return;
    this.vars[key] = value;
    this.changes.push({ type: "scene_var_set", key, value });
  }

  /** Uses the texts of a reply in turn. "id" must stay the same for the same reply. */
  reply(card: SceneCard, id: string, reply: Reply, offer?: number, first = 0): Resolution {
    const used = this.get(`said.${id}`, first);
    this.set(`said.${id}`, used + 1);
    const says = reply.says[used % reply.says.length]!;
    const { question } = reply;
    return {
      outcome: filled(question ? `${reply.outcome} He asks: "${question}"` : reply.outcome, offer),
      events: [
        ...this.changes,
        ...(reply.events ?? []),
        ...(reply.ends
          ? [...(card.outcomes[reply.ends] ?? []), { type: "scene_ended", cardId: card.id, outcome: reply.ends } as const]
          : []),
      ],
      fallback: {
        beats: says.beats.map((b, i) => ({
          ...b, text: filled(question && i === says.beats.length - 1 ? `${b.text} ${question}` : b.text, offer),
        })),
        hintStarters: says.hintStarters?.map((h) => filled(h, offer)),
      },
      ended: reply.ends ?? null,
      ...(reply.cast && { cast: reply.cast }),
    };
  }

  /** How many things he has already answered. */
  get answered(): number {
    return answeredTopics(this.vars);
  }

  /** The next answer about a topic, or null when there is nothing new to say about it. Counts only when used. */
  topic(card: TalkCard, topicId: string | null) {
    const topic = card.topics.find((t) => t.id === topicId);
    if (!topic) return null;
    const key = `topic.${topic.id}`;
    return {
      id: key, reply: topic.replies[this.get(key)] ?? null,
      use: () => {
        this.set(key, this.get(key) + 1);
        for (const other of Object.keys(this.vars)) if (other.startsWith("now.")) this.set(other, 0);
        if (card.topics.some((t) => t.replyTo === topic.id)) this.set(`now.${topic.id}`, 1);
      },
    };
  }
}

/** Answers what the player asked first, then plays the result. */
function withAnswer(result: Resolution, answer: Reply | null | undefined, offer?: number): Resolution {
  if (!answer || answer.ends) return result;
  return {
    ...result,
    outcome: `The player also brought something up. ${filled(answer.outcome, offer)} After that: ${result.outcome}`,
    events: [...(answer.events ?? []), ...result.events],
    fallback: {
      ...result.fallback,
      beats: [...answer.says[0]!.beats.map((b) => ({ ...b, text: filled(b.text, offer) })), ...result.fallback.beats],
    },
  };
}

function resolveConversation(scene: SceneVars, card: ConversationCard, reading: InterpretResponse): Resolution {
  const topic = scene.topic(card, reading.topicId);
  const reaction = card.reactions.find((r) =>
    (!r.when?.intents || r.when.intents.includes(reading.intent)) &&
    (!r.when?.tones || r.when.tones.includes(reading.tone)));
  if (!reaction) throw new RuleError(`${card.id} has no catch-all reaction`);

  if (reaction.ends) {
    // An ending is heard once, so its text depends on how long they talked.
    const talked = Math.min(scene.answered, reaction.says.length - 1);
    return withAnswer(scene.reply(card, reaction.id, reaction, undefined, talked), reading.intent === "accept" ? topic?.reply : null);
  }
  const general = !reaction.when || reaction.when.intents?.includes("ask");
  if (general && topic?.reply) {
    topic.use();
    if (card.limit && !topic.reply.ends && scene.answered >= card.limit.answers) {
      return withAnswer(scene.reply(card, "limit", card.limit.closing), topic.reply);
    }
    return scene.reply(card, topic.id, topic.reply);
  }

  // From here on the answer leads nowhere, and nobody waits forever. Questions are free.
  if (reading.intent !== "ask") {
    const wasted = scene.get("wasted") + 1;
    scene.set("wasted", wasted);
    if (wasted >= card.patience.turns) return scene.reply(card, "closing", card.patience.closing);
    if (wasted === card.patience.turns - 1) return scene.reply(card, "warning", card.patience.warning);
  }
  return topic && general
    ? scene.reply(card, "pressed", card.pressed)
    : scene.reply(card, reaction.id, reaction);
}

function resolveNegotiation(scene: SceneVars, card: NegotiationCard, reading: InterpretResponse): Resolution {
  const { limits, payVar } = card.rules;
  const { intent, argument } = reading;
  const ceiling = limits.at(-1)!;
  const offer = scene.get("offer", limits[0]);
  const asked = reading.offerAmount === null || reading.offerAmount <= 0 ? null : Math.floor(reading.offerAmount);
  const topic = scene.topic(card, reading.topicId);

  const isNew = argument !== "none" && intent !== "ask" && !scene.get(`reason.${argument}`);
  const reasons = scene.get("reasons") + (isNew ? 1 : 0);
  const limitFor = (count: number) => limits[Math.min(count, limits.length - 1)]!;
  const limit = limitFor(reasons);
  const echo = isNew ? card.echoes[argument] : null;
  // What the player noticed counts, also when the answer is about the price.
  const noticed = topic?.reply?.events ?? [];

  const say = (move: NegotiationMove, price = offer): Resolution => {
    const result = scene.reply(card, move, card.moves[move], price);
    return {
      ...result,
      events: [...noticed, ...result.events],
      fallback: {
        ...result.fallback,
        beats: echo && !["walked_away", "npc_left", "offended"].includes(move)
          ? [echo, ...result.fallback.beats] : result.fallback.beats,
      },
    };
  };
  const agree = (price: number) => {
    const result = scene.reply(card, "agreed", card.moves.agreed, price);
    return {
      ...result, events: [{ type: "var_set", key: payVar, value: price } as const, ...result.events],
      fallback: { ...result.fallback, beats: echo ? [echo, ...result.fallback.beats] : result.fallback.beats },
    };
  };
  /** Continues the talk. He warns once before he leaves. */
  const goOn = (move: NegotiationMove, cost: number, price = offer): Resolution => {
    if (isNew) {
      scene.set(`reason.${argument}`, 1);
      scene.set("reasons", reasons);
    }
    scene.set("offer", price);
    // A better price opens the talk again, so he warns again before he leaves.
    if (price > offer) scene.set("warned", 0);
    const patience = scene.get("patience", card.rules.patience) - cost;
    if (cost > 0 && patience <= 0) {
      if (scene.get("warned")) return say("npc_left", price);
      scene.set("warned", 1);
      scene.set("patience", 1);
      return say("last_call", price);
    }
    scene.set("patience", patience);
    return say(move, price);
  };
  const raised = Math.max(offer, Math.min(limit, offer + 1));

  if (intent === "leave") return say("walked_away");
  if (intent === "threaten" || reading.tone === "rude") return goOn("offended", 2);
  if (intent === "accept" && (asked === null || asked === offer)) return withAnswer(agree(offer), topic?.reply, offer);

  if (topic?.reply?.leverage) {
    const all = topic.reply.leverage === "all";
    const more = all ? limits.length - 1 : scene.get("reasons") + 1;
    scene.set("reasons", more);
    const price = all ? ceiling : Math.max(offer, Math.min(limitFor(more), offer + 1));
    scene.set("offer", price);
    topic.use();
    return scene.reply(card, topic.id, topic.reply, price);
  }

  // Naming a number in a question or a refusal is not an offer.
  if (asked !== null && intent !== "ask" && intent !== "refuse") {
    if (asked < offer) return goOn("too_low", 0);
    if (asked <= Math.max(offer, limit)) return withAnswer(agree(asked), noticed.length ? topic?.reply : null, asked);
    // One coin too many is no joke. He laughs only at a price far above his limit.
    if (asked > ceiling + 2) return goOn("too_high", isNew ? 0 : 1, raised);
    if (raised > offer) return goOn("counter", isNew ? 0 : 1, raised);
    return goOn(reasons === 0 ? "needs_reason" : "holds_price", isNew ? 0 : 1);
  }
  if (isNew) return raised > offer ? goOn("counter", 0, raised) : goOn("holds_price", 0);
  if (topic?.reply) {
    topic.use();
    return scene.reply(card, topic.id, topic.reply, offer);
  }
  if (topic) return scene.reply(card, "pressed", card.pressed, offer);
  if (intent === "ask") return goOn("no_answer", 0);
  if (argument !== "none") return goOn("heard_that", 1);
  if (intent === "refuse") {
    // He asks what the no is about. After that a no is about the price, because "leave" has its own meaning.
    if (scene.get("asked_which_no")) return goOn("not_the_price", 1);
    scene.set("asked_which_no", 1);
    return goOn("refused_price", 0);
  }
  return intent === "offer" ? goOn("needs_reason", 1) : goOn("question", 0);
}

function resolveDocument(scene: SceneVars, card: DocumentCard, lineId: string): Resolution {
  if (!card.document.lines.some((l) => l.id === lineId)) throw new RuleError(`no line ${lineId}`);
  if (lineId === card.suspiciousLineId) return scene.reply(card, "found", card.found);
  const mistakes = scene.get("mistakes") + 1;
  scene.set("mistakes", mistakes);
  return mistakes >= card.maxMistakes
    ? scene.reply(card, "missed", card.missed)
    : scene.reply(card, `wrong.${lineId}`, card.wrong[lineId]!);
}
