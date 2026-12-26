import { allHold, isLearned } from "@rpg/engine";
import type { GameSession, Turn, Wordbook, WordNote, World } from "@rpg/engine";
import { memo, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { readEndings, saveEnding } from "./endings";
import { BeatText, Changes, notEnglish, PlayerLine, Words } from "./StoryText";
import type { Reading } from "./StoryText";
import { color, TOUCH } from "./theme";
import { Button, Choices, Header, useSettled, useTextSize } from "./ui";

/** The meaning of the word the player tapped. */
export interface OpenWord { word: string; meaning: string; looked: number }

export function WordBox({ word, onClose }: { word: OpenWord; onClose: () => void }) {
  const size = useTextSize();
  return (
    <Pressable style={styles.word} onPress={onClose} accessibilityRole="button" accessibilityLiveRegion="polite" accessibilityHint="Kapatır">
      <Entry word={word.word} meaning={word.meaning} lines={3} />
      {word.looked > 1 && <Text style={[styles.small, { fontSize: size - 4 }]}>Bu kelimeye {word.looked}. bakışın</Text>}
    </Pressable>
  );
}

function Entry({ word, meaning, lines }: { word: string; meaning: string | null; lines?: number }) {
  const size = useTextSize();
  return (
    <Text numberOfLines={lines} style={[styles.wordText, { fontSize: size - 2, lineHeight: Math.round((size - 2) * 1.4) }]}>
      <Text style={styles.wordKey}>{word}</Text>{meaning !== null && `: ${meaning}`}
    </Text>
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
export const PastTurn = memo(function PastTurn({ turn, startsScene, ...text }: Reading & { turn: Turn; startsScene: boolean }) {
  const { world, size, looked, onWord } = text;
  const card = world.cards.find((c) => c.id === turn.cardId);
  const paper = card?.interaction === "document" ? card.document : null;
  return (
    <View style={styles.pastTurn}>
      {startsScene && card && <Text style={[styles.pastScene, { fontSize: size - 4 }]} accessibilityRole="header">{card.title}</Text>}
      {turn.playerText && <PlayerLine {...text} turn={turn} />}
      {turn.tappedLineId && (
        <Text style={[styles.pastChoice, { fontSize: size - 2 }]}>Seçtiğin satır: {paper?.lines.find((l) => l.id === turn.tappedLineId)?.text}</Text>
      )}
      {turn.beats?.map((beat, n) => <BeatText key={n} {...text} beat={beat} past={false} />)}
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
});

/** Where the scenes begin, so that the titles stand in the right place. */
export const startsScene = (turns: readonly Turn[], i: number) => turns[i - 1]?.cardId !== turns[i]!.cardId;

/** Everything said so far, with the corrections. The list is upside down, so it opens at the newest line. */
export function Past({ game, word, onCloseWord, onClose, ...text }: Reading & {
  game: GameSession;
  word: OpenWord | null;
  onCloseWord: () => void;
  onClose: () => void;
}) {
  const turns = game.turns.filter((t) => t.beats !== null);
  return (
    <Panel title="Geçmiş" onClose={onClose}>
      <FlatList
        style={styles.fill} contentContainerStyle={styles.list} inverted data={[...turns].reverse()} keyExtractor={(t) => t.id}
        extraData={text.looked} initialNumToRender={6} windowSize={7}
        renderItem={({ item, index }) => <PastTurn {...text} turn={item} startsScene={startsScene(turns, turns.length - 1 - index)} />}
      />
      {word && <View style={styles.wordRow}><WordBox word={word} onClose={onCloseWord} /></View>}
    </Panel>
  );
}

const TABS = ["words", "fixes"] as const;

/** The words the player looked up, the hardest first, and what was corrected in this story. */
export function Notebook({ book, turns, world, onForget, onRestore, onClose }: {
  book: Wordbook;
  turns: readonly Turn[];
  world: World;
  onForget: (key: string) => void;
  onRestore: (word: WordNote) => void;
  onClose: () => void;
}) {
  const size = useTextSize();
  const [tab, setTab] = useState<(typeof TABS)[number]>("words");
  const [removed, setRemoved] = useState<WordNote | null>(null);
  const small = [styles.small, { fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.4) }];
  const hardest = [...book].reverse().sort((a, b) => b.looked - a.looked);
  const groups = [
    { title: "Tekrar bak", words: hardest.filter((w) => !isLearned(w)) },
    { title: "Biliyorsun", words: hardest.filter(isLearned) },
  ].filter((g) => g.words.length > 0);
  const fixes = turns.filter((t) => t.language && !notEnglish(world, t)).flatMap(({ id, playerText, language }) => (language!.corrected
    ? [{ key: id, said: playerText!, fix: language!.corrected, note: language!.issues[0]?.noteTr }]
    : language!.issues.map((i, n) => ({ key: `${id}${n}`, said: i.quote, fix: i.fix, note: i.noteTr })))).reverse();
  return (
    <Panel title="Defterin" onClose={onClose}>
      <View style={styles.tabs}>
        <Choices options={TABS} value={tab} onChange={setTab} label={(t) => (t === "words" ? "Kelimelerin" : "Düzeltmelerin")} />
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {tab === "words" ? (
          <>
            <Text style={small}>
              {book.length === 0 ? "Hikâyede bir kelimeye dokununca buraya yazılır."
                : `${book.length} kelimeye baktın, ${book.filter(isLearned).length} tanesini öğrendin.`}
            </Text>
            {removed && (
              <View style={styles.entry}>
                <Text style={[styles.fill, small]}>{removed.key} silindi.</Text>
                <Button label="Geri al" kind="quiet" onPress={() => { onRestore(removed); setRemoved(null); }} />
              </View>
            )}
            {groups.map(({ title, words }) => (
              <View key={title} style={styles.group}>
                <Text style={[styles.blockTitle, { fontSize: size - 2 }]} accessibilityRole="header">{title}</Text>
                {words.map((w) => (
                  <View key={w.key} style={styles.entry}>
                    <View style={styles.fill}>
                      <Entry word={w.key} meaning={w.meaning} />
                      <Text style={[styles.sentence, { fontSize: size - 3 }]}>{w.sentence}</Text>
                      <Text style={small}>{w.looked} kez baktın</Text>
                    </View>
                    <Pressable style={styles.remove} accessibilityRole="button" accessibilityLabel={`${w.key} kelimesini sil`} onPress={() => { onForget(w.key); setRemoved(w); }}>
                      <Text style={styles.removeMark}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={small}>{fixes.length === 0 ? "Bu hikâyede henüz düzeltme yok." : `Bu hikâyede ${fixes.length} düzeltme aldın.`}</Text>
            {fixes.map(({ key, said, fix, note }) => (
              <View key={key} style={styles.fix}>
                <Text style={small}>{said}</Text>
                <Text style={[styles.wordKey, { fontSize: size - 2 }]}>{fix}</Text>
                {note && <Text style={small}>{note}</Text>}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </Panel>
  );
}

/** Between two scenes: a word from the story comes back once. The player can also just go on. */
export function Recall({ word, onDone }: { word: WordNote; onDone: (remembered: boolean) => void }) {
  const size = useTextSize();
  const [open, setOpen] = useState(false);
  const settled = useSettled(open);
  return (
    <View style={styles.recall}>
      <Text style={[styles.small, { fontSize: size - 4 }]}>Defterinden: bunu hatırlıyor musun?</Text>
      <Entry word={word.key} meaning={open ? word.meaning : null} />
      <Text style={[styles.sentence, { fontSize: size - 3 }]}>{word.sentence}</Text>
      {open ? (
        <View style={styles.row}>
          <Button label="Biliyordum" kind="quiet" style={styles.half} onPress={settled(() => onDone(true))} />
          <Button label="Unutmuşum" kind="quiet" style={styles.half} onPress={settled(() => onDone(false))} />
        </View>
      ) : <Button label="Anlamını göster" kind="quiet" onPress={settled(() => setOpen(true))} />}
    </View>
  );
}

const endingOf = ({ ending }: World, game: GameSession) => ending.variants.find((v) => allHold(v.when, game.state));

/** The last picture stands alone for a moment, with only the name of the ending. */
export function EndTitle({ world, game, onNext }: { world: World; game: GameSession; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  const settled = useSettled(true);
  return (
    <Pressable style={[styles.curtain, { paddingBottom: insets.bottom + 28 }]} onPress={settled(onNext)} accessibilityRole="button">
      <Text style={styles.small}>{world.ending.titleTr}</Text>
      <Text style={styles.curtainTitle}>{endingOf(world, game)?.titleTr}</Text>
      <Text style={styles.curtainNext}>Devam ▸</Text>
    </Pressable>
  );
}

/** Shows how the chapter ended, what the player's own choices left behind, and how else it can end. */
export function TheEnd({ world, game, looked }: { world: World; game: GameSession; /** Words looked up in this game. */ looked: number }) {
  const size = useTextSize();
  const { ending, id } = world;
  const mine = endingOf(world, game);
  const [seen, setSeen] = useState(() => readEndings(id));
  useEffect(() => { if (mine) setSeen(saveEnding(id, mine.id)); }, [id, mine]);
  const text = { fontSize: size - 2, lineHeight: Math.round((size - 2) * 1.45) };
  const small = [styles.small, { fontSize: size - 4, lineHeight: Math.round((size - 4) * 1.4) }];
  const answers = game.turns.filter((t) => t.playerText).length;
  return (
    <View style={styles.end}>
      <Text style={styles.endTitle}>{mine?.titleTr}</Text>
      <Text style={[styles.endText, text]}>{mine?.textTr}</Text>
      <Text style={[styles.next, text]}>{mine?.nextTr}</Text>
      <View style={styles.block}>
        <Text style={[styles.blockTitle, text]}>Seçimlerin</Text>
        {ending.traces.filter((t) => allHold(t.when, game.state)).map(({ textTr }) => (
          <Text key={textTr} style={small}>{textTr.replace(/\{(\w+)\}/g, (_, key: string) => String(game.state.vars[key] ?? 0))}</Text>
        ))}
        <Text style={small}>Kesende {game.state.money} gümüş var.</Text>
      </View>
      <View style={styles.block}>
        <Text style={[styles.blockTitle, text]}>Bulduğun sonlar: {seen.length} / {ending.variants.length}</Text>
        {ending.variants.filter((v) => seen.includes(v.id)).map((v) => <Text key={v.id} style={[small, styles.found]}>✓ {v.titleTr}</Text>)}
        {ending.variants.filter((v) => !seen.includes(v.id)).map((v) => <Text key={v.id} style={small}>İpucu: {v.hintTr}</Text>)}
      </View>
      <Text style={small}>Bu bölümde {answers} cevap yazdın{looked > 0 ? `, ${looked} kelimeye baktın` : ""}.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  fill: { flex: 1, gap: 4 },
  list: { padding: 20, paddingBottom: 28, gap: 20 },
  tabs: { paddingHorizontal: 20, paddingTop: 4 },
  word: { backgroundColor: color.raised, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  wordRow: { padding: 12 },
  wordText: { color: color.text },
  wordKey: { color: color.gold, fontWeight: "700" },
  small: { color: color.muted, fontSize: 14 },
  sentence: { color: color.text, fontStyle: "italic", opacity: 0.85 },
  group: { gap: 14 },
  entry: { flexDirection: "row", gap: 8, borderBottomWidth: 1, borderBottomColor: color.line, paddingBottom: 14 },
  remove: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  removeMark: { color: color.muted, fontSize: 24 },
  fix: { gap: 4, borderBottomWidth: 1, borderBottomColor: color.line, paddingBottom: 14 },
  recall: { gap: 8, borderRadius: 12, borderWidth: 1, borderColor: color.line, padding: 14 },
  row: { flexDirection: "row", gap: 8 },
  half: { flex: 1, paddingHorizontal: 8 },
  pastTurn: { gap: 12 },
  pastScene: { color: color.muted, fontWeight: "700", borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12 },
  pastChoice: { color: color.muted, alignSelf: "flex-end" },
  pastPaper: { borderLeftWidth: 3, borderLeftColor: color.line, paddingLeft: 12, gap: 6 },
  curtain: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 10, paddingHorizontal: 24 },
  curtainTitle: {
    color: color.gold, fontSize: 32, fontFamily: "serif", fontWeight: "700", textAlign: "center",
    textShadowColor: "#000", textShadowRadius: 12, textShadowOffset: { width: 0, height: 1 },
  },
  curtainNext: { color: color.text, fontSize: 16, fontWeight: "600", padding: 12 },
  end: { gap: 10, paddingTop: 6 },
  endTitle: { color: color.gold, fontSize: 24, fontWeight: "700", fontFamily: "serif" },
  endText: { color: color.text },
  next: { color: color.text, fontStyle: "italic" },
  block: { gap: 4, marginTop: 6 },
  blockTitle: { color: color.text, fontWeight: "700" },
  found: { color: color.gold },
});
