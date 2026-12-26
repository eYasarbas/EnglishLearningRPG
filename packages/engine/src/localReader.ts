import type { InterpretResponse } from "@rpg/contracts";
import { findMistakes } from "./localMistakes";
import type { Phrase, Topic } from "./types";

export interface LocalScene {
  topics: Topic[];
  /** The price on the table, or null outside a negotiation. */
  offer: number | null;
  phrases: Phrase[];
}

/**
 * Reads simple answers without a model, so the game works before a proxy is set
 * up. An answer ends a scene only when its parts agree. When they do not, the
 * character asks again: a wrong guess is worse than a question.
 */
export function readLocally(
  text: string, scene: LocalScene = { topics: [], offer: null, phrases: [] },
): InterpretResponse {
  const t = plain(text);
  const base: InterpretResponse = {
    offerAmount: null, argument: "none", tone: "neutral", topicId: null, inEnglish: true, intent: "other", confidence: "low",
    language: { meaningClear: true, corrected: null, issues: [] },
  };
  const turkish = readTurkish(text, scene.phrases);
  if (turkish) return { ...base, inEnglish: false, confidence: "high", language: { ...base.language, corrected: turkish.english } };

  const topicId = scene.topics.find((topic) => topic.pattern.test(t) && !topic.unless?.test(t))?.id ?? null;
  const rude = STRONG_INSULT.test(t) || (INSULT.test(t) && !/\bi am (not )?(a |an |so |just )?\w* ?(fool|stupid|idiot|liar|thief|ugly|pig)/.test(t));
  const parts = splitAnswer(t);
  const amount = scene.offer === null ? readAmount(t, 0) : readAmount(t, scene.offer);
  const intent = readIntent(t, parts, amount, topicId, scene.offer !== null);
  // An answer to the question just asked is read by that question alone.
  if (!intent && topicId && scene.topics.find((topic) => topic.id === topicId)?.replyTo) return { ...base, intent: "answer", topicId, confidence: "medium", language: findMistakes(text) };
  if (!intent) return base;
  if (intent === "answer" && !topicId && !rude && !KNOWN.test(t)) return base;

  const found: InterpretResponse = {
    ...base, intent, topicId, offerAmount: amount, confidence: "medium",
    tone: rude ? "rude" : /\b(please|sir|thank|thanks|sorry)\b/.test(t) ? "polite" : "neutral",
    language: findMistakes(text),
  };
  if (!["ask", "leave", "threaten"].includes(intent)) found.argument = readArgument(t, topicId);
  const clearYes = PRICE_IS_GOOD.test(t) || parts.some((p) => YES.test(p.text) || (!p.question && YES_ALONE.test(p.text)));
  // "3 coins is low" repeats his price to complain about it, and that is no agreement.
  if (amount !== null && amount === scene.offer && (DOUBT.test(t) || !(clearYes || TAKES_PRICE.test(t)))) {
    return { ...found, intent: /\b(?:not|no|nobody|never)\b/.test(t) || complains(t) || found.argument !== "none" ? "refuse" : "answer", offerAmount: null };
  }
  // "I am strong, I can work fast" is a reason to pay more.
  if (scene.offer !== null && intent === "accept" && found.argument === "skill" && !clearYes) return { ...found, intent: "answer" };
  return found;
}

/** The word of a question such as "What does warehouse mean?", or null. */
export function askedWord(text: string): string | null {
  const t = plain(text).replace(/['.,!?]/g, "").replace(/ in (?:turkish|english)$/, "");
  return (/^(?:sorry |excuse me |please |hello |hi )*what is an? (\w+)$/.exec(t) ?? /^what is (?!(?:this|that|it|he|she|wrong|grain|inside|really|your|my|there|going)\b)(\w+)$/.exec(t) ?? /^(?:sorry |excuse me |please |hello |hi )*what (?:does|do|is) (?:the word |the |a |an )?(?!(?:you|that|this|it|he|they)\b)(\w+) mean(?:s|ing)?$/.exec(t)
    ?? /^(?:sorry |excuse me |please |hello |hi )*what (?:is )?(?:the )?mean(?:s|ing)? (?:of )?(?:the word |the |a |an )?(\w+)$/.exec(t))?.[1] ?? null;
}

/** An answer that stops in the middle, for example a hint sent without its second half. */
export function isUnfinished(text: string, hintStarters: string[]): boolean {
  if (/(\.\.\.|…)\s*$/.test(text)) return true;
  // "What will you pay?" is whole, although a hint begins like it.
  if (/\?\s*$/.test(text)) return false;
  const t = plain(text).replace(/[.,!? ]+$/, "");
  return DANGLING.test(t) || hintStarters.some((h) => /(\.\.\.|…)\??$/.test(h) && plain(h).replace(/[.,!? ]+$/, "") === t);
}
const DANGLING = /\b(because|and|but|or|the|a|an|my|your|more because|looking for|i am going to|tell me about)$/;

/** Lowercase, without contractions, with one space between words. Keeps . , ! ? */
export function plain(text: string): string {
  return text.toLowerCase().replace(/i̇/g, "i").replace(/ı/g, "i")
    .replace(/[’‘`´]/g, "'")
    .replace(/\bcan't\b|\bcannot\b|\bcant\b/g, "can not").replace(/\bwon't\b|\bwont\b/g, "will not").replace(/\bain't\b/g, "is not")
    .replace(/n't\b/g, " not").replace(/\b(do|does|did|is|are|was|could|would|have|has)nt\b/g, "$1 not")
    .replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/'ll\b/g, " will").replace(/'ve\b/g, " have")
    .replace(/'d\b/g, " would").replace(/\blet's\b/g, "let us").replace(/\b(it|that|what|where|who|how|there|he|she|why|when|everything|nothing|something|someone)'s\b/g, "$1 is")
    .replace(/\bim\b/g, "i am").replace(/\bgonna\b/g, "going to").replace(/\bwanna\b/g, "want to")
    .replace(/\b(okay|okey|okk|okays)\b/g, "ok").replace(/\bye(s{2,}|ss)\b/g, "yes").replace(/\balright\b/g, "all right")
    .replace(/\b(becouse|becaus|becuase|coz|cuz|'cause)\b/g, "because")
    .replace(/[^a-z0-9.,!?']+/g, " ")
    .replace(/(\d),(\d{3})\b/g, "$1$2").replace(/\b(\d+)[.,]5\b/g, (_, whole: string) => String(Number(whole) + 1)).replace(/(\d)[.,]\d+/g, "$1").replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/\b(twenty|thirty|forty|fifty) (one|two|three|four|five|six|seven|eight|nine)\b/g,
      (_, tens: string, ones: string) => String(NUMBERS[tens]! + NUMBERS[ones]!))
    .replace(/\s+/g, " ").replace(/\bnot (?:(?:a|so|too|that) )*bad\b/g, "good")
    .replace(/\b(?:my|the) answer is (?=(?:yes|no)\b)/g, "").trim();
}

// ------------------------------------------------------------------ Turkish

const TURKISH_WORD = /^(evet|hayir|tamam|peki|olur|olmaz|nere\w*|nerd\w*|burasi|buras\w+|uzak\w*|yakin|kabul|sey|hicbir\w*|aciktim|susadim|gordum|duydum|turkum|ingilizce\w*|nasil\w*|neden|niye|kac|kadar|merhaba|selam|lutfen|tesekkur\w*|cuval\w*|gumus|calis\w*|kim|kimsin|kimdir|yardim|para\w*|agir\w*|yok|var|ben|sen|bana|sana|beni|seni|bir|icin|degil\w*|cok|daha|fazla|az|lazim|gerek|iyi|kotu|anlamadim|ariyorum|isterim|istemem|gelirim|gelmem|gitmem|neyse|ama|bu|su|ne|nedir|acim|yorgunum|hasta\w*|\w{2,}(iyorum|uyorum|iyorsun|uyorsun|iyor|uyor|acagim|ecegim|acaksin|eceksin|maz|mez|misin|musun|miyim|dim|sin))$/;
const ENGLISH_WORD = /^(i|you|he|she|it|we|they|the|are|am|my|your|and|want|what|where|who|how|name|yes|no|not|to|from|for|work|job|money|coins?|sacks?|can|will|do|have|this|that|there|because|but|me|with|in|please|hello|hi|hey|sure|fine|thanks?|sorry|good|mr|sir|am|man|friend)$/;

/** Returns null for English. "english" is what the player could say instead, when that is known. */
function readTurkish(text: string, phrases: Phrase[]): { english: string | null } | null {
  const folded = text.toLocaleLowerCase("tr").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i")
    .replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u").replace(/[^a-z0-9]+/g, " ").trim();
  const words = folded.split(" ");
  const turkish = words.filter((w) => TURKISH_WORD.test(w)).length;
  const english = words.filter((w) => ENGLISH_WORD.test(w)).length;
  const letters = /[çğışöü]/i.test(text.replace(/[Iİ]/g, "")) && english === 0;
  if (!letters && turkish <= english) return null;
  return { english: phrases.find((p) => p.pattern.test(folded))?.english ?? null };
}

// ------------------------------------------------------- what the player does

export const NUMBERS: Record<string, number> = Object.fromEntries([
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
].map((word, i) => [word, i]));
Object.assign(NUMBERS, { thirty: 30, forty: 40, fifty: 50, hundred: 100, thousand: 1000 });
const NUMBER = `(\\d{1,9}|${Object.keys(NUMBERS).join("|")})`;
const NUMBER_WORD = NUMBER.replace("(", "(?:");

const THEN = "(?:kill|hurt|hit|stab|punch|shoot|beat|cut|attack|fight|destroy)";
const THREAT = new RegExp(`\\bi (?:will|am going to|can|would|want to|must)? ?${THEN} (?:you|him|your (?:face|head|throat|horse|neck))\\b(?! for)|^${THEN} you\\b|\\byou (?:will|are going to) (?:die|be sorry|regret)\\b|\\bor (?:you )?die\\b`);
const STRONG_INSULT = /\b(fuck\w*|bastard|asshole|bitch|son of a|shut up|go to hell|piss off|damn you)\b/;
const INSULT = /\b(stupid|idiot|fool|ugly|liar|thief|pig|moron|dumb|smelly|crook)\b(?! meat)/;

const NOT = "(?!not\\b|never\\b|no\\b)";
const JOB = "(?:a |an |any |some |this |that |the |your |new |good )*(?:job|work)";
const DO_JOB = `(?:work|come|carry|start|try|do (?:it|this|that|anything|${JOB})|help you|go with you|take (?:it|this|${JOB})|${JOB})\\b(?! back)`;
/** Agrees when it starts a sentence. */
const YES = /^(yes|yeah|yep|yup|ok|sure|deal|agreed|of course|absolutely|definitely|certainly|gladly|hell yeah)\b(?! not\b)/;
/** Agrees when it is the whole sentence. */
const YES_ALONE = /^(?:(?:oh|well|hm|then|please|that|it|this|sir|and) )*(?:(?:is|sounds|are|a|seems|very) )*(?:all right|ok|fine|great|perfect|good|good idea|with pleasure|why not|no problem|not a problem|no worries|deal|fair|fair enough|good price|good offer|interesting offer|k|i guess so|i think so|i (?:am )?agree|i (?:do )?accept(?: \w+){0,3}|i am in|count me in|i am|i do|i can|i will|i would|i say (?:yes|ok)|i like (?:it|that)|works for me)(?: (?:for|with|by) me| then| sir)*$/;
const WISH_TO_WORK = [
  new RegExp(`\\bi (?:${NOT}\\w+ )?(?:want|need|would like|would love|am want|would be happy|am happy|am ready|am going|must|have)(?: to(?: can)?) ${DO_JOB}`),
  new RegExp(`\\bi (?:${NOT}\\w+ )?(?:want|need|would like|would love|am want)(?: go with you| come| ${JOB}\\b)`),
  /\bi (?:(?:am|was) )?(?:look|looking|search|searching)(?: for)? (?:a |an |any |some |new )*(?:job|work)\b/,
  new RegExp(`\\bi (?:will|can|shall|could|would|must) (?:${NOT}\\w+ )?${DO_JOB}`),
  /\bi (?:will |can )?do anything\b|\bi (?:take|accept) (?:it(?! (?:back|you))|(?:the|this|your) (?:job|work|offer))\b|\bi would love to$|\bi am (?:ready|interested|coming)\b|\bi (?:am )?(?:come|coming|go|going|follow|following)(?: with)? you\b|\bi come$|\bi (?:came|am) here for (?:the )?(?:work|job)\b/,
  /^(?:please |just |first )*(?:take me with|give me (?:a |the |some |this |your )*(?:job|work)|lead the way|show me the way|let us (?:go|do|start|shake|work|carry))\b|\bshake hands\b/,
];
const MAY_I = /^(?:please )?(?:(?:can|may|could) i (?:come|go|work|help)(?: with| for)?(?: you)?|(?:do you have|is there) (?:a |any |some )?(?:job|work)(?: for me)?)$/;
const PRICE_IS_GOOD = /\b(?:coins?|\d+|three|four|five|six|price|offer)(?: \w+){0,3} (?:(?:is|are|sounds?|seems?|looks?) (?:ok|good|fine|fair|enough)|works? for me)\b/;

/** A refusal counts only when nothing but these words follows: "I can't carry six sacks" is not a refusal. */
const REST = "(?: (?:to|work|works|come|go|do|carry|help|accept|take|have|it|this|that|them|these|the|your|a|an|any|with|for|you|him|job|offer|deal|sacks|anything|anywhere|today|now|here|anymore|more|at|all|sir|please|sorry|my|friend|man|trust|be))*$";
const NO_WORK = [
  new RegExp(`\\b(?:do|will|can|could|would|am) (?:not|no) (?:really |even )?(?:want|need|accept|take|work|come|go|do|help|carry|be|going to|coming|working)${REST}`),
  new RegExp(`\\b(?:can|could) not trust you${REST}`),
  new RegExp(`\\bi (?:not|no|never) (?:want|work|come|go|carry|accept)${REST}|^not want${REST}|^(?:sorry )?i (?:will|can|could|do|am|would) not$`),
  /\bnot looking for (?:a |any |some )*(?:job|work)$|\bnot (?:really )?interested\b|\bnot like (?:this|the|your) (?:job|work|offer)\b/,
  /\bi (?:already )?have (?:already )?(?:a |another )(?:job|work)$|\bi am busy\b/,
  /\bgood ?bye\b|\bbye\b|\bsee you\b(?! (?:there|at|in)\b)|(?<!not )\bleave me(?: alone)?$|(?<!not )\bgo away\b|\bstay away\b|\bthanks but no\b|\bforget it\b|\bnever mind\b|\bchanged? my mind\b|\bfind (?:someone|somebody|another)\b|\b(?:do it|carry (?:it|them)) yourself\b|\bi refuse\b|\bno way\b|\bhell no\b|\brather (?:not|die)\b|\bi disagree\b/,
  /^(?:sorry |but )*not (?:today|now|really)\b|^no (?:thank|thanks)\b|\bno to (?:the |this |your )?(?:work|job)\b|\bi (?:am |will |have to |want to |must |prefer to |am going to )(?:leave|leaving|stay here|staying here|go|go away)$/,
];
const NO = /^(?:no|nope|nah|never|absolutely not|of course not|not at all)(?: (?:sir|no|sorry|man|my friend|not))*$/;
/** "No I am tired" is a no and a sentence. "No money" is not. */
const NO_FIRST = /^(?:no|nope|nah) (?=(?:i|you|it|that|this|he|she|we|they|but|sorry|where|who|what|why|how|the|wait|please|let|give|because|my|your|can|do|are|is|am|\d+|two|three|four|five|six|seven|eight|nine|ten)\b)/;
const BUT_NO = /\b(but|however) (i (say|think|am sorry) )?(no|not|never)\b(?! (?:tricks|questions|games|lies|problems?|for free|alone|too|all day)\b)|\bbut (?:now )?i (must|have to|need to|want to|am going to|will) (go|stay|leave|find)\b|\bbut i (do|will|can|could) not (want|come|go|work|trust)\b|\b(work|job) (in|at|for) (another|other)\b/;
const FILLER = /^(?:(?:my|friend|sir|man|please|thanks?|you|very|much|then|now|i am|good|great)(?: |$))+$/;
/** "Yes, I'm looking for my home" answers him, but it is no yes to the work. */
const OTHER_WISH = /\blooking for (?!(?:\w+ ){0,4}(?:work|employment|jobs?|money|coins?|it|something|anything|you)\b)\w|\bi (?:am|was) lost\b|\b(?:go|get|going|way|back) home\b|\bneed (?:some )?help\b|\bhelp me\b|\bi (?:want|need) to know\b|\bi want your name\b|\bi (?:have )?lost my way\b|^yes,? i do not know where\b|\bi was sleeping\b/;
/** "Ok, one question" and "Ok, let me see" are said before a yes. */
const NOT_YET = /(?<!\b(?:no|no more|any|not ask|never ask|not have|not have a|good) )\b(?:questions?|condition)\b|\blet me (?:see|think)\b|\bi am listening\b/;
const CANT_CARRY = /\bi can not(?: (?:carry|lift)\b.*)?$/;
const PRICE_THEN_YES = new RegExp(`^(?:only )?${NUMBER}(?: (?:silver )?coins?)?\\? (?:yes|ok|deal|sure|fine|good|agreed)\\W*$`);
const LATER = /\b(not (today|now|yet)|tomorrow|later|next (week|time))\b/;

const COMPLAINT = /\b(not|never|no) (\w+ ){0,2}(enough|fair|much|good|like (this|the|your) price)\b|\btoo (low|little|cheap|bad|few|small)\b|\bvery (low|little|cheap|few|small)\b|\b(unfair|cheap|low price|bad price|little money|deserve)\b|\b(\d+|three|four|five|it|that|this|price) is (really |so )?(low|little)\b|\bcoins? (is|are) (\w+ )?(low|little|less|few|small|bad|nothing|(a )?joke)\b|\bnobody works for\b/;
/** "My English is not good" is no complaint about the price. */
const complains = (t: string) => COMPLAINT.test(t.replace(/\benglish(?: \w+){0,4} (?:good|much|enough|bad)\b/g, ""));
const MONEY = new RegExp(`\\b(?:coins?|money|silver|price|pay|paid|offer|\\d+|two|three|four|five|six|ten)\\b`);
const WANTS_MORE = /\b(more (money|coins?|silver)|(pay|give) (me )?more|higher|raise|increase|worth more|better (price|offer)|(bit|little|much) more|want more|need more|double)\b|\bcoins? (per|each|every|for (each|every|one)) ?(sack)?\b|^(no )?more( please)?$|\bmore or i\b/;
const PRICE_NO = /\bno to (?!(the |this |your )?(work|job))|^to (the )?(price|money|coins?|\d+|three|four|five)\b|^(the|not the work the) (price|money|coins?)\b|\bnot the work\b|\bno deal\b|\bnot (a |fair |good |the )*(deal|ok|fine|agreed?|accept)\b|\bdo not want (for )?(\d+|three|four|five|money|coins?)\b|\bnot\b.* for (only |just )?(\d+|three|four|five|this (price|money))\b/;
/** With one of these, repeating his price is not taken for a yes. */
const DOUBT = /\b(?:but|not|no(?! (?:problem|worries))|nobody|never|maybe|perhaps|more|low|bad|nothing|joke|little|less|if|only|just|hmm*)\b/;
const TAKES_PRICE = new RegExp(
  `\\bi (?:\\w+ ){0,2}(?:want|accept|take|agree)(?: (?:the|a|your|to|with|for|my))* ${NUMBER_WORD}\\b|\\b(?:give me|pay me|say|make it) ${NUMBER_WORD}\\b` +
  `|^(?:(?:i|you|we|it|is|am|are|for|then|so|and|the|a|good|fine|fair|great|happy|enough|right|well|please|sir|coins?|silver|hot|meal|food|pay|give|me|carry|them|do|will|work|with|ok|thanks?|${NUMBER_WORD})(?:[.,! ]+|$))+$`);
const NEEDS_SOMETHING = /\bi (really )?need (the |some |a )?(money|work|job)\b/;

interface Part { text: string; question: boolean }

/** One entry for each thing said, without a leading yes-no word that has a sentence behind it. */
function splitAnswer(t: string): Part[] {
  const parts: Part[] = [];
  for (const sentence of t.match(/[^.!?,;]+[.!?,;]*/g) ?? []) {
    const pieces = sentence.replace(/[.!?,;]+$/, "").trim().split(/ (?=but |because |so (?:i|yes|ok)\b|and i |then i )/);
    pieces.forEach((piece, i) => {
      let text = piece.replace(/^(and|so|but|then|well|oh) (?=\w)/, "");
      if (NO_FIRST.test(text)) {
        parts.push({ text: "no", question: false });
        text = text.replace(NO_FIRST, "").replace(/^but /, "");
      }
      const asks = isQuestion(text) || (sentence.includes("?") && i === pieces.length - 1);
      parts.push({ text, question: asks && text !== "why not" });
    });
  }
  return parts.filter((p) => p.text);
}

function isQuestion(part: string): boolean {
  return /^((yes|ok|hello|hi|hey|sorry|please|sir|stranger|first) )*(who|what|where|when|why|how|which|whose)\b(?! not$)/.test(part)
    || /^((yes|ok|please|sorry|sir) )*(do|does|did|is|are|was|were|can|could|will|would|should|may|must|am|have|has) (i|you|he|she|it|we|they|there|this|that|these|those|the|one|your|my|some|any|somebody|someone|english)\b/.test(part)
    || /^((yes|ok|please|first) )*(tell|show|explain)\b(?! me the way)/.test(part);
}

/** null when the parts contradict each other. */
function readIntent(
  t: string, parts: Part[], amount: number | null, topicId: string | null, deal: boolean,
): InterpretResponse["intent"] | null {
  if (THREAT.test(t) && !/\bnot (\w+ )?(kill|hurt|hit|stab|fight|beat)\b/.test(t) && !parts.some((p) => p.question && THREAT.test(p.text))) return "threaten";

  const statements = parts.filter((p) => !p.question).map((p) => p.text);
  const question = parts.some((p) => p.question);
  const no = statements.some((p) => NO.test(p));
  const yesWord = /^i (am )?agree with you\W*$/.test(t) || parts.some((p) => YES.test(p.text)) || statements.some((p) => YES_ALONE.test(p) && !(deal ? p === "why not" : /^that is /.test(p)) && !(no && /^i (am|do|can|will|would)$/.test(p)));
  if (/\byes (?:and )?no\b(?! (?:problem|worries|question))|\bno (?:and )?yes\b/.test(t)) return "answer";
  const wish = statements.some((p) => !p.startsWith("if ") && WISH_TO_WORK.some((w) => w.test(p))) || (!deal && parts.some((p) => MAY_I.test(p.text)));
  const yes = yesWord || wish || (deal && PRICE_IS_GOOD.test(t) && !complains(t) && !question);
  // "Okay but no", "I want to work but not with you"
  if (!deal && yes && BUT_NO.test(t)) return null;
  const noWork = /^no\W+(thank|thanks)\b/.test(t) || !/\bor i\b|\bif you\b/.test(t) && statements.some((p) => NO_WORK.some((w) => w.test(p)));
  const wantsMore = WANTS_MORE.test(t) || statements.some((p) => WANTS_MORE.test(p));
  const more = wantsMore || (complains(t) && (deal || MONEY.test(t)));

  if (deal) {
    if (amount !== null) return "offer";
    if (PRICE_THEN_YES.test(t)) return "accept";
    if (/\bno way\W*$/.test(t)) return "refuse";
    if (/^(to )?the (work|job)\W*$|^to (work|job)\W*$|^both\W*$/.test(t)) return "leave";
    if (PRICE_NO.test(t)) return "refuse";
    if (noWork) {
      // "I can't carry them, they are too heavy" asks for more money, or for help.
      const other = statements.map((p) => p.replace(CANT_CARRY, ""));
      if (/\bcan not (?:carry|lift)\b|\bcan not\b.*\bheavy\b/.test(t) && !other.some((p) => NO_WORK.some((w) => w.test(p)))) return "refuse";
      if (yes || more || NEEDS_SOMETHING.test(t)) return "refuse";
      // "I don't want it" may still be about the price, so he asks which one it is.
      return /\bnot (want|do|accept|take) (it|this|that)\W*$|\bi can not\W*$/.test(t) ? "refuse" : "leave";
    }
    if (no) return wantsMore ? "offer" : question ? "ask" : "refuse";
    if (more) return question && !yes && !wantsMore ? "ask" : yes || wantsMore ? "offer" : "refuse";
    const clean = YES.test(statements.at(-1) ?? "") || YES_ALONE.test(statements.at(-1) ?? "");
    const condition = /\b(but|if|only|except|first|not|never|without|before|unless|until)\b|\b([1-57-9]|one|two|three|four|five) sacks?\b|\bi can carry (?!them|it|these|the sacks|all|everything|six|6)/.test(t);
    // "Ok, what is in the sacks?" and "Yes, it is heavy" agree with him, not with the price.
    const firm = wish || /\b(deal|agreed?|accept)\b/.test(t);
    const besides = statements.map((p) => p.replace(YES, "").trim())
      .some((p) => p && !p.startsWith("because ") && !YES_ALONE.test(p) && !FILLER.test(p) && !PRICE_IS_GOOD.test(p));
    if (yes && !firm && (question || (besides && (topicId !== null || readArgument(t, topicId) !== "none")))) return question ? "ask" : "answer";
    if (yes && !firm && NOT_YET.test(t)) return "ask";
    if (yes && topicId !== "dont_understand" && (!condition || (clean && !question && statements.length > 1))) return "accept";
    return question ? "ask" : "answer";
  }

  if (noWork) return yes ? null : !NEEDS_SOMETHING.test(t) ? "leave" : topicId ? "answer" : null;
  if (yes) {
    if (LATER.test(t)) return null;
    if (question && /\bbut\b/.test(t) && !wish) return "ask";
    if (!wish && (topicId === "dont_understand" || OTHER_WISH.test(t) || NOT_YET.test(t) || (question && topicId))) return "ask";
    return amount !== null || (/\bbut\b/.test(t) && more) ? "offer" : "accept";
  }
  if (no && statements.every((p) => NO.test(p) || /^(thank you|thanks?|sorry)( \w+)?$/.test(p)) && !question) return "refuse";
  if (question) return "ask";
  // He asked if the player is looking for work, so this no is half a yes.
  if (/\bnot have (?:a |any )?(?:job|work)\b|\bhave no (?:job|work)\b/.test(t)) return "answer";
  if (amount !== null || wantsMore) return "offer";
  if (no) return topicId || parts.some((p) => /^(wait|i am not |i have no |not )/.test(p.text)) ? "answer" : "refuse";
  return "answer";
}

const ARGUMENTS: [InterpretResponse["argument"], RegExp][] = [
  ["rival", /\banother \w+ (will |would |can )?(pay|pays|paid|give|gives|gave|offer|offers|offered)\b|\b(others|other (people|merchants|men)) (pay|give|offer)\b/],
  ["risk", /\b(danger|dangerous|risk|risky|guards?|police|illegal|not safe|afraid|scared|thieves)\b/],
  ["distance", /\b(far|long (way|road|walk|trip)|(way|road) is (very |so |too )?long|distance|kilomet\w+|miles?)\b/],
  ["fairness", /\byou are rich\b|\byou have (a lot of|much|lots of) money\b/],
  ["need", /\bmy (\w+ )?(family|child|children|kids|wife|husband|mother|father|son|daughter)\b/],
  ["health", /\b(tired|sick|ill|hurts?|pain|weak|old|sleepy|cold|my (back|leg|arm|arms|hand|hands|head))\b/],
  ["need", /\b(hungry|starving|poor|no (money|home|food|house|family|coat|job)|not have (\w+ )?(money|food|home|house|family)|need (to |the |some |a )?(money|food|help|coins?|eat|buy)|(my|a|have) (\w+ )?(family|child|children|kids|wife|mother|father|son|daughter)|nothing to eat|homeless|expensive|must eat|horse)\b/],
  ["friendship", /\b(friends?|trust me|help each other)\b/],
  ["skill", /\b(strong|fast|good worker|hard worker|best|work (hard|well|fast)|carry (two|three|anything|everything)|experience|careful)\b/],
  ["effort", /\b(heavy|havy|hard|difficult|tiring|a lot|too many|too much|all day|big|six sacks|6 sacks|long time|alone|many hours|can not (carry|lift))\b/],
];

function readArgument(t: string, topicId: string | null): InterpretResponse["argument"] {
  const found = ARGUMENTS.find(([, pattern]) => pattern.test(t));
  if (found) return found[0];
  if (complains(t)) return "fairness";
  return /\bbecause \w+ \w+/.test(t) && !topicId ? "other" : "none";
}

/** Common words. An answer with none of them is noise, or beyond this reader. */
const KNOWN = /\b(i|you|he|she|it|we|they|me|my|your|this|that|the|a|is|are|am|do|does|did|can|could|will|would|want|need|have|yes|no|not|ok|sure|fine|deal|hello|hi|hey|let|us|look|see|there|here|in|on|friend|why|carry|what|where|who|when|how|which|help|please|thank|thanks|sorry|work|job|money|coins?|silver|sacks?|heavy|hard|food|hungry|go|come|leave|stop|good|bad|more|enough|because|to|for|of|right|nothing|maybe|never|danger|dangerous|far|water|tired|cold|afraid|normandy|english|run|wait|pardon|excuse|god|really|whatever|perhaps|everything|perfect)\b/;

// ------------------------------------------------------------------- amounts

const COIN = "(?:silver |gold )?(?:coins?|silvers?|golds?|pieces?)";
const WISH = "(?:want|give me|give|pay me|pay|for|about|least|offer|say|said|make it|need|take|then|be|is|cost|get|have|between \\w+ and)";
const NOT_COINS = "(?! ?(?:sacks?|barrels?|days?|hours?|minutes?|people|men|man|times?|years?|km|miles?|of|question|questions|thing|things|more|hands?|or two|child|children|kids|meals?|kilos?|horses?|to|who|person|animal))";
/** An amount next to one of these is rejected, already owned, his own words, or only a part of the pay. */
const NOT_A_WISH = /\b(not|no|never|too|only|just|cheap|unfair|already|you said|your offer|your price|(?<!(?:can|may|could) )i have|i had|^to|per|each|every|for (one|a|3|three) sacks?|now|first|later|after|before|half)\b/;
const ASKS_FOR = /\b(can|could|will|would|may) (you|i|we)\b|\bi can have\b|\b(how|what) about\b|\bwhat if\b|\bis .* (ok|possible|fair)\b/;

/** The price the player asks for. Other numbers, questions about a price and rejected prices are ignored. */
function readAmount(t: string, offer: number): number | null {
  let wish: number | null = null;
  // "Three coins is not enough, I want five": each part is read on its own.
  for (const sentence of t.match(/[^.!?,;]+[.!?,;]*/g) ?? []) {
    for (const part of sentence.split(/ but | because | so | and (?!\w+ coins)| (?=i (?:want|need|will|am)\b)/)) {
      const text = part.replace(/[.!?,;]/g, "").trim().replace(/^(no(?! to\b)|ok|yes|then|maybe|please|deal) (?=\S)/, "");
      const lowest = new RegExp(`\\b(?:not|no)\\b.*\\bless than ${NUMBER}\\b`).exec(text)
        ?? new RegExp(`\\b(?:if you (?:do )?not|unless you) (?:pay|give)(?: me)? ${NUMBER}\\b`).exec(text);
      if (lowest) { wish = value(lowest[1]!); continue; }
      if (NOT_A_WISH.test(text) && !/^i (?:only|just) (?:want|need|ask for) /.test(text)) continue;
      const bare = new RegExp(`^(?:at least )?${NUMBER}(?: ${COIN})?(?: please|(?: is| are)? (?:better|good|ok|fair|fine))?$`).exec(text);
      const asking = sentence.includes("?") || /^(can|could|will|would|may|how|what|why|when|is|are|do)\b/.test(text);
      if (asking && !bare && !ASKS_FOR.test(text)) continue;
      const more = new RegExp(`\\bplus ${NUMBER}\\b(?! ?(?:sack|meal))()`).exec(text) ?? new RegExp(`\\b${NUMBER} more(?: ${COIN})?\\b(?! ?(?:question|thing|sack|day|time|hour))|\\b${NUMBER} ${COIN} more\\b`).exec(text);
      if (more) { wish = offer + value(more[1] || more[2]!); continue; }
      if (/\bdouble\b/.test(text)) { wish = offer * 2; continue; }
      const direct = bare
        ?? new RegExp(`\\b${NUMBER} ${COIN}\\b`).exec(text)
        ?? new RegExp(`\\b${WISH} (?:a |me )?${NUMBER}\\b${NOT_COINS}`).exec(text);
      // "3 coins?" repeats what he said.
      if (direct && !(asking && value(direct[1]!) <= offer)) wish = value(direct[1]!);
    }
  }
  return wish;
}
const value = (word: string) => NUMBERS[word] ?? Number(word);
