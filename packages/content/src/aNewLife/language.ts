import type { Phrase } from "@rpg/engine";

/** Common Turkish sentences, and what the player could say instead. The first match wins. */
export const PHRASES: Phrase[] = [
  { pattern: /\b(is|calismak|calisma\w*)\b.*\b(istemi\w+|istemem|yapmam)\b/, english: "I don't want the work." },
  { pattern: /\bingilizce\w*\b.*\b(az|kotu|yok|iyi degil|bilmiyorum|bilmem|zayif)\b|\baz (biliyorum|konusuyorum|ingilizce)\b/, english: "My English is not good." },
  { pattern: /\b(gormedim|gormedi)\b/, english: "No, I didn't see it." },
  { pattern: /\b(gordum)\b/, english: "I saw it." },
  { pattern: /\b(duydum)\b/, english: "I heard something." },
  { pattern: /\b(bir sey yok|hicbir sey|sorun yok)\b/, english: "No, nothing is wrong." },
  { pattern: /\bkabul (etmiyorum|etmem)\b/, english: "No, that is not enough." },
  { pattern: /\bkabul\b|\banlastik\b/, english: "Yes, I accept." },
  { pattern: /\bev(e|ime|imize)\b.*\b(gitmek|donmek) isti(yorum|yom)\b/, english: "I want to go home." },
  { pattern: /\bne kadar uzak\b|\buzak mi\b/, english: "How far is it?" },
  { pattern: /\buzak\w*\b/, english: "It is very far." },
  { pattern: /\b(ne|nasil bir) is\b|\bis ne(dir)?\b/, english: "What kind of work is it?" },
  { pattern: /\b(su|susadim)\b.*\b(istiyorum|lazim|var mi|ver\w*)\b|\bsusadim\b/, english: "Can I have some water?" },
  { pattern: /^hayir$/, english: "No." },
  { pattern: /^(evet|tamam|olur|peki)$/, english: "Yes." },
  { pattern: /\b(istemi\w+|istemem|olmaz|hayir|gelmem|gelmi\w+)\b/, english: "No, I don't want that." },
  { pattern: /\b(daha fazla|daha cok|fazla para|yetmez)\b/, english: "I want more money." },
  { pattern: /\bne kadar\b|\bkac (para|gumus)\b/, english: "How much will you pay?" },
  { pattern: /\bpara\w*\b/, english: "I need money." },
  { pattern: /\b(is|calismak)\b.*\b(ariyorum|istiyorum|isterim|lazim)\b|\bcalisirim\b/, english: "Yes, I'm looking for work." },
  { pattern: /\bagir\w*\b/, english: "The sacks are heavy." },
  { pattern: /\b(kipirda|hareket|oynadi|canli)\w*\b/, english: "That sack moved." },
  { pattern: /\bcuval\w*\b/, english: "What is in the sack?" },
  { pattern: /\bnere?de\w*\b|\bneresi\b/, english: "Where am I?" },
  { pattern: /\bkim(sin|siniz|dir|)\b/, english: "Who are you?" },
  { pattern: /\b(anlamadim|anlamiyorum)\b/, english: "I don't understand." },
  { pattern: /\b(bilmiyorum|hatirlamiyorum)\b/, english: "I don't know." },
  { pattern: /\b(acim|aciktim|yemek)\b/, english: "I'm hungry." },
  { pattern: /\byardim\b/, english: "Can you help me?" },
  { pattern: /\b(yorgunum|hastayim)\b/, english: "I'm tired." },
  { pattern: /\b(neden|niye|nicin)\b/, english: "Why?" },
  { pattern: /\b(tamam|evet|olur|peki|geliyorum|gelirim)\b/, english: "Yes, I'll come." },
  { pattern: /\b(merhaba|selam)\b/, english: "Hello. Where am I?" },
];

/** Word forms in the scenes and their Turkish meaning. */
export const GLOSSARY: Record<string, string> = {
  mud: "çamur", cart: "at arabası", beard: "sakal", stranger: "yabancı", lost: "kaybolmuş; kaybetti", dangerous: "tehlikeli",
  strong: "güçlü", arms: "kollar", sack: "çuval", sacks: "çuvallar", wind: "rüzgâr", warehouse: "depo", carry: "taşımak",
  pay: "ödemek", coin: "madeni para", coins: "madeni paralar", meal: "yemek", soup: "çorba", grain: "tahıl", rats: "sıçanlar",
  guards: "muhafızlar", church: "kilise", heavy: "ağır", cargo: "yük", barrels: "fıçılar", salt: "tuz", noon: "öğle",
  whisper: "fısıltı", voice: "ses", warm: "ılık", donkey: "eşek", patience: "sabır", hunger: "açlık", hungry: "aç",
  knife: "bıçak", fool: "aptal", folded: "katlanmış", letter: "mektup", hole: "delik", hurry: "acele", "mustn't": "(yap)mamalısın, yasak",
  alive: "canlı", twice: "iki kez", market: "pazar", village: "köy", lift: "kaldırmak", quiet: "sessiz", shut: "kapalı",
  truth: "gerçek", price: "fiyat", expensive: "pahalı", goods: "mallar", already: "zaten, çoktan", arrive: "varmak",
  bird: "kuş", wooden: "tahtadan", pocket: "cep", cloth: "bez", half: "yarım", finger: "parmak", fingers: "parmaklar",
  shadow: "gölge", counting: "sayıyor", month: "ay", reins: "dizginler", ditch: "hendek", soldiers: "askerler",
  english: "İngilizce", priest: "rahip", suspicious: "şüpheli", road: "yol", horse: "at", king: "kral", boots: "çizmeler", trust: "güven", englishmen: "İngilizler", offer: "teklif", war: "savaş", nervous: "gergin", neighbour: "komşu",
};

export const EXPRESSIONS: Record<string, string> = {};
