// Under a wine's name: "Kosher", and what it costs at the supermarkets that sell it, cheapest first.
import { fmtDate, tk, tr } from "../lib/i18n";
import { isKosher, pricesOf, shekels, useShelf } from "../lib/shelf";

// The chains, as lib/shelf.ts names them, so each has a translation.
export const CHAIN_NAMES = [tk("Shufersal"), tk("Rami Levy"), tk("Yochananof"), tk("Osher Ad"), tk("Victory"), tk("Yeinot Bitan"), tk("Hatzi Hinam"), tk("Tiv Taam")];

const size = (ml: number) => (ml >= 1000 ? `${ml / 1000} L` : `${ml} ml`);

export function KosherBadge({ wineKey }: { wineKey: string }) {
  useShelf();
  return isKosher(wineKey) ? <span className="kosher-badge">{tr("Kosher")}</span> : null;
}

export function ShelfLine({ wineKey, compact = false }: { wineKey: string; compact?: boolean }) {
  useShelf();
  const kosher = isKosher(wineKey);
  const prices = pricesOf(wineKey);
  if (!kosher && !prices.length) return null;
  const [first, ...rest] = prices;
  return (
    <div className="shelf-line stack gap-4">
      <span className="row gap-8" style={{ flexWrap: "wrap", alignItems: "baseline" }}>
        {kosher && <span className="kosher-badge">{tr("Kosher")}</span>}
        {first && <span><b>{shekels(first.price)}</b> {tr("at {chain}", { chain: tr(first.chain) })}{first.ml ? ` · ${size(first.ml)}` : ""}</span>}
        {!compact && rest.map((p) => <span key={p.chain} className="muted">· {shekels(p.price)} {tr(p.chain)}{p.ml ? ` (${size(p.ml)})` : ""}</span>)}
      </span>
      {first && !compact && <span className="small muted">{tr("Supermarket prices, {date}. Your branch may differ.", { date: fmtDate(first.day, { day: "numeric", month: "short" }) })}</span>}
    </div>
  );
}
