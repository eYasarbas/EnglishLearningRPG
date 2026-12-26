import type { Beat } from "@rpg/contracts";
import { aNewLife as world } from "@rpg/content";
import type { GameSession, Turn } from "@rpg/engine";
import { useRef, useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import type { ScrollViewInstance, TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Backdrop } from "./Backdrop";
import type { Settings } from "./settings";
import { color, TOUCH } from "./theme";
import { Button, Header } from "./ui";
import { useGame } from "./useGame";

const SLOTS = { morning: "sabah", noon: "öğle", evening: "akşam" };

export function StoryScreen({ settings, startOver, onBack }: {
  settings: Settings;
  startOver: boolean;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { game, busy, error, run, open } = useGame(settings, startOver);
  const [draft, setDraft] = useState("");
  /** How many beats of which turn the player has already seen. */
  const [seen, setSeen] = useState({ turnId: "", count: 1 });
  const scroll = useRef<ScrollViewInstance>(null);

  const turn = game?.turns.at(-1);
  const beats = turn?.beats ?? [];
  const shown = turn?.id === seen.turnId ? seen.count : 1;
  const allShown = shown >= beats.length;
  // Stays in the picture until someone else speaks or the scene changes.
  const speaker = [
    ...(game?.turns.slice(0, -1).filter((t) => t.cardId === turn?.cardId).flatMap((t) => t.beats ?? []) ?? []),
    ...beats.slice(0, shown),
  ].findLast((b) => b.kind === "line");
  const next = () => turn && setSeen({ turnId: turn.id, count: Math.min(shown + 1, beats.length) });
  const say = async (text: string) => {
    if (game && (await run(() => game.say(text)))) setDraft("");
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.stage, { paddingTop: insets.top }]}>
        {game && <Backdrop locationId={game.state.locationId} mood={speaker?.expression ?? (speaker ? "neutral" : null)} />}
        <View style={styles.bar}>
          <Header
            title={world.cards.find((c) => c.id === turn?.cardId)?.title ?? world.title} onBack={onBack}
            subtitle={game ? `${game.state.day}. gün, ${SLOTS[game.state.slot]}` : undefined}
            detail={game && <Text style={[styles.coins, styles.purse]}>{game.state.money} gümüş</Text>}
          />
        </View>
      </View>

      <View style={[styles.panel, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={styles.story} onPress={next} disabled={allShown || busy}
          accessibilityRole={allShown ? undefined : "button"}
          accessibilityHint={allShown ? undefined : "Hikâyeyi ilerletir"}
        >
          <ScrollView
            ref={scroll} contentContainerStyle={styles.beats} keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
            onLayout={() => scroll.current?.scrollToEnd({ animated: false })}
          >
            {turn?.playerText && <PlayerLine turn={turn} size={settings.textSize} />}
            {beats.slice(0, shown).map((beat, i) => (
              <BeatText key={`${turn!.id}-${i}`} beat={beat} size={settings.textSize} past={i < shown - 1} />
            ))}
          </ScrollView>
        </Pressable>

        {error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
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
          <Button label="Devam" onPress={() => void run(() => game.continueStory())} />
        ) : game.chapterOver ? (
          <TheEnd game={game} onBack={onBack} />
        ) : (
          <Interaction
            game={game} turn={turn} draft={draft} onDraft={setDraft}
            onSay={(text) => void say(text)} onTap={(id) => void run(() => game.tapLine(id))}
          />
        )}
        {allShown && !busy && settings.proxy && turn?.source === "authored" && (
          <Text style={styles.note}>Model cevap vermedi, hazır metin gösterildi.</Text>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function PlayerLine({ turn, size }: { turn: Turn; size: number }) {
  const corrected = turn.language?.corrected;
  return (
    <View style={styles.player}>
      <Text style={[styles.playerText, { fontSize: size - 1 }]}>{turn.playerText}</Text>
      {corrected && (
        <Text style={styles.correction}>
          Doğrusu: <Text style={styles.corrected}>{corrected}</Text>
          {turn.language?.issues[0] ? `\n${turn.language.issues[0].noteTr}` : ""}
        </Text>
      )}
    </View>
  );
}

function BeatText({ beat, size, past }: { beat: Beat; size: number; past: boolean }) {
  const text = { fontSize: size, lineHeight: Math.round(size * 1.45) };
  const name = world.characters.find((c) => c.id === beat.characterId)?.name;
  return (
    <View style={past && styles.past}>
      {beat.kind === "line" && <Text style={styles.name}>{name}</Text>}
      <Text style={[styles.line, text, beat.kind !== "line" && styles.narration]}>{beat.text}</Text>
    </View>
  );
}

function Interaction({ game, turn, draft, onDraft, onSay, onTap }: {
  game: GameSession;
  turn: Turn;
  draft: string;
  onDraft: (text: string) => void;
  onSay: (text: string) => void;
  onTap: (lineId: string) => void;
}) {
  const input = useRef<TextInputInstance>(null);
  const card = game.card;
  if (!card) return null;

  if (card.interaction === "document") {
    const start = game.turns.findLastIndex((t) => t.cardId === card.id && !t.tappedLineId);
    const tried = game.turns.slice(start).map((t) => t.tappedLineId);
    return (
      <View style={styles.gap}>
        <Text style={styles.hint}>{card.promptTr}</Text>
        <View style={styles.paper}>
          <Text style={styles.paperTitle}>{card.document.title}</Text>
          {card.document.lines.map((line) => (
            <Pressable
              key={line.id} disabled={tried.includes(line.id)} onPress={() => onTap(line.id)}
              accessibilityRole="button" style={({ pressed }) => [styles.paperLine, pressed && styles.pressed]}
            >
              <Text style={[styles.paperText, tried.includes(line.id) && styles.tried]}>{line.text}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  const text = draft.trim();
  return (
    <View style={styles.gap}>
      {card.interaction === "negotiation" && (
        <Text style={styles.offer}>
          Masadaki teklif: <Text style={styles.coins}>{game.state.scene?.vars.offer ?? card.rules.opening} gümüş</Text>
        </Text>
      )}
      {turn.hintStarters.length > 0 && !text && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.starters}>
          {turn.hintStarters.map((starter) => (
            <Pressable
              key={starter} style={styles.starter} accessibilityRole="button"
              onPress={() => {
                onDraft(starter.split("...")[0]!.trimEnd() + (starter.includes("...") ? " " : ""));
                input.current?.focus();
              }}
            >
              <Text style={styles.starterText}>{starter}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={styles.inputRow}>
        <TextInput
          ref={input} value={draft} onChangeText={onDraft} multiline maxLength={300} style={styles.input}
          placeholder="İngilizce cevap ver" placeholderTextColor={color.muted} accessibilityLabel="Cevabın"
          autoCorrect={false} spellCheck={false}
        />
        <Button label="Söyle" disabled={!text} onPress={() => onSay(text)} />
      </View>
    </View>
  );
}

/** Shows what the player's own choices left behind. */
function TheEnd({ game, onBack }: { game: GameSession; onBack: () => void }) {
  const { flags, vars } = game.state;
  const traces = [
    flags.hired ? `Tüccarla ${vars.agreed_pay} gümüşe anlaştın.` : "Tüccarın işini almadın.",
    flags.suspects_merchant ? "Listedeki fazla çuvalı fark ettin." : "Listedeki tuhaflığı kaçırdın.",
  ];
  return (
    <View style={styles.gap}>
      <Text style={styles.endTitle}>Şimdilik burada bitiyor</Text>
      {traces.map((t) => <Text key={t} style={styles.hint}>{t}</Text>)}
      <Button label="Hikâyelere dön" onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  stage: { flex: 1, minHeight: 96, overflow: "hidden" },
  bar: { backgroundColor: "rgba(20,23,31,0.72)" },
  coins: { color: color.gold, fontWeight: "700" },
  purse: { fontSize: 15, paddingRight: 12 },
  panel: {
    backgroundColor: color.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 20, paddingTop: 16, gap: 12, maxHeight: "68%", flexShrink: 1,
  },
  story: { flexShrink: 1, minHeight: 110 },
  beats: { gap: 12 },
  past: { opacity: 0.62 },
  name: { color: color.gold, fontSize: 14, fontWeight: "700", marginBottom: 2 },
  line: { color: color.text },
  narration: { fontStyle: "italic", color: "#D5D3CC" },
  player: { alignSelf: "flex-end", maxWidth: "88%", backgroundColor: color.raised, borderRadius: 14, padding: 12, gap: 6 },
  playerText: { color: color.text },
  correction: { color: color.muted, fontSize: 14, lineHeight: 20 },
  corrected: { color: color.gold },
  wait: { minHeight: TOUCH, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" },
  hint: { color: color.muted, fontSize: 15 },
  note: { color: color.muted, fontSize: 13, textAlign: "center" },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  gap: { gap: 10 },
  offer: { color: color.text, fontSize: 15 },
  starters: { gap: 8 },
  starter: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, backgroundColor: color.raised },
  starterText: { color: color.text, fontSize: 15 },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  input: {
    flex: 1, minHeight: TOUCH, maxHeight: 120, borderRadius: 12, borderWidth: 1, borderColor: color.line,
    color: color.text, fontSize: 17, paddingHorizontal: 14, paddingVertical: 12,
  },
  paper: { backgroundColor: color.paper, borderRadius: 6, paddingVertical: 8 },
  paperTitle: { color: color.inkMuted, fontWeight: "700", fontSize: 14, paddingHorizontal: 16, paddingVertical: 4 },
  paperLine: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  pressed: { backgroundColor: "#D8C9A4" },
  paperText: { color: color.ink, fontSize: 16, lineHeight: 22, fontFamily: "serif" },
  tried: { textDecorationLine: "line-through", color: color.inkMuted },
  endTitle: { color: color.text, fontSize: 20, fontWeight: "700" },
});
