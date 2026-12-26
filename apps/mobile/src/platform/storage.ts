import { openStore } from "@rpg/engine";
import type { Store } from "@rpg/engine";
import * as SecureStore from "expo-secure-store";
import { openDatabaseAsync } from "expo-sqlite";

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

export const readSecret = (key: string) => SecureStore.getItemAsync(key);
export const writeSecret = (key: string, value: string) => SecureStore.setItemAsync(key, value);
