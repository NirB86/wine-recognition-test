// The aroma wheel: drag or fling it and it slows down and stops on a family of tastes, under the
// pointer at the top. The arrows beside it, and the arrow keys on the wheel, turn it one step.
// Labels stay upright however it turns. Under reduced motion it moves without gliding.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FAMILIES, familyAt } from "../lib/wheel";
import { tr } from "../lib/i18n";

const N = FAMILIES.length, STEP = 360 / N, C = 150, R = 142, HUB = 50;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const pt = (deg: number, r: number) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];

function sector(i: number) {
  const a = (i - 0.5) * STEP, b = (i + 0.5) * STEP;
  const [x1, y1] = pt(a, R), [x2, y2] = pt(b, R), [x3, y3] = pt(b, HUB), [x4, y4] = pt(a, HUB);
  return `M${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${HUB} ${HUB} 0 0 0 ${x4} ${y4} Z`;
}
/** Two short lines for a long name ("Oak &" / "vanilla"). */
function lines(name: string): string[] {
  const at = name.lastIndexOf(" ");
  return name.length > 7 && at > 0 ? [name.slice(0, at), name.slice(at + 1)] : [name];
}

export function AromaWheel({ index, onChange }: { index: number; onChange: (i: number) => void }) {
  const [rot, setRot] = useState(-index * STEP);
  const rotRef = useRef(rot);
  rotRef.current = rot;
  const m = useRef({ last: null as number | null, vel: 0, t: 0, raf: 0, moved: 0 });
  useEffect(() => () => cancelAnimationFrame(m.current.raf), []);

  const at = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) * 300) / r.width - C, y = ((e.clientY - r.top) * 300) / r.height - C;
    return (Math.atan2(x, -y) * 180) / Math.PI;
  };
  function glideTo(target: number) {
    cancelAnimationFrame(m.current.raf);
    if (reduced()) { setRot(target); onChange(familyAt(target)); return; }
    const from = rotRef.current, t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 280), e = 1 - Math.pow(1 - k, 3);
      setRot(from + (target - from) * e);
      if (k < 1) m.current.raf = requestAnimationFrame(step); else onChange(familyAt(target));
    };
    m.current.raf = requestAnimationFrame(step);
  }
  const snap = (r: number) => glideTo(Math.round(r / STEP) * STEP);
  function coast() { // keep turning with the fling's speed, slowing down, then settle on a family
    let v = m.current.vel;
    if (reduced() || Math.abs(v) < 0.05) return snap(rotRef.current);
    const step = () => {
      v *= 0.94;
      setRot((r) => (rotRef.current = r + v * 16));
      if (Math.abs(v) > 0.05) m.current.raf = requestAnimationFrame(step); else snap(rotRef.current);
    };
    m.current.raf = requestAnimationFrame(step);
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    cancelAnimationFrame(m.current.raf);
    e.currentTarget.dataset.pointer = "1";
    e.currentTarget.setPointerCapture?.(e.pointerId);
    Object.assign(m.current, { last: at(e), vel: 0, t: performance.now(), moved: 0 });
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const s = m.current;
    if (s.last === null) return;
    const a = at(e), now = performance.now();
    let d = a - s.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    s.vel = d / Math.max(1, now - s.t); // degrees per ms
    s.last = a; s.t = now; s.moved += Math.abs(d);
    setRot((r) => r + d);
  }
  function up() {
    const s = m.current;
    if (s.last === null) return;
    s.last = null;
    if (performance.now() - s.t > 80) s.vel = 0; // held still before letting go: no fling
    coast();
  }
  const turn = (by: number) => snap(Math.round(rotRef.current / STEP) * STEP - by * STEP);
  function key(e: KeyboardEvent<SVGSVGElement>) {
    delete e.currentTarget.dataset.pointer;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); turn(1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); turn(-1); }
  }

  const now = familyAt(rot);
  return (
    <div className="wheel-wrap">
      <svg className="wheel-pointer" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path d="M0 0h22L11 16z" fill="currentColor" /></svg>
      <div className="row" style={{ alignItems: "center", justifyContent: "center", gap: 4 }}>
        <button className="wheel-step" onClick={() => turn(-1)} aria-label={tr("Previous taste")}>‹</button>
        <svg className="aroma-wheel" viewBox="0 0 300 300" width="300" height="300" tabIndex={0} role="slider"
          aria-label={tr("Taste wheel: drag to spin it")} aria-valuemin={1} aria-valuemax={N} aria-valuenow={now + 1} aria-valuetext={tr(FAMILIES[now].name)}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} style={{ touchAction: "none" }}>
          <g transform={`rotate(${rot} ${C} ${C})`}>
            {FAMILIES.map((f, i) => <path key={f.id} d={sector(i)} fill={f.colour} stroke="var(--bg)" strokeWidth={2} />)}
            {FAMILIES.map((f, i) => {
              const [x, y] = pt(i * STEP, (R + HUB) / 2 + 4), ls = lines(tr(f.name));
              return (
                <text key={f.id} x={x} y={y} transform={`rotate(${-rot} ${x} ${y})`} textAnchor="middle" fill={f.ink}
                  fontSize="13" fontWeight="600" style={{ pointerEvents: "none" }}>
                  {ls.map((l, k) => <tspan key={k} x={x} dy={k === 0 ? (ls.length > 1 ? -2 : 5) : 15}>{l}</tspan>)}
                </text>
              );
            })}
          </g>
          <circle cx={C} cy={C} r={HUB - 2} fill="var(--surface)" />
          <text x={C} y={C + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--text)" style={{ pointerEvents: "none" }}>
            {lines(tr(FAMILIES[now].name)).map((l, k, all) => <tspan key={k} x={C} dy={k === 0 ? (all.length > 1 ? -4 : 0) : 17}>{l}</tspan>)}
          </text>
        </svg>
        <button className="wheel-step" onClick={() => turn(1)} aria-label={tr("Next taste")}>›</button>
      </div>
    </div>
  );
}
