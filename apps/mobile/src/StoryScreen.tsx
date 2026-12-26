import { allHold } from "@rpg/engine";
import type { GameSession, World } from "@rpg/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import type { ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Backdrop } from "./Backdrop";
import { Answer, Paper } from "./Interaction";
import type { Settings } from "./settings";
import { BeatText, PlayerLine, Words } from "./StoryText";
import type { OnWord } from "./StoryText";
import { color, TOUCH } from "./theme";
import { Button, Header } from "./ui";
import { usePlace } from "./usePlace";
import { useGame } from "./useGame";

const SLOTS = { morning: "sabah", noon: "öğle", evening: "akşam" };
/** Absorbs a tap that was meant for the text and lands on the button that replaced it. */
const SETTLE_MS = 350;

export function StoryScreen({ world, settings, startOver, onBack, onStartOver }: {
  world: World;
  settings: Settings;
  startOver: boolean;
  onBack: () => void;
  onStartOver: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { game, busy, error, run, open } = useGame(world, settings, startOver);
  /** The last answer could not be read by the model. */
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [word, setWord] = useState<{ word: string; meaning: string } | null>(null);
  const [showPast, setShowPast] = useState(false);
  const keyboard = useKeyboard();
  const scroll = useRef<ScrollViewInstance>(null);
  const lastReveal = useRef(0);

  const turn = game?.turns.at(-1);
  const beats = turn?.beats ?? [];
  const [{ shown, draft }, setPlace] = usePlace(turn?.id ?? null);
  const allShown = shown >= beats.length;
  const card = game?.card ?? null;
  const reading = card?.interaction === "document" && allShown;
  // Stays in the picture until someone else speaks or the scene changes.
  const speaker = reading ? undefined : [
    ...(game?.turns.slice(0, -1).filter((t) => t.cardId === turn?.cardId).flatMap((t) => t.beats ?? []) ?? []),
    ...beats.slice(0, shown),
  ].findLast((b) => b.kind === "line");

  const next = () => {
    if (!turn || allShown || busy) return;
    lastReveal.current = Date.now();
    setWord(null);
    setPlace({ shown: shown + 1 });
  };
  /** Also drops a second tap that arrives after its turn is over but before the new one is drawn. */
  const settled = (work: () => void) => () => {
    if (Date.now() - lastReveal.current >= SETTLE_MS && game?.turns.at(-1)?.id === turn?.id) work();
  };
  const act = (work: () => Promise<unknown>) => settled(() => {
    setWord(null);
    void run(work);
  });
  const say = async (text: string, mode: "normal" | "offline" = "normal") => {
    if (!game || busy || !text) return;
    setWord(null);
    const done = await run(() => game.say(text, mode));
    if (done === null) return;
    setFailed(!done);
    if (done) Keyboard.dismiss();
  };
  const onWord = useCallback<OnWord>((w, meaning) => setWord({ word: w, meaning }), []);

  // New text comes into view from its first line. What stands below it can be reached by scrolling.
  const lastBeat = useRef(0);
  const showNewText = (animated: boolean) => (reading || game?.chapterOver
    ? scroll.current?.scrollTo({ y: lastBeat.current, animated })
    : scroll.current?.scrollToEnd({ animated }));

  const sceneStart = game ? game.turns.findLastIndex((t) => t.cardId === card?.id && !t.tappedLineId) : 0;
  const tried = game?.turns.slice(sceneStart).map((t) => t.tappedLineId) ?? [];

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <Pressable style={[styles.stage, { paddingTop: insets.top }]} onPress={next} accessible={false}>
        {game && <Backdrop locationId={game.state.locationId} mood={speaker?.expression ?? (speaker ? "neutral" : null)} />}
        <View style={styles.bar}>
          <Header
            title={world.cards.find((c) => c.id === turn?.cardId)?.title ?? world.title} onBack={onBack}
            subtitle={game && (
              <>{game.state.day}. gün, {SLOTS[game.state.slot]}{"   "}<Text style={styles.purse}>{game.state.money} gümüş</Text></>
            )}
            detail={game && (
              <Pressable style={styles.pastButton} accessibilityRole="button" onPress={() => setShowPast(true)}>
                <Text style={styles.pastLabel}>Geçmiş</Text>
              </Pressable>
            )}
          />
        </View>
      </Pressable>

      <View style={[styles.panel, { paddingBottom: 12 + (keyboard ? 0 : insets.bottom) }]}>
        <ScrollView
          ref={scroll} style={styles.story} keyboardShouldPersistTaps="handled" persistentScrollbar
          onContentSizeChange={() => showNewText(true)} onLayout={() => showNewText(false)}
        >
          <Pressable style={styles.beats} onPress={next} accessible={false}>
            {turn?.playerText && <PlayerLine turn={turn} size={settings.textSize} />}
            {beats.slice(0, shown).map((beat, i) => (
              <View key={`${turn!.id}-${i}`} onLayout={i === shown - 1 ? (e) => { lastBeat.current = e.nativeEvent.layout.y; } : undefined}>
                <BeatText world={world} beat={beat} size={settings.textSize} past={i < shown - 1} onWord={onWord} />
              </View>
            ))}
            {reading && card.interaction === "document" && (
              <Paper world={world} card={card} tried={tried} chosen={chosen} size={settings.textSize} onChoose={setChosen} onWord={onWord} />
            )}
            {game?.chapterOver && allShown && <TheEnd world={world} game={game} />}
          </Pressable>
        </ScrollView>

        {word && (
          <Pressable style={styles.word} onPress={() => setWord(null)} accessibilityLiveRegion="polite">
            <Text style={styles.wordText}><Text style={styles.wordKey}>{word.word}</Text>: {word.meaning}</Text>
          </Pressable>
        )}
        {error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
        {error && failed && !busy && draft.trim() && (
          <Button label="Bu cevabı hazır metinle oyna" kind="quiet" onPress={() => void say(draft.trim(), "offline")} />
        )}
        {busy ? (
          <View style={styles.wait}>
            <ActivityIndicator color={color.gold} />
            <Text style={styles.hint}>{game ? "Karşındaki düşünüyor" : "Hikâye açılıyor"}</Text>
          </View>
        ) : !game || !turn ? (
          <Button label="Yeniden dene" onPress={() => void open(false)} />
        ) : !allShown ? (
          <Pressable onPress={next} style={styles.wait} accessibilityRole="button">
            <Text style={styles.hint}>Devam etmek için dokun</Text>
          </Pressable>
        ) : game.canContinue ? (
          <Button label="Sonraki sahne" onPress={act(() => game.continueStory())} />
        ) : game.chapterOver ? (
          <View style={styles.gap}>
            <Button label="Başka türlü oyna" onPress={settled(onStartOver)} />
            <Button label="Hikâyelere dön" kind="quiet" onPress={settled(onBack)} />
          </View>
        ) : card?.interaction === "document" ? (
          <View style={styles.gap}>
            <Text style={styles.hint}>{card.promptTr}</Text>
            <Button label="Tuhaf olan bu" disabled={!chosen} onPress={act(async () => {
              await game.tapLine(chosen!);
              setChosen(null);
            })} />
          </View>
        ) : (
          <Answer
            game={game} turn={turn} draft={draft} size={settings.textSize} compact={keyboard}
            onDraft={(text) => setPlace({ draft: text })} onSay={(text) => settled(() => void say(text))()}
          />
        )}
        {allShown && !busy && settings.proxy && turn?.source === "authored" && !turn.tappedLineId && (
          <Text style={styles.note}>Model cevap vermedi, hazır metin gösterildi.</Text>
        )}
      </View>
      {game && <Past world={world} game={game} size={settings.textSize} visible={showPast} onClose={() => setShowPast(false)} />}
    </KeyboardAvoidingView>
  );
}

function useKeyboard(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return visible;
}

const PAST_TURNS = 40;

/** Everything said so far, with the corrections. */
function Past({ world, game, size, visible, onClose }: {
  world: World;
  game: GameSession;
  size: number;
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [word, setWord] = useState<{ word: string; meaning: string } | null>(null);
  const onWord = useCallback<OnWord>((w, meaning) => setWord({ word: w, meaning }), []);
  const scroll = useRef<ScrollViewInstance>(null);
  return (
    <Modal visible={visible} onRequestClose={onClose} animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Header title="Geçmiş" onBack={onClose} />
        <ScrollView ref={scroll} contentContainerStyle={[styles.pastContent, { paddingBottom: insets.bottom + 24 }]}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {game.turns.slice(-PAST_TURNS).map((t, i, turns) => {
            const card = world.cards.find((c) => c.id === t.cardId);
            const paper = card?.interaction === "document" ? card.document : null;
            const starts = turns[i - 1]?.cardId !== t.cardId;
            return (
              <View key={t.id} style={styles.pastTurn}>
                {starts && card && <Text style={styles.pastScene} accessibilityRole="header">{card.title}</Text>}
                {t.playerText && <PlayerLine turn={t} size={size} />}
                {t.tappedLineId && (
                  <Text style={[styles.pastChoice, { fontSize: size - 2 }]}>Seçtiğin satır: {paper?.lines.find((l) => l.id === t.tappedLineId)?.text}</Text>
                )}
                {t.beats?.map((beat, n) => <BeatText key={n} world={world} beat={beat} size={size} past={false} onWord={onWord} />)}
                {starts && paper && (
                  <View style={styles.pastPaper}>
                    {[paper.title, ...paper.lines.map((l) => l.text)].map((line) => (
                      <Text key={line} style={{ color: color.text, fontSize: size - 2 }}><Words world={world} text={line} onWord={onWord} /></Text>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
        {word && (
          <Pressable style={[styles.word, { margin: 12, marginBottom: insets.bottom + 12 }]} onPress={() => setWord(null)}>
            <Text style={styles.wordText}><Text style={styles.wordKey}>{word.word}</Text>: {word.meaning}</Text>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

/** Shows what the player's own choices left behind. */
function TheEnd({ world: { ending }, game }: { world: World; game: GameSession }) {
  return (
    <View style={[styles.gap, styles.end]}>
      <Text style={styles.endTitle}>{ending.titleTr}</Text>
      {ending.traces.filter((t) => allHold(t.when, game.state)).map(({ textTr }) => (
        <Text key={textTr} style={styles.hint}>
          {textTr.replace(/\{(\w+)\}/g, (_, key: string) => String(game.state.vars[key] ?? 0))}
        </Text>
      ))}
      <Text style={styles.next}>{ending.nextTr}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  stage: { flex: 1, minHeight: 96, overflow: "hidden" },
  bar: { backgroundColor: "rgba(20,23,31,0.72)" },
  purse: { color: color.gold, fontWeight: "700" },
  pastButton: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 10 },
  pastLabel: { color: color.muted, fontSize: 14, fontWeight: "600" },
  pastContent: { padding: 20, gap: 20 },
  pastTurn: { gap: 12 },
  pastScene: { color: color.muted, fontSize: 14, fontWeight: "700", borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12 },
  pastChoice: { color: color.muted, alignSelf: "flex-end" },
  pastPaper: { borderLeftWidth: 3, borderLeftColor: color.line, paddingLeft: 12, gap: 6 },
  end: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 14, marginTop: 6 },
  panel: {
    backgroundColor: color.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 20, paddingTop: 16, gap: 12, maxHeight: "72%", flexShrink: 1,
  },
  story: { flexGrow: 0, flexShrink: 1, minHeight: 110 },
  beats: { gap: 12, minHeight: 110 },
  wait: { minHeight: TOUCH, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" },
  hint: { color: color.muted, fontSize: 15 },
  note: { color: color.muted, fontSize: 13, textAlign: "center" },
  next: { color: color.text, fontSize: 15 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  gap: { gap: 10 },
  word: { backgroundColor: color.raised, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  wordText: { color: color.text, fontSize: 16 },
  wordKey: { color: color.gold, fontWeight: "700" },
  endTitle: { color: color.text, fontSize: 20, fontWeight: "700" },
});
