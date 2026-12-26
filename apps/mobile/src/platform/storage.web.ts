import type { SavedCampaign, Store } from "@rpg/engine";

/** The browser build is only a preview for development, so one save in localStorage is enough. */
const KEY = "preview.campaign";
const read = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as SavedCampaign | null;
const write = (saved: SavedCampaign) => localStorage.setItem(KEY, JSON.stringify(saved));

const store: Store = {
  latest: async (worldId) => { const saved = read(); return saved?.worldId === worldId ? saved : null; },
  create: async (campaign) => write({ ...campaign, turns: [] }),
  commitTurn: async (id, turnNo, turn, _events, state) => {
    const saved = read();
    if (saved?.id !== id || saved.turns.length !== turnNo - 1) throw new Error("not the next turn");
    write({ ...saved, state, turns: [...saved.turns, turn] });
  },
  saveBeats: async (turn) => {
    const saved = read();
    if (saved) write({ ...saved, turns: saved.turns.map((t) => (t.id === turn.id ? turn : t)) });
  },
};

export const gameStore = async (): Promise<Store> => store;
export const readNote = (key: string): string | null => localStorage.getItem(key);
export const writeNote = (key: string, value: string): void => localStorage.setItem(key, value);

export const readSecret = async (key: string) => localStorage.getItem(key);
export const writeSecret = async (key: string, value: string) => localStorage.setItem(key, value);
