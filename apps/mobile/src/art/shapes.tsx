import { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

/** Every picture is drawn on this sheet. The panel covers the lower part, so what matters stands above y = 420. */
export const SHEET = { width: 360, height: 780 };

type Stops = [offset: number, color: string, opacity?: number][];
const stops = (list: Stops) => list.map(([offset, color, opacity = 1]) => (
  <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
));

/** Fills the sheet, or a part of it, from top to bottom. The id must be unique in the app, because the web shares them. */
export function Fade({ id, y = 0, height = SHEET.height, list }: { id: string; y?: number; height?: number; list: Stops }) {
  return (
    <>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">{stops(list)}</LinearGradient></Defs>
      <Rect x={-10} y={y} width={SHEET.width + 20} height={height} fill={`url(#${id})`} />
    </>
  );
}

/** Soft light around a point. */
export function Glow({ id, x, y, r, ry = r, color, strength = 0.8 }: {
  id: string; x: number; y: number; r: number; ry?: number; color: string; strength?: number;
}) {
  return (
    <>
      <Defs><RadialGradient id={id} cx="0.5" cy="0.5" r="0.5">{stops([[0, color, strength], [0.35, color, strength * 0.45], [1, color, 0]])}</RadialGradient></Defs>
      <Ellipse cx={x} cy={y} rx={r} ry={ry} fill={`url(#${id})`} />
    </>
  );
}

/** A house front with a steep roof. (x, y) is the lower left corner. */
export function House({ x, y, w, h, wall, roof, timber, lit = [], shutters = "#2E2A2C" }: {
  x: number; y: number; w: number; h: number; wall: string; roof: string; timber: string;
  /** Which of the windows have light. */
  lit?: number[];
  shutters?: string;
}) {
  const top = y - h;
  const windows = [[0.18, 0.2], [0.6, 0.2], [0.18, 0.55]] as const;
  const [ww, wh] = [w * 0.2, h * 0.17];
  return (
    <G>
      <Path d={`M${x - w * 0.08} ${top} L${x + w * 0.42} ${top - h * 0.52} L${x + w * 0.58} ${top - h * 0.52} L${x + w * 1.08} ${top}Z`} fill={roof} />
      <Path d={`M${x + w * 0.5} ${top - h * 0.52} L${x + w * 0.58} ${top - h * 0.52} L${x + w * 1.08} ${top} H${x + w * 0.74}Z`} fill="#000" opacity={0.18} />
      <Rect x={x + w * 0.72} y={top - h * 0.5} width={w * 0.11} height={h * 0.3} fill={roof} />
      <Rect x={x} y={top} width={w} height={h} fill={wall} />
      <Path
        d={`M${x} ${top + 2} H${x + w} M${x} ${top + h * 0.46} H${x + w} M${x + 2} ${top} V${y} M${x + w - 2} ${top} V${y} M${x + w * 0.5} ${top} V${y} M${x} ${top + h * 0.46} L${x + w * 0.16} ${top} M${x + w} ${top + h * 0.46} L${x + w * 0.84} ${top}`}
        stroke={timber} strokeWidth={Math.max(2, w * 0.035)} fill="none"
      />
      {windows.map(([wx, wy], i) => (
        <G key={i}>
          <Rect x={x + w * wx} y={top + h * wy} width={ww} height={wh} fill={lit.includes(i) ? "#F0B65C" : shutters} />
          <Path d={`M${x + w * wx + ww / 2} ${top + h * wy} v${wh}`} stroke={timber} strokeWidth={1.6} />
        </G>
      ))}
      <Path d={`M${x + w * 0.6} ${y} V${top + h * 0.62} Q${x + w * 0.73} ${top + h * 0.5} ${x + w * 0.86} ${top + h * 0.62} V${y}Z`} fill="#241F20" />
      <Rect x={x + w * 0.62} y={top} width={w * 0.38} height={h} fill="#000" opacity={0.12} />
    </G>
  );
}

/** A tree without leaves. (x, y) is its foot. */
export function BareTree({ x, y, size, color, flip = false }: { x: number; y: number; size: number; color: string; flip?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`} stroke={color} fill="none" strokeLinecap="round">
      <Path d="M0 0 Q-3 -50 4 -104" strokeWidth={9} />
      <Path d="M1 -58 Q-22 -84 -40 -124 M3 -84 Q24 -110 34 -152 M4 -100 Q-4 -134 -16 -166" strokeWidth={5} />
      <Path d="M-24 -90 Q-42 -96 -58 -112 M-32 -106 Q-32 -128 -42 -148 M20 -112 Q38 -118 54 -136 M29 -134 Q24 -156 28 -178 M-3 -132 Q10 -150 12 -176 M-11 -154 Q-26 -166 -32 -184" strokeWidth={2.6} />
      <Path d="M-46 -104 L-66 -104 M-38 -136 L-54 -146 M42 -126 L60 -124 M30 -150 L46 -168 M-14 -160 L-4 -184 M12 -164 L22 -186" strokeWidth={1.4} />
    </G>
  );
}

export function Sack({ x, y, size = 1, light = false }: { x: number; y: number; size?: number; light?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${size})`}>
      <Path d="M-24 0 Q-32 -30 -14 -50 Q0 -58 14 -50 Q32 -30 24 0 Q0 7 -24 0Z" fill={light ? "#A98E63" : "#857049"} />
      <Path d="M4 -52 Q30 -30 24 0 Q10 5 2 4 Q18 -26 4 -52Z" fill="#000" opacity={0.2} />
      <Path d="M-11 -50 Q-15 -62 -8 -66 Q0 -60 8 -66 Q15 -62 11 -50Z" fill={light ? "#B89C70" : "#93794F"} />
      <Path d="M-11 -51 Q0 -46 11 -51" stroke="#4E3E27" strokeWidth={3} fill="none" />
      <Path d="M-14 -36 Q-18 -20 -14 -8" stroke="#000" strokeOpacity={0.15} strokeWidth={2} fill="none" />
    </G>
  );
}

export function Barrel({ x, y, size = 1, color = "#4B3626" }: { x: number; y: number; size?: number; color?: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${size})`}>
      <Path d="M-26 0 Q-36 -36 -26 -72 H26 Q36 -36 26 0Z" fill={color} />
      <Path d="M8 -72 H26 Q36 -36 26 0 H8 Q18 -36 8 -72Z" fill="#000" opacity={0.25} />
      <Ellipse cx={0} cy={-72} rx={26} ry={6} fill="#6A4E37" />
      <Path d="M-31 -54 Q0 -46 31 -54 M-31 -18 Q0 -10 31 -18" stroke="#1C1712" strokeWidth={4} fill="none" />
    </G>
  );
}

/** The merchant's cart from the side. (x, y) is the ground under the wheel. */
export function Cart({ x, y, size, color, load = true }: { x: number; y: number; size: number; color: string; load?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${size})`}>
      {load && <Path d="M-52 -46 Q-50 -76 -30 -74 Q-20 -92 0 -80 Q18 -94 32 -76 Q52 -76 52 -46Z" fill="#7E6945" />}
      <Path d="M-64 -52 H62 L56 -26 H-56Z M56 -40 L112 -30 L111 -25 L56 -32Z" fill={color} />
      <Path d="M-60 -44 H59 M-57 -35 H57" stroke="#000" strokeOpacity={0.3} strokeWidth={2} />
      <Ellipse cx={0} cy={-22} rx={22} ry={22} stroke={color} strokeWidth={5} fill="none" />
      <Path d="M0 -44 V0 M-22 -22 H22 M-15 -37 L15 -7 M15 -37 L-15 -7" stroke={color} strokeWidth={3} />
    </G>
  );
}
