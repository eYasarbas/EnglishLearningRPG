import type { Beat, Expression } from "@rpg/contracts";
import type { AuthoredBeats, GameEvent, Reply } from "@rpg/engine";

export const say = (characterId: string, expression: Expression, text: string): Beat =>
  ({ kind: "line", characterId, expression, text });
export const tell = (text: string): Beat => ({ kind: "narration", characterId: null, expression: null, text });
export const sound = (text: string): Beat => ({ kind: "sound", characterId: null, expression: null, text });
export const beats = (list: Beat[], hintStarters?: string[]): AuthoredBeats => ({ beats: list, hintStarters });

export const MERCHANT = "merchant_01";
export const merchant = (expression: Expression, text: string) => say(MERCHANT, expression, text);
export const trust = (delta: number): GameEvent => ({ type: "relationship_changed", npcId: MERCHANT, axis: "trust", delta });
export const flag = (key: string): GameEvent => ({ type: "flag_set", key, value: true });
export const reply = (outcome: string, says: AuthoredBeats[], rest: Partial<Reply> = {}): Reply => ({ outcome, says, ...rest });

export const COME_HINTS = ["Yes, I'll come.", "No, thank you.", "First, tell me..."];
/** After he has said something about the work. */
export const JOB_HINTS = ["How much will you...?", "I'm not strong, but...", "OK, I'll come."];
/** After he has said something about the place or the player. */
export const LOST_HINTS = ["I need help because...", "Do you know...?", "All right, I'll come."];
export const PRICE_HINTS = ["I want more because...", "All right, I'll take it.", "What is in...?"];
/** After he has said something strange about the sacks. */
export const SACK_HINTS = ["I think there is...", "I don't believe...", "All right, {offer} coins."];
/** After he has said something about the work. */
export const WORK_HINTS = ["That is hard, so...", "I need more because...", "Yes, I'll carry them."];

export const wrongLine = (text: string) => reply("The line the player chose is normal for a merchant. Time is running out.", [beats([tell(text)])]);

/** How the last scenes close. Each one shows the other half of the bird. */
export const WARM_SACK = {
  outcome: "The player lifts the last sack. It is warm. A very small voice whispers: please. A small hand holds out half of a wooden bird. It fits the player's half. Do not say whose hand it is.",
  beats: [
    tell("You lift the last sack. It is heavy. And it is warm."), sound("A very small voice, close to your ear: \"Please.\""),
    tell("A small hand holds something out. Half of a wooden bird. Your half fits."),
  ],
};
export const STANDING_SACK = {
  outcome: "He looks at the road. Nobody is there. Behind him, one of the sacks is standing up. A small hand holds out half of a wooden bird. It fits the player's half. Do not say whose hand it is.",
  beats: [
    tell("He looks at the road behind you. Nobody is there."), tell("Behind him, one of the sacks is standing up."),
    tell("A small hand holds something out. Half of a wooden bird. Your half fits."),
  ],
};
export const POINTING = {
  outcome: "He goes back to his cart. From a hole in the last sack on the cart, one small finger points at the player. Then the hand shows half of a wooden bird, like the player's. Do not say whose hand it is.",
  beats: [
    tell("He goes back to the cart. From a hole in the last sack, one small finger points at you."),
    tell("Then the hand opens. In it is half of a wooden bird. Like yours."),
  ],
};
