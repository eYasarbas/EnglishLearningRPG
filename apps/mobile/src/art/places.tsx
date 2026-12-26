import type { ReactElement, ReactNode } from "react";
import { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { BareTree, Barrel, Cart, Fade, Glow, House, Sack } from "./shapes";

const MIST = "#B9B7BE";

/** The square and the street share the same grey morning. */
function Village({ id }: { id: string }) {
  return (
    <>
      <Fade id={`${id}-sky`} height={330} list={[[0, "#39435A"], [0.5, "#77788A"], [1, "#C3A894"]]} />
      <Glow id={`${id}-sun`} x={196} y={262} r={170} ry={110} color="#F3C896" strength={0.75} />
      <Path d="M170 306 V178 L186 132 L202 178 V306Z" fill="#6C6A78" />
      <Path d="M186 132 V118 M180 124 H192" stroke="#6C6A78" strokeWidth={2.4} />
      <Rect x={181} y={196} width={10} height={18} fill="#4E4C5B" />
      <Path d="M134 306 V262 L160 240 L186 262 V306Z M204 306 V256 L226 238 L250 256 V306Z" fill="#7C7682" />
      <Fade id={`${id}-mist`} y={210} height={110} list={[[0, MIST, 0], [0.75, MIST, 0.5], [1, MIST, 0.2]]} />
    </>
  );
}

function Cobbles({ id, y = 300 }: { id: string; y?: number }) {
  return (
    <>
      <Fade id={`${id}-ground`} y={y} height={480} list={[[0, "#7B7068"], [0.22, "#544C48"], [1, "#242124"]]} />
      <Path
        d={`M60 ${y + 26} q16 -7 32 0 M130 ${y + 18} q14 -6 28 0 M214 ${y + 24} q16 -7 32 0 M20 ${y + 56} q24 -10 48 0 M108 ${y + 50} q22 -9 44 0 M196 ${y + 56} q24 -10 48 0 M280 ${y + 50} q22 -9 44 0 M52 ${y + 92} q30 -13 60 0 M150 ${y + 98} q30 -13 60 0 M250 ${y + 92} q30 -13 60 0`}
        stroke="#2F2A2B" strokeOpacity={0.45} strokeWidth={3} fill="none"
      />
    </>
  );
}

const Market = ({ id }: { id: string }) => (
  <>
    <Village id={id} />
    <House x={-34} y={318} w={128} h={132} wall="#8B7A69" roof="#40353A" timber="#3A2E2B" lit={[1]} />
    <House x={270} y={322} w={130} h={146} wall="#7E6F64" roof="#392F36" timber="#352A29" />
    <Cobbles id={id} />
    <Path d="M262 238 L352 226 L366 252 L252 262Z" fill="#8A3F36" />
    <Path d="M285 235 L280 259 M307 232 L305 257 M330 229 L332 255" stroke="#C9A98A" strokeWidth={7} strokeOpacity={0.75} />
    <Path d="M262 260 V330 M352 250 V332" stroke="#33292A" strokeWidth={4} />
  </>
);

/** Whoever stands in the door is drawn before the things in front. */
const Warehouse = ({ children }: { children?: ReactNode }) => (
  <>
    <Fade id="house-wall" list={[[0, "#14161E"], [0.5, "#2B2A30"], [1, "#0E0F14"]]} />
    <Path d="M20 0 V420 M62 0 V420 M106 0 V420 M150 0 V420 M212 0 V420 M256 0 V420 M300 0 V420 M342 0 V420" stroke="#191A20" strokeWidth={4} />
    <Path d="M-10 78 L180 14 L370 78 V94 L180 32 L-10 94Z M60 60 V380 H74 V56Z M288 56 V380 H302 V60Z" fill="#1A1614" />
    <Rect x={138} y={122} width={86} height={224} fill="#0D0D11" /><Rect x={196} y={128} width={24} height={218} fill="#E8C48B" />
    <Glow id="house-door" x={206} y={232} r={190} ry={210} color="#F2C987" strength={0.62} />
    <Path d="M196 128 L220 128 L330 780 H60Z" fill="#F2C987" opacity={0.12} />
    <Path d="M138 122 H196 V346 H138Z" fill="#2C211B" /><Path d="M152 122 V346 M170 122 V346 M138 172 H196 M138 296 H196" stroke="#19120F" strokeWidth={3} />
    <Fade id="house-floor" y={346} height={434} list={[[0, "#3B3230"], [0.4, "#1D1B1F"], [1, "#0D0E12"]]} />
    {children}
    <Barrel x={24} y={366} size={1.25} /><Barrel x={82} y={352} size={0.95} color="#3F2E22" /><Barrel x={34} y={282} size={0.95} color="#3C2B20" />
    <Barrel x={336} y={370} size={1.3} /><Barrel x={276} y={352} size={0.95} color="#3A2A1F" /><Barrel x={330} y={280} size={0.9} color="#3F2E22" />
    <Sack x={262} y={398} size={1.1} />
  </>
);

/** He fills the door. The light is behind him, so only his edges can be seen. */
const Rolf = () => (
  <G>
    <Path d="M196 124 H224 V346 H196Z" fill="#E8C48B" />
    <Path d="M96 366 Q92 232 116 206 Q136 190 160 186 L164 172 H196 L200 186 Q224 190 244 206 Q268 232 264 366Z" fill="#15131A" />
    <Path d="M152 144 Q150 112 180 110 Q210 112 208 144 Q208 178 180 180 Q152 178 152 144Z" fill="#1B171C" />
    <Path d="M150 136 Q152 104 180 103 Q208 104 210 136 Q180 122 150 136Z" fill="#0F0D12" />
    <Path d="M208 142 Q210 176 186 180 M200 187 Q226 191 245 207 Q268 234 264 364" stroke="#F2C987" strokeOpacity={0.75} strokeWidth={3} fill="none" strokeLinecap="round" />
    <Path d="M126 258 Q180 288 234 258 M124 274 Q180 304 236 274" stroke="#2A242B" strokeWidth={9} fill="none" strokeLinecap="round" />
    <Path d="M170 143 h7 M188 143 h7" stroke="#D9A86A" strokeWidth={2.4} strokeLinecap="round" />
  </G>
);

/** A guard with a spear. (x) is where he stands. */
const Guard = ({ x, flip = false }: { x: number; flip?: boolean }) => (
  <G transform={`translate(${x} 0) scale(${flip ? -1 : 1} 1)`}>
    <Path d="M38 96 V420" stroke="#2A2322" strokeWidth={5} /><Path d="M38 66 L46 98 L38 106 L30 98Z" fill="#A9AFBA" />
    <Path d="M-40 420 Q-44 262 -26 238 L-8 226 H8 L26 238 Q42 262 38 420Z" fill="#5B2F2F" />
    <Path d="M-26 238 Q0 262 26 238 L22 300 Q0 316 -22 300Z" fill="#757C88" /><Path d="M0 250 V310" stroke="#535965" strokeWidth={3} />
    <Path d="M24 246 Q42 262 40 292 L28 296 Q30 270 20 258Z" fill="#4A2527" />
    <Path d="M-15 196 Q-16 226 0 230 Q16 226 15 196Z" fill="#BE9271" />
    <Path d="M-24 202 Q-22 164 0 160 Q22 164 24 202 Q0 192 -24 202Z" fill="#8C939F" /><Path d="M-30 204 Q0 190 30 204 Q0 198 -30 204Z" fill="#5E6470" />
    <Path d="M-8 206 h5 M4 206 h5" stroke="#241A18" strokeWidth={2.6} strokeLinecap="round" /><Path d="M-6 220 h12" stroke="#5A3A30" strokeWidth={2.6} />
  </G>
);

const Street = ({ children }: { children?: ReactNode }) => (
  <>
    <Village id="street" />
    <Cobbles id="street" />
    <House x={96} y={312} w={58} h={72} wall="#857A74" roof="#4C4550" timber="#4A4043" />
    <House x={222} y={312} w={58} h={78} wall="#80746D" roof="#4A434D" timber="#4A4043" lit={[0]} />
    <House x={-58} y={342} w={148} h={190} wall="#8A7867" roof="#3B3138" timber="#372B29" />
    <House x={282} y={346} w={148} h={204} wall="#79695E" roof="#352C34" timber="#322726" />
    <Path d="M90 206 L122 210 L120 232 L92 230Z" fill="#4D3A2C" /><Path d="M88 204 H124" stroke="#241D1D" strokeWidth={3} />
    <Path d="M98 224 q8 -12 16 0" stroke="#C9A25E" strokeWidth={2.4} fill="none" />
    {children}
  </>
);

/** Backgrounds by location id. */
export const PLACES: Record<string, ReactElement> = {
  village_road: (
    <>
      <Fade id="road-sky" height={360} list={[[0, "#28324B"], [0.45, "#5F6179"], [0.8, "#C4937A"], [1, "#EBBE8E"]]} />
      <Glow id="road-sun" x={262} y={286} r={190} ry={130} color="#FFD9A0" strength={0.9} />
      <Path d="M0 96 Q80 84 150 98 T330 90 M40 136 Q130 124 230 138 M190 170 Q260 160 340 172" stroke="#D8B7A4" strokeOpacity={0.35} strokeWidth={7} fill="none" strokeLinecap="round" />
      <Path d="M-10 298 Q60 262 140 284 T370 268 V420 H-10Z" fill="#6D6A78" />
      <Path d="M86 282 V254 L93 238 L100 254 V282Z M104 284 L116 270 L128 284Z M66 284 L76 272 L88 284Z" fill="#5A586A" />
      <Path d="M-10 322 Q110 288 220 312 T370 300 V460 H-10Z" fill="#4B4A50" />
      <Fade id="road-mist" y={258} height={96} list={[[0, "#E3C4AC", 0], [0.6, "#E3C4AC", 0.42], [1, "#E3C4AC", 0]]} />
      <Fade id="road-ground" y={340} height={440} list={[[0, "#4A4443"], [0.35, "#2E2C2E"], [1, "#191A1F"]]} />
      <Path d="M176 330 Q184 322 200 330 L330 780 H10Z" fill="#6A5849" />
      <Path d="M182 336 Q150 440 80 780 M194 336 Q214 440 262 780" stroke="#3E332C" strokeWidth={9} strokeOpacity={0.7} fill="none" />
      <Path d="M148 424 Q176 412 200 424 Q176 436 148 424Z M196 372 Q210 367 222 373 Q210 379 196 372Z" fill="#E8B98E" opacity={0.65} />
      <Path d="M0 352 l10 -14 l6 14 l8 -20 l6 20 M322 356 l8 -18 l7 18 l9 -13 l6 13" stroke="#2A2828" strokeWidth={3} fill="none" />
      <BareTree x={44} y={366} size={1.35} color="#211F26" />
      <BareTree x={338} y={350} size={0.95} color="#2B2830" flip />
    </>
  ),
  village_street: <Street />,
  village_guards: <Street><Guard x={62} /><Guard x={300} flip /></Street>,
  the_well: (
    <>
      <Village id="well" />
      <House x={-50} y={322} w={120} h={128} wall="#857566" roof="#3E343A" timber="#392D2B" />
      <Cobbles id="well" />
      <BareTree x={322} y={336} size={1.3} color="#29252C" flip />
      <Path d="M58 236 Q170 262 306 226" stroke="#D3C6B4" strokeWidth={2} fill="none" />
      <Path d="M84 243 l34 5 l-2 44 l-34 -4z M132 249 l22 2 l3 34 l-26 -1z" fill="#D9D0C1" opacity={0.92} />
      <Path d="M226 246 l34 -5 l3 40 l-34 6z" fill="#7F93A6" opacity={0.95} />
      <Path d="M222 396 V330 H338 V396 Q280 414 222 396Z" fill="#6A6468" />
      <Path d="M222 352 Q280 364 338 352 M222 374 Q280 388 338 374 M250 334 V356 M296 334 V358 M268 360 V380 M314 356 V378 M238 356 V376" stroke="#3E3A40" strokeWidth={2.4} fill="none" />
      <Ellipse cx={280} cy={330} rx={58} ry={11} fill="#8A8487" /><Ellipse cx={280} cy={330} rx={45} ry={7} fill="#17171D" />
      <Path d="M232 330 V268 M328 330 V268" stroke="#4A382B" strokeWidth={7} />
      <Path d="M214 272 L280 230 L346 272Z" fill="#54413A" /><Path d="M280 230 L346 272 H296Z" fill="#000" opacity={0.2} />
      <Path d="M280 272 V312" stroke="#C7B69B" strokeWidth={2} /><Path d="M270 312 h20 l-3 18 h-14z" fill="#7A5C3F" />
    </>
  ),
  the_church: (
    <>
      <Fade id="church-wall" list={[[0, "#1C1E2C"], [0.45, "#3A3844"], [1, "#17161C"]]} />
      <Path d="M-10 420 V170 Q10 60 70 20 Q40 90 44 420Z M370 420 V170 Q350 60 290 20 Q320 90 316 420Z" fill="#26252F" />
      <Path d="M44 420 Q40 90 70 20 M316 420 Q320 90 290 20" stroke="#5B5764" strokeWidth={5} fill="none" />
      <Path d="M126 262 V128 Q132 70 180 38 Q228 70 234 128 V262Z" fill="#12131B" />
      <Path d="M134 256 V130 Q139 80 180 50 Q221 80 226 130 V256Z" fill="#5B7FA8" />
      <Path d="M134 256 V200 L180 168 L226 200 V256Z" fill="#B9543F" />
      <Path d="M150 256 V214 L180 192 L210 214 V256Z" fill="#E2A64E" />
      <Circle cx={180} cy={118} r={24} fill="#E9C779" /><Path d="M168 118 q12 -16 24 0 q-6 10 -12 10 q-6 0 -12 -10z" fill="#8A4A36" />
      <Path d="M180 50 V256 M134 160 H226 M134 208 H226" stroke="#12131B" strokeWidth={4} />
      <Glow id="church-window" x={180} y={160} r={190} color="#F2C987" strength={0.42} />
      <Path d="M136 256 L40 560 H250 L226 256Z" fill="#F2C987" opacity={0.1} />
      <Fade id="church-floor" y={330} height={450} list={[[0, "#3A343A"], [0.4, "#211E24"], [1, "#131218"]]} />
      <Path d="M-10 372 H92 V392 H-10Z M268 372 H370 V392 H268Z M6 392 V470 M80 392 V470 M280 392 V470 M354 392 V470" fill="#2A1F1B" stroke="#1B1412" strokeWidth={6} />
      <Glow id="church-candles" x={52} y={296} r={95} color="#FFB65A" strength={0.7} />
      <Glow id="church-candle" x={312} y={302} r={80} color="#FFB65A" strength={0.6} />
      {[[30, 334, 40], [48, 334, 30], [66, 334, 46], [302, 340, 36], [320, 340, 26]].map(([x, y, h]) => (
        <G key={x}>
          <Rect x={x! - 4} y={y! - h!} width={8} height={h!} fill="#E9DCC0" />
          <Path d={`M${x} ${y! - h! - 16} q7 10 0 15 q-7 -5 0 -15z`} fill="#FFD98A" />
        </G>
      ))}
      <Path d="M14 336 H84 V342 H14Z M288 342 H336 V348 H288Z" fill="#6D6470" />
    </>
  ),
  the_inn: (
    <>
      <Fade id="inn-wall" list={[[0, "#2A1B17"], [0.4, "#6B4430"], [1, "#1D1312"]]} />
      <Path d="M-10 42 H370 V62 H-10Z M-10 112 H370 V124 H-10Z M52 0 L70 420 H86 L68 0Z M296 0 L284 420 H300 L312 0Z" fill="#24170F" />
      <Rect x={98} y={150} width={66} height={78} fill="#1B1210" /><Rect x={103} y={155} width={56} height={68} fill="#4B607E" />
      <Path d="M131 155 V223 M103 189 H159" stroke="#1B1210" strokeWidth={4} /><Path d="M103 210 Q128 200 159 212 V223 H103Z" fill="#7F8CA0" />
      <Path d="M-10 196 H48 M-10 246 H48" stroke="#3A251A" strokeWidth={7} />
      <Path d="M0 192 v-20 h14 v20z M20 192 v-26 q6 -8 12 0 v26z M4 242 v-24 h12 v24z M24 242 v-18 h16 v18z" fill="#A9794B" />
      <Path d="M214 356 V196 Q276 160 338 196 V356Z" fill="#40322E" /><Path d="M230 356 V218 Q276 190 322 218 V356Z" fill="#140C0B" />
      <Path d="M220 214 h18 M222 246 h14 M318 224 h16 M320 262 h14 M218 290 h14 M322 302 h14" stroke="#2A1F1D" strokeWidth={3} />
      <Glow id="inn-fire" x={276} y={318} r={210} color="#FF9A3C" strength={0.75} />
      <Path d="M250 352 Q238 316 262 292 Q262 312 274 306 Q272 278 290 262 Q288 292 304 306 Q316 330 302 352Z" fill="#F98B2C" />
      <Path d="M262 352 Q256 330 272 316 Q274 330 282 324 Q284 308 290 302 Q292 324 298 334 Q300 346 292 352Z" fill="#FFD56B" />
      <Path d="M276 204 V244" stroke="#0E0908" strokeWidth={3} /><Path d="M248 244 H304 Q304 286 276 286 Q248 286 248 244Z" fill="#221A1A" />
      <Path d="M262 238 q-8 -14 2 -26 M280 236 q8 -14 0 -28 M294 238 q8 -12 0 -22" stroke="#E9D2B4" strokeOpacity={0.35} strokeWidth={4} fill="none" />
      <Fade id="inn-floor" y={356} height={424} list={[[0, "#4A2F20"], [0.35, "#2A1B15"], [1, "#130D0D"]]} />
      <Path d="M-10 402 H176 V420 H-10Z" fill="#7A4F31" /><Path d="M-10 420 H176 V430 H-10Z" fill="#3E281B" />
      <Path d="M34 402 q-2 -20 0 -22 h26 q2 2 0 22z" fill="#8A6039" /><Path d="M96 402 q-14 -16 -14 -18 h48 q0 2 -14 18z" fill="#B68A58" />
    </>
  ),
  village_market: (
    <>
      <Market id="market" />
      <Sack x={34} y={348} /><Sack x={316} y={352} size={1.05} />
      <Sack x={76} y={362} size={1.1} light /><Sack x={264} y={360} /><Sack x={22} y={384} size={1.15} /><Sack x={338} y={390} size={1.2} light />
    </>
  ),
  village_market_empty: (
    <>
      <Market id="market-empty" />
      <Cart x={196} y={312} size={0.42} color="#3C2E28" />
      <Path d="M150 330 Q180 316 214 318 M120 372 Q176 338 222 322" stroke="#2F2826" strokeWidth={4} strokeOpacity={0.6} fill="none" />
      <Path d="M64 380 l22 -5 l5 14 l-22 6z" fill="#E7DCC3" /><Path d="M72 378 l5 14" stroke="#B9AB8C" strokeWidth={1.6} />
    </>
  ),
  warehouse: <Warehouse />,
  warehouse_guarded: <Warehouse><Rolf /></Warehouse>,
  inn_yard: (
    <>
      <Fade id="yard-sky" height={360} list={[[0, "#0F1530"], [0.6, "#2B3556"], [1, "#55567A"]]} />
      <Glow id="yard-moon" x={76} y={104} r={120} color="#C9D6F2" strength={0.6} /><Circle cx={76} cy={104} r={19} fill="#E8EDF8" />
      <Path d="M36 50 h2 M150 40 h2 M210 78 h2 M118 160 h2 M24 176 h2 M176 128 h2" stroke="#E8EDF8" strokeWidth={2} />
      <Path d="M170 380 V172 L268 94 L380 172 V380Z" fill="#2B2836" /><Path d="M156 180 L268 84 L390 180 L380 192 L268 104 L164 194Z" fill="#1B1926" />
      <Glow id="yard-window" x={296} y={226} r={110} color="#FFB65A" strength={0.75} />
      <Rect x={274} y={200} width={44} height={50} fill="#FFC871" /><Path d="M296 200 V250 M274 225 H318" stroke="#3A2A22" strokeWidth={4} />
      <Path d="M196 380 V290 Q218 272 240 290 V380Z" fill="#17141D" />
      <Path d="M-10 330 H180 V380 H-10Z" fill="#262538" /><Path d="M8 330 V318 M38 330 V318 M68 330 V318 M98 330 V318 M128 330 V318 M158 330 V318" stroke="#262538" strokeWidth={9} />
      <Fade id="yard-ground" y={362} height={418} list={[[0, "#33324A"], [0.35, "#1C1C2B"], [1, "#0C0D15"]]} />
      <Path d="M252 372 L340 372 L390 470 H210Z" fill="#FFB65A" opacity={0.13} />
      <Cart x={78} y={398} size={1.05} color="#15141E" />
    </>
  ),
  forest: (
    <>
      <Fade id="forest-sky" list={[[0, "#16203A"], [0.3, "#4B5272"], [0.48, "#B07F6E"], [0.56, "#2A2B34"], [1, "#0D0F14"]]} />
      <Glow id="forest-light" x={190} y={318} r={190} ry={130} color="#F0B07F" strength={0.75} />
      {[24, 78, 118, 158, 214, 250, 298, 342].map((x, i) => (
        <Path key={x} d={`M${x} 390 L${x + 2} -10 H${x + 9} L${x + 12} 390Z`} fill={i % 2 ? "#4A4657" : "#545064"} opacity={0.85} />
      ))}
      <Fade id="forest-mist" y={240} height={150} list={[[0, "#D7A58D", 0], [0.6, "#D7A58D", 0.35], [1, "#D7A58D", 0]]} />
      <Path d="M-10 356 Q90 330 180 350 T370 344 V780 H-10Z" fill="#23242B" />
      <Path d="M182 348 Q168 390 206 430 T120 780 H300 Q230 520 236 440 T196 348Z" fill="#4B4142" />
      <Path d="M36 420 L30 -10 H64 L58 420Z M306 430 L300 -10 H340 L334 430Z M96 380 L94 -10 H112 L110 380Z" fill="#15161D" />
      <Path d="M56 120 Q90 96 112 60 M58 200 Q30 170 0 164 M304 150 Q270 128 250 90 M336 220 Q356 196 370 190" stroke="#15161D" strokeWidth={6} fill="none" />
      <Path d="M-10 420 q20 -30 44 -4 q20 -34 46 2 q16 -20 34 6 V460 H-10Z M250 424 q18 -28 40 -2 q22 -34 48 0 q16 -18 34 4 V460 H250Z" fill="#101218" />
    </>
  ),
  cell: (
    <>
      <Fade id="cell-wall" list={[[0, "#171A24"], [0.5, "#34363F"], [1, "#101116"]]} />
      <Path d="M0 70 H360 M0 130 H360 M0 190 H360 M0 250 H360 M0 310 H360 M60 70 V130 M180 70 V130 M300 70 V130 M110 130 V190 M250 130 V190 M50 190 V250 M310 190 V250 M120 250 V310 M240 250 V310 M70 310 V370 M200 310 V370" stroke="#22242D" strokeWidth={4} />
      <Rect x={132} y={92} width={96} height={104} fill="#0C0E15" /><Rect x={140} y={100} width={80} height={88} fill="#55658C" /><Circle cx={198} cy={124} r={11} fill="#E8EDF8" />
      <Path d="M160 98 V190 M180 98 V190 M200 98 V190" stroke="#0C0E15" strokeWidth={6} />
      <Glow id="cell-moon" x={180} y={150} r={170} color="#AFC0E6" strength={0.5} />
      <Path d="M140 188 L60 560 H280 L220 188Z" fill="#AFC0E6" opacity={0.1} />
      <Fade id="cell-floor" y={366} height={414} list={[[0, "#33343D"], [0.4, "#1B1C23"], [1, "#0D0E12"]]} />
      <Path d="M210 402 q40 -26 80 -8 q40 -10 80 14 v16 H200z" fill="#7A6A45" /><Path d="M222 400 l30 -12 M262 396 l34 -8 M300 404 l36 -10" stroke="#A4925F" strokeWidth={2.4} />
    </>
  ),
};
