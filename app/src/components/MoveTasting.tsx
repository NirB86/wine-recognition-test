// "Wrong wine?": pick the right wine and vintage for a tasting, then move it there.
import { useEffect, useState } from "react";
import { colourDot } from "./bits";
import { VintagePicker } from "../screens/Scan";
import { moveTasting } from "../lib/db";
import { useCollectionKeys } from "../lib/hooks";
import { search, type ScoredEntry } from "../lib/searchClient";
import { vintageLabel } from "../lib/types";
import { countryName, regionName, tr } from "../lib/i18n";

export function MoveTasting({ tastingId, fromKey, year, onDone, onClose }: {
  tastingId: string; fromKey: string; year: number; onDone: (key: string, year: number) => void; onClose: () => void;
}) {
  const inColl = useCollectionKeys();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ScoredEntry[]>([]);
  const [pick, setPick] = useState<ScoredEntry | null>(null);
  const [v, setV] = useState<number | null>(year);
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

  async function move() {
    if (!pick || v === null) return;
    setBusy(true);
    await moveTasting(tastingId, pick, v);
    onDone(pick.key, v);
  }

  return (
    <div className="sheet-back full" role="dialog" aria-modal="true" aria-label={tr("Move this tasting")}>
      <div className="search-top">
        <div className="row gap-8">
          {pick ? <span className="serif grow ellipsis" dir="auto" style={{ fontSize: 18 }}>{pick.winery} {pick.name}</span>
            : <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("the right wine is…")} aria-label={tr("Search for the right wine")}
                autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />}
          <button className="btn link" style={{ height: 44, padding: "0 4px" }} onClick={pick ? () => setPick(null) : onClose}>{pick ? tr("Back") : tr("Cancel")}</button>
        </div>
      </div>
      <div className="stack gap-12" style={{ padding: "16px 20px 40px" }}>
        <h1 className="display" style={{ fontSize: 26 }}>{tr("Move this tasting")}</h1>
        {!pick && (
          <>
            <p className="muted small">{tr("Search for the wine it really was. Your stars, notes and photos go with it.")}</p>
            {hits.length > 0 && (
              <div className="list">
                {hits.map((h) => (
                  <button key={h.key} className="list-row" style={{ width: "100%", textAlign: "start", background: "none", border: 0 }}
                    onClick={() => setPick(h)}>
                    <div className="bar" style={{ background: colourDot(h.type) }} />
                    <div className="grow stack gap-4">
                      <span className="serif ellipsis" dir="auto" style={{ fontSize: 16, fontWeight: 600 }}>{h.winery} {h.name}</span>
                      <span className="tiny muted ellipsis">{[[regionName(h.region), countryName(h.country)].filter(Boolean).join(", "), h.type && tr(h.type)].filter(Boolean).join(" · ")}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {pick && (
          <>
            <VintagePicker value={v} onChange={setV} years={[...(pick.vintages ?? []), year]} label={tr("Which vintage was it?")} />
            <button className="btn primary" disabled={busy || v === null} onClick={move}>
              {busy ? tr("Moving…") : tr("Move to {wine}", { wine: `${pick.name}${v !== null ? ` ${vintageLabel(v)}` : ""}` })}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
