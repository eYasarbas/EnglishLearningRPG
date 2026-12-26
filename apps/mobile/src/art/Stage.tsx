import type { Expression } from "@rpg/contracts";
import { memo, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";
import Svg, { G } from "react-native-svg";
import { color } from "../theme";
import { Person } from "./people";
import { PLACES } from "./places";
import { Fade, SHEET } from "./shapes";

const VIEW = `0 0 ${SHEET.width} ${SHEET.height}`;
/** The web has no native driver. */
const useNativeDriver = Platform.OS !== "web";

function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => undefined);
    const change = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => change.remove();
  }, []);
  return still;
}

/** Runs from 0 to 1 when it first appears. */
function useEnter(duration: number): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(value, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver });
    run.start();
    return () => run.stop();
  }, [value, duration]);
  return value;
}

/** The picture of a place. It comes in softly over the place before it. */
const Place = memo(function Place({ id, onShown }: { id: string; onShown: () => void }) {
  const opacity = useEnter(700);
  useEffect(() => {
    const timer = setTimeout(onShown, 750);
    return () => clearTimeout(timer);
  }, [onShown]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]} renderToHardwareTextureAndroid>
      <Svg width="100%" height="100%" viewBox={VIEW} preserveAspectRatio="xMidYMin slice">{PLACES[id]}</Svg>
    </Animated.View>
  );
});

function useBlink(): boolean {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setClosed(!closed), closed ? 130 : 2600 + Math.random() * 2600);
    return () => clearTimeout(timer);
  }, [closed]);
  return closed;
}

const Figure = memo(function Figure({ id, mood }: { id: string; mood: Expression }) {
  const enter = useEnter(420);
  const blink = useBlink();
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      <Svg width="100%" height="100%" viewBox={VIEW} preserveAspectRatio="xMidYMin slice">
        <G transform="translate(180 204)"><Person id={id} mood={mood} blink={blink} /></G>
      </Svg>
    </Animated.View>
  );
});

/** The picture behind the story: a place, and the person who speaks. */
export const Stage = memo(function Stage({ locationId, characterId, mood }: {
  locationId: string;
  characterId: string | null;
  mood: Expression;
}) {
  const still = useStill();
  /** The last two places. The old one stays below until the new one covers it. */
  const [places, setPlaces] = useState([locationId]);
  if (places.at(-1) !== locationId) setPlaces([places.at(-1)!, locationId]);
  const forget = useRef(() => setPlaces((all) => (all.length > 1 ? all.slice(-1) : all))).current;

  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const to = (toValue: number) => Animated.timing(drift, { toValue, duration: 16_000, easing: Easing.inOut(Easing.sin), useNativeDriver });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [drift, still]);
  const zoom = { transform: [
    { scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1.01, 1.07] }) },
    { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) },
  ] };

  return (
    <View style={styles.stage} importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
        {places.map((id) => <Place key={id} id={id} onShown={forget} />)}
      </Animated.View>
      {characterId && <Figure key={characterId} id={characterId} mood={mood} />}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={VIEW} preserveAspectRatio="none">
        <Fade id="stage-top" height={170} list={[[0, "#0A0C14", 0.6], [1, "#0A0C14", 0]]} />
        <Fade id="stage-low" y={330} height={450} list={[[0, "#0A0C14", 0], [0.5, "#0A0C14", 0.75], [1, "#0A0C14", 0.95]]} />
      </Svg>
    </View>
  );
});

/** The name of a scene. It appears when the scene begins, and goes by itself. */
export function SceneTitle({ title }: { title: string }) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 600, delay: 250, useNativeDriver }),
      Animated.timing(value, { toValue: 0, duration: 700, delay: 1700, useNativeDriver }),
    ]);
    run.start();
    return () => run.stop();
  }, [value]);
  return (
    <Animated.View style={[styles.title, { opacity: value }]} importantForAccessibility="no-hide-descendants">
      <View style={styles.rule} />
      <Text style={styles.titleText}>{title}</Text>
      <View style={styles.rule} />
    </Animated.View>
  );
}

/** One still picture, for the home screen. */
export const Cover = memo(function Cover({ locationId, characterId, mood }: { locationId: string; characterId: string; mood: Expression }) {
  return (
    <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 60 360 300" preserveAspectRatio="xMidYMid slice">
        {PLACES[locationId]}
        <G transform="translate(180 220)"><Person id={characterId} mood={mood} blink={false} /></G>
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFill, overflow: "hidden", backgroundColor: color.night },
  title: { position: "absolute", left: 24, right: 24, bottom: 18, alignItems: "center", gap: 8 },
  rule: { width: 72, height: 1, backgroundColor: color.gold, opacity: 0.8 },
  titleText: {
    color: color.text, fontSize: 26, fontFamily: "serif", textAlign: "center",
    textShadowColor: "#000", textShadowRadius: 10, textShadowOffset: { width: 0, height: 1 },
  },
});
