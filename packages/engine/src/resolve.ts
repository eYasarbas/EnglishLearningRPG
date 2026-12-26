import type { InterpretResponse } from "@rpg/contracts";
import type {
  ConversationCard, DocumentCard, GameEvent, GameState, NegotiationCard,
  NegotiationMove, Reply, Resolution, SceneCard, World,
} from "./types";
import { RuleError } from "./state";

export type PlayerAction =
  | { kind: "say"; reading: InterpretResponse }
  | { kind: "tap_line"; lineId: string };

type TalkCard = ConversationCard | NegotiationCard;

export function resolve(world: World, state: GameState, card: SceneCard, action: PlayerAction): Resolution {
  if (state.scene?.cardId !== card.id) throw new RuleError(`scene ${card.id} is not open`);
  const scene = new SceneVars(state.scene.vars);
  if (card.interaction === "document") {
    if (action.kind !== "tap_line") throw new RuleError("this scene needs a tapped line");
    return resolveDocument(scene, card, action.lineId);
  }
  if (action.kind !== "say") throw new RuleError("this scene needs an answer");
  const { reading } = action;
  // A misunderstanding costs nothing and never ends a scene.
  if (!reading.inEnglish) return scene.reply(card, "notEnglish", world.notEnglish);
  if (reading.confidence === "low" || !reading.language.meaningClear) {
    return scene.reply(card, "askBack", world.askBack);
  }
  return card.interaction === "negotiation"
    ? resolveNegotiation(scene, card, reading)
    : resolveConversation(scene, card, reading);
}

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
  reply(card: SceneCard, id: string, reply: Reply, offer?: number): Resolution {
    const used = this.get(`said.${id}`);
    this.set(`said.${id}`, used + 1);
    const fill = (text: string) => (offer === undefined ? text : text.replaceAll("{offer}", String(offer)));
    const says = reply.says[used % reply.says.length]!;
    return {
      outcome: fill(reply.outcome),
      events: [
        ...this.changes,
        ...(reply.events ?? []),
        ...(reply.ends
          ? [...(card.outcomes[reply.ends] ?? []), { type: "scene_ended", cardId: card.id, outcome: reply.ends } as const]
          : []),
      ],
      fallback: {
        beats: says.beats.map((b) => ({ ...b, text: fill(b.text) })),
        hintStarters: says.hintStarters?.map(fill),
      },
      ended: reply.ends ?? null,
    };
  }

  /** The next answer about a topic, or null when there is nothing new to say about it. */
  topic(card: TalkCard, topicId: string | null) {
    const topic = card.topics.find((t) => t.id === topicId);
    if (!topic) return null;
    const asked = this.get(`topic.${topic.id}`);
    this.set(`topic.${topic.id}`, asked + 1);
    return { id: `${topic.id}.${asked}`, reply: topic.replies[asked] ?? null };
  }
}

/** Answers a question first, then plays the result. */
function withAnswer(result: Resolution, answer: Reply | null | undefined): Resolution {
  if (!answer || answer.ends) return result;
  return {
    ...result,
    outcome: `The player also brought something up. ${answer.outcome} After that: ${result.outcome}`,
    events: [...(answer.events ?? []), ...result.events],
    fallback: { ...result.fallback, beats: [...answer.says[0]!.beats, ...result.fallback.beats] },
  };
}

function resolveConversation(scene: SceneVars, card: ConversationCard, reading: InterpretResponse): Resolution {
  const topic = scene.topic(card, reading.topicId);
  const reaction = card.reactions.find((r) =>
    (!r.when?.intents || r.when.intents.includes(reading.intent)) &&
    (!r.when?.tones || r.when.tones.includes(reading.tone)));
  if (!reaction) throw new RuleError(`${card.id} has no catch-all reaction`);

  if (reaction.when && reaction.ends) {
    return withAnswer(scene.reply(card, reaction.id, reaction), reading.intent === "accept" ? topic?.reply : null);
  }
  if (!reaction.when && topic?.reply) return scene.reply(card, `topic.${topic.id}`, topic.reply);

  // From here on the answer leads nowhere, and nobody waits forever.
  if (card.patience) {
    const wasted = scene.get("wasted") + 1;
    scene.set("wasted", wasted);
    if (wasted >= card.patience.turns) return scene.reply(card, "closing", card.patience.closing);
    if (wasted === card.patience.turns - 1) return scene.reply(card, "warning", card.patience.warning);
  }
  return topic && !reaction.when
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
  const limit = limits[Math.min(reasons, limits.length - 1)]!;
  const echo = isNew ? card.echoes[argument] : null;

  const say = (move: NegotiationMove, price = offer): Resolution => {
    const result = scene.reply(card, move, card.moves[move], price);
    return echo && !["walked_away", "npc_left", "offended"].includes(move)
      ? { ...result, fallback: { ...result.fallback, beats: [echo, ...result.fallback.beats] } }
      : result;
  };
  const agree = (price: number) => {
    const result = say("agreed", price);
    return { ...result, events: [{ type: "var_set", key: payVar, value: price } as const, ...result.events] };
  };
  /** Continues the talk. He warns once before he leaves. */
  const goOn = (move: NegotiationMove, cost: number, price = offer): Resolution => {
    if (isNew) {
      scene.set(`reason.${argument}`, 1);
      scene.set("reasons", reasons);
    }
    scene.set("offer", price);
    scene.set("refused", move === "refused_price" ? 1 : 0);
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

  if (topic?.reply?.leverage) {
    const more = scene.get("reasons") + 1;
    scene.set("reasons", more);
    const price = Math.max(offer, Math.min(limits[Math.min(more, limits.length - 1)]!, offer + 1));
    scene.set("offer", price);
    return scene.reply(card, `topic.${topic.id}`, topic.reply, price);
  }
  if (intent === "leave") return say("walked_away");
  if (intent === "threaten" || reading.tone === "rude") return goOn("offended", 2);
  if (intent === "accept" && (asked === null || asked <= offer)) return withAnswer(agree(offer), topic?.reply);

  // Naming a number in a question or a refusal is not an offer.
  if (asked !== null && intent !== "ask" && intent !== "refuse") {
    if (asked <= Math.max(offer, limit)) return agree(Math.max(asked, offer));
    if (asked > ceiling) return goOn("too_high", isNew ? 0 : 1, raised);
    if (reasons === 0) return goOn("needs_reason", 1);
    if (raised > offer) return goOn("counter", isNew ? 0 : 1, raised);
    return goOn("holds_price", isNew ? 0 : 1);
  }
  if (isNew) return raised > offer ? goOn("counter", 0, raised) : goOn("holds_price", 0);
  if (topic?.reply) {
    scene.set("refused", 0);
    return scene.reply(card, `topic.${topic.id}`, topic.reply, offer);
  }
  if (topic) return scene.reply(card, "pressed", card.pressed, offer);
  if (intent === "ask") return goOn("question", 0);
  if (argument !== "none") return goOn("heard_that", 1);
  if (intent === "refuse") return scene.get("refused") ? say("walked_away") : goOn("refused_price", 0);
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

