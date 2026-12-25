// The glass on Home. Two things a finger can do, as with a real glass:
// - swirl: draw circles on it and the wine sloshes; every turn and a half counts as one "sniff";
// - pour: drag up or down and the glass fills; how full it is answers "How much did you enjoy it?".
// The shape fits the wine (see lib/glass) and reshapes smoothly when the wine changes.
// Keyboard: Enter or Space swirls; in pour mode the arrow keys move between the four marks.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { GLASSES, POUR, fillRange, liquid, mixShape, outline, pathOf, pourStep, type GlassKind } from "../lib/glass";
import { tr } from "../lib/i18n";

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const TURN = Math.PI * 1.5;

export function WineGlass({ kind, colour, fill, mode, label, onSniff, onPour, onPourEnd, empty }: {
  kind: GlassKind;
  colour: string;
  /** 0–1. */
  fill: number;
  mode: "swirl" | "pour";
  label: string;
  /** Called once per turn and a half of swirling. */
  onSniff: () => void;
  /** While pouring: the mark (0–3) under the finger. */
  onPour: (step: number) => void;
  onPourEnd: () => void;
  /** No wine yet: draw the glass dashed and empty. */
  empty?: boolean;
}) {
  const [shape, setShape] = useState(GLASSES[kind].c);
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const [, redraw] = useState(0);
  const motion = useRef({ spin: 0, energy: 0, total: 0, last: null as number | null, raf: 0, morph: 0, pouring: false });

  // Reshape to the new wine's glass.
  useEffect(() => {
    const to = GLASSES[kind].c, from = shapeRef.current, m = motion.current;
    cancelAnimationFrame(m.morph);
    if (reduced()) return setShape(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 450), e = 1 - Math.pow(1 - k, 3);
      setShape(mixShape(from, to, e));
      if (k < 1) m.morph = requestAnimationFrame(step);
    };
    m.morph = requestAnimationFrame(step);
  }, [kind]);
  useEffect(() => () => { cancelAnimationFrame(motion.current.raf); cancelAnimationFrame(motion.current.morph); }, []);

  const { top, bottom } = fillRange(shape);
  const centreY = (shape[1] + shape[7]) / 2;

  function settle() { // the wave dies down after the finger stops
    const m = motion.current;
    if (m.raf || reduced()) return;
    const step = () => {
      m.energy *= 0.95;
      m.spin += 0.06 * m.energy;
      redraw((n) => n + 1);
      if (m.energy > 0.01) m.raf = requestAnimationFrame(step);
      else { m.raf = 0; m.energy = 0; redraw((n) => n + 1); }
    };
    m.raf = requestAnimationFrame(step);
  }
  function addSwirl(d: number) {
    const m = motion.current, before = Math.floor(m.total / TURN);
    m.spin += d;
    m.total += Math.abs(d);
    m.energy = reduced() ? 0 : Math.min(1, m.energy + Math.abs(d) * 0.5);
    if (Math.floor(m.total / TURN) > before) onSniff();
    redraw((n) => n + 1);
    settle();
  }
  const at = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 220) / r.width, y: ((e.clientY - r.top) * 290) / r.height };
  };
  const pourAt = (y: number) => onPour(pourStep((bottom - y) / (bottom - top)));

  function down(e: PointerEvent<SVGSVGElement>) {
    if (empty) return;
    e.currentTarget.dataset.pointer = "1"; // touched, not tabbed to: no focus ring
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = at(e), m = motion.current;
    m.last = Math.atan2(p.y - centreY, p.x - 110);
    if (mode === "pour") { m.pouring = true; pourAt(p.y); }
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const m = motion.current;
    if (m.last === null) return;
    const p = at(e);
    if (mode === "pour") return pourAt(p.y);
    const a = Math.atan2(p.y - centreY, p.x - 110);
    let d = a - m.last;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    m.last = a;
    addSwirl(d);
  }
  function up() {
    const m = motion.current;
    m.last = null;
    if (m.pouring) { m.pouring = false; onPourEnd(); }
  }
  function key(e: KeyboardEvent<SVGSVGElement>) {
    delete e.currentTarget.dataset.pointer;
    if (empty) return;
    if (mode === "swirl" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); addSwirl(TURN); }
    if (mode === "pour" && ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].includes(e.key)) {
      e.preventDefault();
      const now = pourStep(fill), next = Math.max(0, Math.min(3, now + (e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : -1)));
      onPour(next);
      onPourEnd();
    }
  }

  const m = motion.current;
  const pts = outline(shape);
  const level = bottom - fill * (bottom - top);
  const tilt = Math.sin(m.spin * 2) * m.energy * 18;
  const wine = empty ? { body: "", surface: "" } : liquid(pts, level, tilt);
  const left = pts.slice(0, 25);
  const rightX = (y: number) => pts.filter((p) => p[0] > 110).reduce((b, p) => (Math.abs(p[1] - y) < Math.abs(b[1] - y) ? p : b), pts[pts.length - 1])[0];
  const step = pourStep(fill);
  const bubbles = kind === "sparkling" && !empty && !reduced();

  return (
    <svg className="wine-glass" viewBox="0 0 220 290" width="220" height="290" tabIndex={empty ? -1 : 0}
      role={mode === "pour" ? "slider" : "button"} aria-label={label}
      aria-valuemin={mode === "pour" ? 1 : undefined} aria-valuemax={mode === "pour" ? 4 : undefined}
      aria-valuenow={mode === "pour" ? step + 1 : undefined} aria-valuetext={mode === "pour" ? tr(POUR[step].label) : undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      style={{ touchAction: "none", cursor: empty ? "default" : mode === "pour" ? "ns-resize" : "grab" }}>
      {wine.body && <path d={wine.body} fill={colour} />}
      {bubbles && [104, 112, 108, 116].map((x, n) => (
        <circle key={n} className="glass-bubble" cx={x} cy={bottom - 6} r={1.6} fill="#fff" fillOpacity={0.75} style={{ animationDelay: `${n * 0.6}s` }} />
      ))}
      {wine.surface && <path d={wine.surface} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />}
      <path d={pathOf(pts)} fill={empty ? "rgba(255,250,242,.6)" : "none"} stroke="currentColor" strokeOpacity={0.55} strokeWidth={2} strokeDasharray={empty ? "6 5" : undefined} />
      <ellipse cx={110} cy={shape[1]} rx={110 - shape[0]} ry={5} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth={1.5} />
      <path d={pathOf(left.slice(3, 17).map(([x, y]) => [x + 10, y]))} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={4} strokeLinecap="round" />
      <path d={`M110 ${bottom.toFixed(1)} L110 260`} stroke="currentColor" strokeOpacity={0.5} strokeWidth={3} />
      <ellipse cx={110} cy={266} rx={GLASSES[kind].base} ry={7} fill="var(--card, #fffaf2)" stroke="currentColor" strokeOpacity={0.5} strokeWidth={2} />
      {mode === "pour" && !empty && POUR.map((p, k) => {
        const y = bottom - p.fill * (bottom - top), x = rightX(y);
        return <path key={k} d={`M${(x + 6).toFixed(1)} ${y.toFixed(1)} L${(x + 16).toFixed(1)} ${y.toFixed(1)}`} stroke="currentColor" strokeOpacity={k <= step ? 0.8 : 0.25} strokeWidth={2} />;
      })}
    </svg>
  );
}
