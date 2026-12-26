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
  wanted: "want", went: "go", saw: "see", knew: "know", said: "say", asked: "ask", took: "take", came: "come",
  had: "have", did: "do", heard: "hear", understood: "understand", told: "tell", stole: "steal", made: "make",
};
const S_FORM: Record<string, string> = {
  have: "has", want: "wants", need: "needs", like: "likes", look: "looks", know: "knows", say: "says", go: "goes",
  work: "works", live: "lives", come: "comes", "don't": "doesn't",
};
const SHORT: Record<string, string> = {
  dont: "don't", doesnt: "doesn't", didnt: "didn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", im: "I'm", cant: "can't", couldnt: "couldn't",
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
const re = (source: string) => new RegExp(source, "i");
const list = (words: Record<string, string>) => Object.keys(words).join("|");
const lower = (s: string | undefined) => (s ?? "").toLowerCase();

/** Only mistakes that are wrong in every sentence they can appear in. Silence is better than a false correction. */
const PATTERNS: Pattern[] = [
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
    fix: (m) => `${m[1]} ${BASE[lower(m[2])]}`, topicId: "past_simple", noteTr: "Didn't geçmişi anlatır, fiil yalın kalır.",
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
    find: /(?<!\bto\s)\b(can|must|will|should)\s+to\s+(carry|do|work|help|go|come|take|pay|give|see|be)\b/i,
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
    find: /(?<!\bwhat\s+)\b(I)(['’]m|\s+am)\s+(student|teacher|doctor|worker|farmer|soldier|stranger|foreigner|merchant|engineer|man|woman|good\s+(?:man|person|worker)|strong\s+(?:man|person)|hard\s+worker)\b(?!['’])/i,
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
