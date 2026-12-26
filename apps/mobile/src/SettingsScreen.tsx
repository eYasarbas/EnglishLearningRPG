import { CefrLevel } from "@rpg/contracts";
import type { UsageResponse } from "@rpg/contracts";
import { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { ScrollViewInstance, TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cleanAddress, explain, pair, ProxyFailure, usage } from "./proxy";
import { TEXT_SIZE_NAMES, TEXT_SIZES } from "./settings";
import type { Settings } from "./settings";
import { color, TOUCH } from "./theme";
import { Button, Choices, Header } from "./ui";

const usd = (value: number) => `$${value.toFixed(2)}`;

export function SettingsScreen({ settings, unsaved, onChange, onBack }: {
  settings: Settings;
  /** The last change could not be written to the phone. */
  unsaved: boolean;
  onChange: (change: Partial<Settings>) => void;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  /** Few players need this part, so it stays closed until it is asked for. */
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState(settings.proxy?.url ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [spent, setSpent] = useState<UsageResponse | null>(null);

  const scroll = useRef<ScrollViewInstance>(null);
  const codeInput = useRef<TextInputInstance>(null);
  useEffect(() => {
    // The connect button is the last thing on the page, and the keyboard would cover it.
    const shown = Keyboard.addListener("keyboardDidShow", () => scroll.current?.scrollToEnd({ animated: true }));
    return () => shown.remove();
  }, []);

  const { proxy } = settings;
  useEffect(() => {
    setSpent(null);
    setMessage(null);
    if (proxy) usage(proxy).then(setSpent, (e: unknown) => setMessage(
      e instanceof ProxyFailure && e.code === "offline" ? "Sunucuya şu an ulaşılamıyor." : explain(e)));
  }, [proxy]);

  const connect = async () => {
    if (busy || !address.trim() || !code.trim()) return;
    const url = cleanAddress(address);
    if (!url) return setMessage("Adres https:// ile başlamalı.");
    setBusy(true);
    setMessage(null);
    try {
      onChange({ proxy: { url, token: await pair(url, code.trim()) } });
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
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {unsaved && <Text style={styles.error} accessibilityLiveRegion="polite">Ayar telefona kaydedilemedi. Uygulama kapanınca eski hâline döner.</Text>}
        <View style={styles.group}>
          <Text style={styles.heading}>Yazı boyutu</Text>
          <Choices options={TEXT_SIZES} value={settings.textSize as (typeof TEXT_SIZES)[number]} label={(s) => TEXT_SIZE_NAMES[s]}
            onChange={(textSize) => onChange({ textSize })} />
          <Text style={{ color: color.text, fontSize: settings.textSize }}>You look lost, stranger.</Text>
        </View>

        <View style={styles.group}>
          <Pressable style={styles.fold} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
            <Text style={styles.heading}>Gelişmiş: yapay zekâ sunucusu</Text>
            <Text style={styles.heading}>{open ? "▴" : "▾"}</Text>
          </Pressable>
          {!open ? <Text style={styles.text}>{proxy ? "Bağlı" : "Bağlı değil. Hikâye hazır metinlerle oynanır."}</Text> : proxy ? (
            <>
              <Text style={styles.text}>Bağlı: {proxy.url}</Text>
              {message && <Text style={styles.error} accessibilityLiveRegion="polite">{message}</Text>}
              {spent && (
                <Text style={styles.text}>
                  Bugün {usd(spent.todayUsd)} / {usd(spent.dailyLimitUsd)}, bu ay {usd(spent.monthUsd)} / {usd(spent.monthlyLimitUsd)}
                </Text>
              )}
              <Text style={styles.label}>Metinlerin düzeyi</Text>
              <Choices options={CefrLevel.options} value={settings.level} label={(l) => l}
                onChange={(level) => onChange({ level })} />
              <Button label="Bağlantıyı kaldır" kind="quiet" onPress={() => onChange({ proxy: null })} />
            </>
          ) : (
            <>
              <Text style={styles.text}>Bağlı değilken hikâye A2 düzeyinde hazır metinlerle oynanır. Cevaplarını telefon basit kurallarla okur ve yalnızca sık yapılan birkaç hatayı düzeltir.</Text>
              <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="https://…workers.dev"
                placeholderTextColor={color.muted} accessibilityLabel="Sunucu adresi" autoCapitalize="none" autoCorrect={false} keyboardType="url"
                returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => codeInput.current?.focus()} />
              <TextInput ref={codeInput} style={styles.input} value={code} onChangeText={setCode} placeholder="Eşleştirme kodu"
                placeholderTextColor={color.muted} accessibilityLabel="Eşleştirme kodu" autoCapitalize="none" autoCorrect={false} secureTextEntry
                returnKeyType="go" onSubmitEditing={() => void connect()} />
              {message && <Text style={styles.error} accessibilityLiveRegion="polite">{message}</Text>}
              <Button label={busy ? "Bağlanıyor" : "Bağlan"} disabled={busy || !address.trim() || !code.trim()} onPress={() => void connect()} />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.night },
  content: { padding: 20, gap: 32 },
  group: { gap: 12 },
  fold: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { color: color.text, fontSize: 16 },
  heading: { color: color.text, fontSize: 18, fontWeight: "700" },
  text: { color: color.muted, fontSize: 15, lineHeight: 22 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  input: {
    minHeight: TOUCH, borderRadius: 12, borderWidth: 1, borderColor: color.line, color: color.text,
    fontSize: 16, paddingHorizontal: 14,
  },
});
