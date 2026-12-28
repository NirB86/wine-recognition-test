// Home: your cellar as a wall of labels, with search, paste and the camera docked at the bottom.
// Tapping the search opens a search view with the field at the top, so the phone's keyboard never
// covers it or shoves the page around (iPhones scroll the whole page to reach a field at the bottom).
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cleanPasted } from "../lib/text";
import { Link, useNavigate } from "react-router-dom";
import { CameraIcon, GearIcon, PlusIcon, SearchIcon } from "../components/Icons";
import { LabelCard } from "../components/LabelCard";
import { SavedBanner } from "../components/SavedBanner";
import { UnsavedScan } from "../components/UnsavedScan";
import { CellarByCountry, CellarList, HOME_VIEWS, getHomeView, setHomeView, type HomeView } from "../components/CellarViews";
import { LogoMark, Wordmark } from "../components/Logo";
import { Sunset } from "../components/Sunset";
import { vintageLabel } from "../lib/types";
import { colourDot } from "../components/bits";
import { savePhoto } from "../lib/db";
import { useCollectionKeys, useDataset, useStatuses } from "../lib/hooks";
import { search, type ScoredEntry } from "../lib/searchClient";
import { useCollection, type CollItem } from "./Collection";
import { favourite } from "../lib/favourite";
import { nextToOpen } from "../lib/nextToOpen";
import { onStatus, type SyncStatus } from "../lib/sync";
import { compare, countryName, fmtDate, num, plural, tk, tr, money } from "../lib/i18n";

// Remembers the search and filter for this visit. Some frames refuse storage: then it just forgets.
const memo = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* not allowed here */ } },
};

export function StatusBadge({ s }: { s?: { tasted: boolean; want: boolean } }) {
  if (s?.tasted) return <span className="badge tasted">{tr("Tasted")}</span>;
  if (s?.want) return <span className="badge want">{tr("Want to try")}</span>;
  return <span className="badge new">{tr("New to you")}</span>;
}

export function Home() {
  const nav = useNavigate();
  // Back from saving (#/?done=…): start from the cellar and its "saved" banner, not the last search.
  const justSaved = /[?&]done=/.test(location.hash);
  if (justSaved) memo.set("home-q", "");
  const [q, setQ] = useState(() => memo.get("home-q") ?? "");
  const [hits, setHits] = useState<ScoredEntry[] | null>(null);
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

  useEffect(() => memo.set("home-filter", filter), [filter]);
  useEffect(() => memo.set("home-sort", sort), [sort]);

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    const id = await savePhoto(f);
    nav(`/scan/${id}`);
  }

  const all = (items ?? []).slice().sort(SORTS[sort]?.cmp ?? SORTS.recent.cmp);
  const filters = FILTERS.filter((f) => f.id === "All" || all.some((i) => f.test(i)));
  const active = filters.find((f) => f.id === filter) ?? FILTERS[0];
  const shown = all.filter((i) => active.test(i));
  const inStock = all.reduce((n, i) => n + i.bottles, 0);
  const countries = new Set(all.map((i) => i.w.country).filter(Boolean)).size;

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
          {!q.trim() ? (
            <p className="muted small">{tr("Type the winery, the wine or the grape. Your own wines come first.")}</p>
          ) : (
            <div className="list">
              {!ds.ready && !ds.error && <div className="list-row muted small"><div className="spinner" />{tr("Loading the wine list (first time only)…")}</div>}
              {ds.error && <div className="list-row small" style={{ color: "var(--danger)" }}>{ds.error}</div>}
              {hits?.map((h) => (
                <Link key={h.key} to={`/wine/${encodeURIComponent(h.key)}`} className="list-row">
                  <div className="bar" style={{ background: colourDot(h.type) }} />
                  <div className="grow stack gap-4">
                    <span className="serif ellipsis" dir="auto" style={{ fontSize: 16, fontWeight: 600 }}>{h.winery} {h.name}</span>
                    <span className="tiny muted ellipsis">{[[h.region, countryName(h.country)].filter(Boolean).join(", "), h.type && tr(h.type)].filter(Boolean).join(" · ")}{h.source === "private" ? ` · ${tr("Private")}` : ""}</span>
                  </div>
                  <StatusBadge s={statuses.get(h.key)} />
                </Link>
              ))}
              {ds.ready && hits?.length === 0 && !busy && <div className="list-row muted small">{tr("No match in your cellar or the wine list.")}</div>}
              <Link to={`/add?name=${encodeURIComponent(q)}&typed=1`} className="list-row">
                <span className="gold row"><PlusIcon /></span>
                <span className="small gold" style={{ fontWeight: 500 }}>{tr("Not listed? Add it as a private wine")}</span>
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

  // The latest wine you added or tasted: a line under the numbers, and a NEW seal on its label.
  const addedAt = (i: CollItem) => [i.tastings[0]?.createdAt ?? i.tastings[0]?.date ?? "", i.w.createdAt ?? ""].sort().reverse()[0];
  const latest = all.length ? all.reduce((a, b) => (addedAt(b) > addedAt(a) ? b : a)) : undefined;
  // The cover: a bottle you own to open next, or, with none in stock, your wines in a line.
  const next = nextToOpen(all.map((i) => ({ ...i, key: i.w.key })));
  // In place of an average rating (it sits near ★4 and says little): the grape or country you rate best.
  const fav = favourite(all.map((i) => ({ grapes: i.w.grapes ?? [], country: i.w.country, rating: i.rating })));
  const today = fmtDate(new Date(), { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="screen with-nav with-dock">
      <h1 className="sr-only">{tr("My cellar")}</h1>
      <header className="mag-mast top">
        <span className="row gap-8" style={{ alignItems: "center" }}><LogoMark size={46} /><Wordmark size={44} /></span>
        <div className="row gap-10" style={{ alignItems: "center" }}>
          <span className="mag-mast-side">{today}</span>
          <Link to="/settings" aria-label={tr("Settings")} className="row" style={{ color: "var(--text)", width: 36, height: 44, justifyContent: "flex-end" }}>
            <GearIcon />
          </Link>
        </div>
      </header>
      <SavedBanner />
      <UnsavedScan />

      {next ? (
        <Link to={`/wine/${encodeURIComponent(next.item.w.key)}${next.item.lastYear !== null ? `?v=${next.item.lastYear}` : ""}`} className="mag-cover"
          aria-label={tr("Next to open: {wine}", { wine: `${next.item.w.winery} ${next.item.w.name}` })}>
          <Sunset type={next.item.w.type} height={236}>
            <span className="kicker">{tr("Next to open")} · {tr("from your bottles")}</span>
            <h2 className="cover-title"><CoverTitle name={next.item.w.name} />{next.item.lastYear ? <>, {vintageLabel(next.item.lastYear)}</> : null}</h2>
            <span className="cover-by">{next.item.w.winery} · {
              next.why.kind === "soon" ? tr("drink by {year}", { year: next.why.year })
                : next.why.kind === "past" ? tr("past its window ({year})", { year: next.why.year })
                  : next.why.kind === "best" ? tr("your best in stock, ★{n}", { n: num(next.why.rating) })
                    : plural(next.why.bottles, "1 bottle waiting", "{n} bottles waiting")}</span>
          </Sunset>
        </Link>
      ) : all.length > 0 ? (
        <Sunset height={200}>
          <span className="kicker">{tr("Your wines")}</span>
          <h2 className="cover-title">{plural(all.length, "1 wine", "{n} wines")},<br /><i>{plural(countries, "1 country", "{n} countries")}</i></h2>
        </Sunset>
      ) : (
        <Sunset height={210}>
          <h2 className="cover-title">{tr("Have you tasted this wine?")}</h2>
        </Sunset>
      )}

      {all.length > 0 && (
        <div className="mag-band" role="group" aria-label={tr("Your cellar in numbers")}>
          <div><b>{all.length}</b>{all.length === 1 ? tr("wine") : tr("wines")}</div>
          <div><b>{inStock}</b>{inStock === 1 ? tr("bottle") : tr("bottles")}</div>
          <div><b>{countries}</b>{countries === 1 ? tr("country") : tr("countries")}</div>
          {fav && (
            <Link className="fav" to={`/find?${fav.kind}=${encodeURIComponent(fav.value)}`} aria-label={tr("Favourite: {what}", { what: fav.kind === "country" ? countryName(fav.value) : fav.value })}>
              <b dir="auto">{fav.kind === "country" ? countryName(fav.value) : fav.value}</b>{tr("Favourite")}
            </Link>
          )}
        </div>
      )}

      {all.length > 0 && <DrinkSoon items={all} onShow={() => {
        setFilter("soon");
        document.getElementById("cellar-filters")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }} />}

      {latest && (
        <Link to={`/wine/${encodeURIComponent(latest.w.key)}${latest.lastYear !== null ? `?v=${latest.lastYear}` : ""}`} className="latest-line">
          <span className="latest-dot" aria-hidden="true" />
          <span className="grow" dir="auto"><b>{tr("Latest")}:</b> {latest.w.winery} {latest.w.name}{latest.lastYear ? ` ${vintageLabel(latest.lastYear)}` : ""}
            {latest.rating !== null && <span className="gold"> · {stars(latest.rating)}</span>}
            <span className="muted"> · {fmtDate(addedAt(latest).slice(0, 10), { day: "numeric", month: "short" })}</span></span>
        </Link>
      )}

      <div className="pad stack gap-8" style={{ paddingTop: 14 }}>
        {all.length > 0 && sync && <SyncLine s={sync} />}
        {all.length > 0 && <h2 className="rule-head">{tr("From the cellar")}</h2>}
      </div>

      {all.length > 0 && (
        <div id="cellar-filters" className="noscroll row gap-8" style={{ overflowX: "auto", padding: "14px 20px 0", scrollMarginTop: 12 }}>
          {filters.map((f) => (
            <button key={f.id} className={`chip ${active.id === f.id ? "on" : ""}`} aria-pressed={active.id === f.id}
              onClick={() => setFilter(f.id)} style={{ height: 36, minHeight: 36, flexShrink: 0 }}>
              {f.id === "All" ? tr("All {n}", { n: all.length }) : tr(f.label)}
            </button>
          ))}
        </div>
      )}
      {active.id === "stock" && (() => {
        const bottles = shown.reduce((n, i) => n + i.bottles, 0);
        const value = shown.reduce((n, i) => n + i.value, 0);
        const unpriced = shown.filter((i) => i.bottles > 0 && !i.value).length;
        return (
          <p className="small muted" style={{ padding: "10px 20px 0", margin: 0 }} role="status">
            {plural(bottles, "1 bottle", "{n} bottles")}
            {value > 0 && <> · {tr("worth about {value}", { value: money(value) })}</>}
            {value > 0 && unpriced > 0 && <> ({plural(unpriced, "1 wine without a price", "{n} wines without a price")})</>}
          </p>
        );
      })()}
      {all.length > 0 && (
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", padding: "10px 20px 0" }}>
          <div className="view-switch" role="group" aria-label={tr("View")}>
            {HOME_VIEWS.map((x) => (
              <button key={x.v} className={view === x.v ? "on" : ""} aria-pressed={view === x.v} aria-label={tr(x.label)} title={tr(x.label)}
                onClick={() => { setView(x.v); setHomeView(x.v); }}>{x.icon}</button>
            ))}
          </div>
          {all.length > 1 && <label className="row gap-6 tiny muted" style={{ minWidth: 0, flexShrink: 1 }}>{tr("Sort")}<select aria-label={tr("Sort the wall")} value={sort} onChange={(e) => setSort(e.target.value)} className="sort-select">
              {Object.entries(SORTS).filter(([k]) => (k !== "price" || all.some((i) => i.price)) && (k !== "drinkBy" || all.some((i) => i.drinkBy !== null))).map(([k, v]) => <option key={k} value={k}>{tr(v.label)}</option>)}
            </select>
          </label>}
        </div>
      )}
      {items && all.length === 0 && (
        <div className="pad stack gap-12" style={{ paddingTop: 22 }}>
          {/* New here: the two ways in, big. Everything else comes once there's a wine. */}
          <p style={{ fontSize: 17, lineHeight: 1.4 }}>{tr("Find a wine to see if you've had it, then rate it so you remember.")}</p>
          <button className="btn primary big-action" onClick={() => nav("/capture")}><CameraIcon s={22} />{tr("Scan a bottle")}</button>
          <button className="btn big-action" onClick={openSearch}><SearchIcon />{tr("Type a name")}</button>
          {sync && (sync.state === "signed-out" || sync.state === "off") && (
            <p className="small muted">{tr("Your wines are kept on this device.")}{" "}<Link to="/settings">{tr("Sign in to back them up.")}</Link></p>
          )}
          <Link to="/find" className="small">{tr("Or find a wine by colour, country and grape")}</Link>
        </div>
      )}
      {all.length > 0 && shown.length === 0 && <p className="pad muted small" style={{ paddingTop: 20 }}>{tr("None here yet.")}</p>}
      {view === "labels" ? (
        <div className="wall" style={{ padding: "22px 24px 8px" }}>
          {shown.map((i) => <LabelCard key={i.w.key} item={i} isNew={i === latest} />)}
        </div>
      ) : shown.length > 0 && (
        <div style={{ padding: "16px 20px 8px" }}>
          {view === "list" ? <CellarList items={shown} newKey={latest?.w.key} /> : <CellarByCountry items={shown} newKey={latest?.w.key} />}
        </div>
      )}

      <div className="dock" style={items && all.length === 0 ? { display: "none" } : undefined /* new users have the big buttons */}>
        <button className="dock-field" onClick={openSearch} aria-label={tr("Search: have I tasted it?")}>{tr("have I tasted it?")}</button>
        <button className="btn primary" style={{ height: 56, padding: "0 16px", borderRadius: 28, flexShrink: 0, gap: 8 }} aria-label={tr("Scan a label with the camera")}
          onClick={() => nav("/capture")}>
          <CameraIcon />{tr("Scan")}
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
      </div>
    </div>
  );
}

const FILTERS: { id: string; label: string; test: (i: CollItem) => boolean }[] = [
  { id: "All", label: tk("All"), test: () => true },
  // Your cellar (bottles you have) and your tastings (wines you rated) are two different lists.
  { id: "stock", label: tk("In my cellar"), test: (i) => i.bottles > 0 },
  { id: "tasted", label: tk("Tasted"), test: (i) => i.tastings.length > 0 },
  // This year or next is the last of its window, or it's already past.
  { id: "soon", label: tk("Drink soon"), test: (i) => i.drinkBy !== null && i.drinkBy <= new Date().getFullYear() + 1 },
  { id: "want", label: tk("Want to try"), test: (i) => i.want },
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

/** Set the second half of a wine's name in italic, magazine style: "Origem *Merlot*". */
function CoverTitle({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return <i>{name}</i>;
  const cut = Math.ceil(words.length / 2);
  return <>{words.slice(0, cut).join(" ")} <i>{words.slice(cut).join(" ")}</i></>;
}

function stars(r: number) {
  return "★".repeat(Math.floor(r)) + (r % 1 ? "½" : "");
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
