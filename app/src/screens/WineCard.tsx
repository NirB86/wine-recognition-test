// Everything about one wine: facts, AI summary, region story, map, vintages, tastings, similar wines.
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { LeafletMap } from "../components/LeafletMap";
import { RegionHero } from "../components/RegionHero";
import { BackIcon, SearchIcon } from "../components/Icons";
import { Photo, Spinner, stars } from "../components/bits";
import { TastingLine } from "./Result";
import { AiError, shrinkImage, wineSummary } from "../lib/ai";
import { avg, db, ensureVintage, ensureWine, now, savePhoto } from "../lib/db";
import { regionPosition, type LatLng } from "../lib/geo";
import { useCollectionKeys, useTastings, useWine, type AnyWine } from "../lib/hooks";
import { regionTheme } from "../lib/regions";
import { search, type WineEntry } from "../lib/searchClient";
import { vintageLabel } from "../lib/types";
import { regionStory, wineryStory, type WikiStory } from "../lib/wiki";

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ background: "var(--surface)", padding: 14 }} className="stack gap-4">
      <span style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase" }} className="muted">{k}</span>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{v}</span>
    </div>
  );
}

function Summary({ w }: { w: AnyWine }) {
  const cachedKv = useLiveQuery(() => db.kv.get(`summary:${w.key}`), [w.key]);
  const stored = (w as { summary?: { text: string } }).summary?.text ?? (cachedKv?.value as string | undefined);
  const [state, setState] = useState<{ busy?: boolean; error?: string; setup?: boolean }>({});
  const asked = useRef(false);

  async function write() {
    setState({ busy: true });
    try {
      const text = await wineSummary({ ...w, vintages: undefined });
      await db.kv.put({ key: `summary:${w.key}`, value: text });
      if (await db.wines.get(w.key)) await db.wines.update(w.key, { summary: { text, at: now() } });
      setState({});
    } catch (e) {
      setState({ error: (e as Error).message, setup: e instanceof AiError && (e.kind === "setup" || e.kind === "auth") });
    }
  }
  // Written once per wine, then kept on the device.
  useEffect(() => {
    if (cachedKv === undefined || stored || asked.current) return;
    asked.current = true;
    write();
  }, [cachedKv, stored]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack gap-10">
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <h2 style={{ fontSize: 17, fontWeight: 600 }}>About this wine</h2>
        <span className="gold" style={{ fontSize: 11, fontWeight: 600, border: "1px solid var(--gold)", padding: "3px 8px", borderRadius: 999 }}>Auto summary · not verified</span>
      </div>
      {stored && <p style={{ fontSize: 15, lineHeight: 1.55, color: "var(--soft)" }}>{stored}</p>}
      {state.busy && <Spinner label="Writing a short summary…" />}
      {state.error && (
        <p className="small muted">
          {state.setup ? <>Summaries need the Claude connection. <Link to="/settings">Set it up</Link>.</> : <>{state.error} <button className="btn link" style={{ height: "auto", padding: 0 }} onClick={write}>Try again</button></>}
        </p>
      )}
    </div>
  );
}

function Story({ s, theme }: { s: WikiStory; theme: ReturnType<typeof regionTheme> }) {
  return (
    <div className="stack gap-10" style={{ background: theme.light ? "#4A3A20" : theme.bg, borderRadius: 18, padding: 20, color: "#F7ECE6" }}>
      <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase", color: "#E9C9A0" }}>From {s.title}</span>
      <p className="display" style={{ fontWeight: 500, fontSize: 18, lineHeight: 1.4 }}>{s.extract.length > 420 ? `${s.extract.slice(0, 420).replace(/\s+\S*$/, "")}…` : s.extract}</p>
      <a href={s.url} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 500, color: "#E9C9A0" }}>Read more on Wikipedia</a>
    </div>
  );
}

export function WineCard() {
  const { key: rawKey } = useParams();
  const key = decodeURIComponent(rawKey ?? "");
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { wine: w, loading } = useWine(key);
  const tastings = useTastings(key);
  const vintages = useLiveQuery(() => db.vintages.where("wineKey").equals(key).toArray(), [key]) ?? [];
  const inColl = useCollectionKeys();
  const [region, setRegion] = useState<WikiStory | null | undefined>();
  const [winery, setWinery] = useState<WikiStory | null>(null);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [similar, setSimilar] = useState<{ entry: WineEntry; reason: string }[]>([]);
  const labelRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!w) return;
    regionStory(w.region || w.country, w.country).then(setRegion);
    if (w.source === "xwines") wineryStory(w.winery).then(setWinery);
    regionPosition(w.region, w.country).then(setPos);
    search.similar(w.key, inColl).then(setSimilar).catch(() => {});
  }, [w?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="screen pad top"><Spinner label="Loading…" /></div>;
  if (!w) return <div className="screen pad top">Wine not found. <Link to="/">Back</Link></div>;

  const theme = regionTheme(w.region, w.country);
  const years = [...new Set([...tastings.map((t) => t.year), ...vintages.map((v) => v.year)])].sort((a, b) => b - a);
  const vp = params.get("v");
  const year = vp !== null ? Number(vp) : years[0] ?? null;
  const vintage = vintages.find((v) => v.year === year);
  const labelId = vintage?.labelPhotoId ?? (w as { labelPhotoId?: string }).labelPhotoId;
  const style = [(w as WineEntry).body, w.type?.toLowerCase()].filter(Boolean).join(" ") || w.type;
  const food = (w as WineEntry).food ?? [];
  const buy = `https://www.google.com/search?q=${encodeURIComponent(`${w.winery} ${w.name} ${year ? vintageLabel(year) : ""} buy`.trim())}`;

  async function addVintage() {
    const y = prompt("Which vintage? (year, or NV)");
    if (!y || !w) return;
    const n = /^nv$/i.test(y.trim()) ? 0 : parseInt(y, 10);
    if (Number.isNaN(n) || (n && (n < 1900 || n > new Date().getFullYear() + 1))) return alert("That doesn't look like a vintage year.");
    await ensureWine(w);
    await ensureVintage(w.key, n);
    setParams({ v: String(n) }, { replace: true });
  }

  async function addLabel(f?: File) {
    if (!f || !w) return;
    const id = await savePhoto(await shrinkImage(f, 1200));
    await ensureWine(w);
    if (year !== null) await ensureVintage(w.key, year, { labelPhotoId: id });
    else await db.wines.update(w.key, { labelPhotoId: id });
  }

  return (
    <div className="screen">
      <div style={{ position: "relative" }}>
        <RegionHero theme={theme} height={340} />
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label="Back"
          style={{ position: "absolute", top: "calc(16px + env(safe-area-inset-top))", right: 16 }}><BackIcon /></button>
        <button onClick={() => labelRef.current?.click()} aria-label={labelId ? "Replace label photo" : "Add a label photo"}
          style={{ position: "absolute", right: 20, bottom: -36, width: 72, height: 96, borderRadius: 10, background: "#2A1C21", border: "3px solid var(--bg)",
            display: "grid", placeItems: "center", fontSize: 10, color: "var(--muted)", padding: 0, overflow: "hidden" }}>
          {labelId ? <Photo id={labelId} alt="Your label" style={{ width: "100%", height: "100%" }} /> : "Add label"}
        </button>
        <input ref={labelRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => addLabel(e.target.files?.[0])} />
      </div>

      <div className="stack gap-22" style={{ padding: "20px 20px 32px" }}>
        <div className="stack gap-6" style={{ paddingRight: 88 }}>
          <h1 className="serif" style={{ fontSize: 30, lineHeight: 1.08 }}>{w.winery} {w.name}</h1>
          <span className="small muted">{w.winery} · {w.type}{w.source === "private" ? " · Private wine" : ""}</span>
        </div>

        <div className="chips">
          {years.map((y) => {
            const r = avg(tastings.filter((t) => t.year === y).map((t) => t.rating));
            const on = y === year;
            return (
              <button key={y} className="chip" onClick={() => setParams({ v: String(y) }, { replace: true })} aria-pressed={on}
                style={on ? { background: "var(--gold)", color: "var(--bg)", border: 0, fontWeight: 600, minHeight: 44 } : { background: "transparent", borderColor: "var(--border-strong)", minHeight: 44 }}>
                {vintageLabel(y)}{r ? ` · ${stars(r)}` : vintages.find((v) => v.year === y)?.want ? " · Want" : ""}
              </button>
            );
          })}
          <button className="chip add" style={{ minHeight: 44 }} onClick={addVintage}>+ Vintage</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, background: "var(--border)", borderRadius: 16, overflow: "hidden" }}>
          <Fact k="Grape" v={w.grapes?.length ? w.grapes.slice(0, 2).join(", ") + (w.grapes.length > 2 ? "…" : "") : "—"} />
          <Fact k="Style" v={style || "—"} />
          <Fact k="Alcohol" v={w.abv ? `${w.abv}%` : "—"} />
        </div>

        <Summary w={w} />

        {region === undefined && <Spinner label="Looking up the region…" />}
        {region && <Story s={region} theme={theme} />}
        {winery && winery.title !== region?.title && <Story s={winery} theme={theme} />}

        {pos && (
          <Link to={`/map?focus=${encodeURIComponent(`${w.region}|${w.country}`)}`} aria-label={`Open ${w.region || w.country} on the map`}
            style={{ height: 150, borderRadius: 18, position: "relative", overflow: "hidden", display: "block" }}>
            <div style={{ pointerEvents: "none", height: "100%" }}>
              <LeafletMap pins={[{ id: "here", pos, colour: "#C8576E", size: 18, label: "", selected: true }]} height={150} zoom={6} interactive={false} />
            </div>
            <span style={{ position: "absolute", left: 14, bottom: 12, fontSize: 13, fontWeight: 600, color: "var(--text)", zIndex: 500, textShadow: "0 1px 3px #000" }}>
              {[w.region, w.country].filter(Boolean).join(", ")}
            </span>
          </Link>
        )}

        {food.length > 0 && (
          <div className="stack gap-10">
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>Goes with</h2>
            <div className="chips">{food.slice(0, 8).map((f) => <span key={f} className="chip" style={{ minHeight: 34, fontSize: 13 }}>{f}</span>)}</div>
          </div>
        )}

        {tastings.length > 0 && (
          <div className="stack gap-10">
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>Your tastings</h2>
            <div className="card stack gap-10" style={{ paddingTop: 6 }}>
              {tastings.map((t) => (
                <Link key={t.id} to={`/wine/${encodeURIComponent(key)}/taste?v=${t.year}&id=${t.id}`} style={{ color: "inherit" }}>
                  <TastingLine t={t} showYear />
                  {(t.people || t.food || t.aromas.length > 0) && (
                    <p className="tiny muted" style={{ marginTop: 4 }}>
                      {[t.people && `With ${t.people}`, t.food, t.aromas.slice(0, 4).join(", ")].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {similar.length > 0 && (
          <div className="stack gap-12">
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>If you liked this</h2>
            <div className="hscroll noscroll" style={{ marginRight: -20 }}>
              {similar.map(({ entry: e, reason }) => (
                <Link key={e.key} to={`/wine/${encodeURIComponent(e.key)}`} className="tile" style={{ width: 140, gap: 6 }}>
                  <RegionHero region={e.region} country={e.country} size="tile" height={160} radius={14} />
                  <span className="tile-title">{e.winery} {e.name}</span>
                  <span className="tiny muted">{reason}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="row gap-10">
          <a href={buy} target="_blank" rel="noreferrer" className="btn" style={{ flex: 1 }}><SearchIcon s={16} />Find online</a>
          <Link to={`/wine/${encodeURIComponent(key)}/taste${year !== null ? `?v=${year}` : ""}`} className="btn primary" style={{ flex: 1.3 }}>Add a tasting</Link>
        </div>
        {w.source === "xwines" && <p className="tiny muted">Wine facts: X-Wines dataset (de Azambuja et al., 2023). Map © OpenStreetMap contributors.</p>}
      </div>
    </div>
  );
}
