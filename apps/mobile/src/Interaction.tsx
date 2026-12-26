import type { DocumentCard, GameSession, Place } from "@rpg/engine";
import { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { Words } from "./StoryText";
import type { Reading } from "./StoryText";
import { color, TOUCH } from "./theme";
import { Button, useSettled, useTextSize } from "./ui";

/** Remount it for every turn. The keyboard then has nothing left of the last answer. */
export function Answer({ game, hints, draft, replaced, compact, first, onDraft, onSay }: {
  game: GameSession;
  hints: string[];
  draft: string;
  /** The player's own words that a hint or "×" took away. */
  replaced: string | null;
  /** Height is precious: the keyboard is open, the screen is short or the letters are large. */
  compact: boolean;
  /** The scene has just begun, so its rules are said in words. */
  first: boolean;
  /** "replaced" is given only when it changes. */
  onDraft: (text: string, replaced?: string | null) => void;
  onSay: (text: string) => void;
}) {
  const size = useTextSize();
  const { width } = useWindowDimensions();
  const input = useRef<TextInputInstance>(null);
  const settled = useSettled(true);
  const text = draft.trim();
  /** Worth keeping: it is more than a hint nobody has continued. */
  const own = text && !hints.some((s) => opening(s).trim() === text) ? draft : null;
  const chip = (label: string, hint: string, onPress: () => void) => (
    <Pressable
      key={label} style={[styles.starter, compact && { maxWidth: width * 0.8 }]} accessibilityRole="button" accessibilityHint={hint}
      onPress={settled(onPress)}
    >
      <Text style={[styles.starterText, { fontSize: size - 3 }]}>{label}</Text>
    </Pressable>
  );
  const starters = [
    ...(replaced ? [chip("↶ Yazdığım", "Kendi yazdığını geri getirir", () => onDraft(replaced, own))] : []),
    ...hints.map((starter) => chip(starter, "Cevabını bununla başlatır", () => {
      onDraft(opening(starter), own ?? replaced);
      input.current?.focus();
    })),
  ];
  const time = game.answersLeft;
  return (
    <View style={styles.gap}>
      {time && (
        <Text style={[styles.offer, { fontSize: size - 3 }]} accessibilityLabel={`Burada ${time.left} cevaplık vaktin var`}>
          {first ? `Burada ${time.left} cevaplık vaktin var: ` : "Vaktin: "}
          <Text style={styles.coins}>{"●".repeat(time.left)}{"○".repeat(time.of - time.left)}</Text>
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
        <View style={styles.inputBox}>
          <TextInput
            ref={input} value={draft} onChangeText={(value) => onDraft(value)} multiline maxLength={300} style={[styles.input, { fontSize: size - 1 }]}
            placeholder="İngilizce cevap ver" placeholderTextColor={color.muted} accessibilityLabel="Cevabın"
            autoCorrect={false} spellCheck={false} returnKeyType="send" submitBehavior="submit"
            onSubmitEditing={() => text && onSay(text)}
          />
          {text !== "" && (
            <Pressable style={styles.clear} accessibilityRole="button" accessibilityLabel="Yazdığını sil" onPress={() => onDraft("", own ?? replaced)}>
              <Text style={styles.clearMark}>×</Text>
            </Pressable>
          )}
        </View>
        <Button label="Söyle" disabled={!text} onPress={() => onSay(text)} />
      </View>
    </View>
  );
}

/** Where the player can go now. */
export function Places({ places, onGo }: { places: Place[]; onGo: (placeId: string) => void }) {
  // Four places must fit beside the picture, also with the largest letters.
  const size = Math.min(useTextSize(), 20);
  return <View style={styles.places}>{places.map((place) => (
    <Pressable
      key={place.id} accessibilityRole="button" onPress={() => onGo(place.id)}
      style={({ pressed }) => [styles.place, pressed && styles.pressed]}
    >
      <Text style={[styles.placeName, { fontSize: size - 1 }]}>{place.label}</Text>
      <Text style={[styles.teaser, { fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.4) }]}>{place.teaser}</Text>
    </Pressable>
  ))}</View>;
}

const opening = (starter: string) => starter.replace(/\s*\.\.\.\??$/, " ").replace(/\s*\.\.\.\s*/g, " ");

/** Shows the paper inside the scrolling text, so that large letters never push it off the screen. */
export function Paper({ world, card, tried, chosen, size, looked, onChoose, onWord }: Reading & {
  card: DocumentCard;
  tried: (string | null)[];
  chosen: string | null;
  onChoose: (lineId: string) => void;
}) {
  return (
    <View style={styles.paper} accessibilityRole="radiogroup">
      <Text style={[styles.paperTitle, { fontSize: size - 4 }]}>
        <Words world={world} text={card.document.title} looked={looked} onWord={onWord} />
      </Text>
      {card.document.lines.map((line) => {
        const used = tried.includes(line.id);
        return (
          <Pressable
            key={line.id} disabled={used} onPress={() => onChoose(line.id)} accessibilityRole="radio"
            accessibilityState={{ checked: chosen === line.id, disabled: used }}
            style={[styles.paperLine, chosen === line.id && styles.chosen]}
          >
            <Text style={[styles.paperText, { fontSize: size - 1, lineHeight: Math.round(size * 1.35) }, used && styles.tried]}>
              {/* The first tap chooses the line. Only in the chosen line a tap asks for a word. */}
              {chosen === line.id || used ? <Words world={world} text={line.text} looked={looked} onWord={onWord} /> : line.text}
            </Text>
          </Pressable>
        );
      })}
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
  starter: { maxWidth: "100%", minHeight: 44, paddingVertical: 8, justifyContent: "center", paddingHorizontal: 12, borderRadius: 12, backgroundColor: color.raised },
  starterText: { color: color.text },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  inputBox: { flex: 1 },
  clear: { position: "absolute", right: 0, bottom: 0, width: 40, height: TOUCH, alignItems: "center", justifyContent: "center" },
  clearMark: { color: color.muted, fontSize: 24 },
  input: {
    minHeight: TOUCH, maxHeight: 110, borderRadius: 12, borderWidth: 1, borderColor: color.line,
    color: color.text, paddingLeft: 14, paddingRight: 40, paddingVertical: 12,
  },
  places: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  place: { flexBasis: "45%", flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: color.line, backgroundColor: color.raised, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  pressed: { borderColor: color.gold },
  placeName: { color: color.text, fontWeight: "700" },
  teaser: { color: color.muted },
  paper: { backgroundColor: color.paper, borderRadius: 6, paddingVertical: 8 },
  paperTitle: { color: color.inkMuted, fontWeight: "700", paddingHorizontal: 16, paddingVertical: 4 },
  paperLine: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  chosen: { backgroundColor: "#D3BF8E" },
  paperText: { color: color.ink, fontFamily: "serif" },
  tried: { textDecorationLine: "line-through", color: color.inkMuted },
});
