// Friends' tastings on a wine's screen, and friends in the taste profile (lib/community.ts).
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "react-router-dom";
import { db } from "../lib/db";
import { friendsFavourites, friendsOn, tasteMatch, type FriendTasting } from "../lib/community";
import { tr } from "../lib/i18n";
import { vintageLabel } from "../lib/types";
import { fmtDate, stars } from "./bits";

const kv = <T,>(k: string, fallback: T) => db.kv.get(k).then((r) => (r?.value as T) ?? fallback);
export const useFriendTastings = () => useLiveQuery(() => kv<FriendTasting[]>("friendTastings", []), []) ?? [];

/** The keys a wine goes by for friends: its own, and for your private wine the id it has in the shared list. */
function useAliases(wineKey: string) {
  return useLiveQuery(async () => {
    const rows = await kv<{ id: string; key: string; mine: boolean | null }[]>("sharedList", []);
    return [wineKey, ...rows.filter((r) => r.mine && r.key === wineKey).map((r) => r.id)];
  }, [wineKey]) ?? [wineKey];
}

export function FriendsOnWine({ wineKey }: { wineKey: string }) {
  const all = useFriendTastings();
  const keys = useAliases(wineKey);
  const ts = keys.flatMap((k) => friendsOn(all, k)).sort((a, b) => b.date.localeCompare(a.date));
  if (!ts.length) return null;
  return (
    <div className="card stack gap-10" aria-labelledby="fr-on">
      <span className="caps" id="fr-on">{tr("Friends who tasted it")}</span>
      {ts.slice(0, 6).map((t, i) => (
        <div key={i} className="stack gap-2">
          <div className="row gap-8" style={{ justifyContent: "space-between" }}>
            <span style={{ fontSize: 14 }}><bdi>{t.friend_name || tr("A friend")}</bdi> <span className="tiny muted">· {vintageLabel(t.year)} · {fmtDate(t.date)}</span></span>
            <span className="gold" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{stars(Number(t.rating))}</span>
          </div>
          {t.notes && <span className="small muted hand" style={{ fontSize: 17 }}>“{t.notes}”</span>}
        </div>
      ))}
    </div>
  );
}

export function FriendsInProfile({ mine }: { mine: { wineKey: string; rating: number }[] }) {
  const all = useFriendTastings();
  if (!all.length) return null;
  const close = tasteMatch(mine, all).slice(0, 3);
  const loved = friendsFavourites(all, new Set(mine.map((t) => t.wineKey)));
  return (
    <section className="stack gap-10">
      <span className="eyebrow">{tr("Friends")}</span>
      {close.map((f) => (
        <div key={f.friend} className="row gap-8" style={{ justifyContent: "space-between" }}>
          <span><bdi>{f.name || tr("A friend")}</bdi> <span className="tiny muted">· {tr("{n} wines in common", { n: f.common })}</span></span>
          <span className="gold" style={{ fontWeight: 600 }}>{tr("{pct}% same taste", { pct: f.match })}</span>
        </div>
      ))}
      {!close.length && <p className="small muted">{tr("Rate 3 wines a friend rated too, to see whose taste is closest to yours.")}</p>}
      {loved.length > 0 && <span className="caps" style={{ marginTop: 6 }}>{tr("Friends loved, not tasted by you")}</span>}
      {loved.map((t) => (
        <Link key={t.wine_key} to={`/wine/${encodeURIComponent(t.wine_key)}`} className="row gap-8" style={{ justifyContent: "space-between", color: "var(--text)" }}>
          <span className="stack"><span className="serif" style={{ fontSize: 16 }}>{t.wine_name ? `${t.winery} ${t.wine_name}` : tr("A wine from the list")}</span>
            <span className="tiny muted"><bdi>{t.friend_name || tr("A friend")}</bdi></span></span>
          <span className="gold" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{stars(Number(t.rating))}</span>
        </Link>
      ))}
    </section>
  );
}
