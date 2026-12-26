import { createContext, useContext, useRef } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { color, TOUCH } from "./theme";

/** The letters of the story, as the player set them. Everything next to the story follows. */
export const TextSize = createContext(18);
export const useTextSize = () => useContext(TextSize);

export const SETTLE_MS = 350;
/** Drops a tap that was meant for what stood here a moment ago. "shown" names what stands here now. */
export function useSettled(shown: unknown): (work: () => void) => () => void {
  const last = useRef({ shown, at: Date.now() });
  if (last.current.shown !== shown) last.current = { shown, at: Date.now() };
  return (work) => () => { if (Date.now() - last.current.at >= SETTLE_MS) work(); };
}

export function Button({ label, onPress, kind = "primary", disabled = false, style }: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "quiet";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fontSize = Math.min(useTextSize() - 2, 20);
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        styles.button, kind === "primary" ? styles.primary : styles.quiet,
        (pressed || disabled) && styles.dim, style,
      ]}
    >
      <Text style={[styles.label, { fontSize }, kind === "primary" && { color: color.onGold }]}>{label}</Text>
    </Pressable>
  );
}

export function Choices<T extends string | number>({ options, value, onChange, label }: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label: (option: T) => string;
}) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup">
      {options.map((option) => (
        <Pressable
          key={option} accessibilityRole="radio" accessibilityState={{ checked: option === value }}
          onPress={() => onChange(option)} style={[styles.choice, option === value && styles.chosen]}
        >
          <Text style={[styles.label, option === value && { color: color.gold }]}>{label(option)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Header({ title, subtitle, detail, onBack }: {
  title: string;
  subtitle?: ReactNode;
  detail?: ReactNode;
  onBack: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={onBack} style={styles.back}>
        <Text style={styles.backMark}>‹</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, title.length > 20 && styles.longTitle]} numberOfLines={2}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {detail}
    </View>
  );
}

const styles = StyleSheet.create({
  longTitle: { fontSize: 15, lineHeight: 18 },
  button: {
    minHeight: TOUCH, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12,
    alignItems: "center", justifyContent: "center",
  },
  primary: { backgroundColor: color.gold },
  quiet: { backgroundColor: color.raised },
  dim: { opacity: 0.55 },
  label: { color: color.text, fontSize: 16, fontWeight: "600" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    minHeight: TOUCH, minWidth: TOUCH, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1,
    borderColor: color.line, alignItems: "center", justifyContent: "center",
  },
  chosen: { borderColor: color.gold, backgroundColor: color.raised },
  header: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 56, paddingHorizontal: 8 },
  back: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  backMark: { color: color.text, fontSize: 34, lineHeight: 38 },
  title: { color: color.text, fontSize: 17, fontWeight: "700" },
  subtitle: { color: color.muted, fontSize: 13 },
});
