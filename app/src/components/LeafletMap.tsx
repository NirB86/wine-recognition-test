// Thin React wrapper around Leaflet. The map itself is drawn from country outlines bundled with the
// app (Natural Earth, via world-atlas): it looks like the rest of the app, works offline and inside
// frames that block outside images, and sends no requests to a tile server.
import L from "leaflet";
import { useEffect, useRef } from "react";
import type { FeatureCollection, Geometry } from "geojson";

import { tr } from "../lib/i18n";
export interface Pin {
  id: string;
  pos: [number, number];
  colour: string;
  size: number;
  label: string;
  selected?: boolean;
}

// X-Wines names → Natural Earth names.
const NE_NAME: Record<string, string> = { "United States": "United States of America", "Czech Republic": "Czechia", "North Macedonia": "Macedonia" };

import ISRAEL_MAP from "../lib/israelMap.json";

let world: Promise<FeatureCollection<Geometry, { name: string }>> | null = null;
function loadWorld() {
  world ??= Promise.all([import("world-atlas/countries-50m.json"), import("topojson-client")]).then(([t, topo]) => {
    const topology = (t as { default?: unknown }).default ?? t;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fc = topo.feature(topology as any, (topology as any).objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
    // Israel drawn whole, with the Golan Heights, the West Bank and Gaza, as in Natural Earth's own Israel
    // point-of-view edition (lib/israelMap.json): the default edition cut holes where wineries are.
    fc.features = fc.features.filter((f) => f.properties.name !== "Palestine").map((f) =>
      f.properties.name === "Israel" ? { ...f, geometry: ISRAEL_MAP.israel as Geometry }
        : f.properties.name === "Syria" ? { ...f, geometry: ISRAEL_MAP.syria as Geometry } : f);
    return fc;
  });
  return world;
}

export function LeafletMap({ pins, onPick, height, zoom, interactive = true, fit = true, countries = [] }: {
  pins: Pin[]; onPick?: (id: string) => void; height: number | string; zoom?: number; interactive?: boolean; fit?: boolean;
  /** Countries to shade: the ones you have wines from. */
  countries?: string[];
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const land = useRef<L.GeoJSON | null>(null);
  const fitted = useRef(0); // number of pins the view was last fitted to
  const shaded = countries.map((c) => NE_NAME[c] ?? c).sort().join("|");

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, {
      zoomControl: false, attributionControl: true, dragging: interactive, scrollWheelZoom: interactive, minZoom: 2, maxZoom: 9,
      doubleClickZoom: interactive, touchZoom: interactive, boxZoom: false, keyboard: interactive, worldCopyJump: true,
    }).setView([44, 10], zoom ?? 3);
    map.current.attributionControl.setPrefix(false).addAttribution(tr("Natural Earth · places © OpenStreetMap"));
    map.current.createPane("land").style.zIndex = "300";
    layer.current = L.layerGroup().addTo(map.current);
    let alive = true;
    loadWorld().then((fc) => {
      if (!alive || !map.current) return;
      land.current = L.geoJSON(fc, { pane: "land", interactive: false, style: { color: "#2B2622", weight: 0.6, opacity: 0.55, fillColor: "#FBF8F2", fillOpacity: 1 } }).addTo(map.current);
      shade();
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
      land.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function shade() {
    const set = new Set(shaded.split("|"));
    land.current?.eachLayer((l) => {
      const f = l as L.Path & { feature?: { properties: { name: string } } };
      const on = set.has(f.feature?.properties.name ?? "");
      f.setStyle(on ? { fillColor: "#F1E1DC", color: "#8C2F2B", weight: 1.2, opacity: 0.9 } : { fillColor: "#FBF8F2", color: "#2B2622", weight: 0.6, opacity: 0.55 });
    });
  }
  useEffect(shade, [shaded]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const p of [...pins].sort((a, b) => Number(!!a.selected) - Number(!!b.selected))) {
      const c = L.circleMarker(p.pos, {
        radius: p.size / 2, color: p.selected ? "#2B2622" : "#FBF8F2", weight: p.selected ? 3 : 2,
        fillColor: p.colour, fillOpacity: 1, interactive: !!onPick,
      });
      if (p.selected) L.circleMarker(p.pos, { radius: p.size / 2 + 7, stroke: false, fillColor: "#8C2F2B", fillOpacity: 0.2, interactive: false }).addTo(g);
      if (p.label) c.bindTooltip(p.label, { direction: "right", offset: [p.size / 2 + 2, 0], className: "pin-label", permanent: pins.length <= 12 });
      if (onPick) {
        c.on("click", () => onPick(p.id));
        L.circleMarker(p.pos, { radius: 22, stroke: false, fillOpacity: 0, interactive: true }).on("click", () => onPick(p.id)).addTo(g);
      }
      c.addTo(g);
    }
    // Refit while pins keep arriving (positions are looked up one by one), not when the selection changes.
    if (pins.length && fit && pins.length > fitted.current) {
      fitted.current = pins.length;
      if (pins.length === 1) m.setView(pins[0].pos, zoom ?? 5);
      else m.fitBounds(L.latLngBounds(pins.map((p) => p.pos)).pad(0.3), { maxZoom: 6 });
    }
  }, [pins, onPick, fit, zoom]);

  return <div ref={el} className="paper-map" style={{ height, width: "100%" }} />;
}
