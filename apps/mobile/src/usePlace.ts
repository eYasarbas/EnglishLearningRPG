import { useCallback, useState } from "react";
import { readNote, writeNote } from "./platform/storage";

/** Where the player is inside a turn. */
interface Place {
  turnId: string;
  /** The lines already read. */
  shown: number;
  /** The half-typed answer. */
  draft: string;
  /** The player's own words that a hint or "×" took away. */
  replaced?: string | null;
}

const KEY = "place.v1";

function load(): Place | null {
  try { return JSON.parse(readNote(KEY) ?? "null") as Place | null; } catch { return null; }
}

/** Survives a restart. A new turn begins with an empty answer. */
export function usePlace(turnId: string | null, firstShown: number) {
  const [saved, setSaved] = useState(load);
  const place: Omit<Place, "turnId"> = saved && saved.turnId === turnId ? saved : { shown: firstShown, draft: "" };
  const { shown, draft, replaced = null } = place;
  const change = useCallback((part: Partial<Omit<Place, "turnId">>) => {
    if (!turnId) return;
    const next = { turnId, shown, draft, replaced, ...part };
    setSaved(next);
    writeNote(KEY, JSON.stringify(next));
  }, [turnId, shown, draft, replaced]);
  return [{ shown, draft, replaced }, change] as const;
}
