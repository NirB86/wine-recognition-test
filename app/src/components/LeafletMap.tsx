// Thin React wrapper around Leaflet with OpenStreetMap tiles (darkened by CSS).
import L from "leaflet";
import { useEffect, useRef } from "react";

export interface Pin {
  id: string;
  pos: [number, number];
  colour: string;
  size: number;
  label: string;
  selected?: boolean;
}

export function LeafletMap({ pins, onPick, height, zoom, interactive = true, fit = true }: {
  pins: Pin[]; onPick?: (id: string) => void; height: number | string; zoom?: number; interactive?: boolean; fit?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(0); // number of pins the view was last fitted to

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, {
      zoomControl: false, attributionControl: true, dragging: interactive, scrollWheelZoom: interactive,
      doubleClickZoom: interactive, touchZoom: interactive, boxZoom: false, keyboard: interactive, worldCopyJump: true,
    }).setView([44, 10], zoom ?? 3);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 12, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const p of [...pins].sort((a, b) => Number(!!a.selected) - Number(!!b.selected))) {
      const c = L.circleMarker(p.pos, {
        radius: p.size / 2, color: p.selected ? "#F5EDE6" : "#140D10", weight: p.selected ? 3 : 2,
        fillColor: p.colour, fillOpacity: 1, interactive: !!onPick,
      });
      if (p.selected) L.circleMarker(p.pos, { radius: p.size / 2 + 7, stroke: false, fillColor: "#E2B25A", fillOpacity: 0.25, interactive: false }).addTo(g);
      c.bindTooltip(p.label, { direction: "right", offset: [p.size / 2 + 2, 0], className: "pin-label", permanent: pins.length <= 12 });
      if (onPick) c.on("click", () => onPick(p.id));
      c.addTo(g);
    }
    // Refit while pins keep arriving (positions are looked up one by one), not when the selection changes.
    if (pins.length && fit && pins.length > fitted.current) {
      fitted.current = pins.length;
      if (pins.length === 1) m.setView(pins[0].pos, zoom ?? 6);
      else m.fitBounds(L.latLngBounds(pins.map((p) => p.pos)).pad(0.25), { maxZoom: 7 });
    }
  }, [pins, onPick, fit, zoom]);

  return <div ref={el} className="dark-tiles" style={{ height, width: "100%" }} />;
}
