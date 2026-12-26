import type { InterpretResponse } from "@rpg/contracts";
import { findMistake } from "./localMistakes";
import type { Topic } from "./types";

/**
 * Reads simple answers without a model, so the game works before a proxy is set
 * up. When it is unsure it says so, and the character asks again: a wrong guess
 * is worse than a question.
 */
export function readLocally(
  text: string, scene: { topics: Topic[]; offer: number | null } = { topics: [], offer: null },
): InterpretResponse {
  const t = plain(text);
  const has = (pattern: RegExp) => pattern.test(t);
  const base = { offerAmount: null, argument: "none", tone: "neutral", topicId: null, inEnglish: true } as const;
  const nothing = { meaningClear: true, corrected: null, issues: [] };

  if (isTurkish(text, t)) return { ...base, inEnglish: false, intent: "other", confidence: "high", language: nothing };
  if (!has(KNOWN) && !/^\W*\d+\W*$/.test(t) || /(\.\.\.|…)\s*$/.test(text)) {
    return { ...base, intent: "other", confidence: "low", language: nothing };
  }

  const question = isQuestion(t);
  const amount = readAmount(t, question, scene.offer);
  const topicId = scene.topics.find((topic) => topic.pattern.test(t))?.id ?? null;
  const rude = has(STRONG_INSULT) || (has(INSULT) && !has(/\bi am (not )?(a |an |so |just )?\w* ?(fool|stupid|idiot|liar|thief|ugly|pig)/));
  const found: InterpretResponse = {
    ...base, topicId, offerAmount: amount,
    intent: readIntent(t, question, amount, topicId),
    argument: "none",
    tone: rude ? "rude" : has(/\b(please|sir|thank|thanks|sorry)\b/) ? "polite" : "neutral",
    confidence: "medium",
    language: findMistake(text),
  };
  if (!["ask", "leave", "threaten"].includes(found.intent)) found.argument = readArgument(t);
  if (has(UNSURE) && !["ask", "leave"].includes(found.intent) && !topicId) found.confidence = "low";
  return found;
}

/** Lowercase, without contractions, with one space between words. Keeps . , ! ? */
export function plain(text: string): string {
  return text.toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\bcan't\b|\bcannot\b/g, "can not").replace(/\bwon't\b/g, "will not").replace(/\bain't\b/g, "is not")
    .replace(/n't\b/g, " not").replace(/\b(do|does|did|is|are|was|can|could|would|have)nt\b/g, "$1 not")
    .replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/'ll\b/g, " will").replace(/'ve\b/g, " have")
    .replace(/'d\b/g, " would").replace(/\blet's\b/g, "let us").replace(/\b(it|that|what|where|who|how|there|he|she)'s\b/g, "$1 is")
    .replace(/\bim\b/g, "i am").replace(/\bdont\b/g, "do not").replace(/\bgonna\b/g, "going to").replace(/\bwanna\b/g, "want to")
    .replace(/[^a-z0-9.,!?']+/g, " ").replace(/\s+/g, " ").trim();
}

const TURKISH_WORDS = /\b(evet|hayir|tamam|nerede|neredeyim|nasil|neden|niye|kac|ne kadar|istiyorum|istemiyorum|anlamadim|bilmiyorum|merhaba|selam|lutfen|tesekkurler|cuval|cuvalda|gumus|calismak|kimsin|yardim|para|agir|yok|ben|sen|bir|icin|degil|cok)\b/;
/** Words that no Turkish sentence has, so that a Turkish name in English is fine. */
const ENGLISH_WORDS = /\b(i|you|the|is|are|am|my|and|want|what|where|who|how|name|yes|no|not|to|it|from|for)\b/;
function isTurkish(text: string, t: string): boolean {
  const folded = text.toLocaleLowerCase("tr").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i")
    .replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u");
  return (/[çğışöü]/i.test(text.replace(/I/g, "")) || TURKISH_WORDS.test(folded)) && !ENGLISH_WORDS.test(t);
}

/** Common words. A text with none of them is noise, or beyond this reader. */
const KNOWN = /\b(i|you|he|she|it|we|they|me|my|your|this|that|the|a|is|are|am|do|does|did|can|could|will|would|want|need|have|yes|yeah|yep|no|nope|not|ok|okay|sure|fine|deal|agreed|hello|hi|hey|let|us|shake|hands|look|see|there|here|in|on|my|friend|why|carry|what|where|who|why|when|how|which|help|please|thank|thanks|sorry|work|job|money|coin|coins|silver|sack|sacks|heavy|hard|food|hungry|go|come|leave|stop|bye|goodbye|good|bad|more|enough|because|to|for|of|course|right|fuck|idiot|stupid|liar|nothing|maybe|never|one|two|three|four|five|six|seven|eight|nine|ten|danger|dangerous|far|water|tired|cold|afraid|normandy|english|london|turkey)\b/;

const UNSURE = /\b(not sure|maybe|perhaps|i do not know|think about it|let me think|(not|no) understand|no idea)\b/;
const STRONG_INSULT = /\b(fuck\w*|bastard|asshole|bitch|son of a|shut up|go to hell|piss off)\b/;
const INSULT = /\b(stupid|idiot|fool|ugly|liar|thief|pig|moron|dumb|smelly|crook)\b/;
const VIOLENCE = "(kill|hurt|hit|stab|punch|shoot|beat|cut|fight|attack|destroy)";
const THREAT = new RegExp(`\\bi (will|am going to|can|would|want to) ${VIOLENCE}\\b|\\b(or|and) i ${VIOLENCE}\\b|^${VIOLENCE} you\\b|\\bi have a (gun|knife|sword)\\b|\\byou (will|are going to) (die|be sorry|regret)\\b`);
const LEAVE = /\b(good ?bye|bye|go away|leave me alone|i am leaving|i (will|want to|have to|must|am going to) (leave|go( away| home)?)([.,!]|$)|not interested|no,? thank|not looking for (a |any )?(work|job)|find (someone|somebody|another)|do it yourself)\b|\b(do|will|can|could) not (\w+ )?(want (this |that |the |your |any |to )?(work|job|do|go|come|carry|help|be)|need (this |the |your |a )?(work|job)|work|do (it|this|that)|come|carry|help|go|trust you|take (it|this|the job)|like (you|this))\b|\b(i am|am) not (going to|coming|working)\b|\bi no want (to )?(work|job|come|go)\b/;
const MONEY = /\b(coins?|silver|money|pay|price|cheap|enough|fair|low|little)\b/;
const REFUSE = /^(no|nope|never|no way|absolutely not|of course not)\b|\b(no deal|not (a |fair |good )?deal|(do|will|can|could|would) not (agree|accept|take|do|want)|not (ok|okay|fine|agreed|good)|i (refuse|disagree))\b/;
const ACCEPT = /\b(yes|yeah|yep|yup|ok|okay|sure|deal|agreed?|of course|all right|alright|fine|let us (go|do|shake)|shake hands|why not|i (will|can|am ready to) (come|do|work|carry|help|take|go|start)|i accept|i (want|need|would like|am going|like) (to )?(work|do it|come|go with|a job|a work|the job|the work|this job|this work|job|carry)|i am (ready|coming|in|going to (work|come|help|carry|go))|looking for (a )?(work|job)|interested|i (follow|come|go) (with )?you)\b/;
const BUT_MORE = /\bbut\b.*\b(more|money|pay|coins?|price|cheap|low|enough)\b/;
const WANTS_MORE = /\b(more (money|coins|silver)|pay (me )?more|higher|raise|better (price|offer))\b/;
const COMPLAINT = /\b(not|never|no) (\w+ )?(enough|fair|much|good)\b|\btoo (low|little|cheap|bad|few|small)\b|\bvery (low|little|cheap|few|small)\b|\b(unfair|cheap|low price|bad price|little money|deserve)\b/;

function isQuestion(t: string): boolean {
  if (/^((yes|no|ok|okay|and|but|so|well|hello|hi|hey|sorry|please|sir|stranger)[ ,.!]+)*(who|what|where|when|why|how|which|whose)\b/.test(t)) return true;
  if (/(^|[.!?,] ?|\b(and|but|so) )(do|does|did|is|are|was|were|can|could|will|would|should|may|must|am|have|has) (i|you|he|she|it|we|they|there|this|that|these|those|the|one|your|my|some|any)\b/.test(t)) return true;
  return t.includes("?");
}

function readIntent(
  t: string, question: boolean, amount: number | null, topicId: string | null,
): InterpretResponse["intent"] {
  const yes = /^(yes|yeah|yep|ok|okay|sure|deal|fine|all right|alright|of course)\b/.test(t);
  if (!question && THREAT.test(t) && !/\bnot (\w+ )?(kill|hurt|hit|stab|fight|beat)\b/.test(t)) return "threaten";
  if (amount !== null) return "offer";
  if (question && !/^no\b/.test(t)) {
    // "Yes. Where are we going?" is an answer and a question.
    return yes && !BUT_MORE.test(t) && !COMPLAINT.test(t) ? "accept" : "ask";
  }
  // "I will not do it for three coins" is about the price, not about the work.
  if (LEAVE.test(t)) return MONEY.test(t) && !/\bbye\b/.test(t) ? "refuse" : "leave";
  if (REFUSE.test(t)) return "refuse";
  if (UNSURE.test(t)) return "answer";
  if (ACCEPT.test(t)) return BUT_MORE.test(t) || WANTS_MORE.test(t) || COMPLAINT.test(t) ? "offer" : "accept";
  if (WANTS_MORE.test(t)) return "offer";
  return topicId && /\b(tell|show|say|explain)\b/.test(t) ? "ask" : "answer";
}

function readArgument(t: string): InterpretResponse["argument"] {
  if (/\b(heavy|hard|difficult|tiring|long (way|day|road)|far|a lot of work|all day|strong|big sacks?)\b/.test(t)) return "effort";
  if (/\b(danger|dangerous|risk|risky|guards?|police|illegal|strange|suspicious|secret)\b/.test(t)) return "risk";
  if (/\b(hungry|starving|poor|sick|ill|no (money|home|food|house|family)|need (the |some |a )?(money|food|help|coins?)|(my|a) (family|child|children|wife|mother)|nothing to eat|homeless)\b/.test(t)) return "need";
  if (/\b(friends?|trust me|help each other|good worker|work (hard|well|fast))\b/.test(t)) return "friendship";
  return COMPLAINT.test(t) ? "fairness" : "none";
}

const NUMBERS: Record<string, number> = Object.fromEntries([
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
].map((word, i) => [word, i]));
Object.assign(NUMBERS, { thirty: 30, fifty: 50, hundred: 100, thousand: 1000 });
const NUMBER = `(\\d{1,6}|${Object.keys(NUMBERS).join("|")})`;
const COIN = "(?:silver )?(?:coins?|silver|pieces?)";
const WISH = "(?:want|give me|give|pay me|pay|for|about|least|offer|say|make it|need|take|then|be|is|cost|price is)";
const NOT_COINS = "(?! ?(?:sacks?|barrels?|days?|hours?|minutes?|people|men|man|times?|years?|km|miles?|of|question|questions|thing|things|more thing|hand|hands|or two))";

/** The price the player asks for. Other numbers, questions about a price and rejected prices are ignored. */
function readAmount(t: string, question: boolean, offer: number | null): number | null {
  if (question && !/\b(can|could|will|would) you (please )?(pay|give|make|do)\b|\b(how|what) about\b|\bis .* (ok|okay|possible|fair)\b/.test(t)) return null;
  let wish: number | null = null;
  // "Three coins is not enough, I want five": each part is read on its own.
  for (const part of t.split(/[.!?,;]| but | because | so | and /)) {
    const rejected = /\b(not|no|never|too|only|just|cheap|unfair)\b/.test(part);
    const more = new RegExp(`\\b${NUMBER} more(?: ${COIN})?\\b(?! ?(?:question|thing|sack|day|time|hour))|\\b${NUMBER} ${COIN} more\\b`).exec(part);
    if (more && !rejected) {
      wish = (offer ?? 0) + value(more[1] ?? more[2]!);
      continue;
    }
    if (rejected) continue;
    const direct = new RegExp(`\\b${NUMBER} ${COIN}\\b`).exec(part)
      ?? new RegExp(`\\b${WISH} (?:a |me )?${NUMBER}\\b${NOT_COINS}`).exec(part)
      ?? new RegExp(`^ ?(?:ok |okay |yes |no |maybe |at least )?${NUMBER}(?: please)? ?$`).exec(part);
    if (direct) wish = value(direct[1]!);
  }
  return wish;
}
const value = (word: string) => NUMBERS[word] ?? Number(word);
