import { lookUp } from "@rpg/engine";
import type { World } from "@rpg/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from "react-native";
import type { ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SceneTitle, Stage, useStill } from "./art/Stage";
import { Icon } from "./icons";
import { Answer, Paper, Places } from "./Interaction";
import { EndTitle, Notebook, Past, PastTurn, Recall, startsScene, TheEnd, WordBox } from "./Panels";
import type { OpenWord } from "./Panels";
import type { Settings } from "./settings";
import { BeatText, Changes, PlayerLine } from "./StoryText";
import type { OnWord } from "./StoryText";
import { color, TOUCH } from "./theme";
import { readNote, writeNote } from "./platform/storage";
import { Button, Header, SETTLE_MS, useTextSize } from "./ui";
import { useGame } from "./useGame";
import { usePlace } from "./usePlace";
import { useSeen } from "./useSeen";
import { useWordbook } from "./useWordbook";

const SLOTS = { morning: "sabah", noon: "öğle", evening: "akşam" };
const LONG_WAIT_MS = 15_000;
/** Set once the player has found out that words can be tapped. */
const KNOWS_WORDS = "words.v1";
/** A scene as tense as this one is not followed by a question about a word. */
const TENSE = 4;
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
  const still = useStill();
  const { game, busy, error, run, open, skipModel } = useGame(world, settings, startOver);
  const { book, log, looked, lookUp: noteWord, recall, forget, restore, toRecall } = useWordbook(game?.campaignId ?? "", game?.state.history.length ?? 0);
  /** The answer on its way. */
  const [sent, setSent] = useState<string | null>(null);
  /** The last answer could not be read by the model. */
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [word, setWord] = useState<OpenWord | null>(null);
  const [panel, setPanel] = useState<"past" | "notebook" | null>(null);
  /** Decided once, so the note does not disappear under the finger. */
  const [knewWords] = useState(() => readNote(KNOWS_WORDS) !== null);
  const keyboard = useKeyboard();
  const longWait = useLongWait(busy);
  const scroll = useRef<ScrollViewInstance>(null);
  const lastReveal = useRef(0);

  // A result is saved before its text is there. Until then the screen stays at what was already told.
  const turn = game?.turns.findLast((t) => t.beats !== null);
  const untold = game?.turns.at(-1)?.beats === null ? game.turns.at(-1) : undefined;
  const beats = turn?.beats ?? [];
  const over = Boolean(game?.chapterOver && !busy);
  const seen = useSeen(world.id, turn);
  const [{ shown, draft, replaced }, setPlace] = usePlace(turn?.id ?? null, seen.before ? beats.length : 1);
  // After the last line comes the last picture alone, and then the summary.
  const curtain = over && shown === beats.length + 1;
  const allShown = shown >= beats.length + (over ? 2 : 0);
  useEffect(() => { if (allShown) seen.note(); }, [allShown, seen]);
  const newest = Math.min(shown, beats.length) - 1;
  const card = game?.card ?? null;
  const told = world.cards.find((c) => c.id === turn?.cardId);
  const isPaper = told?.interaction === "document";
  const reading = card?.interaction === "document" && allShown && !busy;

  // The picture and the purse follow the text and never run ahead of it.
  const before = untold ? untold.from : turn?.playerText ? turn.from : undefined;
  const arrives = over ? 1 : beats.length - 1;
  const room = (id: string | undefined) => world.locations.find((l) => l.id === id)?.sameAs ?? id;
  const moved = before && room(before.locationId) !== room(game?.state.locationId);
  const locationId = before && (untold || shown <= arrives) ? before.locationId : game?.state.locationId;
  const money = before && (untold || shown < beats.length) ? before.money : game?.state.money;
  const { day, slot } = { ...game?.state, ...(untold && before?.day ? before : {}) };
  // Everything said in this scene so far.
  const spoken = [
    // Over a paper he is only there while he speaks.
    ...(game?.turns.filter((t) => t !== turn && t.cardId === turn?.cardId && !isPaper).flatMap((t) => t.beats ?? []) ?? []),
    ...beats.slice(0, shown),
  ];
  const saidThere = moved && shown > arrives ? Math.min(shown, beats.length) - arrives : spoken.length;
  // Stays in the picture until someone else speaks, the scene changes or the player goes somewhere else.
  const speaker = reading ? undefined : spoken.slice(spoken.length - saidThere).findLast((b) => b.kind === "line");
  const toldTurns = game?.turns.filter((t) => t.beats !== null) ?? [];
  const past = toldTurns.slice(-NEAR_PAST - 1, -1);
  // A sentence that stopped in the middle comes back as the first hint.
  const { unfinished } = (told && "misheard" in told && told.misheard) || world.misheard;
  const hints = [...new Set([
    ...(turn?.playerText && turn.outcome === unfinished.outcome ? [`${turn.playerText.replace(/\s*(\.\.\.|…)\s*$/, "")}...`] : []),
    ...(turn?.hintStarters ?? []),
  ])];
  const wordToAsk = game?.canContinue && allShown && told && told.tension < TENSE ? toRecall((sentence) => toldTurns.some((t) => t.cardId === told.id && t.beats!.some((b) => b.text === sentence))) : null;
  /** On a short screen, or beside large letters, the person stands higher and the hints stand in one row. */
  const low = height < 700 || settings.textSize > 18;

  const hintText = [styles.hint, { fontSize: Math.min(settings.textSize - 3, 19) }];
  const noteText = [styles.note, { fontSize: Math.min(settings.textSize - 5, 17) }];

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
    setWord({ word: piece.text, meaning: piece.meaning, looked: noteWord(piece, sentence) });
    writeNote(KNOWS_WORDS, "1");
  }, [noteWord]);
  /** Where the story said it last, for the notebook. */
  const sentenceWith = (key: string) => {
    const word = new RegExp(`\\b${key.replace(/[^a-z' ]/gi, "")}\\b`, "i");
    return toldTurns.flatMap((t) => t.beats ?? []).findLast((b) => word.test(b.text))?.text;
  };
  const say = async (text: string, mode: "normal" | "offline" = "normal") => {
    if (!game || busy || !text) return;
    setWord(null);
    // A question about a word is answered on the spot and is no turn.
    const asked = game.wordAsked(text);
    const known = asked && [asked, `${asked}s`, asked.replace(/s$/, "")].map((w) => lookUp(world, w)).find((w) => w !== null);
    if (known) {
      setPlace({ draft: "" });
      showWord({ text: known.key, ...known }, sentenceWith(known.key) ?? "");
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
  const atPaper = reading || (over && allShown);
  /** What was wrong stays in view. A long answer is then read from its first line. */
  const corrected = shown === 1 && Boolean(turn?.language?.corrected || turn?.language?.issues.length || turn?.saying);
  const space = Math.round(height * (atPaper ? 0.56 : keyboard ? 0.2 : corrected ? 0.4 : allShown ? 0.25 : 0.33));
  const showNewText = (moves: boolean) => {
    const animated = moves && still === false;
    if (corrected && parts.now > space) scroll.current?.scrollTo({ y: parts.past, animated });
    else if (atPaper) scroll.current?.scrollTo({ y: parts.past + lastBeat.current, animated });
    else scroll.current?.scrollToEnd({ animated });
  };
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
      {game && <Stage locationId={locationId!} characterId={speaker?.characterId ?? null} mood={speaker?.expression ?? "neutral"} low={low} />}
      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <Header
          title={told?.title ?? world.title} onBack={onBack}
          subtitle={game && (
            <>{day}. gün, {SLOTS[slot ?? game.state.slot]}{"   "}<Text style={styles.purse}>{money} gümüş</Text></>
          )}
          detail={game && (
            <>
              <HeaderLink icon="book" label="Defter" onPress={() => { setWord(null); setPanel("notebook"); }} />
              <HeaderLink icon="past" label="Geçmiş" onPress={() => { setWord(null); setPanel("past"); }} />
            </>
          )}
        />
      </View>
      {curtain ? <EndTitle world={world} game={game!} onNext={next} /> : <>
      <Pressable style={styles.stage} onPress={word ? () => setWord(null) : next} accessible={false}>
        {turn && !turn.playerText && !turn.tappedLineId && (shown <= 1 || seen.before) && <SceneTitle key={turn.id} title={told?.title ?? ""} />}
        {/* Lies over the picture, so the text being read never jumps. */}
        {word && !panel && <WordBox word={word} onClose={() => setWord(null)} />}
      </Pressable>

      <View style={[styles.panel, { paddingBottom: 12 + (keyboard ? 0 : insets.bottom) }]}>
        <View style={styles.shrink}>
          <ScrollView
            ref={scroll} style={[styles.shrink, { height: Math.min(Math.max(parts.now, 96), space) }]} keyboardShouldPersistTaps="handled" persistentScrollbar
            onContentSizeChange={(_, content) => measure({ content })}
            onLayout={(e) => { measure({ height: e.nativeEvent.layout.height }); showNewText(false); }}
            onScroll={(e) => measure({ top: e.nativeEvent.contentOffset.y })} scrollEventThrottle={100}
          >
            <View style={styles.past} onLayout={(e) => measured({ past: e.nativeEvent.layout.height })}>
              {past.map((t, i) => <PastTurn key={t.id} {...text} turn={t} startsScene={startsScene(past, i)} />)}
            </View>
            <View style={styles.beats} onLayout={(e) => measured({ now: e.nativeEvent.layout.height })}>
              {turn?.playerText && <PlayerLine {...text} turn={turn} />}
              {beats.slice(0, shown).map((beat, i) => (
                <View key={`${turn!.id}-${i}`} accessibilityLiveRegion={i === newest || seen.before ? "polite" : "none"} onLayout={i === newest ? (e) => { lastBeat.current = e.nativeEvent.layout.y; } : undefined}>
                  <BeatText {...text} beat={beat} past={i < newest} />
                </View>
              ))}
              {allShown && !busy && turn && <Changes turn={turn} size={settings.textSize} />}
              {reading && card.interaction === "document" && (
                <Paper {...text} card={card} tried={tried} chosen={chosen} onChoose={setChosen} />
              )}
              {game && over && allShown && (
                <View onLayout={(e) => { lastBeat.current = e.nativeEvent.layout.y; showNewText(true); }}><TheEnd world={world} game={game} looked={Object.keys(log.lookedAt).length} /></View>
              )}
              {sent && <Text style={[styles.sent, { fontSize: settings.textSize - 1 }]}>{sent}</Text>}
            </View>
          </ScrollView>
          {moreBelow && (
            <Pressable style={styles.more} accessibilityRole="button" accessibilityLabel="Devamı aşağıda" hitSlop={12} onPress={() => scroll.current?.scrollToEnd({ animated: still === false })}>
              <Text style={styles.moreText}>▾</Text>
            </Pressable>
          )}
        </View>

        {error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
        {error && failed && !busy && draft.trim() && (
          <Button label="Bu cevabı hazır metinle oyna" kind="quiet" onPress={() => void say(draft.trim(), "offline")} />
        )}
        {busy ? (
          <View style={styles.wait}>
            <ActivityIndicator color={color.gold} />
            <Text style={hintText}>{game ? "Karşındaki düşünüyor" : "Hikâye açılıyor"}</Text>
            {longWait && settings.proxy && <Button label="Beklemeden devam et" kind="quiet" onPress={skipModel} />}
          </View>
        ) : !game || !turn ? (
          <Button label="Yeniden dene" onPress={() => void open(startOver)} />
        ) : !allShown ? (
          <Pressable onPress={next} style={({ pressed }) => [styles.continue, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={[styles.continueText, { fontSize: Math.min(settings.textSize - 2, 20) }]}>Devam ▸</Text>
          </Pressable>
        ) : game.canContinue ? (
          <>
            {wordToAsk && <Recall key={wordToAsk.key} word={wordToAsk} onDone={(yes) => recall(wordToAsk.key, yes)} />}
            <Button label="Sonraki sahne" onPress={act(() => { if (wordToAsk) recall(wordToAsk.key, null); return game.continueStory(); })} />
          </>
        ) : over ? (
          <View style={styles.gap}>
            <Button label="Başka türlü oyna" onPress={settled(onStartOver)} />
            <Button label="Hikâyelere dön" kind="quiet" onPress={settled(onBack)} />
          </View>
        ) : card?.interaction === "document" ? (
          <View style={styles.gap}>
            <Text style={hintText}>{card.promptTr}</Text>
            <Button label="Tuhaf olan bu" disabled={!chosen} onPress={act(async () => {
              await game.tapLine(chosen!);
              setChosen(null);
            })} />
          </View>
        ) : card?.interaction === "day_plan" ? (
          <View style={styles.gap}>
            <Text style={hintText}>{card.promptTr}</Text>
            <Places places={game.places} onGo={(id) => act(() => game.goTo(id))()} />
          </View>
        ) : (
          <Answer
            key={turn.id} game={game} hints={hints} draft={draft} replaced={replaced} compact={keyboard || low} first={!turn.playerText}
            onDraft={(value, taken) => setPlace({ draft: value, ...(taken !== undefined && { replaced: taken }) })} onSay={(value) => settled(() => void say(value))()}
          />
        )}
        {!knewWords && !busy && game?.turns.length === 1 && (
          <Text style={noteText}>Bir kelimeye dokun, anlamını gör.</Text>
        )}
        {allShown && !busy && settings.proxy && turn?.source === "authored" && !turn.tappedLineId && (
          <Text style={noteText}>Bu cevap hazır metinle geldi.</Text>
        )}
      </View>
      </>}
      {game && panel === "past" && (
        <Past {...text} game={game} word={word} onCloseWord={() => setWord(null)} onClose={() => { setWord(null); setPanel(null); }} />
      )}
      {panel === "notebook" && <Notebook book={book} turns={toldTurns} world={world} onForget={forget} onRestore={restore} onClose={() => setPanel(null)} />}
    </KeyboardAvoidingView>
  );
}

function HeaderLink({ icon, label, onPress }: { icon: "book" | "past"; label: string; onPress: () => void }) {
  const size = useTextSize();
  return (
    <Pressable style={styles.link} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <Icon name={icon} />
      <Text style={[styles.linkText, { fontSize: Math.min(size - 7, 13) }]}>{label}</Text>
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
  stage: { flex: 1, minHeight: 72, justifyContent: "flex-end", padding: 12 },
  purse: { color: color.gold, fontWeight: "700" },
  linkText: { color: color.muted },
  link: { width: 52, height: TOUCH, alignItems: "center", justifyContent: "center" },
  panel: {
    backgroundColor: "rgba(17,20,28,0.9)", borderTopWidth: 1, borderTopColor: "rgba(232,182,90,0.35)",
    paddingHorizontal: 20, paddingTop: 14, gap: 12, flexShrink: 1,
  },
  shrink: { flexShrink: 1 },
  past: { gap: 18, opacity: 0.8 },
  beats: { gap: 12, paddingTop: 14 },
  sent: { alignSelf: "flex-end", maxWidth: "88%", color: color.text, backgroundColor: color.raised, borderRadius: 14, padding: 12, opacity: 0.75 },
  more: {
    position: "absolute", right: -20, bottom: 0, width: 26, height: 44, borderTopLeftRadius: 13, borderBottomLeftRadius: 13, backgroundColor: color.raised,
    alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line,
  },
  moreText: { color: color.gold, fontSize: 18 },
  wait: { minHeight: TOUCH, flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "center" },
  continue: { minHeight: TOUCH + 8, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: color.line },
  pressed: { backgroundColor: color.raised },
  continueText: { color: color.gold, fontWeight: "600" },
  hint: { color: color.muted },
  note: { color: color.muted, textAlign: "center" },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  gap: { gap: 10 },
});
