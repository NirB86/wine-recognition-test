// Home: your cellar as a wall of labels, with search, paste and the camera docked at the bottom.
// Tapping the search opens a search view with the field at the top, so the phone's keyboard never
// covers it or shoves the page around (iPhones scroll the whole page to reach a field at the bottom).
import { KosherBadge } from "../components/ShelfLine";
import { isKosher, useShelf } from "../lib/shelf";
import { Moment } from "../components/Moments";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cleanPasted } from "../lib/text";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CameraIcon, PlusIcon, SearchIcon, PinIcon } from "../components/Icons";
import { TopActions } from "../components/TopActions";
import { LabelCard } from "../components/LabelCard";
import { SavedBanner } from "../components/SavedBanner";
import { UnsavedScan } from "../components/UnsavedScan";
import { CellarByCountry, CellarList, HOME_VIEWS, getHomeView, setHomeView, type HomeView, type RowMode } from "../components/CellarViews";

type Tab = "cellar" | "tasted" | "want";
import { colourDot } from "../components/bits";
import { savePhoto } from "../lib/db";
import { useCollectionKeys, useDataset, useStatuses } from "../lib/hooks";
import { search, type ScoredEntry } from "../lib/searchClient";
import { useCollection, type CollItem } from "./Collection";
import { onStatus, type SyncStatus } from "../lib/sync";
import { compare, countryName, money, plural, regionName, tk, tr } from "../lib/i18n";

// Remembers the search and filter for this visit. Some frames refuse storage: then it just forgets.
const memo = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* not allowed here */ } },
};

export function StatusBadge({ s }: { s?: { tasted: boolean; want: boolean; bottles?: number } }) {
  if (s?.bottles) return <span className="badge tasted">{tr("In your cellar")}</span>;
  if (s?.tasted) return <span className="badge tasted">{tr("Tasted")}</span>;
  if (s?.want) return <span className="badge want">{tr("Want to try")}</span>;
  return <span className="badge new">{tr("New to you")}</span>;
}

export function Home() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  // Back from saving (#/?done=…): start from the cellar and its "saved" banner, not the last search.
  const justSaved = /[?&]done=/.test(location.hash);
  if (justSaved) memo.set("home-q", "");
  // A link to one list (?tab=, from home) shows that list, not a search left open earlier.
  const [q, setQ] = useState(() => {
    const given = new URLSearchParams(location.hash.split("?")[1] ?? "").get("q"); // a line from a wine list
    return given ?? (/[?&]tab=/.test(location.hash) ? "" : memo.get("home-q") ?? "");
  });
  const [hits, setHits] = useState<ScoredEntry[] | null>(null);
  const [kosherOnly, setKosherOnly] = useState(() => memo.get("home-kosher") === "1");
  useShelf();
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState(() => memo.get("home-filter") ?? "All");
  const [sort, setSort] = useState(() => memo.get("home-sort") ?? "recent");
  const [view, setView] = useState<HomeView>(getHomeView);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  useEffect(() => onStatus(setSync), []);
  const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;
  const fileRef = useRef<HTMLInputElement>(null);
  const qRef = useRef<HTMLInputElement>(null);
  // From the glass's search button (#/wines?search=1): open with the search view.
  const [open, setOpen] = useState(() => /[?&]search=1/.test(location.hash));
  const searching = open || !!q;
  const ds = useDataset();
  const inColl = useCollectionKeys();
  const statuses = useStatuses();
  const items = useCollection();

  // For text copied from a label with the phone's own text recognition (Live Text, Google Lens).
  async function pasteName() {
    setOpen(true);
    try {
      const text = cleanPasted(await navigator.clipboard.readText());
      if (text) return setQ(text); // results show without the keyboard
    } catch {
      // Not allowed: let them paste by hand.
    }
    qRef.current?.focus();
  }

  // Render the search view now, then focus its field while still inside the tap: iOS only opens
  // the keyboard for a focus() made during the user's tap.
  function openSearch() {
    flushSync(() => setOpen(true));
    qRef.current?.focus();
  }
  function closeSearch() {
    setQ("");
    setOpen(false);
    if (/[?&]search=1/.test(location.hash)) nav(-1); // came from the glass: go back to it
  }

  // Hide the tab bar while searching: one less thing for the keyboard to push up.
  useEffect(() => {
    document.body.classList.toggle("searching", searching);
    return () => document.body.classList.remove("searching");
  }, [searching]);

  useEffect(() => {
    memo.set("home-q", q);
    if (!q.trim()) return setHits(null);
    let alive = true;
    setBusy(true);
    const t = setTimeout(() => {
      // Kosher only: ask for more and keep the kosher ones (lib/shelf.ts).
      search.query(q, inColl, { limit: kosherOnly ? 60 : 6 })
        .then((r) => alive && setHits(r.filter((h) => h.score >= 45 && (!kosherOnly || isKosher(h.key))).slice(0, 6)))
        .catch(() => alive && setHits([]))
        .finally(() => alive && setBusy(false));
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, inColl.join("|"), kosherOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => memo.set("home-filter", filter), [filter]);
  useEffect(() => memo.set("home-sort", sort), [sort]);

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    const id = await savePhoto(f);
    nav(`/scan/${id}`);
  }

  const all = (items ?? []).slice().sort(SORTS[sort]?.cmp ?? SORTS.recent.cmp);
  // Three lists, kept apart: bottles you have, wines you rated, wines you want to try.
  const inCellar = all.filter((i) => i.bottles > 0);
  const tastedList = all.filter((i) => i.tastings.length > 0);
  const wantList = all.filter((i) => i.want && !i.tastings.length);
  const asked = params.get("tab");
  const tab: Tab = asked === "cellar" || asked === "tasted" || asked === "want" ? asked
    : (memo.get("home-tab") as Tab | null) ?? (inCellar.length ? "cellar" : tastedList.length ? "tasted" : "want");
  const pickTab = (t: Tab) => { memo.set("home-tab", t); setFilter("All"); setParams({ tab: t }, { replace: true }); };
  const base = tab === "cellar" ? inCellar : tab === "tasted" ? tastedList : wantList;
  // In the cellar, with bottles in two places or more: a chip per place ("Wine fridge", "Top shelf").
  const places = tab === "cellar" ? [...new Set(base.flatMap((i) => (i.place ? i.place.split(", ") : [])))].sort(compare) : [];
  const filters: Filter[] = [
    ...FILTERS.filter((f) => f.id === "All" || base.some((i) => f.test(i))),
    ...(places.length > 1 ? places.map((pl) => ({ id: `place:${pl}`, label: pl, place: true, test: (i: CollItem) => i.place.split(", ").includes(pl) })) : []),
  ];
  const active = filters.find((f) => f.id === filter) ?? FILTERS[0];
  const shown = base.filter((i) => active.test(i));

  if (searching) {
    return (
      <div className="screen">
        <div className="search-top">
          <div className="row gap-8">
            <input id="q" ref={qRef} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false}
              enterKeyHint="search" placeholder={tr("have I tasted it?")} aria-label={tr("Search wines: winery, wine or grape")}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
            {q ? <button className="btn" style={{ height: 40, padding: "0 10px" }} onClick={() => { setQ(""); qRef.current?.focus(); }} aria-label={tr("Clear")}>✕</button>
              : canPaste ? <button className="btn" style={{ height: 40, padding: "0 10px" }} onClick={pasteName} aria-label={tr("Paste a copied name")}>{tr("Paste")}</button> : null}
            <button className="btn link" style={{ height: 44, padding: "0 4px" }} onClick={closeSearch}>{tr("Cancel")}</button>
          </div>
        </div>
        <div className="stack gap-10" style={{ padding: "16px 20px 40px" }}>
          <h1 className="display" style={{ fontSize: 26, lineHeight: 1.05 }}>{tr("Have I tasted it?")}</h1>
          <button className="chip" aria-pressed={kosherOnly} style={{ alignSelf: "flex-start", minHeight: 40, ...(kosherOnly ? { background: "var(--gold)", color: "var(--bg)", border: 0 } : {}) }}
            onClick={() => { memo.set("home-kosher", kosherOnly ? "0" : "1"); setKosherOnly(!kosherOnly); }}>{kosherOnly ? "✓ " : ""}{tr("Kosher only")}</button>
          {!q.trim() ? (
            <p className="muted small">{tr("Type the winery, the wine or the grape. Your own wines come first.")}</p>
          ) : ds.ready && hits?.length === 0 && !busy ? (
            // Nothing in the list: no odd guesses, ask for help adding it.
            <div className="help-card stack gap-10" role="status">
              <span className="display" style={{ fontSize: 22, lineHeight: 1.2 }} dir="auto">{tr("We don't know “{name}” yet", { name: q.trim() })}</span>
              <span style={{ fontSize: 15, lineHeight: 1.45 }}>{tr("Help us add it: tell us its colour and grapes, and we'll tell you how to serve it and what to expect. It's saved with your wines.")}</span>
              <Link to={`/add?name=${encodeURIComponent(q)}&typed=1`} className="btn primary"><PlusIcon /> {tr("Add this wine")}</Link>
              <span className="tiny muted">{tr("Or check the spelling: a winery name alone often finds it.")}</span>
            </div>
          ) : (
            <div className="list">
              {!ds.ready && !ds.error && <div className="list-row muted small"><div className="spinner" />{tr("Loading the wine list (first time only)…")}</div>}
              {ds.error && <div className="list-row small" style={{ color: "var(--danger)" }}>{ds.error}</div>}
              {hits?.map((h) => (
                <Link key={h.key} to={`/wine/${encodeURIComponent(h.key)}`} className="list-row">
                  <div className="bar" style={{ background: colourDot(h.type) }} />
                  <div className="grow stack gap-4">
                    <span className="serif" dir="auto" style={{ fontSize: 16, fontWeight: 600, overflowWrap: "anywhere" }}>{h.winery} {h.name}</span>
                    <span className="tiny muted ellipsis">{[[regionName(h.region), countryName(h.country)].filter(Boolean).join(", "), h.type && tr(h.type)].filter(Boolean).join(" · ")}{h.source === "private" ? ` · ${tr("Private")}` : ""}</span>
                    <KosherBadge wineKey={h.key} />
                  </div>
                  <StatusBadge s={statuses.get(h.key)} />
                </Link>
              ))}
              <Link to={`/add?name=${encodeURIComponent(q)}&typed=1`} className="list-row">
                <span className="gold row"><PlusIcon /></span>
                <span className="small gold" style={{ fontWeight: 500 }}>{tr("Not listed? Help us add it")}</span>
              </Link>
            </div>
          )}
          <Link to="/find" className="small">{tr("Don't know the name? Find by colour, country and grape")}</Link>
          <Link to="/wheel" className="small">{tr("Not sure what you want? Spin the taste wheel")}</Link>
          <button className="btn" style={{ alignSelf: "flex-start", marginTop: 8 }} onClick={() => nav("/capture")}><CameraIcon s={18} />{tr("Scan the label instead")}</button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>
      </div>
    );
  }

  // The latest wine you added or tasted: a NEW seal on its row.
  const addedAt = (i: CollItem) => [i.tastings[0]?.createdAt ?? i.tastings[0]?.date ?? "", i.w.createdAt ?? ""].sort().reverse()[0];
  const latest = all.length ? all.reduce((a, b) => (addedAt(b) > addedAt(a) ? b : a)) : undefined;
  const counts = { cellar: inCellar.length, tasted: tastedList.length, want: wantList.length };
  const lead = { cellar: tk("Bottles you have at home. No stars until you taste one."), tasted: tk("Every wine you rated, newest first."), want: tk("Wines to try: saved from scans and from friends.") }[tab];
  const mode: RowMode = tab;

  return (
    <div className="screen with-nav">
      <header className="start-top">
        <h1 className="display" style={{ fontSize: 30, margin: 0 }}>{tr("My wines")}</h1>
        <TopActions onSearch={openSearch} scan />
      </header>
      <SavedBanner />
      <UnsavedScan />

      {items && all.length === 0 ? (
        <div className="pad stack gap-12" style={{ paddingTop: 22 }}>
          {/* New here: the two ways in, big. Everything else comes once there's a wine. */}
          <div className="moment-row"><Moment kind="echo" size={56} /><span className="small muted">{tr("Hello… hello… It echoes in here. Let's add a wine.")}</span></div>
          <p style={{ fontSize: 16, lineHeight: 1.4 }}>{tr("Find a wine to see if you've had it, then rate it so you remember.")}</p>
          <button className="btn primary big-action" onClick={() => nav("/capture")}><CameraIcon s={22} />{tr("Scan a bottle")}</button>
          <button className="btn big-action" onClick={openSearch}><SearchIcon />{tr("Type a name")}</button>
          {sync && (sync.state === "signed-out" || sync.state === "off") && (
            <p className="small muted">{tr("Your wines are kept on this device.")}{" "}<Link to="/settings#account" style={{ display: "inline-block", padding: "8px 0" }}>{tr("Sign in to back them up.")}</Link></p>
          )}
          <Link to="/find" className="small">{tr("Or find a wine by colour, country and grape")}</Link>
          <Link to="/receipt" className="small">{tr("Bought wine? Scan the receipt to add the bottles")}</Link>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>
      ) : (
        <>
          <div style={{ padding: "14px 20px 0" }}>
            <div className="glass-modes" role="tablist" aria-label={tr("Which list")}>
              {(["cellar", "tasted", "want"] as const).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => pickTab(t)}>
                  {tr({ cellar: tk("Cellar"), tasted: tk("Tasted"), want: tk("Want") }[t])} · {counts[t]}
                </button>
              ))}
            </div>
            <p className="small muted" style={{ margin: "10px 0 0" }}>{tr(lead)}</p>
            {tab === "cellar" && <Link to="/receipt" className="small" style={{ display: "inline-block", padding: "8px 0 0", minHeight: 32 }}>{tr("Bought wine? Scan the receipt to add the bottles")} ›</Link>}
          </div>

          {tab === "cellar" && <DrinkSoon items={inCellar} onShow={() => setFilter("soon")} />}

          {base.length > 0 && filters.length > 1 && (
            <div className="chips home-filters" role="group" aria-label={tr("Filter")}>
              {filters.map((f) => (
                <button key={f.id} className={`chip ${active.id === f.id ? "on" : ""}`} aria-pressed={active.id === f.id} onClick={() => setFilter(f.id)}>
                  {f.place ? <><PinIcon /> <bdi>{f.label}</bdi></> : f.id === "All" ? tr("All") : tr(f.label)}
                </button>
              ))}
            </div>
          )}
          {base.length > 0 && (
            <div className="row home-tools">
              {base.length > 1 ? (
                <label className="row gap-6 tiny muted">{tr("Sort")}<select aria-label={tr("Sort the wall")} value={sort} onChange={(e) => setSort(e.target.value)} className="sort-select">
                  {Object.entries(SORTS).filter(([k]) => (k !== "price" || all.some((i) => i.price)) && (k !== "drinkBy" || all.some((i) => i.drinkBy !== null))).map(([k, v]) => <option key={k} value={k}>{tr(v.label)}</option>)}
                </select></label>
              ) : <span />}
              <div className="view-switch" role="group" aria-label={tr("View")} style={{ flexShrink: 0 }}>
                {HOME_VIEWS.map((x) => (
                  <button key={x.v} className={view === x.v ? "on" : ""} aria-pressed={view === x.v} aria-label={tr(x.label)} title={tr(x.label)}
                    onClick={() => { setView(x.v); setHomeView(x.v); }}>{x.icon}</button>
                ))}
              </div>
            </div>
          )}
          {tab === "cellar" && base.length > 0 && (() => {
            const bottles = shown.reduce((n, i) => n + i.bottles, 0);
            const value = shown.reduce((n, i) => n + i.value, 0);
            return (
              <p className="small muted" style={{ padding: "8px 20px 0", margin: 0 }} role="status">
                {plural(bottles, "1 bottle", "{n} bottles")}{value > 0 && <> · {tr("worth about {value}", { value: money(value) })}</>}
              </p>
            );
          })()}

          {base.length === 0 && (
            <p className="start-empty small" style={{ margin: "18px 20px 0" }}>{tr({
              cellar: tk("No bottles yet. Scanned a bottle you own? On its page, tap + to put it in your cellar."),
              tasted: tk("Nothing rated yet. Drinking a wine? Open it and tap Taste & rate."),
              want: tk("Nothing saved to try yet. Scan a wine you like the look of, or open one a friend shared, and save it."),
            }[tab])}</p>
          )}
          {base.length > 0 && shown.length === 0 && <p className="pad muted small" style={{ paddingTop: 20 }}>{tr("None here yet.")}</p>}
          {view === "labels" ? (
            <div className="wall" style={{ padding: "22px 24px 8px" }}>
              {shown.map((i) => <LabelCard key={i.w.key} item={i} isNew={i === latest} />)}
            </div>
          ) : shown.length > 0 && (
            <div style={{ padding: "16px 20px 8px" }}>
              {view === "list" ? <CellarList items={shown} newKey={latest?.w.key} mode={mode} /> : <CellarByCountry items={shown} newKey={latest?.w.key} mode={mode} />}
            </div>
          )}
          {sync && <div className="pad" style={{ paddingTop: 12, paddingBottom: 16 }}><SyncLine s={sync} /></div>}
        </>
      )}
    </div>
  );
}

type Filter = { id: string; label: string; place?: boolean; test: (i: CollItem) => boolean };
const FILTERS: Filter[] = [
  { id: "All", label: tk("All"), test: () => true },
  // This year or next is the last of its window, or it's already past.
  { id: "soon", label: tk("Drink soon"), test: (i) => i.drinkBy !== null && i.drinkBy <= new Date().getFullYear() + 1 },
  { id: "Red", label: "Red", test: (i) => i.w.type === "Red" },
  { id: "White", label: "White", test: (i) => i.w.type === "White" },
  { id: "Rosé", label: "Rosé", test: (i) => i.w.type === "Rosé" },
  { id: "Sparkling", label: "Sparkling", test: (i) => i.w.type === "Sparkling" },
  { id: "Sweet", label: tk("Sweet & fortified"), test: (i) => ["Dessert", "Fortified", "Dessert/Port"].includes(i.w.type) },
];

const byName = (a: CollItem, b: CollItem) => compare(`${a.w.winery} ${a.w.name}`, `${b.w.winery} ${b.w.name}`);
const SORTS: Record<string, { label: string; cmp: (a: CollItem, b: CollItem) => number }> = {
  recent: { label: tk("Newest"), cmp: (a, b) => b.last.localeCompare(a.last) },
  rating: { label: tk("Best rated"), cmp: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byName(a, b) },
  country: { label: tk("Country"), cmp: (a, b) => (!a.w.country ? 1 : 0) - (!b.w.country ? 1 : 0) || compare(countryName(a.w.country), countryName(b.w.country)) || byName(a, b) },
  vintage: { label: tk("Vintage"), cmp: (a, b) => (b.lastYear ?? -1) - (a.lastYear ?? -1) || byName(a, b) },
  name: { label: tk("Name"), cmp: byName },
  price: { label: tk("Price"), cmp: (a, b) => (b.price ?? -1) - (a.price ?? -1) || byName(a, b) },
  drinkBy: { label: tk("Drink by"), cmp: (a, b) => (a.drinkBy ?? 9999) - (b.drinkBy ?? 9999) || b.bottles - a.bottles || byName(a, b) },
};

/** One line under the counts: is this cellar backed up? */
function SyncLine({ s }: { s: SyncStatus }) {
  const [dot, text, link] =
    s.state === "ok" ? ["var(--green, #2F5D44)", tk("Backed up to your account"), false]
      : s.state === "syncing" ? ["var(--muted)", tk("Syncing…"), false]
        : s.state === "offline" ? ["var(--muted)", tk("Offline: will sync when back online"), false]
          : s.state === "error" ? ["var(--danger)", tk("Sync problem"), true]
            : ["var(--gold)", tk("Only on this device: sign in to back up"), true];
  const body = <><span style={{ width: 8, height: 8, borderRadius: 4, background: dot, display: "inline-block" }} />{tr(text as string)}</>;
  return link
    ? <Link to="/settings" className="row gap-6 tiny" style={{ alignSelf: "flex-start" }}>{body}</Link>
    : <span className="row gap-6 tiny muted">{body}</span>;
}

/**
 * "3 bottles to drink soon": bottles you own whose drink-by year is this year or next, or already past.
 * Tapping shows them (the Drink soon filter). "Later" hides it until another wine becomes due.
 */
function DrinkSoon({ items, onShow }: { items: CollItem[]; onShow: () => void }) {
  const year = new Date().getFullYear();
  const due = items.filter((i) => i.bottles > 0 && i.drinkBy !== null && i.drinkBy <= year + 1)
    .sort((a, b) => a.drinkBy! - b.drinkBy! || compare(a.w.name, b.w.name));
  const sig = due.map((i) => `${i.w.key}:${i.drinkBy}`).join(",");
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem("drinkSoonHidden"); } catch { return null; } });
  if (!due.length || hidden === sig) return null;
  const bottles = due.reduce((n, i) => n + i.bottles, 0);
  const past = due.filter((i) => i.drinkBy! < year).length;
  const when = (i: CollItem) => (i.drinkBy! < year ? tr("overdue") : i.drinkBy === year ? tr("this year") : tr("by {year}", { year: i.drinkBy! }));

  return (
    <div className={`drink-soon ${past ? "past" : ""}`} role="status">
      <button className="drink-soon-main" onClick={onShow}>
        <span className="drink-soon-title">{plural(bottles, "1 bottle to drink soon", "{n} bottles to drink soon")}</span>
        {due.slice(0, 2).map((i, k) => (
          <span key={i.w.key} className="small drink-soon-wine">
            <bdi>{i.w.name}</bdi> · <span className={i.drinkBy! < year ? "danger" : "gold"}>{when(i)}</span>
            {k === 1 && due.length > 2 ? ` · ${tr("+{n} more", { n: due.length - 2 })}` : ""}
          </span>
        ))}
      </button>
      <button className="btn link small" style={{ flexShrink: 0, height: 44 }} onClick={() => {
        try { localStorage.setItem("drinkSoonHidden", sig); } catch { /* storage not allowed here */ }
        setHidden(sig);
      }}>{tr("Later")}</button>
    </div>
  );
}
