import { CefrLevel } from "@rpg/contracts";
import { z } from "zod";
import { readSecret, writeSecret } from "./platform/storage";

export const TEXT_SIZES = [16, 18, 21, 24] as const;
export const TEXT_SIZE_NAMES: Record<(typeof TEXT_SIZES)[number], string> = { 16: "Küçük", 18: "Normal", 21: "Büyük", 24: "Çok büyük" };

const Settings = z.object({
  /** null until the phone is paired. The game then uses the hand-written text. */
  proxy: z.object({ url: z.string(), token: z.string() }).nullable(),
  level: CefrLevel,
  textSize: z.number(),
});
export type Settings = z.infer<typeof Settings>;

const DEFAULTS: Settings = { proxy: null, level: "A2", textSize: 18 };
const KEY = "settings.v1";

/** false after a failed read, so that defaults never overwrite a pairing that is still there. */
let readable = true;

export async function loadSettings(): Promise<Settings> {
  let saved: string | null;
  try {
    saved = await readSecret(KEY);
  } catch {
    readable = false;
    return DEFAULTS;
  }
  try {
    const parsed = Settings.safeParse(JSON.parse(saved ?? "null"));
    return parsed.success ? parsed.data : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

/** Resolves to false when the settings hold only until the app closes. */
export async function saveSettings(settings: Settings): Promise<boolean> {
  if (!readable && !settings.proxy) return false;
  try {
    await writeSecret(KEY, JSON.stringify(settings));
    readable = true;
    return true;
  } catch {
    return false;
  }
}
