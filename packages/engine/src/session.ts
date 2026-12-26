import type {
  Beat, CefrLevel, InterpretRequest, InterpretResponse, NarrateRequest, NarrateResponse,
} from "@rpg/contracts";
import { buildNarrateRequest, findNarrationProblem } from "./narration";
import { readLocally } from "./localReader";
import { resolve } from "./resolve";
import type { PlayerAction } from "./resolve";
import { pickNextCard } from "./selector";
import { applyEvents, initialState, RuleError } from "./state";
import type { AuthoredBeats, GameEvent, GameState, SceneCard, World } from "./types";

export interface Turn {
  id: string;
  cardId: string;
  /** null for a scene opening. */
  playerText: string | null;
  tappedLineId: string | null;
  outcome: string;
  /** null until the scene has been told. The result itself is already saved. */
  beats: Beat[] | null;
  hintStarters: string[];
  source: "model" | "authored" | null;
  fallback: AuthoredBeats;
  language: InterpretResponse["language"] | null;
}

export interface SavedCampaign {
  id: string;
  worldId: string;
  state: GameState;
  turns: Turn[];
}

/** Implementations must write commitTurn in one transaction. */
export interface Store {
  latest(): Promise<SavedCampaign | null>;
  create(campaign: { id: string; worldId: string; state: GameState }): Promise<void>;
  commitTurn(campaignId: string, turn: Turn, events: GameEvent[], state: GameState): Promise<void>;
  saveBeats(turn: Turn): Promise<void>;
}

/** Talks to the models through the proxy. Throws when it cannot. */
export interface Performer {
  interpret(request: InterpretRequest): Promise<InterpretResponse>;
  narrate(request: NarrateRequest): Promise<NarrateResponse>;
}

export interface SessionOptions {
  world: World;
  store: Store;
  /** null plays with the hand-written text only. */
  performer: Performer | null;
  level: CefrLevel;
  newId: () => string;
  grammarTopicIds: string[];
}

export class GameSession {
  private busy = false;

  private constructor(
    private readonly options: SessionOptions,
    readonly campaignId: string,
    private current: GameState,
    private readonly log: Turn[],
  ) {}

  static async resumeOrStart(options: SessionOptions): Promise<GameSession> {
    return (await GameSession.resume(options)) ?? GameSession.start(options);
  }

  static async resume(options: SessionOptions): Promise<GameSession | null> {
    const saved = await options.store.latest();
    if (!saved || saved.worldId !== options.world.id) return null;
    const session = new GameSession(options, saved.id, saved.state, saved.turns);
    await session.exclusive(async () => {
      const last = session.log.at(-1);
      // The app closed after the result was saved but before it was told.
      if (last && last.beats === null) await session.tell(last);
      else if (!last) await session.openNext();
    });
    return session;
  }

  static async start(options: SessionOptions): Promise<GameSession> {
    const state = initialState(options.world);
    const id = options.newId();
    await options.store.create({ id, worldId: options.world.id, state });
    const session = new GameSession(options, id, state, []);
    await session.exclusive(() => session.openNext());
    return session;
  }

  get state(): GameState { return this.current; }
  get turns(): readonly Turn[] { return this.log; }
  get card(): SceneCard | null { return this.find(this.current.scene?.cardId ?? null); }
  /** The scene is over and another one is ready. */
  get canContinue(): boolean {
    return !this.current.scene && pickNextCard(this.current, this.options.world.cards) !== null;
  }
  get chapterOver(): boolean { return !this.current.scene && !this.canContinue; }

  async continueStory(): Promise<void> {
    await this.exclusive(async () => {
      if (this.current.scene) throw new RuleError("the scene is still open");
      await this.openNext();
    });
  }

  /** Throws when the performer cannot read the answer. Nothing is changed then. */
  async say(text: string): Promise<Turn> {
    return this.exclusive(async () => {
      const card = this.requireCard();
      const { performer, world, newId, grammarTopicIds } = this.options;
      const playerText = text.trim();
      const reading = performer
        ? await performer.interpret({
            requestId: newId(), worldId: world.id, situation: card.situation,
            lastLine: this.recentLines().at(-1) ?? "", playerText, grammarTopicIds,
          })
        : readLocally(playerText);
      return this.act(card, { kind: "say", reading }, playerText, reading.language);
    });
  }

  async tapLine(lineId: string): Promise<Turn> {
    return this.exclusive(() => this.act(this.requireCard(), { kind: "tap_line", lineId }, null, null));
  }

  private async act(
    card: SceneCard, action: PlayerAction, playerText: string | null, language: Turn["language"],
  ): Promise<Turn> {
    const { outcome, events, fallback } = resolve(this.current, card, action);
    return this.commit({
      id: this.options.newId(), cardId: card.id, playerText,
      tappedLineId: action.kind === "tap_line" ? action.lineId : null,
      outcome, beats: null, hintStarters: [], source: null, fallback, language,
    }, events);
  }

  private async openNext(): Promise<void> {
    const card = pickNextCard(this.current, this.options.world.cards);
    if (!card) throw new RuleError("no scene is available");
    await this.commit({
      id: this.options.newId(), cardId: card.id, playerText: null, tappedLineId: null,
      outcome: card.opening.outcome, beats: null, hintStarters: [], source: null,
      fallback: card.opening.fallback, language: null,
    }, [
      { type: "scene_started", cardId: card.id },
      ...(card.locationId !== this.current.locationId
        ? [{ type: "location_changed", locationId: card.locationId } as const] : []),
      ...(card.opening.events ?? []),
    ]);
  }

  private async commit(turn: Turn, events: GameEvent[]): Promise<Turn> {
    const next = applyEvents(this.current, events);
    await this.options.store.commitTurn(this.campaignId, turn, events, next);
    this.current = next;
    this.log.push(turn);
    return this.tell(turn);
  }

  /** Turns a saved result into text. Falls back to the authored text, never fails the turn. */
  private async tell(turn: Turn): Promise<Turn> {
    const { performer, world, level, newId, store } = this.options;
    const card = this.find(turn.cardId)!;
    let told: NarrateResponse | null = null;
    let problem: string | null = null;
    for (let attempt = 0; performer && !told && attempt < 2; attempt++) {
      try {
        const answer = await performer.narrate(buildNarrateRequest(world, this.current, card, {
          requestId: newId(), level, outcome: turn.outcome, previousProblem: problem,
          recentLines: this.recentLines(), playerText: turn.playerText,
        }));
        problem = findNarrationProblem(world, this.current, card, turn.outcome, turn.playerText, level, answer);
        if (!problem) told = answer;
      } catch {
        break; // Offline, over budget or refused: the authored text takes over.
      }
    }
    const finished: Turn = {
      ...turn,
      beats: told?.beats ?? turn.fallback.beats,
      hintStarters: (told?.hintStarters ?? turn.fallback.hintStarters ?? []).slice(0, 3),
      source: told ? "model" : "authored",
    };
    await store.saveBeats(finished);
    this.log[this.log.findIndex((t) => t.id === turn.id)] = finished;
    return finished;
  }

  private recentLines(): string[] {
    const name = (id: string | null) => this.options.world.characters.find((c) => c.id === id)?.name;
    return this.log.flatMap((t) => [
      ...(t.playerText ? [`Player: ${t.playerText}`] : []),
      ...(t.beats ?? []).map((b) => (b.kind === "line" ? `${name(b.characterId)}: ${b.text}` : b.text)),
    ]).slice(-8).map((l) => l.slice(0, 400));
  }

  private find(id: string | null): SceneCard | null {
    return this.options.world.cards.find((c) => c.id === id) ?? null;
  }

  private requireCard(): SceneCard {
    const card = this.card;
    if (!card) throw new RuleError("no open scene");
    return card;
  }

  /** A double tap must not play two turns. */
  private async exclusive<T>(work: () => Promise<T>): Promise<T> {
    if (this.busy) throw new RuleError("a turn is already running");
    this.busy = true;
    try { return await work(); } finally { this.busy = false; }
  }
}
