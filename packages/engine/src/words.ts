import type { World } from "./types";

/** A piece of a text. With a meaning it can be looked up. */
export interface Piece {
  text: string;
  /** What is counted when the player looks it up. */
  key?: string;
  meaning?: string;
  /** Worth learning, so the text marks it. */
  marked?: boolean;
}

const finders = new WeakMap<World, RegExp>();
/** Finds an expression as a whole or else a single word. */
function finder(world: World): RegExp {
  let found = finders.get(world);
  if (!found) {
    const expressions = Object.keys(world.expressions).sort((a, b) => b.length - a.length)
      .map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]"));
    found = new RegExp(`\\b(?:${[...expressions, "[A-Za-z]+(?:['’][a-z]+)?"].join("|")})(?![A-Za-z])`, "gi");
    finders.set(world, found);
  }
  return found;
}

const own = (record: Record<string, string>, key: string) => (Object.hasOwn(record, key) ? record[key] : undefined);

/** The meaning of a word or an expression, however it is written. */
export function lookUp(world: World, text: string): Required<Omit<Piece, "text">> | null {
  const key = text.toLowerCase().replace(/’/g, "'");
  const whole = own(world.expressions, key);
  if (whole) return { key, meaning: whole, marked: true };
  // "merchant's" means the same as "merchant".
  for (const word of [key, key.split("'")[0]!]) {
    const meaning = own(world.glossary, word);
    if (meaning) return { key: word, meaning, marked: true };
    const basic = own(world.basics, word);
    if (basic) return { key: word, meaning: basic, marked: false };
  }
  return null;
}

/** Texts already cut. The screen draws the same ones again and again. */
const cut = new WeakMap<World, Map<string, Piece[]>>();

/** Cuts a text into pieces that can be tapped and the text between them. */
export function splitWords(world: World, text: string): Piece[] {
  let texts = cut.get(world);
  if (!texts) cut.set(world, texts = new Map());
  const known = texts.get(text);
  if (known) return known;
  const pieces: Piece[] = [];
  texts.set(text, pieces);
  let end = 0;
  for (const match of text.matchAll(finder(world))) {
    const found = lookUp(world, match[0]);
    if (!found) continue;
    if (match.index > end) pieces.push({ text: text.slice(end, match.index) });
    pieces.push({ text: match[0], ...found });
    end = match.index + match[0].length;
  }
  if (end < text.length) pieces.push({ text: text.slice(end) });
  return pieces;
}
