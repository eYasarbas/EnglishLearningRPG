import { CefrLevel } from "@rpg/contracts";
import type { UsageResponse } from "@rpg/contracts";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cleanAddress, explain, pair, ProxyFailure, usage } from "./proxy";
import { TEXT_SIZES } from "./settings";
import type { Settings } from "./settings";
import { color, TOUCH } from "./theme";
import { Button, Choices, Header } from "./ui";

const usd = (value: number) => `$${value.toFixed(2)}`;

export function SettingsScreen({ settings, onChange, onBack }: {
  settings: Settings;
  onChange: (settings: Settings) => void;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [address, setAddress] = useState(settings.proxy?.url ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [spent, setSpent] = useState<UsageResponse | null>(null);

  const { proxy } = settings;
  useEffect(() => {
    setSpent(null);
    if (proxy) usage(proxy).then(setSpent, (e: unknown) => setMessage(
      e instanceof ProxyFailure && e.code === "offline" ? "Sunucuya şu an ulaşılamıyor." : explain(e)));
  }, [proxy]);

  const connect = async () => {
    const url = cleanAddress(address);
    if (!url) return setMessage("Adres https:// ile başlamalı.");
    setBusy(true);
    setMessage(null);
    try {
      onChange({ ...settings, proxy: { url, token: await pair(url, code.trim()) } });
      setCode("");
    } catch (e) {
      const known = e instanceof ProxyFailure ? e.code : null;
      setMessage(known === "unauthorized" ? "Eşleştirme kodu yanlış."
        : known === "offline" ? "Sunucuya ulaşılamadı. Adresi ve interneti kontrol et." : explain(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top }]}>
      <Header title="Ayarlar" onBack={onBack} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.group}>
          <Text style={styles.heading}>İngilizce seviyen</Text>
          <Choices options={CefrLevel.options} value={settings.level} label={(l) => l}
            onChange={(level) => onChange({ ...settings, level })} />
          <Text style={styles.text}>Modelin yazdığı metnin zorluğunu belirler. Hazır metinler A2 düzeyinde.</Text>
        </View>

        <View style={styles.group}>
          <Text style={styles.heading}>Yazı boyutu</Text>
          <Choices options={TEXT_SIZES} value={settings.textSize as (typeof TEXT_SIZES)[number]} label={String}
            onChange={(textSize) => onChange({ ...settings, textSize })} />
          <Text style={{ color: color.text, fontSize: settings.textSize }}>You look lost, stranger.</Text>
        </View>

        <View style={styles.group}>
          <Text style={styles.heading}>Yapay zekâ sunucusu</Text>
          {proxy ? (
            <>
              <Text style={styles.text}>Bağlı: {proxy.url}</Text>
              {spent && (
                <Text style={styles.text}>
                  Bugün {usd(spent.todayUsd)} / {usd(spent.dailyLimitUsd)}, bu ay {usd(spent.monthUsd)} / {usd(spent.monthlyLimitUsd)}
                </Text>
              )}
              <Button label="Bağlantıyı kaldır" kind="quiet" onPress={() => onChange({ ...settings, proxy: null })} />
            </>
          ) : (
            <>
              <Text style={styles.text}>Bağlı değilken hikâye hazır metinlerle oynanır, cevapların telefonda basit kurallarla okunur.</Text>
              <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="https://…workers.dev"
                placeholderTextColor={color.muted} accessibilityLabel="Sunucu adresi" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
              <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder="Eşleştirme kodu"
                placeholderTextColor={color.muted} accessibilityLabel="Eşleştirme kodu" autoCapitalize="none" autoCorrect={false} secureTextEntry />
              <Button label={busy ? "Bağlanıyor" : "Bağlan"} disabled={busy || !address.trim() || !code.trim()} onPress={() => void connect()} />
            </>
          )}
          {message && <Text style={styles.error} accessibilityLiveRegion="polite">{message}</Text>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  content: { padding: 20, gap: 32 },
  group: { gap: 12 },
  heading: { color: color.text, fontSize: 18, fontWeight: "700" },
  text: { color: color.muted, fontSize: 15, lineHeight: 22 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  input: {
    minHeight: TOUCH, borderRadius: 12, borderWidth: 1, borderColor: color.line, color: color.text,
    fontSize: 16, paddingHorizontal: 14,
  },
});
