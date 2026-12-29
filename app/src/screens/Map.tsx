// Wine passport: where the collection comes from, one dot per region.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { LeafletMap, type Pin } from "../components/LeafletMap";
import { stars } from "../components/bits";
import { useCollection, type CollItem } from "./Collection";
import { COUNTRY_CENTRE, regionPosition, type LatLng } from "../lib/geo";
import { regionTheme } from "../lib/regions";
import { plural, tr, tk } from "../lib/i18n";

interface Group {
  id: string;
  region: string;
  country: string;
  items: CollItem[];
}

const COLOURS = [tk("All"), tk("Red"), tk("White"), tk("Rosé"), tk("Sparkling"), tk("Dessert")];

export function MapScreen() {
  const nav = useNavigate();
  const items = useCollection();
  const [params] = useSearchParams();
  const [colour, setColour] = useState("All");
  const [status, setStatus] = useState("");
  const [minRating, setMinRating] = useState(0);
  const [positions, setPositions] = useState<Record<string, LatLng | null>>({});
  const [sel, setSel] = useState<string | null>(params.get("focus"));

  const all = items ?? [];
  const filtered = all
    .filter((i) => colour === "All" || i.w.type === colour || (colour === "Dessert" && i.w.type.startsWith("Dessert")))
    .filter((i) => !status || (status === "tasted" ? i.tastings.length > 0 : i.want))
    .filter((i) => !minRating || (i.rating ?? 0) >= minRating);

  const groups = useMemo(() => {
    const m = new Map<string, Group>();
    for (const i of filtered) {
      const id = `${i.w.region}|${i.w.country}`;
      const g = m.get(id) ?? { id, region: i.w.region, country: i.w.country, items: [] };
      g.items.push(i);
      m.set(id, g);
    }
    return [...m.values()];
  }, [filtered]);

  // Look up positions one region at a time (OpenStreetMap asks for at most one request per second).
  const allIds = [...new Set(all.map((i) => `${i.w.region}|${i.w.country}`))].join("\n");
  useEffect(() => {
    let alive = true;
    const ids = allIds.split("\n").filter(Boolean);
    // Show every pin at once at its country's centre, then move it as regions are found.
    setPositions((s) => {
      const n = { ...s };
      for (const id of ids) if (!(id in n)) n[id] = COUNTRY_CENTRE[id.split("|")[1]] ?? null;
      return n;
    });
    (async () => {
      for (const id of ids) {
        if (!alive) return;
        const [region, country] = id.split("|");
        const p = await regionPosition(region, country);
        if (alive && p) setPositions((s) => ({ ...s, [id]: p }));
      }
    })();
    return () => {
      alive = false;
    };
  }, [allIds]);

  const pins: Pin[] = groups
    .filter((g) => positions[g.id])
    .map((g) => {
      const t = regionTheme(g.region, g.country);
      return { id: g.id, pos: positions[g.id]!, colour: t.light ? "#D8C48E" : lighten(t.bg), size: sel === g.id ? 22 : Math.min(26, 12 + g.items.length * 1.5), label: t.local, selected: sel === g.id };
    });
  const onPick = useCallback((id: string) => setSel(id), []);
  const countries = new Set(all.map((i) => i.w.country).filter(Boolean)).size;
  const regionsN = new Set(all.map((i) => `${i.w.region}|${i.w.country}`)).size;
  const g = groups.find((x) => x.id === sel) ?? null;
  const gt = g ? regionTheme(g.region, g.country) : null;
  const best = g ? [...g.items].filter((i) => i.rating !== null).sort((a, b) => b.rating! - a.rating!)[0] : null;

  return (
    <div className="screen with-nav" style={{ position: "relative" }}>
      <div className="pad top screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/more"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("Wine passport")}</span>
          <div className="row" style={{ alignItems: "baseline", gap: 14 }}>
            <h1 className="display" style={{ fontSize: 32, lineHeight: 1 }}>{plural(countries, "1 country", "{n} countries")}</h1>
            <span className="muted" style={{ fontSize: 14 }}>{plural(regionsN, "1 region", "{n} regions")}</span>
          </div>
        </div>
      </div>
      <div className="chips" style={{ padding: "14px 20px 10px" }}>
        {COLOURS.map((c) => (
          <button key={c} className={`chip ${colour === c ? "on" : ""}`} style={{ height: 34, minHeight: 34, fontSize: 13, flexShrink: 0 }} onClick={() => setColour(c)}>{tr(c)}</button>
        ))}
        <select aria-label={tr("Status")} className="select" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: "auto", height: 34, fontSize: 13, flexShrink: 0 }}>
          <option value="">{tr("Tasted & want")}</option><option value="tasted">{tr("Tasted")}</option><option value="want">{tr("Want to try")}</option>
        </select>
        <select aria-label={tr("Rating")} className="select" value={minRating} onChange={(e) => setMinRating(+e.target.value)} style={{ width: "auto", height: 34, fontSize: 13, flexShrink: 0 }}>
          <option value={0}>{tr("Any rating")}</option><option value={3}>★ 3+</option><option value={4}>★ 4+</option><option value={4.5}>★ 4.5+</option>
        </select>
      </div>
      <div className="grow" style={{ position: "relative", minHeight: 360 }}>
        {all.length === 0 && items ? (
          <p className="pad muted small">{tr("The map fills in as you taste. Each region you drink from gets a dot.")}</p>
        ) : (
          <div style={{ position: "absolute", inset: 0 }}><LeafletMap pins={pins} onPick={onPick} height="100%" countries={[...new Set(filtered.map((i) => i.w.country))]} /></div>
        )}
      </div>
      {g && gt && (
        <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", width: "calc(100% - 24px)", maxWidth: 456, bottom: "calc(var(--nav-h) + 12px + env(safe-area-inset-bottom))", zIndex: 600 }}>
          <div className="row gap-14" style={{ height: 150, borderRadius: 20, background: "var(--surface)", border: "1px solid var(--border)", padding: 12, gap: 14 }}>
            <div className="stack" style={{ width: 110, height: "100%", borderRadius: 0, background: gt.bg, color: gt.ink, padding: 12, justifyContent: "space-between" }}>
              <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase" }}>{gt.country}</span>
              <span className="display" style={{ fontSize: gt.local.length > 12 ? 15 : 18, lineHeight: 1 }}>{gt.local}</span>
            </div>
            <div className="grow stack gap-6" style={{ height: "100%" }}>
              <span style={{ fontSize: 16, fontWeight: 600 }}>{plural(g.items.length, "1 wine from here", "{n} wines from here")}</span>
              <span className="small muted">{best ? tr("Best rated: {wine}", { wine: `${best.w.winery} ${best.w.name} ${stars(best.rating)}` }) : tr("On your want list")}</span>
              <Link to={`/collection?region=${encodeURIComponent(g.id)}`} className="btn primary spacer" style={{ height: 40, borderRadius: 0, fontSize: 14 }}>{tr("Show these wines")}</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function lighten(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c + (255 - c) * 0.35);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
