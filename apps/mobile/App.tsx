import { worlds } from "@rpg/content";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HomeScreen } from "./src/HomeScreen";
import { loadSettings, saveSettings } from "./src/settings";
import type { Settings } from "./src/settings";
import { SettingsScreen } from "./src/SettingsScreen";
import { StoryScreen } from "./src/StoryScreen";
import { color } from "./src/theme";
import { TextSize } from "./src/ui";

/** Android can rebuild the screen while the app runs, for example when the font size changes. */
let lastScreen: Screen = { name: "home" };

type Screen = { name: "home" } | { name: "settings" } | { name: "story"; startOver: boolean; run: number };

/** The only story so far. A list on the home screen picks one when there are more. */
const world = worlds.a_new_life!;

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [screen, showScreen] = useState<Screen>(lastScreen);
  const setScreen = useCallback((next: Screen) => {
    // A rebuilt screen goes on with the game instead of starting it over again.
    lastScreen = next.name === "story" ? { ...next, startOver: false } : next;
    showScreen(next);
  }, []);
  const home = useCallback(() => setScreen({ name: "home" }), [setScreen]);

  const play = useCallback((startOver: boolean) => setScreen({ name: "story", startOver, run: Date.now() }), [setScreen]);
  const latest = useRef<Settings | null>(null);
  const change = useCallback((part: Partial<Settings>) => {
    if (!latest.current) return;
    const next = { ...latest.current, ...part };
    latest.current = next;
    setSettings(next);
    void saveSettings(next).then((saved) => setUnsaved(!saved));
  }, []);

  useEffect(() => { void loadSettings().then((loaded) => { latest.current = loaded; setSettings(loaded); }); }, []);
  useEffect(() => {
    if (screen.name === "home") return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { home(); return true; });
    return () => listener.remove();
  }, [screen, home]);

  return (
    <TextSize value={settings?.textSize ?? 18}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: color.night }}>
          {settings && screen.name === "home" && (
            <HomeScreen
              world={world} onPlay={play}
              onSettings={() => setScreen({ name: "settings" })}
            />
          )}
          {settings && screen.name === "settings" && (
            <SettingsScreen
              settings={settings} unsaved={unsaved} onBack={home} onChange={change}
            />
          )}
          {settings && screen.name === "story" && (
            <StoryScreen
              key={screen.run} world={world} settings={settings} startOver={screen.startOver}
              onBack={home} onStartOver={() => play(true)}
            />
          )}
        </View>
      </SafeAreaProvider>
    </TextSize>
  );
}
