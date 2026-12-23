// "Estimated from…": says where a wine's style, food and alcohol came from when the list had none.
import type { Estimate } from "../lib/estimate";
import { countryName, tr } from "../lib/i18n";

export function EstimateNote({ e }: { e?: Estimate }) {
  if (!e) return null;
  const { by, n, place } = e.basis;
  const text = by === "producer" ? tr("Style, food and alcohol estimated from {n} other wines by {place} in the list.", { n, place })
    : by === "region" ? tr("Style, food and alcohol estimated from {n} wines of this colour from {place}.", { n, place })
      : tr("Style, food and alcohol estimated from {n} similar wines from {place}.", { n, place: countryName(place) });
  return <p className="tiny muted" style={{ fontStyle: "italic" }}>≈ {text}</p>;
}
