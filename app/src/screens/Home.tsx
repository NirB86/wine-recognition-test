import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { cleanPasted } from "../lib/text";
import { Link, useNavigate } from "react-router-dom";
import { RegionHero } from "../components/RegionHero";
import { CameraIcon, GearIcon, PlusIcon, SearchIcon } from "../components/Icons";
import { colourDot, stars } from "../components/bits";
import { db, savePhoto } from "../lib/db";
import { useCollectionKeys, useDataset, useStatuses } from "../lib/hooks";
import { search, type ScoredEntry } from "../lib/searchClient";
import { vintageLabel } from "../lib/types";

export function StatusBadge({ s }: { s?: { tasted: boolean; want: boolean } }) {
  if (s?.tasted) return <span className="badge tasted">Tasted</span>;
  if (s?.want) return <span className="badge want">Want to try</span>;
  return <span className="badge new">New to you</span>;
}

export function Home() {
  const nav = useNavigate();
  const [q, setQ] = useState(() => sessionStorage.getItem("home-q") ?? "");
  const [hits, setHits] = useState<ScoredEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;

  // For text copied from a label with the phone's own text recognition (Live Text, Google Lens).
  async function pasteName() {
    try {
      const text = cleanPasted(await navigator.clipboard.readText());
      if (text) setQ(text);
    } catch {
      // Not allowed: let them paste by hand.
    }
    document.getElementById("q")?.focus();
  }
  const fileRef = useRef<HTMLInputElement>(null);
  const ds = useDataset();
  const inColl = useCollectionKeys();
  const statuses = useStatuses();

  useEffect(() => {
    sessionStorage.setItem("home-q", q);
    if (!q.trim()) return setHits(null);
    let alive = true;
    setBusy(true);
    const t = setTimeout(() => {
      search.query(q, inColl, { limit: 6 })
        .then((r) => alive && setHits(r.filter((h) => h.score >= 45)))
        .catch(() => alive && setHits([]))
        .finally(() => alive && setBusy(false));
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, inColl.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Latest tasting per wine, newest first.
  const recent = useLiveQuery(async () => {
    const ts = await db.tastings.orderBy("date").reverse().toArray();
    const seen = new Set<string>();
    const out = [];
    for (const t of ts) {
      if (seen.has(t.wineKey)) continue;
      seen.add(t.wineKey);
      const w = await db.wines.get(t.wineKey);
      if (w) out.push({ t, w });
      if (out.length >= 10) break;
    }
    return out;
  }, []);

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    const id = await savePhoto(f);
    nav(`/scan/${id}`);
  }

  return (
    <div className="screen with-nav">
      <div className="pad top stack gap-8" style={{ position: "relative" }}>
        <Link to="/settings" aria-label="Settings" className="muted" style={{ position: "absolute", right: 14, top: "calc(40px + env(safe-area-inset-top))", padding: 10 }}>
          <GearIcon />
        </Link>
        <span className="eyebrow">Your wine memory</span>
        <h1 className="display" style={{ fontSize: 42, lineHeight: 1.05 }}>Have I tasted it?</h1>
      </div>

      <div className="pad row gap-10" style={{ paddingTop: 20, alignItems: "flex-end" }}>
        <div className="grow stack gap-6">
          <label htmlFor="q" className="label">Type a name or scan a label</label>
          <div className="field">
            <span className="muted row"><SearchIcon s={18} /></span>
            <input id="q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off"
              spellCheck={false} enterKeyHint="search" placeholder="Winery, wine, grape…" />
            {q && <button className="muted" style={{ background: "none", border: 0, padding: 4 }} onClick={() => setQ("")} aria-label="Clear">✕</button>}
            {!q && canPaste && (
              <button className="small" style={{ background: "none", border: 0, padding: "4px 2px", color: "var(--gold)", fontWeight: 600 }}
                onClick={pasteName} aria-label="Paste a copied name">Paste</button>
            )}
          </div>
        </div>
        <button className="btn primary" style={{ width: 50, padding: 0, flexShrink: 0 }} aria-label="Scan a label with the camera"
          onClick={() => fileRef.current?.click()}>
          <CameraIcon />
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
      </div>

      {q.trim() && (
        <div className="list" style={{ margin: "8px 20px 0" }}>
          {!ds.ready && !ds.error && <div className="list-row muted small"><div className="spinner" />Loading the wine list (first time only)…</div>}
          {ds.error && <div className="list-row small" style={{ color: "var(--danger)" }}>{ds.error}</div>}
          {hits?.map((h) => (
            <Link key={h.key} to={`/wine/${encodeURIComponent(h.key)}`} className="list-row">
              <div className="bar" style={{ background: colourDot(h.type) }} />
              <div className="grow stack gap-4">
                <span style={{ fontSize: 15, fontWeight: 600 }} className="ellipsis">{h.winery} {h.name}</span>
                <span className="tiny muted ellipsis">{[h.region, h.country].filter(Boolean).join(", ")} · {h.type}{h.source === "private" ? " · Private" : ""}</span>
              </div>
              <StatusBadge s={statuses.get(h.key)} />
            </Link>
          ))}
          {ds.ready && hits?.length === 0 && !busy && <div className="list-row muted small">No match in your collection or in X-Wines.</div>}
          <Link to={`/add?name=${encodeURIComponent(q)}`} className="list-row">
            <span className="gold row"><PlusIcon /></span>
            <span className="small gold" style={{ fontWeight: 500 }}>Not listed? Add it as a private wine</span>
          </Link>
        </div>
      )}
      {!q.trim() && (
        <div className="pad" style={{ paddingTop: 10 }}>
          <Link to="/find" className="small">Don't know the name? Find by colour, country and grape</Link>
        </div>
      )}

      <div className="stack gap-12" style={{ padding: "26px 0 0 20px" }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline", paddingRight: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Recent tastings</h2>
          {!!recent?.length && <Link to="/collection" className="small" style={{ fontWeight: 500 }}>See all</Link>}
        </div>
        {recent && recent.length === 0 && (
          <p className="muted small" style={{ paddingRight: 20 }}>
            Nothing here yet. Scan a label or type a name, then tap <b>Tasting it now</b>, or add wines you remember.
          </p>
        )}
        <div className="hscroll noscroll">
          {recent?.map(({ t, w }) => (
            <Link key={t.id} to={`/wine/${encodeURIComponent(w.key)}/details?v=${t.year}`} className="tile">
              <RegionHero region={w.region} country={w.country} size="tile" height={176} radius={14} />
              <span className="tile-title">{w.winery} {w.name} {t.year ? vintageLabel(t.year) : ""}</span>
              <span className="tiny gold" style={{ fontWeight: 600 }}>{stars(t.rating)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
