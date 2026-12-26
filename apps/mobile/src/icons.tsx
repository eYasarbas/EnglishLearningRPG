import Svg, { Path } from "react-native-svg";
import { color } from "./theme";

const PATHS = {
  /** A book with a mark, for the words. */
  book: "M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h11 M10 4.5v6l2.2-1.7 2.2 1.7v-6",
  /** Lines of text, for what was said. */
  past: "M4 6h12 M4 11h16 M4 16h9 M17 15v4.5 M17 19.5l-2.4-2.4 M17 19.5l2.4-2.4",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Path d={PATHS[name]} stroke={color.text} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
