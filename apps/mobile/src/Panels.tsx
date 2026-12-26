import { allHold, isLearned } from "@rpg/engine";
import type { GameSession, Turn, Wordbook, WordNote, World } from "@rpg/engine";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { readEndings, saveEnding } from "./endings";
import { BeatText, Changes, PlayerLine, Words } from "./StoryText";
import type { Looked, OnWord } from "./StoryText";
import { color, TOUCH } from "./theme";
import { Button, Header } from "./ui";

/** The meaning of the word the player tapped. */
export interface OpenWord { word: string; meaning: string; looked: number }

export function WordBox({ word, onClose }: { word: OpenWord; onClose: () => void }) {
  return (
    <Pressable style={styles.word} onPress={onClose} accessibilityLiveRegion="polite" accessibilityHint="Kapatır">
      <Text style={styles.wordText}><Text style={styles.wordKey}>{word.word}</Text>: {word.meaning}</Text>
      {word.looked > 1 && <Text style={styles.small}>Bu kelimeye {word.looked}. bakışın</Text>}
    </Pressable>
  );
}

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible onRequestClose={onClose} animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Header title={title} onBack={onClose} />
        {children}
      </View>
    </Modal>
  );
}

/** One turn that is over, as it was told. */
export function PastTurn({ world, turn, startsScene, size, looked, onWord }: {
  world: World;
  turn: Turn;
  startsScene: boolean;
  size: number;
  looked: Looked;
  onWord: OnWord;
}) {
  const card = world.cards.find((c) => c.id === turn.cardId);
  const paper = card?.interaction === "document" ? card.document : null;
  return (
    <View style={styles.pastTurn}>
      {startsScene && card && <Text style={styles.pastScene} accessibilityRole="header">{card.title}</Text>}
      {turn.playerText && <PlayerLine world={world} turn={turn} size={size} />}
      {turn.tappedLineId && (
        <Text style={[styles.pastChoice, { fontSize: size - 2 }]}>Seçtiğin satır: {paper?.lines.find((l) => l.id === turn.tappedLineId)?.text}</Text>
      )}
      {turn.beats?.map((beat, n) => <BeatText key={n} world={world} beat={beat} size={size} past={false} looked={looked} onWord={onWord} />)}
      <Changes turn={turn} size={size} />
      {startsScene && paper && (
        <View style={styles.pastPaper}>
          {[paper.title, ...paper.lines.map((l) => l.text)].map((line) => (
            <Text key={line} style={{ color: color.text, fontSize: size - 2 }}><Words world={world} text={line} looked={looked} onWord={onWord} /></Text>
          ))}
        </View>
      )}
    </View>
  );
}

/** Where the scenes begin, so that the titles stand in the right place. */
export const startsScene = (turns: readonly Turn[], i: number) => turns[i - 1]?.cardId !== turns[i]!.cardId;

const PAST_TURNS = 60;

/** Everything said so far, with the corrections. */
export function Past({ world, game, size, looked, word, onWord, onCloseWord, onClose }: {
  world: World;
  game: GameSession;
  size: number;
  looked: Looked;
  word: OpenWord | null;
  onWord: OnWord;
  onCloseWord: () => void;
  onClose: () => void;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const turns = game.turns.slice(-PAST_TURNS);
  return (
    <Panel title="Geçmiş" onClose={onClose}>
      <ScrollView ref={scroll} contentContainerStyle={styles.list} onLayout={() => scroll.current?.scrollToEnd({ animated: false })}>
        {turns.map((t, i) => (
          <PastTurn key={t.id} world={world} turn={t} startsScene={startsScene(turns, i)} size={size} looked={looked} onWord={onWord} />
        ))}
      </ScrollView>
      {word && <View style={styles.wordRow}><WordBox word={word} onClose={onCloseWord} /></View>}
    </Panel>
  );
}

/** The words the player looked up, the hardest first. */
export function Notebook({ book, onClose }: { book: Wordbook; onClose: () => void }) {
  const words = [...book].reverse().sort((a, b) => Number(isLearned(a)) - Number(isLearned(b)) || b.looked - a.looked);
  return (
    <Panel title="Kelime defterin" onClose={onClose}>
      <ScrollView contentContainerStyle={styles.list}>
        {words.length === 0 && <Text style={styles.small}>Hikâyede bir kelimeye dokununca buraya yazılır.</Text>}
        {words.map((w) => (
          <View key={w.key} style={styles.entry}>
            <Text style={styles.wordText}><Text style={styles.wordKey}>{w.key}</Text>: {w.meaning}</Text>
            <Text style={styles.sentence}>{w.sentence}</Text>
            <Text style={styles.small}>{w.looked} kez baktın{isLearned(w) ? ", artık biliyorsun" : ""}</Text>
          </View>
        ))}
      </ScrollView>
    </Panel>
  );
}

/** Between two scenes: a word from the story comes back once. The player can also just go on. */
export function Recall({ word, onDone }: { word: WordNote; onDone: (remembered: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.recall}>
      <Text style={styles.small}>Defterinden: bunu hatırlıyor musun?</Text>
      <Text style={styles.wordText}><Text style={styles.wordKey}>{word.key}</Text>{open && `: ${word.meaning}`}</Text>
      <Text style={styles.sentence}>{word.sentence}</Text>
      {open ? (
        <View style={styles.row}>
          <Button label="Biliyordum" kind="quiet" style={styles.half} onPress={() => onDone(true)} />
          <Button label="Unutmuşum" kind="quiet" style={styles.half} onPress={() => onDone(false)} />
        </View>
      ) : <Button label="Anlamını göster" kind="quiet" onPress={() => setOpen(true)} />}
    </View>
  );
}

/** Shows how the chapter ended, what the player's own choices left behind, and how else it can end. */
export function TheEnd({ world: { ending, id }, game }: { world: World; game: GameSession }) {
  const mine = ending.variants.find((v) => allHold(v.when, game.state));
  const [seen, setSeen] = useState(() => readEndings(id));
  useEffect(() => { if (mine) setSeen(saveEnding(id, mine.id)); }, [id, mine]);
  return (
    <View style={styles.end}>
      <Text style={styles.small}>{ending.titleTr}</Text>
      <Text style={styles.endTitle}>{mine?.titleTr}</Text>
      <Text style={styles.endText}>{mine?.textTr}</Text>
      <Text style={styles.next}>{mine?.nextTr}</Text>
      <View style={styles.block}>
        <Text style={styles.blockTitle}>Seçimlerin</Text>
        {ending.traces.filter((t) => allHold(t.when, game.state)).map(({ textTr }) => (
          <Text key={textTr} style={styles.small}>{textTr.replace(/\{(\w+)\}/g, (_, key: string) => String(game.state.vars[key] ?? 0))}</Text>
        ))}
      </View>
      <View style={styles.block}>
        <Text style={styles.blockTitle}>Bulduğun sonlar: {seen.length} / {ending.variants.length}</Text>
        {ending.variants.map((v) => (
          <Text key={v.id} style={seen.includes(v.id) ? styles.found : styles.small}>
            {seen.includes(v.id) ? v.titleTr : `İpucu: ${v.hintTr}`}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  list: { padding: 20, paddingBottom: 28, gap: 20 },
  word: { backgroundColor: color.raised, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  wordRow: { padding: 12 },
  wordText: { color: color.text, fontSize: 16, lineHeight: 23 },
  wordKey: { color: color.gold, fontWeight: "700" },
  small: { color: color.muted, fontSize: 14, lineHeight: 20 },
  sentence: { color: color.text, fontSize: 15, lineHeight: 21, fontStyle: "italic", opacity: 0.85 },
  entry: { gap: 4, borderBottomWidth: 1, borderBottomColor: color.line, paddingBottom: 14 },
  recall: { gap: 8, borderRadius: 12, borderWidth: 1, borderColor: color.line, padding: 14 },
  row: { flexDirection: "row", gap: 8 },
  half: { flex: 1, paddingHorizontal: 8 },
  pastTurn: { gap: 12 },
  pastScene: { color: color.muted, fontSize: 14, fontWeight: "700", borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12 },
  pastChoice: { color: color.muted, alignSelf: "flex-end" },
  pastPaper: { borderLeftWidth: 3, borderLeftColor: color.line, paddingLeft: 12, gap: 6 },
  end: { gap: 10, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 14, marginTop: 6 },
  endTitle: { color: color.gold, fontSize: 24, fontWeight: "700", fontFamily: "serif" },
  endText: { color: color.text, fontSize: 16, lineHeight: 23 },
  next: { color: color.text, fontSize: 16, lineHeight: 23, fontStyle: "italic" },
  block: { gap: 4, marginTop: 6 },
  blockTitle: { color: color.text, fontSize: 15, fontWeight: "700", minHeight: TOUCH / 2 },
  found: { color: color.gold, fontSize: 14, lineHeight: 20 },
});
