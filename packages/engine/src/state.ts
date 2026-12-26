import type { GameEvent, GameState, Slot, World } from "./types";

const SLOTS: Slot[] = ["morning", "noon", "evening"];

export class RuleError extends Error {
  override name = "RuleError";
}

export function initialState(world: World): GameState {
  return structuredCloneSafe({ ...world.initialState, scene: null, history: [] });
}

/** Hermes has no structuredClone. The state is plain JSON, so this is enough. */
export function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function assertInteger(n: number, what: string) {
  if (!Number.isInteger(n)) throw new RuleError(`${what} must be a whole number, got ${n}`);
}

/** Pure. Throws RuleError instead of producing an impossible state. */
export function applyEvent(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case "money_changed": {
      assertInteger(event.amount, "money");
      const money = state.money + event.amount;
      if (money < 0) throw new RuleError(`not enough money: has ${state.money}, needs ${-event.amount}`);
      return { ...state, money };
    }
    case "paid":
      return applyEvent(state, { type: "money_changed", amount: Math.max(0, (state.vars[event.var] ?? 0) - event.minus), reason: "pay" });
    case "item_added":
    case "item_removed": {
      assertInteger(event.count, "item count");
      if (event.count <= 0) throw new RuleError("item count must be positive");
      const have = state.inventory[event.itemId] ?? 0;
      const count = event.type === "item_added" ? have + event.count : have - event.count;
      if (count < 0) throw new RuleError(`not enough ${event.itemId}`);
      const inventory = { ...state.inventory, [event.itemId]: count };
      if (count === 0) delete inventory[event.itemId];
      return { ...state, inventory };
    }
    case "relationship_changed": {
      const current = state.relationships[event.npcId] ?? { trust: 0, fear: 0, respect: 0 };
      const next = { ...current, [event.axis]: clamp(current[event.axis] + event.delta, -10, 10) };
      return { ...state, relationships: { ...state.relationships, [event.npcId]: next } };
    }
    case "fact_revealed": {
      const known = state.knowledge[event.knowerId] ?? [];
      if (known.includes(event.factId)) return state;
      return { ...state, knowledge: { ...state.knowledge, [event.knowerId]: [...known, event.factId] } };
    }
    case "quest_updated":
      return { ...state, quests: { ...state.quests, [event.questId]: event.status } };
    case "location_changed":
      return { ...state, locationId: event.locationId };
    case "time_advanced": {
      assertInteger(event.slots, "slots");
      if (event.slots < 0) throw new RuleError("time cannot go back");
      const index = SLOTS.indexOf(state.slot) + event.slots;
      return {
        ...state,
        day: state.day + Math.floor(index / SLOTS.length),
        slot: SLOTS[index % SLOTS.length]!,
      };
    }
    case "flag_set":
      return { ...state, flags: { ...state.flags, [event.key]: event.value } };
    case "var_set":
      return { ...state, vars: { ...state.vars, [event.key]: event.value } };
    case "scene_started":
      if (state.scene) throw new RuleError(`scene ${state.scene.cardId} is still open`);
      return { ...state, scene: { cardId: event.cardId, vars: {} } };
    case "scene_var_set":
      if (!state.scene) throw new RuleError("no open scene");
      return {
        ...state,
        scene: { ...state.scene, vars: { ...state.scene.vars, [event.key]: event.value } },
      };
    case "scene_ended":
      if (state.scene?.cardId !== event.cardId) throw new RuleError(`scene ${event.cardId} is not open`);
      return {
        ...state,
        scene: null,
        history: [...state.history, { cardId: event.cardId, outcome: event.outcome }],
      };
  }
}

export const applyEvents = (state: GameState, events: GameEvent[]): GameState =>
  events.reduce(applyEvent, state);
