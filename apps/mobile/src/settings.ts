import { CefrLevel } from "@rpg/contracts";
import { z } from "zod";
import { readSecret, writeSecret } from "./platform/storage";

export const TEXT_SIZES = [16, 18, 21, 24] as const;

const Settings = z.object({
  /** null until the phone is paired. The game then uses the hand-written text. */
  proxy: z.object({ url: z.string(), token: z.string() }).nullable(),
  level: CefrLevel,
  textSize: z.number(),
});
export type Settings = z.infer<typeof Settings>;

const DEFAULTS: Settings = { proxy: null, level: "A2", textSize: 18 };
const KEY = "settings.v1";

export async function loadSettings(): Promise<Settings> {
  try {
    const parsed = Settings.safeParse(JSON.parse((await readSecret(KEY)) ?? "null"));
    return parsed.success ? parsed.data : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}
export const saveSettings = (settings: Settings) => writeSecret(KEY, JSON.stringify(settings));
