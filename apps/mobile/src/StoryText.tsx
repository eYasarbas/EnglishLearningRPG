import type { Beat } from "@rpg/contracts";
import { splitWords } from "@rpg/engine";
import type { Piece, Turn, World } from "@rpg/engine";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { color } from "./theme";

/** Gets the word or expression and the text it stands in. */
export type OnWord = (word: Required<Piece>, sentence: string) => void;
/** Words the player has looked up before. */
export type Looked = ReadonlySet<string>;
/** What every text with tappable words needs. */
export interface Reading { world: World; size: number; looked: Looked; onWord: OnWord }

export const BeatText = memo(function BeatText({ world, beat, size, past, looked, onWord }: Reading & { beat: Beat; past: boolean }) {
  const name = world.characters.find((c) => c.id === beat.characterId)?.name;
  return (
    <View style={past && styles.past}>
      {beat.kind === "line" && <Text style={[styles.name, { fontSize: size - 4 }]}>{name}</Text>}
      <Text style={[styles.line, { fontSize: size, lineHeight: Math.round(size * 1.45) }, beat.kind !== "line" && styles.narration]}>
        <Words world={world} text={beat.text} looked={looked} onWord={onWord} />
      </Text>
    </View>
  );
});

/** Every word can be tapped. Only the ones worth learning are marked, and only those are links for a screen reader. */
export function Words({ world, text, looked, onWord }: Omit<Reading, "size"> & { text: string }) {
  return splitWords(world, text).map((piece, i) => (!piece.meaning ? piece.text : (
    <Text
      key={i} style={looked.has(piece.key!) ? styles.looked : piece.marked && styles.word}
      onPress={() => onWord(piece as Required<Piece>, text)}
      {...(piece.marked && { accessibilityRole: "link" as const, accessibilityHint: "Türkçesini gösterir" })}
    >{piece.text}</Text>
  )));
}

/** What the player said, with a short correction or another way to say it. */
export const PlayerLine = memo(function PlayerLine({ world, turn, size, looked, onWord }: Reading & { turn: Turn }) {
  const { corrected, issues } = turn.language ?? { corrected: null, issues: [] };
  const small = [styles.correction, { fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.4) }];
  const good = (text: string) => <Text style={styles.corrected}><Words world={world} text={text} looked={looked} onWord={onWord} /></Text>;
  return (
    <View style={styles.player}>
      <Text style={[styles.playerText, { fontSize: size - 1 }]}>{turn.playerText}</Text>
      {corrected && (
        <Text style={small}>{notEnglish(world, turn) ? "İngilizcesi" : "Doğrusu"}: {good(corrected)}{issues[0] && `\n${issues[0].noteTr}`}</Text>
      )}
      {!corrected && issues[0] && (
        <Text style={small}>{issues[0].quote} → {good(issues[0].fix)}{`\n${issues[0].noteTr}`}{issues.length > 1 && `\nDefterinde ${issues.length - 1} düzeltme daha var.`}</Text>
      )}
      {!corrected && notEnglish(world, turn) && <Text style={small}>Kısa bir İngilizce cümle dene.</Text>}
      {turn.saying && <Text style={small}>Şöyle de denir: {good(turn.saying)}</Text>}
    </View>
  );
});

/** The player answered in another language. What stands beside it is a translation and no correction. */
export function notEnglish(world: World, turn: Turn): boolean {
  const card = world.cards.find((c) => c.id === turn.cardId);
  return turn.outcome === ((card && "misheard" in card && card.misheard) || world.misheard).notEnglish.outcome;
}

/** What the turn changed for good, such as money or what somebody knows now. */
export function Changes({ turn, size }: { turn: Turn; size: number }) {
  if (!turn.changes) return null;
  const { money, marks } = turn.changes;
  const notes = [...(money ? [`${money > 0 ? "+" : "−"}${Math.abs(money)} gümüş`] : []), ...marks];
  return (
    <View style={styles.changes}>
      {notes.map((note) => <Text key={note} style={[styles.change, { fontSize: size - 4 }]}>{note}</Text>)}
    </View>
  );
}

const styles = StyleSheet.create({
  past: { opacity: 0.78 },
  name: { color: color.gold, fontWeight: "700", marginBottom: 2 },
  line: { color: color.text },
  narration: { fontStyle: "italic", color: "#D5D3CC" },
  word: { textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: color.muted },
  looked: { textDecorationLine: "underline", textDecorationStyle: "solid", textDecorationColor: color.gold },
  player: { alignSelf: "flex-end", maxWidth: "88%", backgroundColor: color.raised, borderRadius: 14, padding: 12, gap: 6 },
  playerText: { color: color.text },
  correction: { color: color.muted },
  corrected: { color: color.gold },
  changes: { gap: 6, alignItems: "flex-start" },
  change: {
    color: color.gold, borderLeftWidth: 2, borderLeftColor: color.gold, paddingLeft: 10, paddingVertical: 2,
  },
});
