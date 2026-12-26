import type { InterpretResponse } from "@rpg/contracts";

type Language = InterpretResponse["language"];
interface Pattern {
  find: RegExp;
  fix: (match: RegExpExecArray) => string;
  topicId: string | null;
  noteTr: string;
}

/** A helper verb before the subject makes "Am I looking...?" and "Did he want...?" correct. */
const NO_HELPER = "(?<!\\b(?:am|is|are|was|were|do|does|did|can|could|will|would|should|may|might|must|have|has|had|let|make|if)\\s)";
const ING = "looking|working|going|coming|trying|asking|waiting|carrying|feeling|talking|joking|leaving|thinking|doing|living|running|standing|sleeping|freezing|starving|dying|kidding|lying|sitting|walking|listening|getting|telling|speaking|searching";
const BASE: Record<string, string> = {
  wanted: "want", went: "go", saw: "see", knew: "know", said: "say", asked: "ask", took: "take", came: "come",
  had: "have", did: "do", heard: "hear", understood: "understand", told: "tell", stole: "steal", made: "make",
};
const S_FORM: Record<string, string> = {
  have: "has", want: "wants", need: "needs", like: "likes", look: "looks", know: "knows", say: "says", go: "goes",
  work: "works", live: "lives", come: "comes", "don't": "doesn't",
};
const re = (source: string) => new RegExp(source, "i");
const list = (words: Record<string, string>) => Object.keys(words).join("|");

/** Only mistakes that are wrong in every sentence they can appear in. Silence is better than a false correction. */
const PATTERNS: Pattern[] = [
  {
    find: re(`${NO_HELPER}\\bI\\s+((?:just|really|only|still)\\s+)?(${ING})\\b`),
    fix: (m) => `I'm ${m[1] ?? ""}${m[2]}`, topicId: "present_continuous", noteTr: "Şu an yapılan işte -ing öncesinde am gerekir.",
  },
  {
    find: /\bI(?:'m|\s+am)\s+(want|need|agree|like|know|have|understand)\b/i,
    fix: (m) => `I ${m[1]!.toLowerCase()}`, topicId: "present_simple", noteTr: "Bu fiil am almadan kullanılır.",
  },
  {
    find: /\bI\s+have\s+(\d+|[a-z]+(?:-[a-z]+)?)\s+years?\s+old\b/i,
    fix: (m) => `I'm ${m[1]} years old`, topicId: "to_be", noteTr: "Yaş, have ile değil am ile söylenir.",
  },
  {
    find: re(`\\b(did\\s+not|didn['’]t)\\s+(${list(BASE)})\\b`),
    fix: (m) => `${m[1]} ${BASE[m[2]!.toLowerCase()]}`, topicId: "past_simple", noteTr: "Didn't geçmişi anlatır, fiil yalın kalır.",
  },
  {
    find: re(`(?<!\\b(?:does|did|can|could|will|would|should|may|might|must|let|make|if|and|or|that)\\s)\\b(he|she)\\s+(${list(S_FORM)})\\b`),
    fix: (m) => `${m[1]} ${S_FORM[m[2]!.toLowerCase()]}`, topicId: "present_simple", noteTr: "He ve she ile fiile -s gelir.",
  },
  {
    find: re(`${NO_HELPER}\\bI\\s+((?:very|so|really)\\s+)?(hungry|tired|sick|afraid|sorry|ready)\\b`),
    fix: (m) => `I'm ${m[1] ?? ""}${m[2]}`, topicId: "to_be", noteTr: "Sıfattan önce am gerekir.",
  },
  {
    find: /(?<=^|[.!?]\s*)how\s+much\s+you\s+(pay|give|want)\b/i,
    fix: (m) => `How much do you ${m[1]!.toLowerCase()}`, topicId: "question_words", noteTr: "Soruda özneden önce do gelir.",
  },
  {
    find: /(?<=^|[.!?]\s*)where\s+I\s+am\s*(?=\?|$)/i, fix: () => "Where am I", topicId: "question_words", noteTr: "Soruda am özneden önce gelir.",
  },
  { find: /\bhow\s+many\s+money\b/i, fix: () => "how much money", topicId: "question_words", noteTr: "Money sayılmaz, how much ile sorulur." },
  {
    find: /\bI\s+no\s+(want|understand|know|like|have)\b/i,
    fix: (m) => `I don't ${m[1]!.toLowerCase()}`, topicId: "present_simple", noteTr: "Olumsuzda fiilden önce don't gelir.",
  },
  {
    find: /\b(can|must|will|should)\s+to\s+(carry|do|work|help|go|come|take|pay|give|see|be)\b/i,
    fix: (m) => `${m[1]} ${m[2]}`, topicId: "must_have_to", noteTr: "Can, must ve will'den sonra to gelmez.",
  },
  {
    find: /\b(two|three|four|five|six|seven|eight|nine|ten|[2-9]|\d{2,})\s+(silver\s+)?(coin|sack)\b/i,
    fix: (m) => `${m[1]} ${m[2] ?? ""}${m[3]}s`, topicId: null, noteTr: "Birden çok şeyde -s gerekir.",
  },
];

/** Reports at most one mistake, the first that is certain. */
export function findMistake(text: string): Language {
  for (const pattern of PATTERNS) {
    const match = pattern.find.exec(text);
    if (!match) continue;
    const fix = match.index === 0 ? capital(pattern.fix(match)) : pattern.fix(match);
    return {
      meaningClear: true,
      corrected: tidy(text.slice(0, match.index) + fix + text.slice(match.index + match[0].length)),
      issues: [{ quote: match[0], fix, topicId: pattern.topicId, severity: "grammar", noteTr: pattern.noteTr }],
    };
  }
  return { meaningClear: true, corrected: null, issues: [] };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function tidy(sentence: string): string {
  const s = capital(sentence.trim().replace(/\bi\b(?=\s|'|’)/g, "I").replace(/^(yes|no)\s+(?=I\b)/i, "$1, "));
  return /[.!?…]$/.test(s) ? s : `${s}.`;
}
