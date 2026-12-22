// Home: your cellar as a wall of labels, with search, paste and the camera docked at the bottom.
import { useEffect, useRef, useState } from "react";
import { cleanPasted } from "../lib/text";
import { Link, useNavigate } from "react-router-dom";
import { CameraIcon, GearIcon, PlusIcon } from "../components/Icons";
import { LabelCard } from "../components/LabelCard";
import { colourDot } from "../components/bits";
import { savePhoto } from "../lib/db";
import { useCollectionKeys, useDataset, useStatuses } from "../lib/hooks";
import { search, type ScoredEntry } from "../lib/searchClient";
import { useCollection } from "./Collection";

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
  const [filter, setFilter] = useState(() => sessionStorage.getItem("home-filter") ?? "All");
  const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;
  const fileRef = useRef<HTMLInputElement>(null);
  const ds = useDataset();
  const inColl = useCollectionKeys();
  const statuses = useStatuses();
  const items = useCollection();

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

  useEffect(() => sessionStorage.setItem("home-filter", filter), [filter]);

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    const id = await savePhoto(f);
    nav(`/scan/${id}`);
  }

  const all = (items ?? []).slice().sort((a, b) => b.last.localeCompare(a.last));
  const filters = FILTERS.filter((f) => f.id === "All" || f.id === "want" || all.some((i) => f.test(i.w.type, i.want)));
  const active = filters.find((f) => f.id === filter) ?? FILTERS[0];
  const shown = all.filter((i) => active.test(i.w.type, i.want));
  const tastings = all.reduce((n, i) => n + i.tastings.length, 0);
  const countries = new Set(all.map((i) => i.w.country).filter(Boolean)).size;

  return (
    <div className="screen with-nav with-dock">
      <div className="pad top stack gap-12">
        <div className="masthead">
          <span className="eyebrow">Vendange</span>
          <Link to="/settings" aria-label="Settings" className="row" style={{ color: "var(--text)", width: 44, height: 44, justifyContent: "flex-end" }}>
            <GearIcon />
          </Link>
        </div>
        {q.trim() ? (
          <h1 className="display" style={{ fontSize: 34, lineHeight: 1.05 }}>Have I tasted it?</h1>
        ) : (
          <>
            <h1 className="display" style={{ fontSize: 38, lineHeight: 1.05 }}>My cellar</h1>
            {all.length > 0 && <span className="mono small muted">{all.length} {all.length === 1 ? "bottle" : "bottles"} · {tastings} {tastings === 1 ? "tasting" : "tastings"} · {countries} {countries === 1 ? "country" : "countries"}</span>}
          </>
        )}
      </div>

      {q.trim() ? (
        <div className="stack gap-10" style={{ padding: "14px 20px 0" }}>
          <div className="list">
            {!ds.ready && !ds.error && <div className="list-row muted small"><div className="spinner" />Loading the wine list (first time only)…</div>}
            {ds.error && <div className="list-row small" style={{ color: "var(--danger)" }}>{ds.error}</div>}
            {hits?.map((h) => (
              <Link key={h.key} to={`/wine/${encodeURIComponent(h.key)}`} className="list-row">
                <div className="bar" style={{ background: colourDot(h.type) }} />
                <div className="grow stack gap-4">
                  <span className="serif ellipsis" style={{ fontSize: 16, fontWeight: 600 }}>{h.winery} {h.name}</span>
                  <span className="tiny muted ellipsis">{[h.region, h.country].filter(Boolean).join(", ")} · {h.type}{h.source === "private" ? " · Private" : ""}</span>
                </div>
                <StatusBadge s={statuses.get(h.key)} />
              </Link>
            ))}
            {ds.ready && hits?.length === 0 && !busy && <div className="list-row muted small">No match in your cellar or in X-Wines.</div>}
            <Link to={`/add?name=${encodeURIComponent(q)}`} className="list-row">
              <span className="gold row"><PlusIcon /></span>
              <span className="small gold" style={{ fontWeight: 500 }}>Not listed? Add it as a private wine</span>
            </Link>
          </div>
          <Link to="/find" className="small">Don't know the name? Find by colour, country and grape</Link>
        </div>
      ) : (
        <>
          {all.length > 0 && (
            <div className="noscroll row gap-8" style={{ overflowX: "auto", padding: "14px 20px 0" }}>
              {filters.map((f) => (
                <button key={f.id} className={`chip ${active.id === f.id ? "on" : ""}`} aria-pressed={active.id === f.id}
                  onClick={() => setFilter(f.id)} style={{ height: 36, minHeight: 36, flexShrink: 0 }}>
                  {f.id === "All" ? `All ${all.length}` : f.label}
                </button>
              ))}
            </div>
          )}
          {items && all.length === 0 && (
            <div className="pad stack gap-10" style={{ paddingTop: 22 }}>
              <p className="hand" style={{ fontSize: 26, lineHeight: 1.1 }}>Your cellar is empty, for now.</p>
              <p className="muted small">Scan a label or type a name below, then tap <b>Tasting it now</b> or <b>Want to try</b>. Each wine joins the wall, with its label.</p>
              <Link to="/find" className="small">Or find a wine by colour, country and grape</Link>
            </div>
          )}
          {all.length > 0 && shown.length === 0 && <p className="pad muted small" style={{ paddingTop: 20 }}>None here yet.</p>}
          <div className="wall" style={{ padding: "22px 24px 8px" }}>
            {shown.map((i) => <LabelCard key={i.w.key} item={i} />)}
          </div>
        </>
      )}

      <div className="dock">
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false}
          enterKeyHint="search" placeholder="have I tasted it?" aria-label="Search wines: winery, wine or grape" />
        {q ? (
          <button className="btn" style={{ height: 44, padding: "0 10px" }} onClick={() => setQ("")} aria-label="Clear">✕</button>
        ) : canPaste ? (
          <button className="btn" style={{ height: 44, padding: "0 10px" }} onClick={pasteName} aria-label="Paste a copied name">Paste</button>
        ) : null}
        <button className="btn primary" style={{ width: 56, height: 56, padding: 0, borderRadius: 28, flexShrink: 0 }} aria-label="Scan a label with the camera"
          onClick={() => fileRef.current?.click()}>
          <CameraIcon />
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
      </div>
    </div>
  );
}

const FILTERS: { id: string; label: string; test: (type: string, want: boolean) => boolean }[] = [
  { id: "All", label: "All", test: () => true },
  { id: "Red", label: "Red", test: (t) => t === "Red" },
  { id: "White", label: "White", test: (t) => t === "White" },
  { id: "Rosé", label: "Rosé", test: (t) => t === "Rosé" },
  { id: "Sparkling", label: "Sparkling", test: (t) => t === "Sparkling" },
  { id: "Sweet", label: "Sweet & fortified", test: (t) => t === "Dessert" || t === "Fortified" || t === "Dessert/Port" },
  { id: "want", label: "Want to try", test: (_t, want) => want },
];
