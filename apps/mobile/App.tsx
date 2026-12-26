import { worlds } from "@rpg/content";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HomeScreen } from "./src/HomeScreen";
import { loadSettings, saveSettings } from "./src/settings";
import type { Settings } from "./src/settings";
import { SettingsScreen } from "./src/SettingsScreen";
import { StoryScreen } from "./src/StoryScreen";
import { color } from "./src/theme";

type Screen = { name: "home" } | { name: "settings" } | { name: "story"; startOver: boolean; run: number };

/** The only story so far. A list on the home screen picks one when there are more. */
const world = worlds.a_new_life!;

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const home = useCallback(() => setScreen({ name: "home" }), []);

  const play = useCallback((startOver: boolean) => setScreen({ name: "story", startOver, run: Date.now() }), []);
  const change = useCallback((part: Partial<Settings>) => setSettings((old) => {
    if (!old) return old;
    const next = { ...old, ...part };
    void saveSettings(next);
    return next;
  }), []);

  useEffect(() => { void loadSettings().then(setSettings); }, []);
  useEffect(() => {
    if (screen.name === "home") return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { home(); return true; });
    return () => listener.remove();
  }, [screen, home]);

  return (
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
            settings={settings} onBack={home} onChange={change}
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
  );
}
