import type { Expression } from "@rpg/contracts";
import { memo } from "react";
import type { ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

/** Placeholder art. Real backgrounds and portraits replace this file in Phase 2. */
const MARKET = (
  <>
    <Rect width={360} height={420} fill="#5C5C66" />
    <Path d="M0 120 L70 62 L140 120 V320 H0Z" fill="#3B3431" />
    <Rect x={30} y={170} width={34} height={42} fill="#C99A4B" opacity={0.8} />
    <Path d="M226 100 L300 46 L360 92 V320 H226Z" fill="#453C36" />
    <Path d="M170 210 V84 L184 58 L198 84 V210Z" fill="#4C4A50" />
    <Rect y={300} width={360} height={120} fill="#4A4035" />
  </>
);

const SCENES: Record<string, ReactElement> = {
  village_market_empty: MARKET,
  village_road: (
    <>
      <Rect width={360} height={420} fill="#4A5468" />
      <Rect y={150} width={360} height={150} fill="#7C7F86" opacity={0.5} />
      <Circle cx={285} cy={150} r={26} fill="#D9CDB0" opacity={0.7} />
      <Path d="M0 250 Q90 205 190 240 T360 222 V420 H0Z" fill="#3A4247" />
      <Path d="M0 290 Q120 262 360 285 V420 H0Z" fill="#2F3632" />
      <Path d="M150 283 L196 283 L300 420 L40 420Z" fill="#57493A" />
      <Path d="M168 290 L110 420 M184 290 L236 420" stroke="#41362B" strokeWidth={5} />
      <Path d="M52 292 V190 M52 232 L28 204 M52 220 L78 190 M52 246 L74 224" stroke="#1F2422" strokeWidth={6} strokeLinecap="round" />
    </>
  ),
  village_market: (
    <>
      {MARKET}
      {[30, 68, 106, 240, 280, 320].map((x, i) => (
        <G key={x}>
          <Ellipse cx={x} cy={322 - (i % 2) * 6} rx={24} ry={30} fill={i === 4 ? "#A58A60" : "#8F7752"} />
          <Path d={`M${x - 8} ${294 - (i % 2) * 6} l8 -10 l8 10z`} fill="#6E5A3C" />
        </G>
      ))}
    </>
  ),
};

/** Brow and mouth shapes are enough to read a mood at this size. */
const FACES: Record<Expression, { brows: string; mouth: string }> = {
  neutral: { brows: "M160 158 H173 M187 158 H200", mouth: "M172 193 H188" },
  happy: { brows: "M160 156 Q166 151 173 156 M187 156 Q194 151 200 156", mouth: "M169 190 Q180 200 191 190" },
  angry: { brows: "M159 153 L174 161 M186 161 L201 153", mouth: "M171 195 Q180 188 189 195" },
  sad: { brows: "M159 160 L173 154 M187 154 L201 160", mouth: "M171 196 Q180 189 189 196" },
  concerned: { brows: "M159 158 L173 153 M187 153 L201 158", mouth: "M173 194 H187" },
  surprised: { brows: "M160 151 Q166 146 173 151 M187 151 Q194 146 200 151", mouth: "M176 193 a4 5 0 1 0 8 0 a4 5 0 1 0 -8 0" },
  suspicious: { brows: "M160 159 H174 M187 154 L201 150", mouth: "M171 194 L189 191" },
};

function Merchant({ mood }: { mood: Expression }) {
  const face = FACES[mood];
  return (
    <G>
      <Path d="M92 420 Q92 262 148 244 H212 Q268 262 268 420Z" fill="#6B4A2E" />
      <Path d="M150 244 L180 300 L210 244Z" fill="#CDBE9D" />
      <Path d="M180 300 V420" stroke="#4A3220" strokeWidth={4} />
      <Ellipse cx={180} cy={172} rx={37} ry={46} fill="#C99F7A" />
      <Path d="M143 178 Q143 246 180 250 Q217 246 217 178 Q205 184 196 182 Q180 176 164 182 Q155 184 143 178Z" fill="#A7A39B" />
      <Ellipse cx={180} cy={193} rx={14} ry={8} fill="#8C5F4A" />
      <Path d={face.mouth} stroke="#3B211A" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Circle cx={167} cy={167} r={3.2} fill="#231A14" />
      <Circle cx={193} cy={167} r={3.2} fill="#231A14" />
      <Path d={face.brows} stroke="#77726A" strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M126 142 Q180 120 234 142 Q222 150 180 146 Q138 150 126 142Z" fill="#33261C" />
      <Path d="M145 140 Q148 96 180 96 Q212 96 215 140 Q180 130 145 140Z" fill="#433226" />
    </G>
  );
}

export const Backdrop = memo(function Backdrop({ locationId, mood }: { locationId: string; mood: Expression | null }) {
  return (
    <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 360 420" preserveAspectRatio="xMidYMin slice">
        {SCENES[locationId]}
        {mood && <Merchant mood={mood} />}
      </Svg>
    </View>
  );
});
