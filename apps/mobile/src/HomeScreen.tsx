import { pickNextCard } from "@rpg/engine";
import type { SavedCampaign, World } from "@rpg/engine";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Cover } from "./art/Stage";
import { readEndings } from "./endings";
import { gameStore } from "./platform/storage";
import { color } from "./theme";
import { Button } from "./ui";

export function HomeScreen({ world, onPlay, onSettings }: {
  world: World;
  onPlay: (startOver: boolean) => void;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  /** undefined while loading, null when there is no save. */
  const [saved, setSaved] = useState<SavedCampaign | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    gameStore().then((s) => s.latest(world.id)).then(setSaved, () => setFailed(true));
  }, [world]);

  const [found] = useState(() => readEndings(world.id).length);
  // The cover shows where the player left the story, with whoever spoke last there.
  const lastTurn = saved?.turns.findLast((t) => t.beats !== null);
  const speaker = saved?.turns.filter((t) => t.cardId === lastTurn?.cardId).flatMap((t) => t.beats ?? []).findLast((b) => b.kind === "line");
  const finished = saved && !saved.state.scene && !pickNextCard(saved.state, world.cards);
  // An answer may have led somewhere the player has not read about yet.
  const from = saved && !finished ? (saved.turns.at(-1)?.beats === null ? saved.turns.at(-1)! : lastTurn?.playerText ? lastTurn : undefined)?.from : undefined;
  const moved = !from && lastTurn?.playerText && lastTurn.from && lastTurn.from.locationId !== saved?.state.locationId;
  const cover = saved ? { locationId: from?.locationId ?? saved.state.locationId, characterId: moved ? null : speaker?.characterId ?? null, mood: speaker?.expression ?? "neutral" } : world.cover;
  const lastCard = world.cards.find((c) => c.id === saved?.turns.at(-1)?.cardId);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 20, gap: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}>
      <Text style={styles.heading}>Hikâyeler</Text>
      <View style={styles.card}>
        <View style={styles.cover}>{saved !== undefined && <Cover {...cover} />}</View>
        <View style={styles.body}>
          <Text style={styles.title}>{world.title}</Text>
          <Text style={styles.text}>
            {finished ? `${world.ending.titleTr}. Bulduğun sonlar: ${found} / ${world.ending.variants.length}` : lastCard ? `Kaldığın yer: ${lastCard.title}` : world.introTr}
          </Text>
          {failed && <Text style={styles.error}>Kayıt açılamadı. Uygulamayı kapatıp yeniden aç.</Text>}
          {saved === null && <Button label="Başla" onPress={() => onPlay(false)} />}
          {finished && (
            <>
              <Button label="Başka türlü oyna" onPress={() => onPlay(true)} />
              <Button label="Son sahneye bak" kind="quiet" onPress={() => onPlay(false)} />
            </>
          )}
          {saved && !finished && !confirming && (
            <>
              <Button label="Devam et" onPress={() => onPlay(false)} />
              <Button label="Baştan başla" kind="quiet" onPress={() => setConfirming(true)} />
            </>
          )}
          {saved && !finished && confirming && (
            <>
              <Text style={styles.text}>Baştan başlarsan şimdiki hikâyene geri dönemezsin.</Text>
              {/* Stands where "Baştan başla" was, so a double tap cancels instead of deleting the save. */}
              <Button label="Vazgeç" onPress={() => setConfirming(false)} />
              <Button label="Baştan başla" kind="quiet" onPress={() => onPlay(true)} />
            </>
          )}
        </View>
      </View>
      <Button label="Ayarlar" kind="quiet" onPress={onSettings} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  heading: { color: color.text, fontSize: 28, fontWeight: "800" },
  card: { backgroundColor: color.panel, borderRadius: 18, overflow: "hidden" },
  cover: { height: 260 },
  body: { padding: 18, gap: 12 },
  title: { color: color.text, fontSize: 22, fontWeight: "700" },
  text: { color: color.muted, fontSize: 16, lineHeight: 23 },
  error: { color: color.danger, fontSize: 15 },
});
