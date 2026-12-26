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

/** "Not" before one of these calms somebody. It refuses nothing. */
const CALMS = "(?: (?:be )?(?:afraid|worry|scared|cry|shout|wait)\\b)";
/** Words of one clause that say no to nothing. */
const CLAUSE = `(?:(?!\\b(?:not|never)\\b(?!${CALMS})|\\bno\\b(?! (?:problem|time|worries)\\b))[^.!?,;])*`;
/** Another person does it, or it is a question about it. */
const OTHERS = "(?!(?:if|should|shall|he|she|they|rolf|the merchant|the guards?|people|(?:do|did|are|would) (?:you|the priest)|you (?:must |should |can |have to )?(?:go|run|leave)|go away|leave the|get out of the road|what|where|who|why|how|is|does)\\b)";
const STARTS = `(?:(?:^|[.!?,;] ?|\\b(?:but|so|then) )(?:(?:no|yes|ok|well|then) )*${OTHERS}|(?<=not worry )|(?<=not be (?:afraid|scared) ))`;
/** The player clearly decides to do it. "Not the church" and "Is the church safe?" are no decision. */
export const decides = (doing: string) => new RegExp(`${STARTS}${CLAUSE}\\b(?:${doing})\\b`);
const GO = "go|going|run|running|come(?! from)|take|taking|bring|bringing|hide(?! from)|hiding(?! from)|escape|leave|walk|get|try|sleep|stay|follow|choose|visit|ask|(?:want|need|prefer) (?:the|a)";
/** The player clearly goes to a place, or answers with its name only. */
export const goesTo = (place: string) => new RegExp(
  `${decides(`(?:${GO})\\b${CLAUSE}\\b(?:${place})`).source}|` +
  `(?:^|[.!?,;] ?|\\bbut )(?:(?:ok|yes|maybe|then|to|the|into|in|a|at|your|my|and|let us|quick|now|please|i say|i choose|behind|of|same) )*(?:${place})(?: (?:then|please|now|quick|is (?:good|better|safe|best|near|ok)))* ?(?:[.!,;]|$)`);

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

/** How the last scenes close. Somebody small is in that sack, but nobody says it. */
export const WARM_SACK = {
  outcome: "The player lifts the last sack. It is warm. A very small voice whispers: please. A small hand comes out and holds on to the player's sleeve. Do not say whose hand it is.",
  beats: [
    tell("You lift the last sack. It is heavy. And it is warm."), sound("A very small voice, close to your ear: \"Please.\""),
    tell("A small hand comes out of a hole and takes your sleeve. It doesn't let go."),
  ],
};
export const ROLF_WATCHES = {
  outcome: "He calls his strong man Rolf, who will walk behind the player to the warehouse. Behind them, five small fingers come out of a hole in the last sack. Do not say whose fingers they are.",
  beats: [
    merchant("angry", "Rolf! Walk behind this one. All the way to the warehouse."),
    tell("Behind him, five small fingers come out of the last sack. Only you see them. Then they are gone."),
  ],
};
export const POINTING = {
  outcome: "He goes back to his cart. From a hole in the last sack on the cart, one small finger points at the player. Do not say whose finger it is.",
  beats: [
    tell("He goes back to the cart. From a hole in the last sack, one small finger points at you."),
    tell("Then the cart turns the corner."),
  ],
};

/** The player did not understand and wants to hear it again. */
export const SAY_AGAIN = /\b(not|no) (\w+ )?understand\b|\bwhat do you mean\b|\bslowly\b|\brepeat\b|\b(say|tell) (it |that |me )*again\b|^(sorry |ok )?(what|pardon|excuse me|sorry|huh)\W*$/;
