import type { Beat } from "@rpg/contracts";
import type { Turn, World } from "@rpg/engine";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { color } from "./theme";

export type OnWord = (word: string, meaning: string) => void;

export const BeatText = memo(function BeatText({ world, beat, size, past, onWord }: {
  world: World;
  beat: Beat;
  size: number;
  past: boolean;
  onWord: OnWord;
}) {
  const name = world.characters.find((c) => c.id === beat.characterId)?.name;
  return (
    <View style={past && styles.past}>
      {beat.kind === "line" && <Text style={[styles.name, { fontSize: size - 4 }]}>{name}</Text>}
      <Text style={[styles.line, { fontSize: size, lineHeight: Math.round(size * 1.45) }, beat.kind !== "line" && styles.narration]}>
        <Words world={world} text={beat.text} onWord={onWord} />
      </Text>
    </View>
  );
});

/** Words with a known meaning can be tapped. */
export function Words({ world, text, onWord }: { world: World; text: string; onWord: OnWord }) {
  return text.split(/([A-Za-z]+(?:['’][a-z]+)?)/).map((part, i) => {
    const word = part.toLowerCase().replace("’", "'");
    // "merchant's" means the same as "merchant".
    const key = [word, word.split("'")[0]!].find((k) => Object.hasOwn(world.glossary, k));
    const meaning = key && world.glossary[key];
    if (!meaning) return part;
    return (
      <Text key={i} style={styles.word} onPress={() => onWord(part, meaning)} accessibilityHint="Türkçesini gösterir">{part}</Text>
    );
  });
}

export function PlayerLine({ world, turn, size }: { world: World; turn: Turn; size: number }) {
  const { corrected, issues } = turn.language ?? { corrected: null, issues: [] };
  return (
    <View style={styles.player}>
      <Text style={[styles.playerText, { fontSize: size - 1 }]}>{turn.playerText}</Text>
      {(corrected || issues.length > 0) && (
        <Text style={[styles.correction, { fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.4) }]}>
          {corrected
            ? <><Text style={styles.corrected}>{corrected}</Text>{issues[0] && `\n${issues[0].noteTr}`}</>
            : issues.map((issue, i) => (
              <Text key={issue.quote}>
                {i > 0 && "\n"}{issue.quote} → <Text style={styles.corrected}>{issue.fix}</Text>{`\n${issue.noteTr}`}
              </Text>
            ))}
        </Text>
      )}
      {!corrected && turn.outcome === world.notEnglish.outcome && (
        <Text style={[styles.correction, { fontSize: size - 4 }]}>Kısa bir İngilizce cümle dene.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  past: { opacity: 0.62 },
  name: { color: color.gold, fontWeight: "700", marginBottom: 2 },
  line: { color: color.text },
  narration: { fontStyle: "italic", color: "#D5D3CC" },
  word: { textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: color.muted },
  player: { alignSelf: "flex-end", maxWidth: "88%", backgroundColor: color.raised, borderRadius: 14, padding: 12, gap: 6 },
  playerText: { color: color.text },
  correction: { color: color.muted },
  corrected: { color: color.gold },
});
