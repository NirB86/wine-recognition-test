// "Same wine twice?": pick the wine this one duplicates, then merge everything into it.
import { useEffect, useState } from "react";
import { colourDot } from "./bits";
import { mergeWine } from "../lib/db";
import { useCollectionKeys } from "../lib/hooks";
import { search, type ScoredEntry } from "../lib/searchClient";
import { countryName, regionName, tr, trNodes } from "../lib/i18n";

export function MergeWine({ fromKey, fromName, onDone, onClose }: {
  fromKey: string; fromName: string; onDone: (key: string) => void; onClose: () => void;
}) {
  const inColl = useCollectionKeys();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ScoredEntry[]>([]);
  const [pick, setPick] = useState<ScoredEntry | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!q.trim()) return setHits([]);
    let alive = true;
    const t = setTimeout(() => {
      search.query(q, inColl, { limit: 8 })
        .then((r) => alive && setHits(r.filter((h) => h.score >= 45 && h.key !== fromKey)))
        .catch(() => alive && setHits([]));
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  async function merge() {
    if (!pick) return;
    setBusy(true);
    await mergeWine(fromKey, pick);
    onDone(pick.key);
  }

  return (
    <div className="sheet-back full" role="dialog" aria-modal="true" aria-label={tr("Merge with another wine")}>
      <div className="search-top">
        <div className="row gap-8">
          {pick ? <span className="serif grow ellipsis" dir="auto" style={{ fontSize: 18 }}>{pick.winery} {pick.name}</span>
            : <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("it's the same wine as…")} aria-label={tr("Search for the wine it duplicates")}
                autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />}
          <button className="btn link" style={{ height: 44, padding: "0 4px" }} onClick={pick ? () => setPick(null) : onClose}>{pick ? tr("Back") : tr("Cancel")}</button>
        </div>
      </div>
      <div className="stack gap-12" style={{ padding: "16px 20px 40px" }}>
        <h1 className="display" style={{ fontSize: 26 }}>{tr("Merge with another wine")}</h1>
        {!pick && (
          <>
            <p className="muted small">{tr("Entered the same wine twice? Search for the one to keep.")}{" "}{tr("The tastings, bottles and photos of {wine} move there, and this entry goes away.", { wine: fromName })}</p>
            {hits.length > 0 && (
              <div className="list">
                {hits.map((h) => (
                  <button key={h.key} className="list-row" style={{ width: "100%", textAlign: "start", background: "none", border: 0 }} onClick={() => setPick(h)}>
                    <div className="bar" style={{ background: colourDot(h.type) }} />
                    <div className="grow stack gap-4">
                      <span className="serif ellipsis" dir="auto" style={{ fontSize: 16, fontWeight: 600 }}>{h.winery} {h.name}</span>
                      <span className="tiny muted ellipsis">{[[regionName(h.region), countryName(h.country)].filter(Boolean).join(", "), h.type && tr(h.type)].filter(Boolean).join(" · ")}{inColl.includes(h.key) ? ` · ${tr("In your cellar")}` : ""}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {pick && (
          <>
            <p className="small">{trNodes("Everything recorded on {from} moves to {to}. This can't be undone.", { from: <b>{fromName}</b>, to: <b>{pick.winery} {pick.name}</b> })}</p>
            <button className="btn primary" disabled={busy} onClick={merge}>{busy ? tr("Merging…") : tr("Merge into this wine")}</button>
          </>
        )}
      </div>
    </div>
  );
}
