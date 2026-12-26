import { GRAMMAR_TOPICS, aNewLife } from "@rpg/content";
import { GameSession } from "@rpg/engine";
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { gameStore } from "./platform/storage";
import { explain, proxyPerformer } from "./proxy";
import type { Settings } from "./settings";

/** Connects a GameSession to the screen. The rules stay in the engine. */
export function useGame(settings: Settings, startOver: boolean) {
  const [game, setGame] = useState<GameSession | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const opening = useRef(false);

  /** Resolves to true when the work succeeded. Also makes React draw the new state. */
  const run = useCallback(async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (e) {
      setError(explain(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const open = useCallback(async (fresh: boolean) => {
    // React may run the first effect twice, which must not start two games.
    if (opening.current) return;
    opening.current = true;
    await run(async () => {
      const options = {
        world: aNewLife, store: await gameStore(), level: settings.level, newId: randomUUID,
        performer: settings.proxy ? proxyPerformer(settings.proxy) : null, grammarTopicIds: GRAMMAR_TOPICS,
      };
      setGame(fresh ? await GameSession.start(options) : await GameSession.resumeOrStart(options));
    });
    opening.current = false;
  }, [run, settings]);

  useEffect(() => { void open(startOver); }, [open, startOver]);

  return { game, busy, error, run, open };
}
