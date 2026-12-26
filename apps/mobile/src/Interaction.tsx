import type { DocumentCard, GameSession, Turn, World } from "@rpg/engine";
import { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { Words } from "./StoryText";
import type { OnWord } from "./StoryText";
import { color, TOUCH } from "./theme";
import { Button } from "./ui";

export function Answer({ game, turn, draft, size, compact, onDraft, onSay }: {
  game: GameSession;
  turn: Turn;
  draft: string;
  size: number;
  /** The keyboard is open, so height is precious. */
  compact: boolean;
  onDraft: (text: string) => void;
  onSay: (text: string) => void;
}) {
  const input = useRef<TextInputInstance>(null);
  const text = draft.trim();
  const starters = turn.hintStarters.map((starter) => (
    <Pressable
      key={starter} style={styles.starter} accessibilityRole="button" accessibilityHint="Cevabını bununla başlatır"
      onPress={() => {
        // The player's own words stay. Only a hint is replaced by another hint.
        const own = turn.hintStarters.some((s) => opening(s).trim() === text) ? "" : text;
        onDraft(own ? `${own} ${opening(starter)}` : opening(starter));
        input.current?.focus();
      }}
    >
      <Text style={[styles.starterText, { fontSize: size - 3 }]}>{starter}</Text>
    </Pressable>
  ));
  return (
    <View style={styles.gap}>
      {game.currentOffer !== null && (
        <Text style={[styles.offer, { fontSize: size - 3 }]}>
          Masadaki teklif: <Text style={styles.coins}>{game.currentOffer} gümüş</Text>
        </Text>
      )}
      {compact ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          style={styles.row} contentContainerStyle={styles.starters}>{starters}</ScrollView>
      ) : (
        <View style={[styles.starters, styles.wrap]}>{starters}</View>
      )}
      <View style={styles.inputRow}>
        <TextInput
          ref={input} value={draft} onChangeText={onDraft} multiline maxLength={300} style={[styles.input, { fontSize: size - 1 }]}
          placeholder="İngilizce cevap ver" placeholderTextColor={color.muted} accessibilityLabel="Cevabın"
          autoCorrect={false} spellCheck={false} returnKeyType="send" submitBehavior="submit"
          onSubmitEditing={() => text && onSay(text)}
        />
        <Button label="Söyle" disabled={!text} onPress={() => onSay(text)} />
      </View>
    </View>
  );
}

const opening = (starter: string) => starter.replace(/\s*\.\.\.\??$/, " ").replace(/\s*\.\.\.\s*/g, " ");

/** Shows the paper inside the scrolling text, so that large letters never push it off the screen. */
export function Paper({ world, card, tried, chosen, size, onChoose, onWord }: {
  world: World;
  card: DocumentCard;
  tried: (string | null)[];
  chosen: string | null;
  size: number;
  onChoose: (lineId: string) => void;
  /** Tapping a word shows its meaning and also chooses its line. */
  onWord: OnWord;
}) {
  return (
    <View style={styles.paper} accessibilityRole="radiogroup">
      <Text style={[styles.paperTitle, { fontSize: size - 4 }]}>
        <Words world={world} text={card.document.title} onWord={onWord} />
      </Text>
      {card.document.lines.map((line) => (
        <Pressable
          key={line.id} disabled={tried.includes(line.id)} onPress={() => onChoose(line.id)} accessibilityRole="radio"
          accessibilityState={{ checked: chosen === line.id, disabled: tried.includes(line.id) }}
          style={[styles.paperLine, chosen === line.id && styles.chosen]}
        >
          <Text style={[styles.paperText, { fontSize: size - 1, lineHeight: Math.round(size * 1.35) }, tried.includes(line.id) && styles.tried]}>
            <Words world={world} text={line.text} onWord={(word, meaning) => {
              onWord(word, meaning);
              if (!tried.includes(line.id)) onChoose(line.id);
            }} />
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  coins: { color: color.gold, fontWeight: "700" },
  offer: { color: color.text },
  row: { flexGrow: 0 },
  starters: { flexDirection: "row", gap: 8 },
  wrap: { flexWrap: "wrap" },
  starter: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, backgroundColor: color.raised },
  starterText: { color: color.text },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  input: {
    flex: 1, minHeight: TOUCH, maxHeight: 110, borderRadius: 12, borderWidth: 1, borderColor: color.line,
    color: color.text, paddingHorizontal: 14, paddingVertical: 12,
  },
  paper: { backgroundColor: color.paper, borderRadius: 6, paddingVertical: 8 },
  paperTitle: { color: color.inkMuted, fontWeight: "700", paddingHorizontal: 16, paddingVertical: 4 },
  paperLine: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  chosen: { backgroundColor: "#D3BF8E" },
  paperText: { color: color.ink, fontFamily: "serif" },
  tried: { textDecorationLine: "line-through", color: color.inkMuted },
});
