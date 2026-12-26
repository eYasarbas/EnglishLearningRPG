import type { DocumentCard, GameSession, Place, World } from "@rpg/engine";
import { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { Words } from "./StoryText";
import type { Looked, OnWord } from "./StoryText";
import { color, TOUCH } from "./theme";
import { Button } from "./ui";

/** Remount it for every turn. The keyboard then has nothing left of the last answer. */
export function Answer({ game, hints, draft, size, compact, onDraft, onSay }: {
  game: GameSession;
  hints: string[];
  draft: string;
  size: number;
  /** The keyboard is open, so height is precious. */
  compact: boolean;
  onDraft: (text: string) => void;
  onSay: (text: string) => void;
}) {
  const input = useRef<TextInputInstance>(null);
  const text = draft.trim();
  const starters = hints.map((starter) => (
    <Pressable
      key={starter} style={styles.starter} accessibilityRole="button" accessibilityHint="Cevabını bununla başlatır"
      onPress={() => {
        // The player's own words stay. Only a hint is replaced by another hint.
        const own = hints.some((s) => opening(s).trim() === text) ? "" : text;
        onDraft(own ? `${own} ${opening(starter)}` : opening(starter));
        input.current?.focus();
      }}
    >
      <Text style={[styles.starterText, { fontSize: size - 3 }]}>{starter}</Text>
    </Pressable>
  ));
  const time = game.answersLeft;
  return (
    <View style={styles.gap}>
      {time && (
        <Text style={[styles.offer, { fontSize: size - 3 }]} accessibilityLabel={`Çan çalmadan ${time.left} cevabın var`}>
          Çan çalmadan: <Text style={styles.coins}>{"●".repeat(time.left)}{"○".repeat(time.of - time.left)}</Text>
        </Text>
      )}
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

/** Where the player can go now. */
export function Places({ places, onGo }: { places: Place[]; onGo: (placeId: string) => void }) {
  return <View style={styles.places}>{places.map((place) => (
    <Pressable
      key={place.id} accessibilityRole="button" onPress={() => onGo(place.id)}
      style={({ pressed }) => [styles.place, pressed && styles.pressed]}
    >
      <Text style={styles.placeName}>{place.label}</Text>
      <Text style={styles.teaser}>{place.teaser}</Text>
    </Pressable>
  ))}</View>;
}

const opening = (starter: string) => starter.replace(/\s*\.\.\.\??$/, " ").replace(/\s*\.\.\.\s*/g, " ");

/** Shows the paper inside the scrolling text, so that large letters never push it off the screen. */
export function Paper({ world, card, tried, chosen, size, looked, onChoose, onWord }: {
  world: World;
  card: DocumentCard;
  tried: (string | null)[];
  chosen: string | null;
  size: number;
  looked: Looked;
  onChoose: (lineId: string) => void;
  /** Tapping a word shows its meaning and also chooses its line. */
  onWord: OnWord;
}) {
  return (
    <View style={styles.paper} accessibilityRole="radiogroup">
      <Text style={[styles.paperTitle, { fontSize: size - 4 }]}>
        <Words world={world} text={card.document.title} looked={looked} onWord={onWord} />
      </Text>
      {card.document.lines.map((line) => (
        <Pressable
          key={line.id} disabled={tried.includes(line.id)} onPress={() => onChoose(line.id)} accessibilityRole="radio"
          accessibilityState={{ checked: chosen === line.id, disabled: tried.includes(line.id) }}
          style={[styles.paperLine, chosen === line.id && styles.chosen]}
        >
          <Text style={[styles.paperText, { fontSize: size - 1, lineHeight: Math.round(size * 1.35) }, tried.includes(line.id) && styles.tried]}>
            <Words world={world} text={line.text} looked={looked} onWord={(word, sentence) => {
              onWord(word, sentence);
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
  starter: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 12, backgroundColor: color.raised },
  starterText: { color: color.text },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  input: {
    flex: 1, minHeight: TOUCH, maxHeight: 110, borderRadius: 12, borderWidth: 1, borderColor: color.line,
    color: color.text, paddingHorizontal: 14, paddingVertical: 12,
  },
  places: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  place: { flexBasis: "45%", flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: color.line, backgroundColor: color.raised, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  pressed: { borderColor: color.gold },
  placeName: { color: color.text, fontSize: 17, fontWeight: "700" },
  teaser: { color: color.muted, fontSize: 14, lineHeight: 20 },
  paper: { backgroundColor: color.paper, borderRadius: 6, paddingVertical: 8 },
  paperTitle: { color: color.inkMuted, fontWeight: "700", paddingHorizontal: 16, paddingVertical: 4 },
  paperLine: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  chosen: { backgroundColor: "#D3BF8E" },
  paperText: { color: color.ink, fontFamily: "serif" },
  tried: { textDecorationLine: "line-through", color: color.inkMuted },
});
