import { useCallback, useState } from "react";
import { readNote, writeNote } from "./platform/storage";

/** Where the player is inside a turn: the lines already read and the half-typed answer. */
interface Place { turnId: string; shown: number; draft: string }

const KEY = "place.v1";

function load(): Place | null {
  try { return JSON.parse(readNote(KEY) ?? "null") as Place | null; } catch { return null; }
}

/** Survives a restart. A new turn begins with one line and the first draft. */
export function usePlace(turnId: string | null, firstDraft = "") {
  const [saved, setSaved] = useState(load);
  const place = saved && saved.turnId === turnId ? saved : { shown: 1, draft: firstDraft };
  const { shown, draft } = place;
  const change = useCallback((part: Partial<Omit<Place, "turnId">>) => {
    if (!turnId) return;
    const next = { turnId, shown, draft, ...part };
    setSaved(next);
    writeNote(KEY, JSON.stringify(next));
  }, [turnId, shown, draft]);
  return [{ shown, draft }, change] as const;
}
