// Fun moments (Corkino): small drawings with a little movement, each next to what you do next,
// never in its place. Motion stops for people who turn it off (styles.css, .mo-*).
import { useEffect, useState } from "react";
import { corkSvg, type Mood } from "./Logo";
import { tr } from "../lib/i18n";

export type MomentKind = "scan" | "spill" | "nap" | "hop" | "echo" | "cheers" | "sulk" | "wave";

const cork = (mood: Mood, x = 0, y = 0, s = 1, cls = "") =>
  `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})">${corkSvg(mood)}</g>`;
const GLASS = (x: number, fill = true) =>
  `<path d="M${x} 20h36c0 26-8 40-18 40s-18-14-18-40z" fill="none" stroke="currentColor" stroke-width="4"/>${fill ? `<path d="M${x + 3} 34h30c-2 14-7 22-15 22s-13-8-15-22z" fill="#7B1E2E"/>` : ""}<path d="M${x + 18} 60v28M${x + 6} 90h24" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`;

const ART: Record<MomentKind, { box: string; svg: string }> = {
  wave: { box: "0 0 120 170", svg: cork("wink", 0, 0, 1, "mo-wave") },
  hop: { box: "0 0 120 190", svg: cork("happy", 0, 10, 1, "mo-hop") },
  nap: { box: "0 0 170 170", svg: `${cork("sleep")}<text class="mo-z" x="118" y="40" font-size="30" font-weight="800" fill="currentColor">z</text><text class="mo-z mo-z2" x="140" y="18" font-size="22" font-weight="800" fill="currentColor">z</text>` },
  sulk: { box: "0 0 120 170", svg: cork("sad", 0, 0, 1, "mo-sulk") },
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
  return <div className="offline-note" role="status"><Moment kind="nap" size={32} /><span>{tr("No internet. I still know your wines.")}</span></div>;
}
