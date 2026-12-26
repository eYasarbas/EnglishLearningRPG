import { openStore } from "@rpg/engine";
import type { Store } from "@rpg/engine";
import * as SecureStore from "expo-secure-store";
import { openDatabaseAsync } from "expo-sqlite";
import KeyValue from "expo-sqlite/kv-store";

let store: Promise<Store> | null = null;

/** One connection for the whole app. openStore makes its writes wait for each other. */
export function gameStore(): Promise<Store> {
  store ??= open().catch((error: unknown) => {
    store = null;
    throw error;
  });
  return store;
}

async function open(): Promise<Store> {
  const db = await openDatabaseAsync("game.db");
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  return openStore({
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params) => { await db.runAsync(sql, params); },
    all: (sql, params) => db.getAllAsync(sql, params),
    transaction: (work) => db.withTransactionAsync(work),
  });
}

/** Small things that are not part of the game, such as a half-typed answer. Losing one is no harm. */
export const readNote = (key: string): string | null => { try { return KeyValue.getItemSync(key); } catch { return null; } };
export const writeNote = (key: string, value: string): void => { void KeyValue.setItemAsync(key, value).catch(() => undefined); };

export const readSecret = (key: string) => SecureStore.getItemAsync(key);
export const writeSecret = (key: string, value: string) => SecureStore.setItemAsync(key, value);
