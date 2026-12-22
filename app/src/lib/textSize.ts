
import { tk } from "./i18n";// The app's own text size (pinch zoom is off, so this is how to make everything bigger).
// Kept in localStorage so it applies before the first paint; some frames refuse storage: then it's per visit.
export type TextSize = "normal" | "large" | "larger";
export const TEXT_SIZES: [TextSize, string][] = [["normal", tk("Normal")], ["large", tk("Large")], ["larger", tk("Larger")]];
const SCALE: Record<TextSize, number> = { normal: 1, large: 1.12, larger: 1.25 };

export function getTextSize(): TextSize {
  try {
    const v = localStorage.getItem("text-size") as TextSize | null;
    return v && v in SCALE ? v : "normal";
  } catch {
    return "normal";
  }
}

export function applyTextSize(size: TextSize = getTextSize()) {
  try { localStorage.setItem("text-size", size); } catch { /* not allowed here */ }
  // CSS zoom scales the whole layout, so screens stay aligned at every size.
  (document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom = String(SCALE[size]);
  document.documentElement.dataset.textSize = size; // lets the CSS make room on narrow phones (styles.css)
}
