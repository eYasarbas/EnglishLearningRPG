import { aNewLife as world } from "@rpg/content";
import type { SavedCampaign } from "@rpg/engine";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Backdrop } from "./Backdrop";
import { gameStore } from "./platform/storage";
import { color } from "./theme";
import { Button } from "./ui";

export function HomeScreen({ onPlay, onSettings }: { onPlay: (startOver: boolean) => void; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  /** undefined while loading, null when there is no save. */
  const [saved, setSaved] = useState<SavedCampaign | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    gameStore().then((s) => s.latest()).then(setSaved, () => setFailed(true));
  }, []);

  const lastCard = world.cards.find((c) => c.id === saved?.turns.at(-1)?.cardId);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 20, gap: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}>
      <Text style={styles.heading}>Hikâyeler</Text>
      <View style={styles.card}>
        <View style={styles.cover}><Backdrop locationId="village_road" mood="suspicious" /></View>
        <View style={styles.body}>
          <Text style={styles.title}>{world.title}</Text>
          <Text style={styles.text}>
            {lastCard ? `Kaldığın yer: ${lastCard.title}` : "Normandiya, 1451. Çamurun içinde uyanıyorsun. Cebinde on gümüş var."}
          </Text>
          {failed && <Text style={styles.error}>Kayıt açılamadı. Uygulamayı kapatıp yeniden aç.</Text>}
          {saved === null && <Button label="Başla" onPress={() => onPlay(false)} />}
          {saved && !confirming && (
            <>
              <Button label="Devam et" onPress={() => onPlay(false)} />
              <Button label="Baştan başla" kind="quiet" onPress={() => setConfirming(true)} />
            </>
          )}
          {saved && confirming && (
            <>
              <Text style={styles.text}>Baştan başlarsan şimdiki hikâyene geri dönemezsin.</Text>
              <Button label="Baştan başla" onPress={() => onPlay(true)} />
              <Button label="Vazgeç" kind="quiet" onPress={() => setConfirming(false)} />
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
