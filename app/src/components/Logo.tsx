import { tr } from "../lib/i18n";

// Sauvi's character: a cork with a face and a sommelier's bow tie (viewBox 0 0 120 170).
// The same drawing, between a gold and a red bunch of grapes on bottle green, is the app icon (public/icon.svg).
export type Mood = "wink" | "happy" | "sad" | "sleep" | "wow";
const INK = "#17221E", CORK = "#D4A574", RED = "#7B1E2E";
const EYES: Record<Mood, string> = {
  wink: `<path d="M40 70h12" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="76" cy="70" r="6" fill="${INK}"/>`,
  happy: `<circle cx="46" cy="70" r="6" fill="${INK}"/><circle cx="76" cy="70" r="6" fill="${INK}"/>`,
  sad: `<circle cx="46" cy="73" r="6" fill="${INK}"/><circle cx="76" cy="73" r="6" fill="${INK}"/><path d="M38 60l12 5M84 60l-12 5" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  sleep: `<path d="M39 71c4 4 10 4 14 0M69 71c4 4 10 4 14 0" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
  wow: `<circle cx="46" cy="70" r="7" fill="${INK}"/><circle cx="76" cy="70" r="7" fill="${INK}"/>`,
};
const MOUTH: Record<Mood, string> = {
  wink: `<path d="M48 84c7 7 17 7 24 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  happy: `<path d="M48 84c7 7 17 7 24 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  sad: `<path d="M48 92c7-7 17-7 24 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  sleep: `<path d="M54 88h12" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  wow: `<ellipse cx="60" cy="89" rx="6" ry="8" fill="${INK}"/>`,
};
export const corkSvg = (mood: Mood = "wink") =>
  `<rect x="22" y="10" width="76" height="150" rx="18" fill="${CORK}"/><path d="M34 32h18M68 32h18M34 146h22M70 146h16" stroke="#B98552" stroke-width="5" stroke-linecap="round"/>${EYES[mood]}${MOUTH[mood]}<path d="M60 116l-20-12v24zM60 116l20-12v24z" fill="${RED}"/><circle cx="60" cy="116" r="6" fill="${RED}"/>`;

/** Sauvi the cork. Decorative unless given a title. */
export function Cork({ size = 40, mood = "wink", title, className }: { size?: number; mood?: Mood; title?: string; className?: string }) {
  return (
    <svg className={className} width={Math.round(size * 120 / 170)} height={size} viewBox="0 0 120 170" role={title ? "img" : undefined}
      aria-label={title} aria-hidden={title ? undefined : true} dangerouslySetInnerHTML={{ __html: corkSvg(mood) }} />
  );
}

// A bunch of grapes: five round berries.
const bunch = (x: number, y: number, r: number, c: string) =>
  [[0, 0], [2, 0], [1, 1.7], [3, 1.7], [2, 3.4]].map(([dx, dy]) => `<circle cx="${x + dx * r}" cy="${y + dy * r}" r="${r}" fill="${c}"/>`).join("");

/** The app mark: the winking cork between a gold bunch (Sauvignon Blanc) and a red one (Cabernet), on bottle green. */
export function LogoMark({ size = 40, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: `<rect width="100" height="100" rx="24" fill="#123C30"/>${bunch(10, 16, 4.2, "#E3C65A")}${bunch(65, 16, 4.2, "#B33A4E")}<path d="M14 13l4-4M70 13l4-4" stroke="#7FA07A" stroke-width="2.4" stroke-linecap="round"/><g transform="translate(32 25) scale(.3)">${corkSvg("wink")}</g>` }} />
  );
}

/** The name: "sauvi", the dot on the i half Sauvignon Blanc gold, half Cabernet red. */
export function Wordmark({ size = 28, color }: { size?: number; color?: string }) {
  return (
    <span className="wordmark" style={{ fontSize: size, color }} aria-label={tr("Sauvi")}>
      <span aria-hidden="true">sauv<span className="wordmark-i" /></span>
    </span>
  );
}
