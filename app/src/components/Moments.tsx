// Fun moments (Corkino): small drawings with a little movement, each next to what you do next,
// never in its place. Motion stops for people who turn it off (styles.css, .mo-*).
import { useEffect, useState } from "react";
import { corkSvg, type Mood } from "./Logo";
import { tr } from "../lib/i18n";

export type MomentKind = "scan" | "spill" | "nap" | "hop" | "echo" | "cheers" | "sulk" | "wave" | "corked" | "puzzled";

const cork = (mood: Mood, x = 0, y = 0, s = 1, cls = "") =>
  `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})">${corkSvg(mood)}</g>`;
// A real wine glass (tulip bowl, thin stem, round foot), drawn in a 44x96 box and fitted to 36 wide from x, top at 14.
const GLASS = (x: number, fill = true) =>
  `<g transform="translate(${x - 3.3} 14) scale(.82)">${fill ? `<path d="M5.2 22.5C4.6 26 4.8 28.5 5.6 31 7.8 39 14 43.5 22 43.5S36.2 39 38.4 31C39.2 28.5 39.4 26 38.8 22.5Z" fill="#7B1E2E"/><ellipse cx="22" cy="22.5" rx="16.8" ry="2.6" fill="#9B2C40"/>` : ""}<path d="M11 4C7 12 3.6 20 4.4 29 5.4 38.5 13 44 22 44S38.6 38.5 39.6 29C40.4 20 37 12 33 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="22" cy="4" rx="11" ry="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 12C7.6 17 7 22 7.6 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".55"/><path d="M22 44V87" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M20.4 84.5Q21 88.2 13 89.6H31Q23 88.2 23.6 84.5Z" fill="currentColor"/><ellipse cx="22" cy="90.5" rx="14" ry="3" fill="currentColor"/></g>`;

const ART: Record<MomentKind, { box: string; svg: string }> = {
  wave: { box: "0 0 120 170", svg: cork("wink", 0, 0, 1, "mo-wave") },
  hop: { box: "0 0 120 190", svg: cork("happy", 0, 10, 1, "mo-hop") },
  nap: { box: "0 0 170 170", svg: `${cork("sleep")}<text class="mo-z" x="118" y="40" font-size="30" font-weight="800" fill="currentColor">z</text><text class="mo-z mo-z2" x="140" y="18" font-size="22" font-weight="800" fill="currentColor">z</text>` },
  sulk: { box: "0 0 120 170", svg: cork("sad", 0, 0, 1, "mo-sulk") },
  // Something went wrong (no internet, a failed read): Corkino is corked.
  corked: { box: "0 0 120 170", svg: cork("corked", 0, 0, 1, "mo-sulk") },
  // The photo couldn't be read: Corkino thinks it over, a question mark above.
  puzzled: { box: "0 0 160 170", svg: `${cork("puzzled", 0, 0, 1, "mo-tilt")}<text class="mo-q" x="112" y="52" font-size="46" font-weight="800" fill="currentColor">?</text>` },
  scan: { box: "0 0 170 170", svg: `${cork("wow")}<g class="mo-lens"><circle cx="62" cy="76" r="26" fill="#ffffff" fill-opacity=".35" stroke="#17221E" stroke-width="7"/><path d="M80 94l26 26" stroke="#17221E" stroke-width="9" stroke-linecap="round"/></g>` },
  spill: { box: "0 0 140 100", svg: `<g class="mo-tip" transform="rotate(70 40 90)">${GLASS(22, false)}</g><ellipse class="mo-puddle" cx="98" cy="88" rx="34" ry="8" fill="#7B1E2E"/>` },
  cheers: { box: "0 0 120 100", svg: `<g class="mo-clink-l">${GLASS(18)}</g><g class="mo-clink-r">${GLASS(64)}</g>` },
  echo: { box: "0 0 160 120", svg: `<path d="M20 118V60a60 60 0 0 1 120 0v58" fill="none" stroke="currentColor" stroke-width="4"/><g fill="none" stroke="currentColor" stroke-width="3" opacity=".6"><circle cx="64" cy="84" r="10"/><circle cx="96" cy="84" r="10"/><circle cx="48" cy="106" r="10"/><circle cx="80" cy="106" r="10"/><circle cx="112" cy="106" r="10"/></g>` },
};

/** One fun moment's drawing. Decorative: the words next to it say what it means. */
export function Moment({ kind, size = 56 }: { kind: MomentKind; size?: number }) {
  const a = ART[kind];
  const [, , w, h] = a.box.split(" ").map(Number);
  return <svg className={`moment mo-${kind}`} width={Math.round((size * w) / h)} height={size} viewBox={a.box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: a.svg }} />;
}

/** A short note at the bottom with its moment, gone after a few seconds (tap to close). */
export function MomentToast({ kind, text, onDone }: { kind: MomentKind; text: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }, [onDone, text]);
  return <div className="toast moment-toast" role="status" onClick={onDone}><Moment kind={kind} size={40} /><span>{text}</span></div>;
}

/** No internet: a calm note, since your wines and the list still work on the phone. */
export function OfflineNote() {
  const [off, setOff] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(false), down = () => setOff(true);
    addEventListener("online", on); addEventListener("offline", down);
    return () => { removeEventListener("online", on); removeEventListener("offline", down); };
  }, []);
  if (!off) return null;
  return <div className="offline-note" role="status"><Moment kind="corked" size={32} /><span>{tr("No internet. I still know your wines.")}</span></div>;
}
