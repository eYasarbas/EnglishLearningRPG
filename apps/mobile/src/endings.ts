import { readNote, writeNote } from "./platform/storage";

const key = (worldId: string) => `endings.v1.${worldId}`;

/** The endings the player has found in all games so far. */
export function readEndings(worldId: string): string[] {
  try {
    const saved: unknown = JSON.parse(readNote(key(worldId)) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch { return []; }
}

export function saveEnding(worldId: string, endingId: string): string[] {
  const seen = readEndings(worldId);
  if (seen.includes(endingId)) return seen;
  const next = [...seen, endingId];
  writeNote(key(worldId), JSON.stringify(next));
  return next;
}
