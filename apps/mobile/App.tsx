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

type Screen = { name: "home" } | { name: "settings" } | { name: "story"; startOver: boolean };

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const home = useCallback(() => setScreen({ name: "home" }), []);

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
            onPlay={(startOver) => setScreen({ name: "story", startOver })}
            onSettings={() => setScreen({ name: "settings" })}
          />
        )}
        {settings && screen.name === "settings" && (
          <SettingsScreen
            settings={settings} onBack={home}
            onChange={(next) => { setSettings(next); void saveSettings(next); }}
          />
        )}
        {settings && screen.name === "story" && (
          <StoryScreen settings={settings} startOver={screen.startOver} onBack={home} />
        )}
      </View>
    </SafeAreaProvider>
  );
}
