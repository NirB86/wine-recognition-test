// Region identity card (hero on wine screens, tile in lists). Drawn from the RegionHero mockup.
import { useLayoutEffect, useRef } from "react";
import { regionTheme, type RegionTheme } from "../lib/regions";

/** Shrinks a heading's font until it fits its box (no word cut, at most its line clamp), down to `min`. */
function useFitText(text: string, max: number, min: number) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      let size = max;
      el.style.fontSize = `${size}px`;
      // Too wide: a word is cut. Too tall by half a line or more: a third line is hidden by the clamp
      // (smaller overflows are the display font's tall letters, not a hidden line).
      while (size > min && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + size / 2)) {
        size -= 2;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    document.fonts?.ready.then(fit); // the display font may arrive after the first layout
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [text, max, min]);
  return ref;
}

interface Props {
  region?: string;
  country?: string;
  theme?: RegionTheme;
  size?: "hero" | "tile";
  height?: number;
  radius?: number;
  className?: string;
}

export function Flag({ t, w = 22, h = 15 }: { t: RegionTheme; w?: number; h?: number }) {
  if (t.flagArt) {
    return (
      <svg viewBox="0 0 30 20" width={w} height={h} preserveAspectRatio="none" aria-hidden="true"
        style={{ borderRadius: 2, boxShadow: "0 0 0 1px rgba(0,0,0,0.15)", flexShrink: 0, display: "inline-block" }}
        dangerouslySetInnerHTML={{ __html: t.flagArt }} />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex", flexDirection: t.flagDir, width: w, height: h, borderRadius: 2, overflow: "hidden",
        boxShadow: "0 0 0 1px rgba(0,0,0,0.15)", flexShrink: 0,
      }}
    >
      {t.flag.map((c, i) => <span key={i} style={{ flex: 1, background: c }} />)}
    </span>
  );
}

function Landscape({ t }: { t: RegionTheme }) {
  const shape = t.light ? "rgba(42,33,22,0.10)" : "rgba(255,255,255,0.10)";
  const line = t.light ? "rgba(42,33,22,0.22)" : "rgba(255,255,255,0.22)";
  const deep = t.light ? "rgba(42,33,22,0.35)" : "rgba(0,0,0,0.28)";
  const sun = t.light ? "rgba(255,255,255,0.45)" : "rgba(255,214,140,0.30)";
  switch (t.motif) {
    case "rows":
      return (
        <>
          <path d="M0 150 Q200 112 400 150 L400 260 L0 260 Z" fill={shape} />
          <g stroke={line} strokeWidth="1.5" fill="none">
            {[-220, -90, 20, 110, 180, 240, 310, 400, 520, 650].map((x) => <path key={x} d={`M200 134 L${x} 260`} />)}
          </g>
          <circle cx="352" cy="128" r="16" fill={sun} />
        </>
      );
    case "cypress":
      return (
        <>
          <circle cx="90" cy="80" r="26" fill={sun} />
          <path d="M0 185 Q100 140 200 175 T400 160 L400 260 L0 260 Z" fill={shape} />
          <path d="M0 222 Q150 188 300 214 T400 206 L400 260 L0 260 Z" fill={shape} />
          <ellipse cx="282" cy="140" rx="8" ry="38" fill={deep} />
          <ellipse cx="302" cy="150" rx="7" ry="30" fill={deep} />
          <ellipse cx="318" cy="156" rx="5.5" ry="23" fill={deep} />
          <path d="M60 236 Q120 226 170 240" stroke={line} strokeWidth="1.5" fill="none" />
        </>
      );
    case "sun":
      return (
        <>
          <circle cx="290" cy="168" r="78" fill={sun} />
          <path d="M0 172 L400 172 L400 260 L0 260 Z" fill={shape} />
          <g stroke={line} strokeWidth="1.5"><path d="M0 192 H400" /><path d="M0 212 H400" /><path d="M0 236 H400" /></g>
        </>
      );
    case "slope":
      return (
        <>
          <path d="M60 260 L400 40 L400 260 Z" fill={shape} />
          <g stroke={line} strokeWidth="1.5">
            {[[338, 80], [307, 100], [276, 120], [245, 140], [215, 160], [184, 180], [153, 200], [122, 220], [91, 240]].map(([x, y]) => (
              <path key={y} d={`M${x} ${y} H400`} />
            ))}
          </g>
          <path d="M0 226 Q70 212 120 238 T250 262" stroke={sun} strokeWidth="7" fill="none" />
        </>
      );
    case "hills":
      return (
        <>
          <circle cx="300" cy="74" r="24" fill={sun} />
          <path d="M0 158 Q120 108 240 148 T400 138 L400 260 L0 260 Z" fill={shape} />
          <path d="M0 200 Q140 164 260 194 T400 184 L400 260 L0 260 Z" fill={shape} />
          <g fill={deep}>
            <circle cx="80" cy="186" r="10" /><rect x="78.5" y="194" width="3" height="10" />
            <circle cx="112" cy="191" r="8" /><rect x="110.5" y="197" width="3" height="9" />
            <circle cx="334" cy="176" r="9" /><rect x="332.5" y="183" width="3" height="10" />
          </g>
        </>
      );
    case "peaks":
      return (
        <>
          <path d="M0 200 L70 120 L120 168 L190 66 L252 150 L302 98 L400 188 L400 260 L0 260 Z" fill={shape} />
          <path d="M172 92 L190 66 L208 92 L198 87 L190 96 L182 87 Z" fill={t.ink} fillOpacity="0.85" />
          <path d="M288 112 L302 98 L316 112 L302 108 Z" fill={t.ink} fillOpacity="0.85" />
          <g stroke={line} strokeWidth="1.5"><path d="M0 226 H400" /><path d="M0 244 H400" /></g>
        </>
      );
    case "bubbles":
      return (
        <>
          <g fill="none" stroke={line} strokeWidth="1.5">
            {[[60, 220, 14], [104, 170, 9], [150, 226, 20], [206, 150, 12], [250, 206, 8], [292, 120, 16], [336, 196, 24], [372, 90, 7], [226, 84, 5]].map(([cx, cy, r]) => (
              <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} />
            ))}
          </g>
          <g fill={shape}><circle cx="128" cy="120" r="6" /><circle cx="318" cy="250" r="10" /><circle cx="30" cy="140" r="5" /></g>
        </>
      );
    case "terraces":
      return (
        <>
          <path d="M0 118 Q200 76 400 118 L400 260 L0 260 Z" fill={shape} />
          <g stroke={line} strokeWidth="1.5" fill="none">
            {[142, 166, 190, 214].map((y) => <path key={y} d={`M0 ${y} Q200 ${y - 42} 400 ${y}`} />)}
          </g>
          <path d="M0 252 Q200 222 400 252" stroke={sun} strokeWidth="8" fill="none" />
        </>
      );
  }
}

export function RegionHero({ region, country, theme, size = "hero", height, radius = 0, className }: Props) {
  const t = theme ?? regionTheme(region, country);
  const known = !!(region || country) || (!!theme && region === undefined && country === undefined);
  const tile = size === "tile";
  const h = height ?? (tile ? 160 : 240);
  const longName = t.local.length > 14;
  const nameRef = useFitText(t.local, tile ? (longName ? 19 : 26) : longName ? 44 : 56, tile ? 13 : 24);
  return (
    <div
      className={className}
      style={{
        height: h, position: "relative", overflow: "hidden", background: t.bg, color: t.ink, borderRadius: radius,
        width: "100%", flexShrink: 0,
      }}
    >
      <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "78%" }}>
        <Landscape t={t} />
      </svg>
      <div style={{ position: "relative", padding: tile ? 14 : "24px 76px 24px 24px", display: "flex", flexDirection: "column", gap: tile ? 6 : 10 }}>
        {/* Where it's from isn't known (the label doesn't say): no flag, no "Private", no "Unknown region" in
            large letters on the wine's page, only the picture. A tile keeps its label, to stay readable in a grid. */}
        {(tile || known) && <>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Flag t={t} w={tile ? 16 : 22} h={tile ? 11 : 15} />
          <span style={{ fontSize: tile ? 9 : 11, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase" }}>{t.country}</span>
        </div>
        <span ref={nameRef} className="display" style={{
          fontSize: tile ? (longName ? 19 : 26) : longName ? 44 : 56, lineHeight: 1, letterSpacing: "-0.01em",
          overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
        }}>
          {t.local}
        </span>
        </>}
        {!tile && t.sub && t.sub !== t.local && <span style={{ fontSize: 14, opacity: 0.8 }}>{t.sub}</span>}
      </div>
    </div>
  );
}
