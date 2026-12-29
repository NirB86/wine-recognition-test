import { tr } from "../lib/i18n";

// Corkino's character: a cork with a face and a sommelier's bow tie (viewBox 0 0 120 170).
// The same drawing, its bottom stained red, on bottle green is the app icon (public/icon.svg).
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

/** Corkino the cork. Decorative unless given a title. */
export function Cork({ size = 40, mood = "wink", title, className }: { size?: number; mood?: Mood; title?: string; className?: string }) {
  return (
    <svg className={className} width={Math.round(size * 120 / 170)} height={size} viewBox="0 0 120 170" role={title ? "img" : undefined}
      aria-label={title} aria-hidden={title ? undefined : true} dangerouslySetInnerHTML={{ __html: corkSvg(mood) }} />
  );
}

/** The app mark: the winking cork on bottle green, its bottom stained red from the wine, with two drops beside it. */
export function LogoMark({ size = 40, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: `<rect width="100" height="100" rx="24" fill="#123C30"/><g transform="translate(30 16) scale(.4)">${corkSvg("wink")}<path d="M22 140C34 134 46 144 60 138S86 140 98 136V142Q98 160 80 160H40Q22 160 22 142Z" fill="#B33A4E"/></g><circle cx="80" cy="26" r="4.5" fill="#B33A4E"/><circle cx="86" cy="37" r="2.6" fill="#B33A4E" opacity=".7"/>` }} />
  );
}

/** The name: "corkino", the last o in wine red: the stain a cork gets from the wine. */
export function Wordmark({ size = 28, color }: { size?: number; color?: string }) {
  return (
    <span className="wordmark" style={{ fontSize: size, color }} aria-label={tr("Corkino")}>
      <span aria-hidden="true">corkin<span className="wordmark-o">o</span></span>
    </span>
  );
}
