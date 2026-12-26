import type { InterpretResponse } from "@rpg/contracts";

type Language = InterpretResponse["language"];
interface Pattern {
  find: RegExp;
  fix: (match: RegExpExecArray) => string;
  topicId: string | null;
  noteTr: string;
}

/** A helper verb or a question word before the subject changes the right form: "Am I looking...?", "What am I doing?" */
const NO_HELPER = "(?<!\\b(?:am|is|are|was|were|do|does|did|can|could|will|would|should|may|might|must|have|has|had|let|make|if|and|when|what|why|where|who|how|only)\\s)";
const ING = "looking|working|going|coming|trying|asking|waiting|carrying|feeling|talking|joking|leaving|thinking|doing|living|running|standing|sleeping|freezing|starving|dying|kidding|lying|sitting|walking|listening|getting|telling|speaking|searching";
const ING_FORM: Record<string, string> = {
  look: "looking", search: "searching", wait: "waiting", go: "going", try: "trying", talk: "talking", work: "working", carry: "carrying",
};
/** The start of a sentence, where a question word asks. "Tell me what I'm doing" is right as it is. */
const START = "(?<=^\\s*|[.!?]\\s*|\\b(?:hello|hi|hey|sorry|ok|yes|no|please),?\\s+)";
const BASE: Record<string, string> = {
  ate: "eat", cried: "cry", helped: "help", paid: "pay", slept: "sleep", gave: "give", wanted: "want", went: "go", saw: "see", knew: "know", said: "say", asked: "ask", took: "take", came: "come",
  had: "have", did: "do", heard: "hear", understood: "understand", told: "tell", stole: "steal", made: "make",
};
const S_FORM: Record<string, string> = {
  have: "has", want: "wants", need: "needs", like: "likes", look: "looks", know: "knows", say: "says", go: "goes",
  work: "works", live: "lives", come: "comes", "don't": "doesn't",
};
const SHORT: Record<string, string> = {
  dont: "don't", doesnt: "doesn't", didnt: "didn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", im: "I'm", cant: "can't", couldnt: "couldn't", youre: "you're", whats: "what's",
};
const COMPARED: Record<string, string> = {
  cheap: "cheaper", big: "bigger", small: "smaller", strong: "stronger", heavy: "heavier", easy: "easier", hard: "harder", long: "longer",
  short: "shorter", old: "older", fast: "faster", warm: "warmer", cold: "colder", rich: "richer", poor: "poorer", far: "farther",
};
/** The right order of a question such as "Why you stopped?" */
function asked(word: string, who: string, verb: string): string {
  if (["are", "is"].includes(verb)) return `${word} ${verb} ${who}`;
  const single = who === "he" || who === "she";
  if (verb === "did") return `${word} did ${who} do`;
  if (verb === "stopped") return `${word} did ${who} stop`;
  if (["do", "does"].includes(verb)) return `${word} ${single ? "does" : "do"} ${who} do`;
  return `${word} ${single ? "does" : "do"} ${who} ${verb === "cries" ? "cry" : verb === "wants" ? "want" : verb}`;
}
/** Verbs the rules below put back into their plain form: "Did you saw it?", "Does he has a horse?" */
const plainVerb = (verb: string) => ({ ...BASE, ate: "eat", has: "have", does: "do", goes: "go" } as Record<string, string>)[verb] ?? verb.replace(/s$/, "");
const SAYS = "sell|buy|want|need|work|live|come|go|pay|help|cry|know|say|look|carry|take|speak|drink|sleep|give|bring|like|lie";
const thirdPerson = (verb: string) => /[^aeiou]y$/.test(verb) ? verb.replace(/y$/, "ies") : /o$/.test(verb) ? `${verb}es` : `${verb}s`;
const re = (source: string) => new RegExp(source, "i");
const list = (words: Record<string, string>) => Object.keys(words).join("|");
const lower = (s: string | undefined) => (s ?? "").toLowerCase();

/** Only mistakes that are wrong in every sentence they can appear in. Silence is better than a false correction. */
const PATTERNS: Pattern[] = [
  {
    find: re(`${START}(why|what|where|how)\\s+(you|they|we|I|he|she)\\s+(don['’]?t|do\\s+not|didn['’]?t|did\\s+not|doesn['’]?t|can['’]?t|can|will|should|must)\\s+(?!to\\b)([a-z]+)\\b(?=[^.!?]*\\?|(?:(?!\\s(?:is|are|was)\\b)[^.!?]){0,20}$)`),
    fix: (m) => {
      const helper = lower(m[3]).replace(/\s+not$/, "n't").replace(/^don['’]?t$/, /^s?he$/i.test(m[2]!) ? "doesn't" : "don't");
      return `${lower(m[1])} ${SHORT[helper] ?? helper} ${m[2] === "i" ? "I" : m[2]} ${plainVerb(lower(m[4]))}`;
    },
    topicId: "question_words", noteTr: "Soruda yardımcı fiil özneden önce gelir.",
  },
  {
    find: re(`${START}where\\s+((?:the|your|his|my)\\s+[a-z]+)\\s+(is|are)\\s*(?=\\?|$)`),
    fix: (m) => `where ${lower(m[2])} ${lower(m[1])}`, topicId: "question_words", noteTr: "Soruda is ve are özneden önce gelir.",
  },
  {
    find: re(`${START}(why|what)\\s+(people|they|you|we|he|she|the\\s+(?:people|child|boy|merchant|woman))\\s+(afraid|scared|sad|angry|quiet|silent)\\b`),
    fix: (m) => `${lower(m[1])} ${/(?:^he|she|child|boy|merchant|woman)$/i.test(m[2]!) ? "is" : "are"} ${lower(m[2])} ${lower(m[3])}`,
    topicId: "to_be", noteTr: "Sıfatlı soruda is ya da are gerekir.",
  },
  {
    find: re(`${START}who\\s+(${SAYS})\\b(?!\\s+(?:you|they|we|I)\\b)`),
    fix: (m) => `who ${thirdPerson(lower(m[1]))}`, topicId: "present_simple", noteTr: "Who özneyse fiile -s gelir.",
  },
  {
    find: re(`${START}why\\s+a\\s+sack\\s+needs?\\b`), fix: () => "why does a sack need", topicId: "question_words", noteTr: "Soruda özneden önce does gelir.",
  },
  {
    find: re(`${START}(why|when|what)\\s+you\\s+(afraid|hear|see|say|think|do|stop\\s+singing)\\b(?=[^.!?,]*\\?|\\s*$|\\s+at\\b)`),
    fix: (m) => {
      const what = lower(m[2]);
      return what === "afraid" ? `${lower(m[1])} are you afraid` : `${lower(m[1])} ${/^stop/.test(what) ? "did" : "do"} you ${what}`;
    },
    topicId: "question_words", noteTr: "Soruda yardımcı fiil özneden önce gelir.",
  },
  {
    find: /\b(there)(?:\s+is|['’]s)\s+(two|three|four|five|six|seven|\d+|many|a\s+lot\s+of)\s+([a-z]+s|people|children)\b/i,
    fix: (m) => `${m[1]} are ${lower(m[2])} ${lower(m[3])}`, topicId: "there_is", noteTr: "Birden fazla şey için are kullanılır.",
  },
  {
    find: /\b(there(?:\s+is|['’]s)|is\s+there)\s+(child|boy|kid|man|woman|sack|letter|problem|horse|bird|voice|secret|door)\b(?!\s+(?:meat|paper|food|blood|size)\b)/i,
    fix: (m) => `${m[1]} a ${lower(m[2])}`, topicId: "there_is", noteTr: "Tek bir şeyden önce a gelir.",
  },
  {
    find: /\b(the)\s+people\s+(?:is|was)\b/i, fix: (m) => `${m[1]} people ${/was$/i.test(m[0]) ? "were" : "are"}`, topicId: "to_be", noteTr: "People çoğuldur.",
  },
  {
    find: /(?<!\b(?:what|who|how)\s)\b(did|does)\s+(you|he|she|it|they|I)\s+(saw|heard|ate|went|took|knew|said|had|has|did|came|told|made|wanted|wants|knows|goes|does|sells|pays|works|lives|comes)\b/i,
    fix: (m) => `${lower(m[1])} ${m[2] === "i" ? "I" : m[2]} ${plainVerb(lower(m[3]))}`, topicId: "past_simple", noteTr: "Did ve does'tan sonra fiil yalın kalır.",
  },
  {
    find: /\bI\s+(?:don['’]?t|do\s+not)\s+(saw|heard|ate|went|took|knew|said|did|came|slept)\b/i,
    fix: (m) => `I didn't ${{ slept: "sleep" }[lower(m[1])] ?? plainVerb(lower(m[1]))}`, topicId: "past_simple", noteTr: "Geçmişte didn't ve yalın fiil kullanılır.",
  },
  {
    find: re(`${START}are\\s+you\\s+(know|have|want|need|like(?=\\s+(?:soup|salt|work|it here)\\b)|see|hear|understand|think)\\b`),
    fix: (m) => `do you ${lower(m[1])}`, topicId: "present_simple", noteTr: "Bu fiillerle soru do ile kurulur.",
  },
  {
    find: /(?<!\bhow\s+(?:fast|well|loud|slowly)\s)\b(you|they|we)(?:['’]re|\s+are)\s+(speak|talk|work|sing|look|know|want|have|need|lie|cry|say|go|come)\b/i,
    fix: (m) => `${m[1]} ${lower(m[2])}`, topicId: "present_simple", noteTr: "Yalın fiilden önce are gelmez.",
  },
  {
    find: /\bI\s+have\s+(hungry|thirsty|cold|tired|afraid|sleepy|sick)\b(?=\s*(?:[.!?,]|$)|\s+(?:and|but|because|now|today|please)\b)/i,
    fix: (m) => `I'm ${lower(m[1])}`, topicId: "to_be", noteTr: "Sıfatla have değil am kullanılır.",
  },
  {
    find: /\b(afraid|scared)\s+from\b/i, fix: (m) => `${lower(m[1])} of`, topicId: null, noteTr: "Afraid'den sonra of gelir.",
  },
  {
    find: /\bI(['’]?m|\s+am)\s+look(?:ing)?\s+(?!like\b|at\b|for\b)(?:a\s+)?(job|work)\b/i,
    fix: (m) => `I'm looking for ${lower(m[2]) === "job" ? "a job" : "work"}`, topicId: "present_continuous", noteTr: "Aramak look for ile söylenir.",
  },
  {
    find: /\b(?:listen(?:ed)?)\s+(a\s+(?:voice|child|sound|noise))\b/i,
    fix: (m) => `${/^listened/i.test(m[0]) ? "heard" : "hear"} ${lower(m[1])}`, topicId: null, noteTr: "Kulağına gelen ses için hear kullanılır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)its\s+(?=(?:a|an|the|too|very|so|not|heavy|cold|ok|good|bad|strange|dangerous|moving|hard|far|old|nothing|me|my|your)\b)/i,
    fix: () => "it's", topicId: null, noteTr: "\"O ... dır\" anlamında it's yazılır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)thats\b/i, fix: () => "that's", topicId: null, noteTr: "Kısaltmada kesme işareti gerekir.",
  },
  {
    find: re(`${START}lets\\s+(go|run|do|talk|see|start|hide|work|eat|leave|wait)\\b`), fix: (m) => `let's ${lower(m[1])}`, topicId: null, noteTr: "\"Hadi\" anlamında let's yazılır.",
  },
  {
    find: /(?<=^|[.!?,]\s*)I\s+(?:don['’]t|dont|do\s+not)\s+want\s*(?=[.!?]|$)/i, fix: () => "I don't want it", topicId: null, noteTr: "Want tek başına kalmaz: want it ya da want to.",
  },
  {
    find: /(?<=^|[.!?,]\s*)my\s+name\s+(?!is\b|isn\b|was\b|and\b|on\b|in\b|means?\b)([a-zçğıöşü]+)\s*(?=[.!?,]|$)/i,
    fix: (m) => `my name is ${m[1]}`, topicId: "to_be", noteTr: "İsimden önce is gerekir.",
  },
  {
    find: re(`(?<=^|[.!?,]\\s*|\\bbecause\\s+)(he|she|the\\s+(?:merchant|priest|woman|boy|child)|merchant|priest(?!\\s+help))\\s+(${SAYS})\\b(?![^.!?]*\\b(?:yesterday|last|ago|before)\\b)`),
    fix: (m) => `${/^(?:merchant|priest)$/i.test(m[1]!) ? "the " : ""}${lower(m[1])} ${thirdPerson(lower(m[2]))}`, topicId: "present_simple", noteTr: "Tek bir kişi için fiile -s gelir.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:why|because)\s+)people\s+(cries|goes|knows|says|wants|looks|comes)\b/i,
    fix: (m) => `people ${plainVerb(lower(m[1])).replace(/ie$/, "y")}`, topicId: "present_simple", noteTr: "People çoğuldur, fiil -s almaz.",
  },
  {
    find: /\bspeak\s+english\s+(?:a\s+)?little\b(?!\s+bit)/i, fix: () => "speak a little English", topicId: null, noteTr: "A little, English'ten önce gelir.",
  },
  {
    find: /(?<!\b(?:your|his|her|my|the|our)\s)\b(sing|sang|sings|speak|work|sleep)\s+((?:very|so|really)\s+)?(beautiful|bad|quiet|quick|slow)(?=\s*(?:[.!?,]|$))/i,
    fix: (m) => `${lower(m[1])} ${lower(m[2])}${lower(m[3])}ly`, topicId: null, noteTr: "Fiili anlatan sözcük -ly alır.",
  },
  {
    find: /\b(I|he|she)\s+was\s+sleep\b/i, fix: (m) => `${m[1]} was asleep`, topicId: null, noteTr: "Uykuda olmak asleep ile söylenir.",
  },
  {
    find: /\bis\s+there\s+other\s+(door|way|room|job|work)\b/i, fix: (m) => `is there another ${lower(m[1])}`, topicId: null, noteTr: "Tek bir başka şey için another denir.",
  },
  {
    find: /\bI(?:['’]?m|\s+am)\s+work\s+(here|there|hard|for|in|with)\b/i, fix: (m) => `I work ${lower(m[1])}`, topicId: "present_simple", noteTr: "Yalın fiilden önce am gelmez.",
  },
  {
    find: re(`${START}(what|why|where|who|how)\\s+I(?:['’]?m|\\s+am)?\\s+(${ING})\\b(?=[^.!?]*\\?|\\s+here\\s*$|\\s*$)`),
    fix: (m) => `${m[1]} am I ${m[2]}`, topicId: "question_words", noteTr: "Soruda am özneden önce gelir.",
  },
  {
    find: re(`${NO_HELPER}\\bI\\s+((?:just|really|only|still)\\s+)?(${ING})\\b`),
    fix: (m) => `I'm ${m[1] ?? ""}${m[2]}`, topicId: "present_continuous", noteTr: "Şu an yapılan işte -ing öncesinde am gerekir.",
  },
  {
    find: /(?<!\b(?:what|how|who)\s)\bI(?:['’]m|\s+am)\s+(want|need|agree|know|have|understand)\b/i,
    fix: (m) => `I ${lower(m[1])}`, topicId: "present_simple", noteTr: "Bu fiil am almadan kullanılır.",
  },
  {
    find: /\bI\s+have\s+(\d+|[a-z]+(?:-[a-z]+)?)\s+years?\s+old\b(?=\s*(?:[.,!?]|$|and\b|but\b))/i,
    fix: (m) => `I'm ${m[1]} years old`, topicId: "to_be", noteTr: "Yaş, have ile değil am ile söylenir.",
  },
  {
    find: re(`\\b(did\\s+not|didn['’]?t)\\s+(${list(BASE)})\\b`),
    fix: (m) => `didn't ${BASE[lower(m[2])]}`, topicId: "past_simple", noteTr: "Didn't geçmişi anlatır, fiil yalın kalır.",
  },
  {
    find: /(?<!\b(?:who|what|that|and|or)\s)\bdo\s+(he|she|it)\s+(have|want|need|know|like|go|come|work|live|move)\b/i,
    fix: (m) => `does ${lower(m[1])} ${lower(m[2])}`, topicId: "present_simple", noteTr: "He, she ve it ile soruda does kullanılır.",
  },
  {
    find: re(`(?<=^|[.!?,]\\s*|\\bbecause\\s)(he|she)\\s+(${list(S_FORM)})\\b(?![^.!?]*\\b(?:yesterday|last|ago|before)\\b)`),
    fix: (m) => `${lower(m[1])} ${S_FORM[lower(m[2])]}`, topicId: "present_simple", noteTr: "He ve she ile fiile -s gelir.",
  },
  {
    find: re(`${NO_HELPER}\\bI\\s+((?:very|so|really)\\s+)?(hungry|tired|sick|afraid|sorry|ready)\\b`),
    fix: (m) => `I'm ${m[1] ?? ""}${m[2]}`, topicId: "to_be", noteTr: "Sıfattan önce am gerekir.",
  },
  {
    find: /(?<=^|[.!?]\s*)how\s+(?:much|many)\s+(money\s+)?you\s+(will\s+)?(pay|give|want)\b/i,
    fix: (m) => `how much ${lower(m[1])}${m[2] ? "will" : "do"} you ${lower(m[3])}`, topicId: "question_words", noteTr: "Soruda özneden önce do ya da will gelir.",
  },
  {
    find: /(?<=^|[.!?]\s*)where\s+I\s+am\s*(?=\?|$)/i, fix: () => "where am I", topicId: "question_words", noteTr: "Soruda am özneden önce gelir.",
  },
  { find: /\bhow\s+(?:much|many)\s+(heavy|far|big|long)\b(?=\s*(?:[?.!,]|$)|\s+(?:is|are|it|they|the)\b)/i, fix: (m) => `how ${lower(m[1])}`, topicId: "question_words", noteTr: "Sıfat doğrudan how ile sorulur." },
  {
    find: /(?<=^|[.!?]\s*)(where)\s+you\s+(?:are|come)\s+from\b(?=\s*\?|\s*$)/i, fix: () => "where are you from", topicId: "question_words", noteTr: "Soruda are özneden önce gelir.",
  },
  {
    find: re(`${START}(what|where|why)\\s+(you|they|we)\\s+are\\s+(${ING})\\b(?=[^.!?]*\\?|\\s*$)`),
    fix: (m) => `${lower(m[1])} are ${lower(m[2])} ${lower(m[3])}`, topicId: "question_words", noteTr: "Soruda are özneden önce gelir.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)(we|they|you)\s+(going|coming|looking|trying|waiting|leaving|hiding|working|lying)\b/i,
    fix: (m) => `${lower(m[1])} are ${lower(m[2])}`, topicId: "present_continuous", noteTr: "Şu an yapılan işte -ing öncesinde are gerekir.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)(they|we|you)\s+is\b/i, fix: (m) => `${lower(m[1])} are`, topicId: "to_be", noteTr: "We, you ve they ile are kullanılır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)(he|she|it)\s+((?:very|too|so|not)\s+)?(bad|good|heavy|afraid|cold|small|big|alive|dangerous|sad|hungry)\b(\s+(?:man|woman|person|boy|child)\b)?/i,
    fix: (m) => `${lower(m[1])} is ${m[4] ? "a " : ""}${lower(m[2])}${lower(m[3])}${lower(m[4])}`, topicId: "to_be", noteTr: "Sıfattan önce is gerekir.",
  },
  {
    find: re(`${START}is\\s+(very\\s+|too\\s+|so\\s+)?(heavy|cold|dangerous|expensive|cheap|bad|good)\\s*(?=[.!]|$)`),
    fix: (m) => `it is ${lower(m[1])}${lower(m[2])}`, topicId: "to_be", noteTr: "Cümle öznesiz başlamaz: it is.",
  },
  {
    find: /(?<=^|[.!?,]\s*)is\s+(he|she|it)\s+live\b(?=\s*(?:\?|$))/i, fix: (m) => `is ${lower(m[1])} alive`, topicId: null, noteTr: "\"Yaşıyor\" anlamında sıfat alive olur.",
  },
  {
    find: /(?<=^|[.!?,]\s*)is\s+(he|she|it)\s+(bad|good|dangerous|strange|rich)\s+(man|woman|person|boy)\b/i,
    fix: (m) => `is ${lower(m[1])} a ${lower(m[2])} ${lower(m[3])}`, topicId: null, noteTr: "Tek bir kişiden önce a gelir.",
  },
  {
    find: re(`${START}what\\s+is\\s+happened\\b`), fix: () => "what happened", topicId: "question_words", noteTr: "Olmuş bitmiş olay what happened ile sorulur.",
  },
  {
    find: re(`${START}(where|how|when)\\s+(we|I)\\s+(go|start|sleep|begin|help)\\b(?![^.!?]*\\b(?:will|can|do) you\\b)(?=[^.!?,]*\\?|\\s*$)`),
    fix: (m) => `${lower(m[1])} do ${lower(m[2]) === "i" ? "I" : "we"} ${lower(m[3])}`, topicId: "question_words", noteTr: "Soruda özneden önce do gelir.",
  },
  {
    find: re(`${START}what\\s+means?\\s+(this|that|it)\\b`), fix: (m) => `what does ${lower(m[1])} mean`, topicId: "question_words", noteTr: "Anlam, what does it mean diye sorulur.",
  },
  {
    find: re(`${START}how\\s+much\\s+costs?\\s+(it|this|that|(?:the|a)\\s+(?:soup|room|bed))\\b`), fix: (m) => `how much does ${lower(m[1])} cost`, topicId: "question_words", noteTr: "Fiyat, how much does it cost diye sorulur.",
  },
  {
    find: re(`${START}do\\s+(you|we)\\s+can\\b`), fix: (m) => `can ${lower(m[1])}`, topicId: "question_words", noteTr: "Can varken do kullanılmaz.",
  },
  {
    find: /\b(want|need|have)\s+to\s+(working|going|helping|leaving|buying|eating|sleeping|talking|knowing)\b/i,
    fix: (m) => `${lower(m[1])} to ${({ leaving: "leave" } as Record<string, string>)[lower(m[2])] ?? lower(m[2]).replace(/ing$/, "")}`, topicId: null, noteTr: "To'dan sonra fiil yalın kalır.",
  },
  {
    find: /\b(I|we|he|she|you|they)\s+will\s+(going|coming|helping|working|taking|giving|carrying|leaving|paying)\b/i,
    fix: (m) => `${m[1]} will ${({ coming: "come", taking: "take", giving: "give", leaving: "leave" } as Record<string, string>)[lower(m[2])] ?? lower(m[2]).replace(/ing$/, "")}`,
    topicId: null, noteTr: "Will'den sonra fiil yalın kalır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)(I|you|we|they)\s+(wants|needs|knows|sells|likes|goes|comes)\b/, fix: (m) => `${m[1]} ${plainVerb(lower(m[2]))}`, topicId: "present_simple", noteTr: "Fiil yalnızca he, she ve it ile -s alır.",
  },
  {
    find: /\b(don['’]?t|doesn['’]?t|does\s+not|do\s+not)\s+(sells|wants|needs|knows|likes|goes|comes|talks|speaks|sings|works|lives)\b/i,
    fix: (m) => `${SHORT[lower(m[1])] ?? lower(m[1])} ${plainVerb(lower(m[2]))}`, topicId: "present_simple", noteTr: "Olumsuzda fiil yalın kalır.",
  },
  {
    find: /\b(want|need)\s+(pray|help(?=\s+(?:you|him|her|them)\b)|work(?=\s+(?:for|here)\b)|leave|talk(?=\s+(?:to|with|about)\b)|ask|find|sleep(?=\s+here\b))\b/i,
    fix: (m) => `${lower(m[1])} to ${lower(m[2])}`, topicId: null, noteTr: "Want ve need'den sonraki fiilden önce to gelir.",
  },
  {
    find: /\bI\s+want\s+that\s+you\s+([a-z]+)\b/i, fix: (m) => `I want you to ${lower(m[1])}`, topicId: null, noteTr: "Birinden bir şey istemek: want you to.",
  },
  {
    find: /\bI\s+have\s+(\d\d)\s+years?\b(?=\s*(?:[.,!]|$))/i, fix: (m) => `I'm ${m[1]} years old`, topicId: "to_be", noteTr: "Yaş, have ile değil am ile söylenir.",
  },
  {
    find: /\b(I['’]?m|I\s+am|he\s+is|you\s+are)\s+not\s+(thief|spy|liar|soldier|child|merchant|guard|beggar)\b/i, fix: (m) => `${m[1]} not a ${lower(m[2])}`, topicId: null, noteTr: "Meslek ve kişi adından önce a gelir.",
  },
  { find: /\b(one)\s+(coins|sacks)\b/i, fix: (m) => `one ${lower(m[2]).replace(/s$/, "")}`, topicId: null, noteTr: "Tek şeyin sonuna -s gelmez." },
  { find: /\bmany\s+(sack|coin|question|child|problem)\b(?!\s+[a-z]+s\b|['’])/i, fix: (m) => `many ${lower(m[1]) === "child" ? "children" : `${lower(m[1])}s`}`, topicId: null, noteTr: "Many'den sonra çoğul isim gelir." },
  {
    find: /\b(two|three|four|five|six)\s+(heavy|big|small|old|silver|full)\s+(sack|coin)\b(?!['’])/i, fix: (m) => `${m[1]} ${lower(m[2])} ${lower(m[3])}s`, topicId: null, noteTr: "Birden fazlaysa sonuna -s gelir.",
  },
  {
    find: /(?<!(?:\bam\s|['’]?m\s)(?=search\s|look\s))\b(search|searching|look|looking)\s+(a\s+)?(job|work)\b/i,
    fix: (m) => `look${/ing$/i.test(m[1]!) ? "ing" : ""} for ${lower(m[3]) === "job" ? "a job" : "work"}`, topicId: null, noteTr: "Aramak look for ile söylenir.",
  },
  { find: /\blisten\s+(music|me|him|her|them)\b/i, fix: (m) => `listen to ${lower(m[1])}`, topicId: null, noteTr: "Listen'dan sonra to gelir." },
  { find: /\bthanks\s+you\b/i, fix: () => "thank you", topicId: null, noteTr: "Thank you ya da thanks denir." },
  { find: /\bI['’]am\b/i, fix: () => "I'm", topicId: null, noteTr: "Kısaltması I'm, uzunu I am." },
  {
    find: /(?<!\b(?:did|do)\s)\bI\s+(go|see|hear|come|find|eat|sleep|take|give)\b((?:\s+(?!(?:that|what|when|you|he|she|they|we|I)\b)[a-z]+){0,3}\s+)yesterday\b/i,
    fix: (m) => `I ${({ go: "went", see: "saw", hear: "heard", come: "came", find: "found", eat: "ate", sleep: "slept", take: "took", give: "gave" } as Record<string, string>)[lower(m[1])]}${m[2]}yesterday`,
    topicId: "past_simple", noteTr: "Yesterday geçmişi anlatır, fiil de geçmiş olur.",
  },
  {
    find: /(?<!\b(?:does|did|let|make|can|will|should|must|see|saw|hear|heard|made|help)\s)\b(every(?:body|one))\s+(know|want|need|say|look|go)\b/i, fix: (m) => `${m[1]} ${thirdPerson(lower(m[2]))}`, topicId: "present_simple", noteTr: "Everybody tekildir, fiil -s alır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)(we|you|they)\s+was\b/i, fix: (m) => `${lower(m[1])} were`, topicId: "to_be", noteTr: "We, you ve they ile were kullanılır.",
  },
  {
    find: /\b(have|has)\s+(wife|husband|mother|father|son|daughter|baby)\b(?!['’])/i, fix: (m) => `${lower(m[1])} a ${lower(m[2])}`, topicId: null, noteTr: "Tek bir kişiden önce a gelir.",
  },
  {
    find: re(`${START}yesterday\\s+I\\s+(go|see|hear|come|find|eat|sleep)\\b`),
    fix: (m) => `yesterday I ${({ go: "went", see: "saw", hear: "heard", come: "came", find: "found", eat: "ate", sleep: "slept" } as Record<string, string>)[lower(m[1])]}`,
    topicId: "past_simple", noteTr: "Yesterday geçmişi anlatır, fiil de geçmiş olur.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|but|and)\s+)(the\s+(?:last\s+)?sack|colette|perrin|rolf|jeanne)\s+(need|want|know|live)\b/i,
    fix: (m) => `${m[1]} ${thirdPerson(lower(m[2]))}`, topicId: "present_simple", noteTr: "Tek bir kişi ya da şey için fiile -s gelir.",
  },
  { find: /\bhow\s+many\s+money\b/i, fix: () => "how much money", topicId: "question_words", noteTr: "Money sayılmaz, how much ile sorulur." },
  {
    find: re(`${NO_HELPER}\\bI\\s+not?\\s+(want|understand|know|like|have|need|remember|see|think)\\b`),
    fix: (m) => `I don't ${lower(m[1])}`, topicId: "present_simple", noteTr: "Olumsuzda fiilden önce don't gelir.",
  },
  {
    find: /\b(don['’]?t|do\s+not|didn['’]?t|did\s+not|can['’]?t|cannot)\s+(remember|know|see|have|want|hear|need|understand|say|do)\s+nothing\b/i,
    fix: (m) => `${SHORT[lower(m[1])] ?? lower(m[1])} ${lower(m[2])} anything`, topicId: "present_simple", noteTr: "Fiil olumsuzsa nothing yerine anything gelir.",
  },
  {
    find: /\bI\s+(want|need)\s+(go|eat|carry|know|see|buy|come|live)\b/i,
    fix: (m) => `I ${lower(m[1])} to ${lower(m[2])}`, topicId: null, noteTr: "Want ve need'den sonraki fiilden önce to gelir.",
  },
  {
    find: /\bI(?:['’]?m|\s+am)\s+not\s+(understand|know|want|have|need|remember|see|think)\b/i,
    fix: (m) => `I don't ${lower(m[1])}`, topicId: "present_simple", noteTr: "Olumsuzda fiilden önce don't gelir.",
  },
  {
    find: /(?<!\bto\s)\b(can|must|will|should)\s+to\s+(carry|do|work|help|go|come|take|pay|give|see|be|run|hide|leave|eat|ask|tell|find)\b/i,
    fix: (m) => `${lower(m[1])} ${lower(m[2])}`, topicId: "must_have_to", noteTr: "Can, must, will ve should'dan sonra to gelmez.",
  },
  {
    find: /\b(?:are\s+there\s+an?|there\s+are\s+an?)\s+(?!lot\b|few\b|couple\b|number\b|hundred\b|thousand\b)/i,
    fix: (m) => `${/^are/i.test(m[0]) ? "is there" : "there is"} ${/an\s+$/i.test(m[0]) ? "an " : "a "}`, topicId: "there_is", noteTr: "Tek bir şey için is kullanılır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|becouse|becaus|becuase|and|but)\s+)((?:the|these|those|your)\s+)?(sacks|coins)\s+is\b/i,
    fix: (m) => `${lower(m[1])}${lower(m[2])} are`, topicId: "to_be", noteTr: "Çoğul isimle are kullanılır.",
  },
  {
    find: /\b(two|three|four|five|six|seven|eight|nine|ten|[2-9]|\d{2,})\s+(silver\s+)?(coin|sack)\b(?=\s*(?:[.,!?]|$)|\s+(?:for|because|becouse|becaus|becuase|and|or|please|is|are|now|more|to|but|if|per|each|in|from|not)\b)/i,
    fix: (m) => `${m[1]} ${m[2] ?? ""}${m[3]}s`, topicId: null, noteTr: "Birden fazlaysa sonuna -s gelir.",
  },
  {
    find: re(`\\bI(?:['’]?m|\\s+am)\\s+(${list(ING_FORM)})\\b`),
    fix: (m) => `I'm ${ING_FORM[lower(m[1])]}`, topicId: "present_continuous", noteTr: "Am'den sonra gelen fiil -ing alır.",
  },
  {
    find: /\b(sacks?|it|that|one|something)\s+(is|are)\s+move\b/i,
    fix: (m) => `${m[1]} ${lower(m[2])} moving`, topicId: "present_continuous", noteTr: "Is ya da are'dan sonra gelen fiil -ing alır.",
  },
  {
    find: /\ba\s+work\b(?=\s*(?:[.,!?]|$)|\s+(?:and|but|because|for|to|here|now|today)\b)/i,
    fix: () => "a job", topicId: null, noteTr: "Work önüne a almaz. A job ya da yalnızca work denir.",
  },
  {
    find: re(`${START}(how\\s+(?:far|heavy|long|big|old|much|many)|where|what|who)\\s+(it|he|she|this|that|they|you)\\s+(is|are)\\s*(?=\\?|$)`),
    fix: (m) => `${m[1]} ${lower(m[3])} ${lower(m[2])}`, topicId: "question_words", noteTr: "Soruda is ve are özneden önce gelir.",
  },
  {
    find: /(?<!\bwhat\s+)\b(he|she|it|you|this|that)(['’]s|['’]re|\s+is|\s+are)\s+(bad|good|old|nice|poor|rich|strange|dangerous|strong)\s+(man|woman|person|friend|worker|horse|idea|price|place|job)\b(?!['’])/i,
    fix: (m) => `${m[1]}${m[2]} ${/^o/i.test(m[3]!) ? "an" : "a"} ${lower(m[3])} ${lower(m[4])}`, topicId: null, noteTr: "Tek bir kişi ya da şeyden önce a gelir.",
  },
  {
    find: /(?<!\bwhat\s+)\b(I)(['’]m|\s+am)\s+(student|teacher|doctor|worker|thief|liar|spy|priest|guard|friend|farmer|soldier|stranger|foreigner|merchant|engineer|man|woman|good\s+(?:man|person|worker)|strong\s+(?:man|person)|hard\s+worker)\b(?!['’])/i,
    fix: (m) => `I${m[2]} ${/^e/i.test(m[3]!) ? "an" : "a"} ${lower(m[3])}`, topicId: null, noteTr: "Meslek ve kişi adından önce a gelir.",
  },
  {
    find: /\b(I\s+(?:have|need|want))\s+(question|idea|problem|job|room|reason|family|letter|knife|horse|doctor|plan)\b(?!['’])/i,
    fix: (m) => `${m[1]} ${/^i/i.test(m[2]!) ? "an" : "a"} ${lower(m[2])}`, topicId: null, noteTr: "Sayılabilen tek bir şeyden önce a gelir.",
  },
  {
    find: /\bmore\s+(cheap|big|small|strong|heavy|easy|hard|long|short|old|fast|warm|cold|rich|poor|far)(?=\s*(?:[.,!?]|$)|\s+than\b)/i,
    fix: (m) => COMPARED[lower(m[1])]!, topicId: null, noteTr: "Kısa sıfat more almaz, sonuna -er gelir.",
  },
  {
    find: /\b(too|very|so)\s+much\s+(sacks|coins|people|questions|soldiers|barrels|things|problems|days|hours)\b/i,
    fix: (m) => `${lower(m[1])} many ${lower(m[2])}`, topicId: null, noteTr: "Sayılan şeylerle much değil many kullanılır.",
  },
  {
    find: /\b(why)\s+(every(?:body|one))\s+(?:are|is)\b/i, fix: (m) => `${lower(m[1])} is ${lower(m[2])}`, topicId: "question_words", noteTr: "Soruda is özneden önce gelir.",
  },
  {
    find: /\b(every(?:body|one))\s+are\b/i, fix: (m) => `${m[1]} is`, topicId: "to_be", noteTr: "Everybody tekildir, is alır.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|and|but|why)\s+)(people)\s+(is|was|has)\b/i,
    fix: (m) => `${lower(m[1])} ${({ is: "are", was: "were", has: "have" } as Record<string, string>)[lower(m[2])]}`, topicId: "to_be", noteTr: "People çoğuldur.",
  },
  {
    find: /\bexplain\s+me\b/i, fix: () => "explain it to me", topicId: null, noteTr: "Açıklanan şey önce, kişi to ile sonra gelir.",
  },
  {
    find: /\bsay\s+me\b/i, fix: () => "tell me", topicId: null, noteTr: "Birine söylemek tell ile anlatılır.",
  },
  {
    find: /\b(tell|told|help|helped|trust|ask|asked)\s+to\s+(me|you|him|her|them)\b/i,
    fix: (m) => `${lower(m[1])} ${lower(m[2])}`, topicId: null, noteTr: "Bu fiilden sonra to gelmez.",
  },
  {
    find: re(`${NO_HELPER}\\bI\\s+(?:am\\s+)?(?:very|really\\s+very)\\s+(like|want|need|love)\\b`),
    fix: (m) => `I really ${lower(m[1])}`, topicId: null, noteTr: "Fiilden önce very değil really gelir.",
  },
  {
    find: /(?<=^|[.!?,]\s*|\b(?:because|and|but)\s+)I\s+(?:am\s+)?no\s+have\b/i, fix: () => "I don't have", topicId: "present_simple", noteTr: "Olumsuzda fiilden önce don't gelir.",
  },
  {
    find: /\bcan\s+you\s+to\s+([a-z]+)\b/i, fix: (m) => `can you ${lower(m[1])}`, topicId: null, noteTr: "Can'den sonra to gelmez.",
  },
  {
    find: /\b(can|could|will|would)\s+(he|she|it)\s+(helps|comes|goes|pays|carries|knows|wants)\b/i,
    fix: (m) => `${lower(m[1])} ${lower(m[2])} ${lower(m[3]).replace(/ies$/, "y").replace(/oes$/, "o").replace(/s$/, "")}`, topicId: "present_simple", noteTr: "Can ve will'den sonra fiil yalın kalır.",
  },
  {
    find: /\bI\s+(?:am\s+)?agree\s+to\s+you\b/i, fix: () => "I agree with you", topicId: null, noteTr: "Agree'den sonra with you gelir.",
  },
  {
    find: re(`${START}(why|where|what|when|how)\\s+(you|they|he|she)\\s+(are|is|do|does|did|stop|stopped|want|wants|need|know|have|come|go|work|live|pay|help|cry|cries|tell)\\b(?=[^.!?]*\\?|\\s*$)`),
    fix: (m) => asked(lower(m[1]), lower(m[2]), lower(m[3])), topicId: "question_words", noteTr: "Soruda yardımcı fiil özneden önce gelir.",
  },
  {
    find: /\b(?:a|one)\s+(informations?|advices?|breads?)\b/i, fix: (m) => `some ${lower(m[1]).replace(/s$/, "")}`, topicId: null, noteTr: "Bu isim sayılmaz, some ile kullanılır.",
  },
  {
    find: /\b(some|any|much|the)\s+informations\b|\binformations\b/i, fix: (m) => `${m[1] ? `${lower(m[1])} ` : ""}information`, topicId: null, noteTr: "Information çoğul olmaz.",
  },
  {
    find: /\b(?:in\s+(?:the\s+)?|at\s+the\s+)home\b(?=\s*(?:[.,!?]|$))/i, fix: () => "at home", topicId: null, noteTr: "Evde: at home.",
  },
  {
    find: /\b(go|come|get|walk|return)\s+to\s+home\b/i, fix: (m) => `${lower(m[1])} home`, topicId: null, noteTr: "Home'dan önce to gelmez.",
  },
  {
    find: /\bwhat\s+is\s+(?:mean|means)\b/i, fix: () => "what does it mean", topicId: "question_words", noteTr: "Anlam, what does it mean diye sorulur.",
  },
  {
    find: /\b(?:becouse|becaus|becuase|beacuse)\b/i, fix: () => "because", topicId: null, noteTr: "Yazımı: because.",
  },
  {
    find: re(`(?<=^\\s*|[.!?,]\\s*|\\bbecause\\s+)((?:the|these|those|your)\\s+)sacks\\s+((?:very|too|so)\\s+)(heavy|big)\\b`),
    fix: (m) => `${lower(m[1])}sacks are ${lower(m[2])}${lower(m[3])}`, topicId: "to_be", noteTr: "Sıfattan önce are gerekir.",
  },
  {
    find: re(`\\b(${list(SHORT)})\\b`), fix: (m) => SHORT[lower(m[1])]!, topicId: null, noteTr: "Kısaltmada kesme işareti gerekir.",
  },
];

const MOST = 2;

/**
 * Reports the first certain mistakes, each with its own small correction. The
 * whole sentence is never repeated, because this reader cannot tell whether the
 * rest of it is right.
 */
export function findMistakes(text: string): Language {
  const issues: Language["issues"] = [];
  const taken: [number, number][] = [];
  for (const pattern of PATTERNS) {
    const match = pattern.find.exec(text);
    if (!match || issues.length === MOST) continue;
    const end = match.index + match[0].length;
    if (taken.some(([from, to]) => match.index < to && end > from)) continue;
    taken.push([match.index, end]);
    const starts = /(^|[.!?]\s*)$/.test(text.slice(0, match.index));
    const fix = pattern.fix(match).trim();
    issues.push({
      quote: match[0].trim(), fix: starts ? fix.charAt(0).toUpperCase() + fix.slice(1) : fix,
      topicId: pattern.topicId, severity: "grammar", noteTr: pattern.noteTr,
    });
  }
  return { meaningClear: true, corrected: null, issues };
}
