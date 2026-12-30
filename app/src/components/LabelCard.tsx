// One bottle on the label wall: its label photo, or a drawn label in the wine's colour.
import { drinkTone } from "./CellarBox";
import { Link } from "react-router-dom";
import { usePhotoUrl } from "./bits";
import type { CollItem } from "../screens/Collection";
import { vintageLabel } from "../lib/types";
import { plural, tr } from "../lib/i18n";

const PAPERS: Record<string, [string, string][]> = {
  // [background, ink]
  Red: [["#3B2430", "#F1E6D6"], ["#7E2A2A", "#F7EFE4"], ["#2A1B3D", "#E9D8A6"], ["#151312", "#EDE6DA"]],
  White: [["#FBF8F2", "#2B2622"], ["#EAD69A", "#2B2622"], ["#FFFFFF", "#1F4E46"]],
  "Rosé": [["#F2CFC8", "#5A1F2B"], ["#F7E1DA", "#8C2F2B"]],
  Sparkling: [["#E9DDB5", "#2B2622"], ["#1C2A26", "#E9D8A6"]],
  Orange: [["#E8B27A", "#2B2622"]],
  Dessert: [["#151312", "#E9D8A6"], ["#C7922F", "#2B2622"]],
  Fortified: [["#151312", "#E9D8A6"], ["#5A1E2E", "#F1E6D6"]],
};
const TILTS = ["-1.5deg", "1deg", "-0.5deg", "1.5deg", "-1deg", "0.5deg"];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Paper and ink for a drawn label: by colour of wine, varied by the wine's key. */
export function labelColours(key: string, wineType: string): [string, string] {
  const type = wineType === "Dessert/Port" ? "Fortified" : wineType;
  const papers = PAPERS[type] ?? PAPERS.Red;
  return papers[hash(key) % papers.length];
}

/** A small drawn label, for lists of wines that aren't in the cellar (suggestions, search by style). */
export function MiniLabel({ wineKey, type, winery, name, width = 140, height = 170 }: {
  wineKey: string; type: string; winery: string; name: string; width?: number | string; height?: number;
}) {
  const [bg, ink] = labelColours(wineKey, type);
  return (
    <div aria-hidden="true" style={{ width, height, background: bg, color: ink, padding: 7, borderRadius: 3, boxShadow: "0 1px 2px rgba(0,0,0,.18), 0 6px 14px rgba(0,0,0,.12)", flexShrink: 0 }}>
      <div style={{ height: "100%", border: `1px solid ${ink}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, textAlign: "center", padding: 6, overflow: "hidden" }}>
        <span style={{ fontSize: 8, letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600, lineHeight: 1.25 }}>{winery}</span>
        <span className="serif" style={{ fontSize: fitSize(name, 16), lineHeight: 1.05, fontWeight: 600, overflowWrap: "break-word", hyphens: "auto" }}>{name}</span>
      </div>
    </div>
  );
}

/** Smaller type for a long word, so names like "Whispering" fit on a label without breaking. */
function fitSize(name: string, base: number) {
  const longest = Math.max(...name.split(/\s+/).map((x) => x.length));
  return longest > 11 ? base - 4 : longest > 8 ? base - 2.5 : base;
}

/** 4.5 → "4½" */
export const stampText = (r: number) => `${Math.floor(r)}${r % 1 >= 0.5 ? "½" : ""}`;

/** The face of a wine's label on its own (no link, no caption): the cover story on Home. */
export function MiniFace({ item }: { item: CollItem }) {
  const { w } = item;
  const [bg, ink] = labelColours(w.key, w.type);
  const photoId = w.labelPhotoId ?? item.tastings.find((t) => t.photoIds?.length)?.photoIds?.[0];
  const photo = usePhotoUrl(photoId);
  return (
    <div className="face mini-face" aria-hidden="true" style={{ background: bg, color: ink, padding: photo ? 0 : 6 }}>
      {photo ? <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", background: "var(--surface-2)" }} /> : (
        <div style={{ height: "100%", border: `1px solid ${ink}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, textAlign: "center", padding: 4, overflow: "hidden" }}>
          <span style={{ fontSize: 7, letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600 }}>{w.winery}</span>
          <span className="serif" style={{ fontSize: fitSize(w.name, 14), lineHeight: 1.05, fontWeight: 600, overflowWrap: "break-word", hyphens: "auto" }}>{w.name}</span>
        </div>
      )}
    </div>
  );
}

/** A small square of the label for list rows: the photo, or the label's colours with the wine's initial. */
export function LabelThumb({ item, size = 44 }: { item: CollItem; size?: number }) {
  const { w } = item;
  const [bg, ink] = labelColours(w.key, w.type);
  const photoId = w.labelPhotoId ?? item.tastings.find((t) => t.photoIds?.length)?.photoIds?.[0];
  const photo = usePhotoUrl(photoId);
  return (
    <div aria-hidden="true" style={{ width: size, height: size * 1.25, background: bg, color: ink, flexShrink: 0, padding: photo ? 0 : 3,
      boxShadow: "2px 3px 0 rgba(0,0,0,.12)" }}>
      {photo ? <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", background: "var(--surface-2)" }} /> : (
        <div className="serif" style={{ height: "100%", border: `1px solid ${ink}`, display: "grid", placeItems: "center", fontSize: size * 0.5, fontWeight: 600, fontStyle: "italic" }}>
          {(w.name || w.winery).trim().charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}

/** isNew: the latest wine you added or tasted, marked with a wax seal. */
export function LabelCard({ item, isNew }: { item: CollItem; isNew?: boolean }) {
  const { w } = item;
  const h = hash(w.key);
  const [bg, ink] = labelColours(w.key, w.type);
  const photoId = w.labelPhotoId ?? item.tastings.find((t) => t.photoIds?.length)?.photoIds?.[0];
  const photo = usePhotoUrl(photoId);
  const year = item.lastYear;
  const last = item.tastings[0];
  const raw = last?.notes?.trim() || last?.aromas.slice(0, 2).map((x) => tr(x)).join(", ").toLowerCase() || "";
  const note = raw.length > 34 ? `${raw.slice(0, 32).trimEnd()}…` : raw;
  return (
    <Link to={`/wine/${encodeURIComponent(w.key)}${year !== null ? `?v=${year}` : ""}`} className="label-card"
      aria-label={[`${w.winery} ${w.name}${year ? ` ${vintageLabel(year)}` : ""}`, isNew ? tr("latest") : "", item.rating !== null ? tr("rated {n}", { n: item.rating }) : item.want ? tr("want to try") : "", item.bottles ? plural(item.bottles, "1 bottle in stock", "{n} bottles in stock") + (item.drinkBy !== null ? `, ${tr("drink by {year}", { year: item.drinkBy })}` : "") : ""].filter(Boolean).join(", ")}>
      <div className="face" style={{ background: bg, color: ink, transform: `rotate(${TILTS[h % TILTS.length]})`, padding: photo ? 0 : 7 }}>
        {photo ? (
          <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", background: "var(--surface-2)" }} />
        ) : (
          <div style={{ height: "100%", border: `1px solid ${ink}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, textAlign: "center", padding: 4, overflow: "hidden" }}>
            <span style={{ fontSize: 8, letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600, lineHeight: 1.2 }}>{w.winery}</span>
            <span className="serif" style={{ fontSize: fitSize(w.name, 15), lineHeight: 1.05, fontWeight: 600, overflowWrap: "break-word", hyphens: "auto" }}>{w.name}</span>
            {year ? <span className="mono" style={{ fontSize: 10 }}>{vintageLabel(year)}</span> : null}
          </div>
        )}
        {isNew && <span className="new-seal" aria-hidden="true">{tr("New")}</span>}
        {item.bottles > 0 && <span className="bottles-badge" aria-hidden="true">×{item.bottles}</span>}
        {item.drinkBy !== null && <span className={`drink-tag ${drinkTone(undefined, item.drinkBy) ?? ""}`} aria-hidden="true">{item.drinkByEstimated ? "~" : ""}{tr("by {year}", { year: item.drinkBy })}</span>}
        {item.rating !== null ? <span className="stamp" aria-hidden="true">{stampText(item.rating)}</span>
          : item.want ? <span className="stamp" aria-hidden="true" style={{ fontSize: 9 }}>{tr("try")}</span> : null}
      </div>
      {/* A photo needs its name written under it; a drawn label already shows it, so it gets the last note instead. */}
      {photo ? <span className="hand" style={{ fontSize: 18, lineHeight: 1.05 }}>{w.name}</span>
        : note ? <span className="hand" dir="auto" style={{ fontSize: 18, lineHeight: 1.05, color: "var(--gold)" }}>“{note}”</span> : null}
    </Link>
  );
}
