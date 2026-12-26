import type {
  Beat, CefrLevel, InterpretRequest, InterpretResponse, NarrateRequest, NarrateResponse,
} from "@rpg/contracts";
import { buildNarrateRequest, findNarrationProblem } from "./narration";
import { askedWord, isUnfinished, plain, readLocally } from "./localReader";
import { answeredTopics, openTopics, resolve } from "./resolve";
import type { PlayerAction } from "./resolve";
import { allHold, pickNextCard, pickOpening } from "./selector";
import { applyEvents, initialState, RuleError } from "./state";
import type { AuthoredBeats, GameEvent, GameState, Place, SceneCard, World } from "./types";

/** "What is new?" is about the scene. */
const NO_WORD = /^(new|next|important|strange|dangerous|different|better|best|possible|happening|moving|alive|coming|left|true|safe)$/;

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
  /** Another natural way to say what the player said. Left out when there was a correction. */
  saying?: string;
  /** What this turn changed for good, ready to show. */
  changes?: { money: number; marks: string[] };
  /** Who else speaks in it, besides the cast of the scene. */
  cast?: string[];
  /** Where and with how much money the player was before this answer. The screen shows it until the text is read. */
  from?: { locationId: string; money: number; /** Missing in saves from before 0.4.0. */ day?: number; slot?: GameState["slot"] };
}

export interface SavedCampaign {
  id: string;
  worldId: string;
  state: GameState;
  turns: Turn[];
}

export interface Store {
  latest(worldId: string): Promise<SavedCampaign | null>;
  create(campaign: { id: string; worldId: string; state: GameState }): Promise<void>;
  /** One transaction. Rejects when turnNo is not the next turn, so two sessions cannot mix. */
  commitTurn(campaignId: string, turnNo: number, turn: Turn, events: GameEvent[], state: GameState): Promise<void>;
  saveBeats(turn: Turn): Promise<void>;
}

/** Talks to the models through the proxy. Throws when it cannot, and when the signal stops it. */
export interface Performer {
  interpret(request: InterpretRequest, signal: AbortSignal): Promise<InterpretResponse>;
  narrate(request: NarrateRequest, signal: AbortSignal): Promise<NarrateResponse>;
}

export interface SessionOptions {
  world: World;
  store: Store;
  /** null plays with the hand-written text only. */
  performer: Performer | null;
  level: CefrLevel;
  newId: () => string;
  grammarTopicIds: string[];
  /** Gets the session before its first scene is told, so that it can be hurried or closed. */
  onSession?: (session: GameSession) => void;
}

export class GameSession {
  private running: Promise<unknown> | null = null;
  private readonly stop = new AbortController();
  /** Stops only the model calls of the running turn. */
  private calls = new AbortController();
  /** Kept so that sending the same text again repeats the same request instead of paying twice. */
  private question: { text: string; requestId: string } | null = null;

  private constructor(
    private options: SessionOptions,
    readonly campaignId: string,
    private current: GameState,
    private readonly log: Turn[],
  ) {}

  static async resumeOrStart(options: SessionOptions): Promise<GameSession> {
    return (await GameSession.resume(options)) ?? GameSession.start(options);
  }

  static async resume(options: SessionOptions): Promise<GameSession | null> {
    const saved = await options.store.latest(options.world.id);
    if (!saved) return null;
    // Fields added since the save was made get their starting value.
    const state = { ...initialState(options.world), ...saved.state };
    if (!options.world.cards.some((c) => c.id === state.scene?.cardId)) state.scene = null;
    const session = new GameSession(options, saved.id, state, saved.turns);
    options.onSession?.(session);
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
    options.onSession?.(session);
    await session.exclusive(() => session.openNext());
    return session;
  }

  /** Resolves when no turn is running. */
  async idle(): Promise<void> {
    await this.running?.catch(() => undefined);
  }
  /** The player does not want to wait for the model. The running turn goes on with the hand-written text. */
  skipModel(): void {
    this.calls.abort();
  }
  /** A closed session writes nothing more. Call it before starting over. */
  async close(): Promise<void> {
    this.stop.abort();
    this.calls.abort();
    await this.idle();
  }
  /** Takes over new settings between turns. */
  configure(options: Pick<SessionOptions, "performer" | "level">) {
    this.options = { ...this.options, ...options };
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

  /**
   * Throws when the performer cannot read the answer. Nothing is changed then.
   * "offline" plays this turn without a model.
   */
  async say(text: string, mode: "normal" | "offline" = "normal"): Promise<Turn> {
    return this.exclusive(async () => {
      const card = this.requireCard();
      const { world, newId, grammarTopicIds } = this.options;
      const performer = mode === "offline" ? null : this.options.performer;
      const playerText = text.trim();
      const topics = openTopics(card, this.current);
      if (isUnfinished(playerText, this.log.at(-1)?.hintStarters ?? [])) {
        return this.act(card, { kind: "unfinished" }, playerText, null, mode);
      }
      if (this.question?.text !== playerText) this.question = { text: playerText, requestId: newId() };
      const locally = () => readLocally(playerText, { topics, offer: this.currentOffer, phrases: world.phrases });
      const reading = performer
        ? await performer.interpret({
            requestId: this.question.requestId, worldId: world.id, situation: card.situation,
            lastLine: this.recentLines().at(-1) ?? "", currentOffer: this.currentOffer, playerText, grammarTopicIds,
            topics: topics.map(({ id, hint }) => ({ id, hint })),
          }, this.calls.signal).catch((error: unknown) => {
            if (!this.calls.signal.aborted || this.stop.signal.aborted) throw error;
            return locally();
          })
        : locally();
      const language = {
        ...reading.language,
        // Later lessons build on these, so a mistake the player never made is dropped.
        issues: reading.language.issues.filter((i) => playerText.includes(i.quote) && i.quote !== i.fix)
          .map((i) => ({ ...i, topicId: !performer || grammarTopicIds.includes(i.topicId ?? "") ? i.topicId : null })),
      };
      // A model may name a topic that does not fit yet.
      const topicId = topics.some((o) => o.id === reading.topicId) ? reading.topicId : null;
      const turn = await this.act(card, { kind: "say", reading: { ...reading, topicId } }, playerText, language, mode);
      this.question = null;
      return turn;
    });
  }

  /** The word a question such as "What does warehouse mean?" is about. "What is moving?" asks the character instead. */
  wordAsked(text: string): string | null {
    const word = askedWord(text);
    const direct = /\b(mean|means|meaning)\b|\bwhat is an? /i.test(text);
    if (!word || direct || !this.card) return word;
    const t = plain(text);
    return openTopics(this.card, this.current).some((o) => o.pattern.test(t) && !o.unless?.test(t)) || NO_WORD.test(word) ? null : word;
  }

  /** The price on the table, in a negotiation. */
  get currentOffer(): number | null {
    const card = this.card;
    if (card?.interaction !== "negotiation") return null;
    return this.current.scene?.vars.offer ?? card.rules.limits[0]!;
  }

  /** How many answers are left before the time in this scene runs out. null when it cannot. */
  get answersLeft(): { left: number; of: number } | null {
    const card = this.card;
    if (card?.interaction !== "conversation" || !card.limit) return null;
    const { answers: of } = card.limit;
    return { left: Math.max(0, of - answeredTopics(this.current.scene?.vars ?? {})), of };
  }

  /** The places the player can choose now. */
  get places(): Place[] {
    const card = this.card;
    return card?.interaction === "day_plan" ? card.places.filter((p) => allHold(p.when, this.current)) : [];
  }

  async tapLine(lineId: string): Promise<Turn> {
    return this.exclusive(() => this.act(this.requireCard(), { kind: "tap_line", lineId }, null, null));
  }

  private async act(
    card: SceneCard, action: PlayerAction, playerText: string | null, language: Turn["language"],
    mode: "normal" | "offline" = "normal",
  ): Promise<Turn> {
    const { outcome, events, fallback, ended, cast } = resolve(this.options.world, this.current, card, action);
    const saying = action.kind === "say" ? this.naturalWay(card, action.reading, playerText ?? "", ended === "agreed") : undefined;
    return this.commit({
      id: this.options.newId(), cardId: card.id, playerText,
      tappedLineId: action.kind === "tap_line" ? action.lineId : null,
      outcome, beats: null, hintStarters: [], source: null, fallback, language, ...(saying && { saying }), ...(cast && { cast }),
    }, events, mode);
  }

  /** Another way to say it, only when it means the same as what the player said. */
  private naturalWay(card: SceneCard, reading: InterpretResponse, playerText: string, agreed: boolean): string | undefined {
    const { language, intent, topicId, inEnglish, confidence } = reading;
    if (!inEnglish || confidence === "low" || language.corrected || language.issues.length > 0) return undefined;
    const sayings = this.options.world.sayings[card.id];
    const said = plain(playerText);
    const letters = (text: string) => plain(text).replace(/[^a-z0-9]/g, "");
    // A closed deal is a yes, whatever else the player brought up.
    return [agreed ? "@accept" : topicId ?? "", `@${intent}`].map((key) => sayings?.[key])
      .find((s) => s?.like.test(said) && !letters(playerText).includes(letters(s.english)))?.english;
  }

  /** Goes to a place. The scene there opens in the same turn. */
  async goTo(placeId: string): Promise<void> {
    await this.exclusive(async () => {
      const { events } = resolve(this.options.world, this.current, this.requireCard(), { kind: "go", placeId });
      await this.openNext(events);
    });
  }

  private async openNext(before: GameEvent[] = []): Promise<void> {
    const state = applyEvents(this.current, before);
    const card = pickNextCard(state, this.options.world.cards);
    if (!card) throw new RuleError("no scene is available");
    const opening = pickOpening(state, card);
    await this.commit({
      id: this.options.newId(), cardId: card.id, playerText: null, tappedLineId: null,
      outcome: opening.outcome, beats: null, hintStarters: [], source: null,
      fallback: opening.fallback, language: null,
    }, [
      ...before,
      { type: "scene_started", cardId: card.id },
      ...(card.locationId && card.locationId !== state.locationId
        ? [{ type: "location_changed", locationId: card.locationId } as const] : []),
      ...(opening.events ?? []),
    ]);
  }

  private async commit(bare: Turn, events: GameEvent[], mode: "normal" | "offline" = "normal"): Promise<Turn> {
    if (this.stop.signal.aborted) throw new RuleError("the session is closed");
    const next = applyEvents(this.current, events);
    const marks = this.options.world.marks.filter((m) => next.flags[m.flag] && !this.current.flags[m.flag]).map((m) => m.textTr);
    const money = next.money - this.current.money;
    const { locationId, day, slot } = this.current;
    const moves = money !== 0 || locationId !== next.locationId || day !== next.day || slot !== next.slot;
    const turn: Turn = {
      ...bare, ...((marks.length > 0 || money !== 0) && { changes: { money, marks } }), ...(moves && { from: { locationId, money: this.current.money, day, slot } }),
    };
    await this.options.store.commitTurn(this.campaignId, this.log.length + 1, turn, events, next);
    this.current = next;
    this.log.push(turn);
    return this.tell(turn, mode);
  }

  /** Turns a saved result into text. Falls back to the authored text, never fails the turn. */
  private async tell(turn: Turn, mode: "normal" | "offline" = "normal"): Promise<Turn> {
    const { world, level, store } = this.options;
    const card = this.find(turn.cardId);
    // The text about a chosen line is already exact, so no model is paid to say it again.
    const performer = card && mode === "normal" && !turn.tappedLineId ? this.options.performer : null;
    let told: NarrateResponse | null = null;
    let problem: string | null = null;
    for (let attempt = 0; card && performer && !told && !this.calls.signal.aborted && attempt < 2; attempt++) {
      try {
        const answer = await performer.narrate(buildNarrateRequest(world, this.current, card, {
          requestId: `${turn.id}:${attempt}`, level, outcome: turn.outcome, previousProblem: problem,
          recentLines: this.recentLines(), playerText: turn.playerText, cast: turn.cast,
        }), this.calls.signal);
        problem = findNarrationProblem(world, this.current, card, turn.outcome, turn.playerText, level, answer, turn.cast);
        if (!problem) told = answer;
      } catch {
        break; // Offline, over budget or refused: the authored text takes over.
      }
    }
    // When he only asks again, the hints of the open question still fit.
    const before = this.log.filter((t) => t.id !== turn.id && t.cardId === turn.cardId).at(-1)?.hintStarters ?? [];
    const hints = told?.hintStarters ?? turn.fallback.hintStarters ?? before;
    const finished: Turn = {
      ...turn,
      beats: told?.beats ?? turn.fallback.beats,
      // A single hint is a translation of what the player tried to say. The other hints stay beside it.
      hintStarters: this.freshHints(turn, [...new Set(hints.length === 1 ? [...hints, ...before] : hints)]),
      source: told ? "model" : "authored",
    };
    // The result is saved already. Without its text it is told again on the next start.
    if (!this.stop.signal.aborted) await store.saveBeats(finished).catch(() => undefined);
    this.log[this.log.findIndex((t) => t.id === turn.id)] = finished;
    return finished;
  }

  /** A hint that was used already makes room for one that was not. */
  private freshHints(turn: Turn, hints: string[]): string[] {
    const inScene = this.log.slice(Math.max(0, this.log.map((t) => t.cardId === turn.cardId && t.playerText === null).lastIndexOf(true)));
    const said = inScene.flatMap((t) => (t.playerText ? [plain(t.playerText)] : []));
    const opening = (hint: string) => plain(hint).replace(/[.?! ]+$/, "");
    const starts = (part: string) => part.split(" ").length > 2 && said.some((t) => t.startsWith(part));
    // "I'm sorry. I..." is used up by a plain "I'm sorry".
    const used = (hint: string) => /\.\.\./.test(hint) && (starts(opening(hint)) || (/[.!] /.test(hint) && starts(opening(hint.split(/[.!] /)[0]!))));
    const others = inScene.flatMap((t) => (t.id === turn.id ? [] : t.hintStarters)).filter((h) => /\.\.\./.test(h) && !hints.includes(h));
    const fresh = hints.filter((h) => !used(h));
    if (this.card?.interaction !== "conversation" || fresh.length === hints.length) return hints.slice(0, 3);
    return [...new Set([...fresh, ...others.filter((h) => !used(h)), ...hints])].slice(0, 3);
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
    if (this.running) throw new RuleError("a turn is already running");
    this.calls = new AbortController();
    if (this.stop.signal.aborted) this.calls.abort();
    const run = work();
    this.running = run;
    try { return await run; } finally { this.running = null; }
  }
}
