import type { Turn } from "@rpg/engine";
import { useMemo, useState } from "react";
import { readNote, writeNote } from "./platform/storage";

const load = (key: string): string[] => {
  try {
    const saved: unknown = JSON.parse(readNote(key) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch { return []; }
};

/** A scene that begins with a text the player has read in an earlier game shows it at once instead of line by line. */
export function useSeen(worldId: string, turn: Turn | undefined) {
  const key = `openings.v1.${worldId}`;
  const [atStart] = useState(() => load(key));
  const id = turn && !turn.playerText && !turn.tappedLineId && turn.source === "authored" ? `${turn.cardId}: ${turn.outcome}` : null;
  return useMemo(() => ({
    before: id !== null && atStart.includes(id),
    note: () => {
      if (!id) return;
      const all = load(key);
      if (!all.includes(id)) writeNote(key, JSON.stringify([...all, id]));
    },
  }), [atStart, id, key]);
}
