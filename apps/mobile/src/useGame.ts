import { GRAMMAR_TOPICS } from "@rpg/content";
import { GameSession } from "@rpg/engine";
import type { World } from "@rpg/engine";
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { gameStore } from "./platform/storage";
import { explain, proxyPerformer } from "./proxy";
import type { Settings } from "./settings";

/** The one running game. It outlives the screen, so leaving during an answer loses nothing. */
let live: { worldId: string; session: GameSession } | null = null;
/** Opening waits for the opening before it. */
let opening: Promise<unknown> = Promise.resolve();

function openGame(world: World, settings: Settings, fresh: boolean): Promise<GameSession> {
  // Starting over does not wait for the first scene of the old game.
  if (fresh) void live?.session.close();
  const run = opening.then(async () => {
    const performer = settings.proxy ? proxyPerformer(settings.proxy) : null;
    if (live && !fresh && live.worldId === world.id) {
      await live.session.idle();
      live.session.configure({ performer, level: settings.level });
      return live.session;
    }
    await live?.session.close();
    live = null;
    const options = {
      world, store: await gameStore(), level: settings.level, newId: randomUUID, performer, grammarTopicIds: GRAMMAR_TOPICS,
      onSession: (session: GameSession) => { live = { worldId: world.id, session }; },
    };
    try {
      return fresh ? await GameSession.start(options) : await GameSession.resumeOrStart(options);
    } catch (error) {
      live = null; // A game whose first scene failed is opened again from the save.
      throw error;
    }
  });
  opening = run.catch(() => undefined);
  return run;
}

/** Connects a GameSession to the screen. The rules stay in the engine. */
export function useGame(world: World, settings: Settings, startOver: boolean) {
  const [game, setGame] = useState<GameSession | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const working = useRef(false);

  /**
   * Resolves to true when the work succeeded, and to null when other work was still running.
   * Android can report one Enter key twice before React draws the busy screen.
   */
  const run = useCallback(async (work: () => Promise<unknown>): Promise<boolean | null> => {
    if (working.current) return null;
    working.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (e) {
      setError(explain(e));
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  const open = useCallback(
    (fresh: boolean) => run(async () => setGame(await openGame(world, settings, fresh))), [run, world, settings]);

  useEffect(() => {
    // An effect that runs twice must not start two games.
    if (started.current) return;
    started.current = true;
    void open(startOver);
  }, [open, startOver]);

  return { game, busy, error, run, open, skipModel: () => live?.session.skipModel() };
}
