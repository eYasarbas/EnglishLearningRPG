import type { Expression } from "@rpg/contracts";
import { memo } from "react";
import type { ReactElement } from "react";
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

/** A mood in a face whose middle is at 0, 0. "lid" is how far the upper lid is closed, from 0 to 1. */
interface Mood { brows: string; mouth: string; lid: number; open?: string }
const MOODS: Record<Expression, Mood> = {
  neutral: { brows: "M-27 -15 Q-18 -20 -8 -16 M8 -16 Q18 -20 27 -15", mouth: "M-10 27 Q0 30 10 27", lid: 0.22 },
  happy: { brows: "M-27 -18 Q-18 -25 -8 -20 M8 -20 Q18 -25 27 -18", mouth: "M-14 23 Q0 38 14 23", open: "M-11 26 Q0 30 11 26 Q0 39 -11 26Z", lid: 0.34 },
  angry: { brows: "M-28 -20 L-7 -11 M7 -11 L28 -20", mouth: "M-11 31 Q0 23 11 31", lid: 0.38 },
  sad: { brows: "M-28 -11 Q-18 -17 -8 -21 M8 -21 Q18 -17 28 -11", mouth: "M-10 31 Q0 25 10 31", lid: 0.42 },
  concerned: { brows: "M-27 -14 Q-18 -20 -8 -21 M8 -21 Q18 -20 27 -14", mouth: "M-9 29 Q0 26 9 29", lid: 0.1 },
  surprised: { brows: "M-27 -23 Q-18 -30 -8 -25 M8 -25 Q18 -30 27 -23", mouth: "M-5 29 Q0 21 5 29 Q0 38 -5 29Z", open: "M-5 29 Q0 21 5 29 Q0 38 -5 29Z", lid: 0 },
  suspicious: { brows: "M-27 -13 L-7 -14 M7 -19 Q18 -27 28 -21", mouth: "M-10 29 Q2 28 11 24", lid: 0.5 },
};

interface Look { skin: string; shade: string; brow: string; iris: string; lips: string; eyes?: number; weight?: number }

const Lid = ({ closed, color }: { closed: number; color: string }) => (
  <>
    <Path d={`M-10 -1 Q0 -11 10 -1 Q0 ${-9 + closed * 15} -10 -1Z`} fill={color} />
    <Path d={`M-10 -1 Q0 ${-9 + closed * 15} 10 -1`} stroke="#2A1C17" strokeWidth={2.2} fill="none" />
  </>
);

function Face({ mood, look }: { mood: Expression; look: Look }) {
  const { brows, mouth, open, lid } = MOODS[mood];
  const size = look.eyes ?? 1;
  // He looks away while he does not trust the player.
  const aside = mood === "suspicious" ? 2.4 : 0;
  return (
    <G strokeLinecap="round" strokeLinejoin="round">
      {[-17, 17].map((x) => (
        <G key={x} transform={`translate(${x} -2) scale(${size})`}>
          <Path d="M-9 0 Q0 -9 9 0 Q0 7 -9 0Z" fill="#EFE9DF" />
          <Circle cx={aside} cy={-0.6} r={4.3} fill={look.iris} /><Circle cx={aside} cy={-0.6} r={2.1} fill="#120E0D" />
          <Circle cx={aside + 1.5} cy={-2.2} r={1.1} fill="#fff" opacity={0.9} />
          <Lid closed={lid} color={look.shade} />
        </G>
      ))}
      <Path d="M1 0 Q7 13 5 16 Q0 19 -5 16" stroke={look.shade} strokeWidth={2.6} fill="none" />
      {open && <Path d={open} fill="#4A1F1C" />}
      <Path d={mouth} stroke={look.lips} strokeWidth={3} fill="none" />
      <Path d={brows} stroke={look.brow} strokeWidth={look.weight ?? 4} fill="none" />
    </G>
  );
}

/** Light from the right, so that every figure stands in the same world. */
function Shade({ id }: { id: string }) {
  return (
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#0B0D18" stopOpacity="0.55" /><Stop offset="0.55" stopColor="#0B0D18" stopOpacity="0.08" />
        <Stop offset="1" stopColor="#FFDCA6" stopOpacity="0.2" />
      </LinearGradient>
      <RadialGradient id={`${id}-cheek`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#C4553D" stopOpacity="0.4" /><Stop offset="1" stopColor="#C4553D" stopOpacity="0" /></RadialGradient>
    </Defs>
  );
}
const Cheeks = ({ id }: { id: string }) => (
  <><Ellipse cx={-24} cy={14} rx={11} ry={8} fill={`url(#${id}-cheek)`} /><Ellipse cx={24} cy={14} rx={11} ry={8} fill={`url(#${id}-cheek)`} /></>
);

/** Lays the light over a body and a head. Nothing between them is touched. */
const Lit = ({ id, body, head }: { id: string; body: string; head: string }) => (
  <><Path d={body} fill={`url(#${id})`} /><Path d={head} fill={`url(#${id})`} /></>
);

/** Both arms, bent, with the hands in front of the body. "x" is the shoulder and "y" the height of the hands. */
function Arms({ x, y, sleeve, fold, skin, shade }: { x: number; y: number; sleeve: string; fold: string; skin: string; shade: string }) {
  return (
    <G strokeLinejoin="round" strokeLinecap="round">
      {[1, -1].map((side) => (
        <G key={side} transform={`scale(${side} 1)`}>
          <Path d={`M${x - 30} ${y - 70} Q${x - 38} ${y - 30} ${x - 34} ${y - 8}`} stroke={fold} strokeWidth={3} fill="none" />
          <Path d={`M${x} ${y - 26} Q${x + 4} ${y + 34} ${x - 26} ${y + 32} L24 ${y + 20} L20 ${y - 12} L${x - 34} ${y - 6}Z`} fill={sleeve} />
          <Path d={`M${x - 26} ${y + 32} L24 ${y + 20} M20 ${y - 12} L${x - 34} ${y - 6}`} stroke={fold} strokeWidth={3} fill="none" />
          <Path d={`M26 ${y - 13} L19 ${y - 14} L23 ${y + 21} L30 ${y + 22}Z`} fill={fold} />
          <Path d={`M22 ${y - 9} Q6 ${y - 16} -8 ${y - 4} Q-14 ${y + 6} -6 ${y + 14} Q8 ${y + 20} 23 ${y + 15}Z`} fill={side > 0 ? skin : shade} />
        </G>
      ))}
      <G transform="scale(-1 1)"><Path d={`M22 ${y - 9} Q6 ${y - 16} -8 ${y - 4} Q-14 ${y + 6} -6 ${y + 14} Q8 ${y + 20} 23 ${y + 15}Z`} fill={skin} /></G>
      {[-2, 4, 10].map((d) => <Path key={d} d={`M8 ${y + d} Q-2 ${y + d - 2} -10 ${y + d + 1}`} stroke={shade} strokeWidth={2} fill="none" />)}
    </G>
  );
}

const LOOKS: Record<string, Look> = {
  merchant_01: { skin: "#CFA27C", shade: "#A97B58", brow: "#8D877D", iris: "#5E6B5C", lips: "#7C4A3B", weight: 6 },
  colette_01: { skin: "#E2B797", shade: "#BE8F70", brow: "#6B3F27", iris: "#4F7A78", lips: "#A8503F", eyes: 1.1, weight: 3 },
  martin_01: { skin: "#D9B39A", shade: "#B38B72", brow: "#E4E0D8", iris: "#6E7F94", lips: "#94604F", weight: 5 },
  jeanne_01: { skin: "#E3AE88", shade: "#BF8560", brow: "#3A2219", iris: "#5B3B22", lips: "#B0402F", eyes: 1.05, weight: 4 },
  perrin_01: { skin: "#E6BE9E", shade: "#C2937A", brow: "#7A5632", iris: "#4B6E8E", lips: "#B0604F", eyes: 1.25, weight: 3 },
};

const HEAD = "M-39 -20 Q-42 -56 0 -58 Q42 -56 39 -20 Q40 20 22 38 Q0 54 -22 38 Q-40 20 -39 -20Z";
/** The boy stands lower than the others. */
const SMALL = "translate(0 44) scale(0.86)";
type Props = { mood: Expression };

function Merchant(props: Props) {
  const look = LOOKS.merchant_01!;
  return (
    <G>
      <Shade id="merchant" />
      <Path d="M-130 520 Q-128 118 -66 78 L-26 58 H26 L66 78 Q128 118 130 520Z" fill="#6A4529" />
      <Path d="M-66 78 L-26 56 L0 120 L26 56 L66 78 L44 150 L0 520 L-44 150Z" fill="#7F5634" />
      <Path d="M-24 58 L0 118 L24 58Z" fill="#D9CBAA" />
      <Path d="M-70 82 Q-50 44 0 52 Q50 44 70 82 Q40 98 0 88 Q-40 98 -70 82Z" fill="#8C7B66" />
      <Path d="M-70 82 Q-40 98 0 88 Q40 98 70 82 M-52 68 l6 18 M-30 60 l5 24 M30 60 l-5 24 M52 68 l-6 18" stroke="#5E5141" strokeWidth={2.4} fill="none" />
      <Path d="M0 132 V520" stroke="#432B19" strokeWidth={5} />
      {[170, 220, 270].map((y) => <Circle key={y} cx={12} cy={y} r={4.6} fill="#C99A4B" />)}
      <Arms x={118} y={172} sleeve="#75492B" fold="#432B19" skin={look.skin} shade={look.shade} />
      <Path d="M-45 -40 Q-50 10 -38 40 L38 40 Q50 10 45 -40Z" fill="#827C73" />
      <Path d={HEAD} fill={look.skin} />
      <Path d="M-40 -14 Q-46 34 -30 58 Q-14 86 0 88 Q14 86 30 58 Q46 34 40 -14 Q36 12 24 16 Q14 10 0 14 Q-14 10 -24 16 Q-36 12 -40 -14Z" fill="#A8A299" />
      <Path d="M-26 40 Q-20 62 -8 78 M26 40 Q20 62 8 78 M0 46 V82" stroke="#827C73" strokeWidth={2.4} fill="none" />
      <Ellipse cx={0} cy={28} rx={15} ry={8} fill="#8F5F4B" />
      <Face {...props} look={look} />
      <Path d="M-19 20 Q-8 14 0 18 Q8 14 19 20 Q10 25 0 22 Q-10 25 -19 20Z" fill="#B9B3A9" />
      <Path d="M-46 -36 Q-52 -92 -4 -96 Q50 -92 46 -36 Q0 -54 -46 -36Z" fill="#4A2C2B" />
      <Path d="M-60 -34 Q0 -62 60 -34 Q50 -22 0 -40 Q-50 -22 -60 -34Z" fill="#35201F" />
      <Path d="M34 -78 Q58 -104 82 -98 Q66 -84 40 -66Z" fill="#B7A27C" />
      <Lit id="merchant" body="M-130 520 Q-128 118 -66 78 Q0 104 66 78 Q128 118 130 520Z"
        head="M-46 -36 Q-52 -92 -4 -96 Q50 -92 46 -36 L42 0 Q46 34 30 58 Q14 86 0 88 Q-14 86 -30 58 Q-46 34 -42 0Z" />
    </G>
  );
}

function Colette(props: Props) {
  const look = LOOKS.colette_01!;
  return (
    <G>
      <Shade id="colette" />
      <G transform="translate(0 -26)">
        <Path d="M-104 520 Q-108 128 -56 92 L-20 74 H20 L56 92 Q108 128 104 520Z" fill="#4E6A7C" />
        <Path d="M-40 84 Q0 128 40 84 L34 76 H-34Z" fill="#EDE4D2" />
        <Path d="M-46 150 Q0 172 46 150 L62 520 H-62Z" fill="#DDD2BD" /><Path d="M-20 164 L-28 520 M20 164 L28 520" stroke="#B9AC93" strokeWidth={3} />
        <Arms x={98} y={186} sleeve="#577587" fold="#364E5D" skin={look.skin} shade={look.shade} />
        <Path d="M-17 50 H17 L22 84 Q0 100 -22 84Z" fill={look.shade} />
      </G>
      <Path d="M-46 -20 Q-56 40 -44 66 Q-30 50 -34 0Z M46 -20 Q56 40 44 66 Q30 50 34 0Z" fill="#8A4F2E" />
      <Path d="M-44 -40 Q-50 10 -38 34 H38 Q50 10 44 -40Z" fill="#6E3D24" />
      <G transform="scale(0.92 0.96)"><Path d={HEAD} fill={look.skin} /></G>
      <Cheeks id="colette" />
      <Face {...props} look={look} />
      <Path d="M-38 -22 Q-30 -46 0 -46 Q30 -46 38 -22 Q30 -36 4 -40 Q-22 -38 -38 -22Z" fill="#9A5A35" />
      <Path d="M-46 -8 Q-54 -84 0 -84 Q54 -84 46 -8 Q36 -52 0 -52 Q-36 -52 -46 -8Z" fill="#E9E1D0" />
      <Path d="M-46 -8 Q-58 30 -50 62 L-38 48 Q-46 20 -42 -20Z M46 -8 Q58 30 50 62 L38 48 Q46 20 42 -20Z" fill="#D8CDB7" />
      <Path d="M-40 -34 Q0 -62 40 -34" stroke="#B9AC93" strokeWidth={2.4} fill="none" />
      <Lit id="colette" body="M-104 494 Q-108 102 -56 66 L-20 48 Q0 70 20 48 L56 66 Q108 102 104 494Z"
        head="M-46 -8 Q-54 -84 0 -84 Q54 -84 46 -8 Q58 30 50 62 L38 48 Q34 30 22 38 Q0 54 -22 38 Q-34 30 -38 48 L-50 62 Q-58 30 -46 -8Z" />
    </G>
  );
}

function Martin(props: Props) {
  const look = LOOKS.martin_01!;
  return (
    <G>
      <Shade id="martin" />
      <G transform="translate(0 -26)">
        <Path d="M-112 520 Q-114 122 -58 84 L-22 64 H22 L58 84 Q114 122 112 520Z" fill="#26242C" />
        <Path d="M-58 84 Q0 150 58 84 L40 70 Q0 112 -40 70Z" fill="#35323D" />
        <Path d="M-20 70 Q0 86 20 70 V84 Q0 100 -20 84Z" fill="#E9E3D5" />
        <Path d="M-26 96 Q-14 138 0 152 Q14 138 26 96" stroke="#A88A50" strokeWidth={2.4} fill="none" />
        <Path d="M0 150 V184 M-10 161 H10" stroke="#C9A25E" strokeWidth={6} />
        <Arms x={104} y={200} sleeve="#2F2C37" fold="#15131B" skin={look.skin} shade={look.shade} />
        <Path d="M-18 50 H18 L22 78 Q0 92 -22 78Z" fill={look.shade} />
      </G>
      <G transform="scale(0.9 1.04)"><Path d={HEAD} fill={look.skin} /></G>
      <Path d="M-34 -40 Q-50 -10 -36 22Z M34 -40 Q50 -10 36 22Z" fill="#DDD8CE" />
      <Path d="M-34 -8 q-13 0 -8 16 q4 10 10 8z M34 -8 q13 0 8 16 q-4 10 -10 8z" fill="#CDA288" />
      <Path d="M-33 -14 Q-46 -48 -26 -54 Q-32 -34 -30 -14Z M33 -14 Q46 -48 26 -54 Q32 -34 30 -14Z" fill="#E9E5DC" />
      <Path d="M-20 -38 Q0 -44 20 -38 M-16 -31 Q0 -35 16 -31 M-29 8 Q-24 16 -26 26 M29 8 Q24 16 26 26 M-16 18 Q-19 26 -17 34 M16 18 Q19 26 17 34" stroke={look.shade} strokeWidth={2} fill="none" />
      <Face {...props} look={look} />
      <Lit id="martin" body="M-112 494 Q-114 96 -58 58 L-22 38 Q0 60 22 38 L58 58 Q114 96 112 494Z"
        head="M-35 -20 Q-38 -58 0 -60 Q38 -58 35 -20 Q36 21 20 40 Q0 56 -20 40 Q-36 21 -35 -20Z" />
    </G>
  );
}

function Jeanne(props: Props) {
  const look = LOOKS.jeanne_01!;
  return (
    <G>
      <Shade id="jeanne" />
      <G transform="translate(0 -26)">
        <Path d="M-124 520 Q-128 132 -66 94 L-22 74 H22 L66 94 Q128 132 124 520Z" fill="#8C3B2E" />
        <Path d="M-56 92 Q-40 140 0 142 Q40 140 56 92 L30 76 Q0 98 -30 76Z" fill="#EFE3CB" />
        <Path d="M-52 160 Q0 186 52 160 L70 520 H-70Z" fill="#C9B48E" /><Path d="M-52 160 Q0 186 52 160" stroke="#5E2A20" strokeWidth={5} fill="none" />
        <Arms x={116} y={188} sleeve="#9A4333" fold="#5E2A20" skin={look.skin} shade={look.shade} />
        <Path d="M-20 50 H20 L26 86 Q0 102 -26 86Z" fill={look.shade} />
      </G>
      <Path d="M-48 -16 Q-66 40 -48 62 Q-30 60 -36 8Z M48 -16 Q66 40 48 62 Q30 60 36 8Z" fill="#3A2219" />
      <Path d="M-46 -30 Q-52 10 -40 40 H40 Q52 10 46 -30Z" fill="#2B1812" />
      <G transform="scale(1.02 0.96)"><Path d={HEAD} fill={look.skin} /></G>
      <Cheeks id="jeanne" />
      <Face {...props} look={look} />
      <Path d="M-46 0 Q-60 -76 0 -80 Q60 -76 46 0 Q44 -34 18 -44 Q-20 -46 -34 -30 Q-44 -18 -46 0Z" fill="#4A2C20" />
      <Ellipse cx={6} cy={-86} rx={26} ry={18} fill="#4A2C20" /><Path d="M-14 -80 Q6 -66 28 -80" stroke="#C9543C" strokeWidth={6} fill="none" />
      <Lit id="jeanne" body="M-124 494 Q-128 106 -66 68 L-22 48 Q0 72 22 48 L66 68 Q128 106 124 494Z"
        head="M-46 0 Q-60 -76 0 -80 Q60 -76 46 0 Q62 40 48 62 Q36 60 34 26 Q22 40 0 48 Q-22 40 -34 26 Q-36 60 -48 62 Q-62 40 -46 0Z" />
    </G>
  );
}

function Perrin(props: Props) {
  const look = LOOKS.perrin_01!;
  return (
    <G transform={SMALL}>
      <Shade id="perrin" />
      <G transform="translate(0 -26)">
        <Path d="M-84 520 Q-90 118 -48 86 L-16 70 H16 L48 86 Q90 118 84 520Z" fill="#77705C" />
        <Path d="M-30 80 L0 116 L30 80 L20 72 H-20Z" fill="#CFC3A6" /><Path d="M-6 96 l12 12 M6 96 l-12 12" stroke="#5E5846" strokeWidth={3} />
        <Path d="M-62 230 l26 -6 l4 30 l-26 5z" fill="#8F6A48" /><Path d="M-62 230 l26 -6 l4 30 l-26 5z" stroke="#4B3A2A" strokeWidth={2} strokeDasharray="4 4" fill="none" />
        <Arms x={80} y={166} sleeve="#857E68" fold="#565040" skin={look.skin} shade={look.shade} />
        {/* His half of the bird. */}
        <Path d="M-4 154 Q10 130 34 136 Q26 142 24 154 Q12 162 -4 154Z" fill="#B98A54" /><Path d="M4 150 Q14 140 24 142" stroke="#7C5732" strokeWidth={2.4} fill="none" />
        <Path d="M-14 50 H14 L18 78 Q0 90 -18 78Z" fill={look.shade} />
      </G>
      <Path d="M-38 -10 q-12 4 -6 18 q4 8 10 6z M38 -10 q12 4 6 18 q-4 8 -10 6z" fill="#D9A988" />
      <G transform="scale(0.98 0.92)"><Path d={HEAD} fill={look.skin} /></G>
      <Path d="M20 14 l10 5 M-27 20 l8 -4" stroke="#8E7258" strokeWidth={4} strokeOpacity={0.5} />
      <Cheeks id="perrin" />
      <Face {...props} look={look} />
      <Path d="M-44 0 Q-58 -76 0 -76 Q58 -78 44 0 Q42 -22 34 -30 Q30 -16 22 -34 Q14 -18 2 -38 Q-6 -20 -16 -36 Q-24 -14 -32 -30 Q-42 -20 -44 0Z" fill="#A9793F" />
      <Path d="M-6 -74 Q-14 -92 -26 -90 Q-14 -84 -16 -70Z M14 -72 Q26 -90 38 -84 Q26 -80 26 -66Z" fill="#A9793F" />
      <Lit id="perrin" body="M-84 494 Q-90 92 -48 60 L-16 44 Q0 60 16 44 L48 60 Q90 92 84 494Z"
        head="M-44 0 Q-58 -76 0 -76 Q58 -78 44 0 Q38 20 22 35 Q0 50 -22 35 Q-38 20 -44 0Z" />
    </G>
  );
}

const PEOPLE: Record<string, (props: Props) => ReactElement> = {
  merchant_01: Merchant, colette_01: Colette, martin_01: Martin, jeanne_01: Jeanne, perrin_01: Perrin,
};

/** A person from the waist up. The middle of the face is at 0, 0. */
export const Person = memo(function Person({ id, mood }: { id: string; mood: Expression }) {
  const Drawn = PEOPLE[id];
  return Drawn ? <Drawn mood={mood} /> : null;
});

/** The part of the sheet around the eyes, seen from the middle of the face. */
export const EYES = { x: -40, y: -20, width: 80, height: 76 };

/** Only the closed eyes, to lay over a person for a blink. */
export const ClosedEyes = memo(function ClosedEyes({ id }: { id: string }) {
  const look = LOOKS[id];
  const lids = look && [-17, 17].map((x) => (
    <G key={x} transform={`translate(${x} -2) scale(${look.eyes ?? 1})`} strokeLinecap="round">
      <Path d="M-9 0 Q0 -9 9 0 Q0 7 -9 0Z" fill={look.shade} /><Lid closed={1} color={look.shade} />
    </G>
  ));
  return <G transform={id === "perrin_01" ? SMALL : undefined}>{lids}</G>;
});
