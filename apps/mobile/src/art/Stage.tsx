import type { Expression } from "@rpg/contracts";
import { memo, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";
import Svg, { G } from "react-native-svg";
import { color } from "../theme";
import { ClosedEyes, EYES, Person } from "./people";
import { PLACES } from "./places";
import { Fade, SHEET } from "./shapes";

const VIEW = `0 0 ${SHEET.width} ${SHEET.height}`;
/** The web has no native driver. */
const useNativeDriver = Platform.OS !== "web";

/** true when the phone asks for less motion. null until that is known, and nothing moves before. */
export function useStill(): boolean | null {
  const [still, setStill] = useState<boolean | null>(null);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => setStill(false));
    const change = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => change.remove();
  }, []);
  return still;
}

/** Runs once from 0 to 1 when it first appears. Stands at 1 at once when nothing should move. */
function useOnce(duration: number, easing: (value: number) => number, still: boolean | null): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still === null) return;
    if (still) return value.setValue(1);
    const run = Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver });
    run.start();
    return () => run.stop();
  }, [value, duration, easing, still]);
  return value;
}
const softEnd = Easing.out(Easing.cubic);
const slow = Easing.inOut(Easing.sin);

/** The picture of a place. It comes in softly over the place before it, and then the view moves a little closer. */
const Place = memo(function Place({ id, still, onShown }: { id: string; still: boolean | null; onShown: () => void }) {
  const opacity = useOnce(700, softEnd, still);
  // One slow move and no endless loop, which would keep the phone busy for as long as the story is open.
  const closer = useOnce(18_000, slow, still);
  useEffect(() => {
    const timer = setTimeout(onShown, 750);
    return () => clearTimeout(timer);
  }, [onShown]);
  const scale = closer.interpolate({ inputRange: [0, 1], outputRange: still ? [1.03, 1.03] : [1.01, 1.07] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale }] }]}>
      <Svg width="100%" height="100%" viewBox={VIEW} preserveAspectRatio="xMidYMin slice">{PLACES[id]}</Svg>
    </Animated.View>
  );
});

/** Where the middle of the face stands on the sheet. "Low" is for short screens and large letters, where the text needs more room. */
const SPOTS = { normal: { x: 180, y: 204, scale: 1 }, low: { x: 180, y: 166, scale: 0.8 } };

/**
 * A blink. The closed eyes are a small picture of their own that is only shown and hidden: any change inside
 * the big one would make Android draw the whole screen again.
 */
function Blink({ id, spot, sheet }: { id: string; spot: (typeof SPOTS)["normal"]; sheet: { width: number; height: number } }) {
  const shown = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(() => {
        shown.setValue(1);
        timer = setTimeout(() => { shown.setValue(0); wait(); }, 130);
      }, 2600 + Math.random() * 2600);
    };
    wait();
    return () => clearTimeout(timer);
  }, [shown]);
  // The same scale and position as "xMidYMin slice" gives the big picture.
  const scale = Math.max(sheet.width / SHEET.width, sheet.height / SHEET.height);
  const size = scale * spot.scale;
  return (
    <Animated.View style={{
      position: "absolute", opacity: shown, width: EYES.width * size, height: EYES.height * size,
      left: (sheet.width - SHEET.width * scale) / 2 + spot.x * scale + EYES.x * size, top: spot.y * scale + EYES.y * size,
    }}>
      <Svg width="100%" height="100%" viewBox={`${EYES.x} ${EYES.y} ${EYES.width} ${EYES.height}`}><ClosedEyes id={id} /></Svg>
    </Animated.View>
  );
}

const Figure = memo(function Figure({ id, mood, low, still, width, height }: {
  id: string;
  mood: Expression;
  low: boolean;
  still: boolean | null;
  width: number;
  height: number;
}) {
  const enter = useOnce(420, softEnd, still);
  const spot = SPOTS[low ? "low" : "normal"];
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : 18, 0] }) }] }]}>
      <Svg width="100%" height="100%" viewBox={VIEW} preserveAspectRatio="xMidYMin slice">
        <G transform={`translate(${spot.x} ${spot.y}) scale(${spot.scale})`}><Person id={id} mood={mood} /></G>
      </Svg>
      {still === false && width > 0 && <Blink id={id} spot={spot} sheet={{ width, height }} />}
    </Animated.View>
  );
});

/** The picture behind the story: a place, and the person who speaks. */
export const Stage = memo(function Stage({ locationId, characterId, mood, low }: {
  locationId: string;
  characterId: string | null;
  mood: Expression;
  /** The person stands higher and smaller. */
  low: boolean;
}) {
  const still = useStill();
  const [size, setSize] = useState({ width: 0, height: 0 });
  /** The last two places. The old one stays below until the new one covers it. */
  const [places, setPlaces] = useState([locationId]);
  if (places.at(-1) !== locationId) setPlaces([places.at(-1)!, locationId]);
  const forget = useRef(() => setPlaces((all) => (all.length > 1 ? all.slice(-1) : all))).current;

  return (
    <View
      style={styles.stage} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none"
      onLayout={({ nativeEvent: { layout: { width, height } } }) => setSize((old) => (old.width === width && old.height === height ? old : { width, height }))}
    >
      {places.map((id) => <Place key={id} id={id} still={still} onShown={forget} />)}
      {characterId && <Figure key={characterId} id={characterId} mood={mood} low={low} still={still} {...size} />}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={VIEW} preserveAspectRatio="none">
        <Fade id="stage-top" height={170} list={[[0, "#0A0C14", 0.6], [1, "#0A0C14", 0]]} />
        <Fade id="stage-low" y={330} height={450} list={[[0, "#0A0C14", 0], [0.5, "#0A0C14", 0.75], [1, "#0A0C14", 0.95]]} />
      </Svg>
    </View>
  );
});

/** The name of a scene. It appears when the scene begins, and goes by itself. */
export function SceneTitle({ title }: { title: string }) {
  const still = useStill();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still === null) return;
    const [come, go] = still ? [0, 0] : [600, 700];
    const run = Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: come, delay: 250, useNativeDriver }),
      Animated.timing(value, { toValue: 0, duration: go, delay: 1700, useNativeDriver }),
    ]);
    run.start();
    return () => run.stop();
  }, [value, still]);
  return (
    <Animated.View style={[styles.title, { opacity: value }]} importantForAccessibility="no-hide-descendants">
      <View style={styles.rule} />
      <Text style={styles.titleText}>{title}</Text>
      <View style={styles.rule} />
    </Animated.View>
  );
}

/** One still picture, for the home screen. */
export const Cover = memo(function Cover({ locationId, characterId, mood }: { locationId: string; characterId: string | null; mood: Expression }) {
  return (
    <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 60 360 300" preserveAspectRatio="xMidYMid slice">
        {PLACES[locationId]}
        {characterId && <G transform="translate(180 220)"><Person id={characterId} mood={mood} /></G>}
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
