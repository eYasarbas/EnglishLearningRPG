import { askedWord, lookUp, wordToRecall } from "@rpg/engine";
import type { World } from "@rpg/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from "react-native";
import type { ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SceneTitle, Stage } from "./art/Stage";
import { Answer, Paper, Places } from "./Interaction";
import { Notebook, Past, PastTurn, Recall, startsScene, TheEnd, WordBox } from "./Panels";
import type { OpenWord } from "./Panels";
import type { Settings } from "./settings";
import { BeatText, Changes, PlayerLine } from "./StoryText";
import type { OnWord } from "./StoryText";
import { color, TOUCH } from "./theme";
import { readNote, writeNote } from "./platform/storage";
import { Button, Header } from "./ui";
import { usePlace } from "./usePlace";
import { useGame } from "./useGame";
import { useWordbook } from "./useWordbook";

const SLOTS = { morning: "sabah", noon: "öğle", evening: "akşam" };
/** Absorbs a tap that was meant for the text and lands on the button that replaced it. */
const SETTLE_MS = 350;
const LONG_WAIT_MS = 15_000;
/** Set once the player has found out that words can be tapped. */
const KNOWS_WORDS = "words.v1";
/** Turns that can be reached by scrolling up. "Geçmiş" shows more. */
const NEAR_PAST = 12;

export function StoryScreen({ world, settings, startOver, onBack, onStartOver }: {
  world: World;
  settings: Settings;
  startOver: boolean;
  onBack: () => void;
  onStartOver: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { game, busy, error, run, open, skipModel } = useGame(world, settings, startOver);
  const { book, looked, lookUp: noteWord, recall } = useWordbook();
  /** The answer on its way. */
  const [sent, setSent] = useState<string | null>(null);
  /** The last answer could not be read by the model. */
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [word, setWord] = useState<OpenWord | null>(null);
  const [panel, setPanel] = useState<"past" | "notebook" | null>(null);
  /** The scene after which a word was already brought back. */
  const [recalledAfter, setRecalledAfter] = useState<string | null>(null);
  /** The word that got no answer the last time. Another one gets its turn. */
  const [passedOver, setPassedOver] = useState<string | null>(null);
  const [knowsWords, setKnowsWords] = useState(() => readNote(KNOWS_WORDS) !== null);
  const keyboard = useKeyboard();
  const longWait = useLongWait(busy);
  const scroll = useRef<ScrollViewInstance>(null);
  const lastReveal = useRef(0);

  const turn = game?.turns.at(-1);
  const beats = turn?.beats ?? [];
  const [{ shown, draft }, setPlace] = usePlace(turn?.id ?? null);
  // The last line of the story gets its own moment before the summary.
  const allShown = shown >= beats.length + (game?.chapterOver ? 1 : 0);
  const newest = Math.min(shown, beats.length) - 1;
  const card = game?.card ?? null;
  const told = world.cards.find((c) => c.id === turn?.cardId);
  const isPaper = told?.interaction === "document";
  const reading = card?.interaction === "document" && allShown;
  // Stays in the picture until someone else speaks or the scene changes.
  const speaker = reading ? undefined : [
    // Over a paper he is only there while he speaks.
    ...(game?.turns.slice(0, -1).filter((t) => t.cardId === turn?.cardId && !isPaper).flatMap((t) => t.beats ?? []) ?? []),
    ...beats.slice(0, shown),
  ].findLast((b) => b.kind === "line");
  const past = game?.turns.slice(-NEAR_PAST - 1, -1) ?? [];
  // A sentence that stopped in the middle comes back as the first hint.
  const { unfinished } = (told && "misheard" in told && told.misheard) || world.misheard;
  const hints = [
    ...(turn?.playerText && turn.outcome === unfinished.outcome ? [`${turn.playerText.replace(/\s*(\.\.\.|…)\s*$/, "")}...`] : []),
    ...(turn?.hintStarters ?? []),
  ];
  const wordToAsk = game?.canContinue && allShown && recalledAfter !== turn?.cardId ? wordToRecall(book, passedOver) : null;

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
  const showWord = useCallback<OnWord>((piece, sentence) => {
    setWord({ word: piece.text, meaning: piece.meaning, looked: (book.find((w) => w.key === piece.key)?.looked ?? 0) + 1 });
    noteWord(piece, sentence);
    setKnowsWords(true);
    writeNote(KNOWS_WORDS, "1");
  }, [book, noteWord]);
  const say = async (text: string, mode: "normal" | "offline" = "normal") => {
    if (!game || busy || !text) return;
    setWord(null);
    // A question about a word is answered on the spot and is no turn.
    const asked = askedWord(text);
    const known = asked && [asked, `${asked}s`, asked.replace(/s$/, "")].map((w) => lookUp(world, w)).find((w) => w !== null);
    if (known) {
      setPlace({ draft: "" });
      showWord({ text: known.key, ...known }, text);
      return;
    }
    setPlace({ draft: "" });
    setSent(text);
    const done = await run(() => game.say(text, mode));
    if (done === null) return;
    setSent(null);
    setFailed(!done);
    if (done) Keyboard.dismiss();
    else setPlace({ draft: text });
  };

  // New text comes into view from its first line. Earlier turns stand above it.
  const [parts, setParts] = useState({ past: 0, now: 0 });
  const measured = (part: Partial<typeof parts>) => setParts((before) =>
    (Object.entries(part).every(([k, v]) => Math.abs(before[k as keyof typeof parts] - v) < 1) ? before : { ...before, ...part }));
  const lastBeat = useRef(0);
  /** Something long is shown. The player scrolls it, so only new text may move it. */
  const atPaper = reading || Boolean(game?.chapterOver && allShown);
  const space = Math.round(height * (atPaper ? 0.56 : keyboard ? 0.2 : allShown ? 0.25 : 0.33));
  const showNewText = (animated: boolean) => (atPaper
    ? scroll.current?.scrollTo({ y: parts.past + lastBeat.current, animated })
    : scroll.current?.scrollToEnd({ animated }));
  // The keyboard, the word box and the new height arrive a moment later.
  useEffect(() => {
    const timer = setTimeout(() => showNewText(true), 80);
    return () => clearTimeout(timer);
  }, [parts, keyboard, atPaper, turn?.id, shown, sent]);

  /** Heights of the scrolling text. Says if something waits below. */
  const view = useRef({ top: 0, height: 0, content: 0 });
  const [moreBelow, setMoreBelow] = useState(false);
  const measure = (part: Partial<typeof view.current>) => {
    const { top, height: visible, content } = Object.assign(view.current, part);
    setMoreBelow(content - top - visible > 24);
  };

  const sceneStart = game ? game.turns.findLastIndex((t) => t.cardId === card?.id && !t.tappedLineId) : 0;
  const tried = game?.turns.slice(sceneStart).map((t) => t.tappedLineId) ?? [];
  const text = { world, size: settings.textSize, looked, onWord: showWord };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {game && <Stage locationId={game.state.locationId} characterId={speaker?.characterId ?? null} mood={speaker?.expression ?? "neutral"} />}
      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <Header
          title={told?.title ?? world.title} onBack={onBack}
          subtitle={game && (
            <>{game.state.day}. gün, {SLOTS[game.state.slot]}{"   "}<Text style={styles.purse}>{game.state.money} gümüş</Text></>
          )}
          detail={game && (
            <>
              <HeaderLink label="Defter" onPress={() => { setWord(null); setPanel("notebook"); }} />
              <HeaderLink label="Geçmiş" onPress={() => { setWord(null); setPanel("past"); }} />
            </>
          )}
        />
      </View>
      <Pressable style={styles.stage} onPress={next} accessible={false}>
        {turn && !turn.playerText && !turn.tappedLineId && shown <= 1 && <SceneTitle key={turn.id} title={told?.title ?? ""} />}
      </Pressable>

      <View style={[styles.panel, { paddingBottom: 12 + (keyboard ? 0 : insets.bottom) }]}>
        <View>
          <ScrollView
            ref={scroll} style={{ height: Math.min(Math.max(parts.now, 96), space) }} keyboardShouldPersistTaps="handled" persistentScrollbar
            onContentSizeChange={(_, content) => measure({ content })}
            onLayout={(e) => { measure({ height: e.nativeEvent.layout.height }); showNewText(false); }}
            onScroll={(e) => measure({ top: e.nativeEvent.contentOffset.y })} scrollEventThrottle={100}
          >
            <View style={styles.past} onLayout={(e) => measured({ past: e.nativeEvent.layout.height })}>
              {past.map((t, i) => <PastTurn key={t.id} {...text} turn={t} startsScene={startsScene(past, i)} />)}
            </View>
            <View style={styles.beats} onLayout={(e) => measured({ now: e.nativeEvent.layout.height })}>
              {turn?.playerText && <PlayerLine world={world} turn={turn} size={settings.textSize} />}
              {beats.slice(0, shown).map((beat, i) => (
                <View key={`${turn!.id}-${i}`} onLayout={i === newest ? (e) => { lastBeat.current = e.nativeEvent.layout.y; } : undefined}>
                  <BeatText {...text} beat={beat} past={i < newest} />
                </View>
              ))}
              {allShown && turn && <Changes turn={turn} size={settings.textSize} />}
              {reading && card.interaction === "document" && (
                <Paper {...text} card={card} tried={tried} chosen={chosen} onChoose={setChosen} />
              )}
              {game?.chapterOver && allShown && (
                <View onLayout={(e) => { lastBeat.current = e.nativeEvent.layout.y; showNewText(true); }}><TheEnd world={world} game={game} /></View>
              )}
              {sent && <Text style={[styles.sent, { fontSize: settings.textSize - 1 }]}>{sent}</Text>}
            </View>
          </ScrollView>
          {moreBelow && (
            <Pressable style={styles.more} accessibilityRole="button" onPress={() => scroll.current?.scrollToEnd({ animated: true })}>
              <Text style={styles.moreText}>Devamı aşağıda ▾</Text>
            </Pressable>
          )}
        </View>

        {word && !panel && <WordBox word={word} onClose={() => setWord(null)} />}
        {error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
        {error && failed && !busy && draft.trim() && (
          <Button label="Bu cevabı hazır metinle oyna" kind="quiet" onPress={() => void say(draft.trim(), "offline")} />
        )}
        {busy ? (
          <View style={styles.wait}>
            <ActivityIndicator color={color.gold} />
            <Text style={styles.hint}>{game ? "Karşındaki düşünüyor" : "Hikâye açılıyor"}</Text>
            {longWait && settings.proxy && <Button label="Beklemeden devam et" kind="quiet" onPress={skipModel} />}
          </View>
        ) : !game || !turn ? (
          <Button label="Yeniden dene" onPress={() => void open(startOver)} />
        ) : !allShown ? (
          <Pressable onPress={next} style={({ pressed }) => [styles.continue, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={styles.continueText}>Devam ▸</Text>
          </Pressable>
        ) : game.canContinue ? (
          <>
            {wordToAsk && <Recall key={wordToAsk.key} word={wordToAsk} onDone={(yes) => { setRecalledAfter(turn.cardId); recall(wordToAsk.key, yes); }} />}
            <Button label="Sonraki sahne" onPress={act(() => { setPassedOver(wordToAsk?.key ?? null); return game.continueStory(); })} />
          </>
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
        ) : card?.interaction === "day_plan" ? (
          <View style={styles.gap}>
            <Text style={styles.hint}>{card.promptTr}</Text>
            <Places places={game.places} onGo={(id) => act(() => game.goTo(id))()} />
          </View>
        ) : (
          <Answer
            key={turn.id} game={game} hints={hints} draft={draft} size={settings.textSize} compact={keyboard}
            onDraft={(value) => setPlace({ draft: value })} onSay={(value) => settled(() => void say(value))()}
          />
        )}
        {!knowsWords && !busy && game?.turns.length === 1 && (
          <Text style={styles.note}>Bir kelimeye dokun, anlamını gör.</Text>
        )}
        {allShown && !busy && settings.proxy && turn?.source === "authored" && !turn.tappedLineId && (
          <Text style={styles.note}>Bu cevap hazır metinle geldi.</Text>
        )}
      </View>
      {game && panel === "past" && (
        <Past {...text} game={game} word={word} onCloseWord={() => setWord(null)} onClose={() => { setWord(null); setPanel(null); }} />
      )}
      {panel === "notebook" && <Notebook book={book} onClose={() => setPanel(null)} />}
    </KeyboardAvoidingView>
  );
}

function HeaderLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.link} accessibilityRole="button" onPress={onPress}>
      <Text style={styles.linkLabel}>{label}</Text>
    </Pressable>
  );
}

/** True when the work has been running for a while. */
function useLongWait(busy: boolean): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    setLong(false);
    if (!busy) return;
    const timer = setTimeout(() => setLong(true), LONG_WAIT_MS);
    return () => clearTimeout(timer);
  }, [busy]);
  return long;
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night, overflow: "hidden" },
  bar: { backgroundColor: "rgba(12,14,20,0.55)" },
  stage: { flex: 1, minHeight: 72 },
  purse: { color: color.gold, fontWeight: "700" },
  link: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 8 },
  linkLabel: { color: color.text, fontSize: 14, fontWeight: "600" },
  panel: {
    backgroundColor: "rgba(17,20,28,0.9)", borderTopWidth: 1, borderTopColor: "rgba(232,182,90,0.35)",
    paddingHorizontal: 20, paddingTop: 14, gap: 12, flexShrink: 1,
  },
  past: { gap: 18, opacity: 0.6 },
  beats: { gap: 12, paddingTop: 14 },
  sent: { alignSelf: "flex-end", maxWidth: "88%", color: color.text, backgroundColor: color.raised, borderRadius: 14, padding: 12, opacity: 0.75 },
  more: {
    position: "absolute", right: 0, bottom: 4, borderRadius: 14, backgroundColor: color.raised, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: color.line,
  },
  moreText: { color: color.gold, fontSize: 13 },
  wait: { minHeight: TOUCH, flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "center" },
  continue: { minHeight: TOUCH + 8, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: color.line },
  pressed: { backgroundColor: color.raised },
  continueText: { color: color.gold, fontSize: 16, fontWeight: "600" },
  hint: { color: color.muted, fontSize: 15 },
  note: { color: color.muted, fontSize: 13, textAlign: "center" },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  gap: { gap: 10 },
});
