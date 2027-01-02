// The wine page (one per wine): have I tasted it?, then everything about it: vintages, cellar, how to
// serve, facts, region story, map, tastings, similar wines. Want to try / Tasting it now stay pinned.
import { WineMissing } from "../components/WineMissing";
import { EstimateNote } from "../components/EstimateNote";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { LeafletMap } from "../components/LeafletMap";
import { RegionHero } from "../components/RegionHero";
import { ServeGuide } from "../components/ServeGuide";
import { CellarBox } from "../components/CellarBox";
import { MiniLabel } from "../components/LabelCard";
import { ShareWine } from "../components/ShareWine";
import { MergeWine } from "../components/MergeWine";
import { Sheet } from "../components/Sheet";
import { VintagePicker } from "./Scan";
import { BackIcon, BookmarkIcon, CameraIcon, SearchIcon, ShareIcon } from "../components/Icons";
import { Photo, Spinner, stars } from "../components/bits";
import { PhotoViewer } from "../components/PhotoViewer";
import { TastingLine } from "./Result";
import { becauseText, fitColour, useFit } from "../components/Fit";
import { useExtras } from "../lib/extras";
import { FriendsOnWine } from "../components/FriendsBits";
import { AiError, shrinkImage, wineSummary } from "../lib/ai";
import { avg, changeBottles, db, deleteWine, ensureVintage, ensureWine, now, savePhoto, today, uid } from "../lib/db";
import { regionPosition, type LatLng } from "../lib/geo";
import { useCollectionKeys, useTastings, useWine, type AnyWine } from "../lib/hooks";
import { clearUnsaved, readUnsaved } from "../lib/unsaved";
import { askAbout, confirmScan, notThis } from "../lib/correction";
import { regionTheme } from "../lib/regions";
import { search, type WineEntry } from "../lib/searchClient";
import { ratingWord, vintageLabel, type Tasting, type Vintage } from "../lib/types";
import { hasAnswers, reasonText, tempTip } from "../lib/suggest";
import { serving } from "../lib/serving";
import { regionStory, wineryStory, type WikiStory } from "../lib/wiki";
import { ShelfLine } from "../components/ShelfLine";
import { countryName, currentLang, grapeNames, num, pct, plural, regionName, tk, tr, trNodes } from "../lib/i18n";

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ background: "var(--surface)", padding: 14 }} className="stack gap-4">
      <span style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase" }} className="muted">{tr(k)}</span>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{v}</span>
    </div>
  );
}

function Summary({ w }: { w: AnyWine }) {
  const kvKey = currentLang() === "en" ? `summary:${w.key}` : `summary:${currentLang()}:${w.key}`;
  const cachedKv = useLiveQuery(() => db.kv.get(kvKey), [kvKey]);
  const saved = (w as { summary?: { text: string; lang?: string } }).summary;
  const stored = (saved && (saved.lang ?? "en") === currentLang() ? saved.text : undefined) ?? (cachedKv?.value as string | undefined);
  const [state, setState] = useState<{ busy?: boolean; error?: string; setup?: boolean; off?: boolean }>({});
  const asked = useRef(false);

  async function write() {
    setState({ busy: true });
    try {
      const text = await wineSummary({ ...w, vintages: undefined });
      await db.kv.put({ key: kvKey, value: text });
      if (await db.wines.get(w.key)) await db.wines.update(w.key, { summary: { text, at: now(), lang: currentLang() } });
      setState({});
    } catch (e) {
      setState({ error: (e as Error).message, setup: e instanceof AiError && (e.kind === "setup" || e.kind === "auth"), off: e instanceof AiError && e.kind === "off" });
    }
  }
  // Written once per wine, then kept on the device.
  useEffect(() => {
    if (cachedKv === undefined || stored || asked.current) return;
    asked.current = true;
    write();
  }, [cachedKv, stored]); // eslint-disable-line react-hooks/exhaustive-deps

  // Claude switched off for this site (no API key): leave the section out instead of showing an error.
  if (!stored && state.off) return null;
  return (
    <div className="stack gap-10">
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <h2 className="rule-head">{tr("About this wine")}</h2>
        <span className="gold" style={{ fontSize: 11, fontWeight: 600, border: "1px solid var(--gold)", padding: "3px 8px", borderRadius: 999 }}>{tr("Auto summary · not verified")}</span>
      </div>
      {stored && <p style={{ fontSize: 15, lineHeight: 1.55, color: "var(--soft)" }}>{stored}</p>}
      {state.busy && <Spinner label={tr("Writing a short summary…")} />}
      {state.error && (
        <p className="small muted">
          {state.setup ? <>{tr("Summaries need the Claude connection.")}{" "}<Link to="/settings">{tr("Set it up")}</Link></> : <>{state.error} <button className="btn link" style={{ height: "auto", padding: 0 }} onClick={write}>{tr("Try again")}</button></>}
        </p>
      )}
    </div>
  );
}

function Story({ s, theme }: { s: WikiStory; theme: ReturnType<typeof regionTheme> }) {
  return (
    <div className="stack gap-10" style={{ background: theme.light ? "#4A3A20" : theme.bg, borderRadius: 0, padding: 20, color: "#F7ECE6" }}>
      <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase", color: "#E9C9A0" }}>{tr("From {title}", { title: s.title })}</span>
      <p className="display" style={{ fontWeight: 500, fontSize: 18, lineHeight: 1.4 }}>{s.extract.length > 420 ? `${s.extract.slice(0, 420).replace(/\s+\S*$/, "")}…` : s.extract}</p>
      <a href={s.url} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 500, color: "#E9C9A0" }}>{tr("Read more on Wikipedia")}</a>
    </div>
  );
}

/** Offers the winery's Wikipedia picture as the label. Never used without a tap: it may show the estate, not the bottle. */
function WikiPhoto({ story, wineKey, onUse }: { story: WikiStory; wineKey: string; onUse: (b: Blob) => Promise<void> }) {
  const no = useLiveQuery(async () => !!(await db.kv.get(`nophoto:${wineKey}`)), [wineKey]); // undefined while loading
  const [state, setState] = useState<"" | "busy" | "failed">("");
  if (no === undefined || no) return null; // still loading, or they said no
  async function use() {
    setState("busy");
    try {
      const r = await fetch(story.image!);
      if (!r.ok) throw new Error();
      await onUse(await r.blob());
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="card row gap-12" style={{ alignItems: "flex-start" }}>
      <img src={story.image} alt={tr("From the Wikipedia article {title}", { title: story.title })} style={{ width: 72, height: 96, objectFit: "cover", borderRadius: 4, flexShrink: 0, background: "var(--surface-2)" }} />
      <div className="grow stack gap-8">
        <span className="small">{trNodes("A picture from Wikipedia's {title}. Use it as this wine's label?", { title: <b>{story.title}</b> })}</span>
        {state === "failed" && <span className="tiny" style={{ color: "var(--danger)" }}>{tr("Couldn't download it. Try again when you're online.")}</span>}
        <div className="row gap-8">
          <button className="btn primary" style={{ height: 38, padding: "0 12px" }} disabled={state === "busy"} onClick={use}>{state === "busy" ? tr("Saving…") : tr("Use it")}</button>
          <button className="btn" style={{ height: 38, padding: "0 12px" }} onClick={() => db.kv.put({ key: `nophoto:${wineKey}`, value: true })}>{tr("Not this one")}</button>
        </div>
      </div>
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
  const kept = inColl.includes(key);
  useEffect(() => { if (kept) clearUnsaved(key); }, [kept, key]);
  // Opened from a scan and not kept yet: ask before leaving, so it isn't lost.
  const [askSave, setAskSave] = useState(false);
  const exit = (to: "back" | "home") => {
    setExitTo(to);
    if (fromScan && !kept && readUnsaved()?.key === key) setAskSave(true); else go(to);
  };
  const fromScan = params.get("scan") === "1";
  // where leaving goes: back, or home (the Home button); a scanned wine not kept asks to save it first
  const [exitTo, setExitTo] = useState<"back" | "home">("back");
  const go = (to: "back" | "home") => (to === "home" || history.length <= 1 ? nav("/") : nav(-1));
  const leave = () => go(exitTo);
  const [region, setRegion] = useState<WikiStory | null | undefined>();
  const [winery, setWinery] = useState<WikiStory | null>(null);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [similar, setSimilar] = useState<{ entry: WineEntry; reason: string }[]>([]);
  const labelRef = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState(false); // the label photo, full screen
  const [sharing, setSharing] = useState(false);
  const [pickVintage, setPickVintage] = useState(false);
  const [askRemove, setAskRemove] = useState(false);
  const [merging, setMerging] = useState(false);
  const stored = useLiveQuery(async () => !!(await db.wines.get(key)), [key]);
  const newFor = useRef<string | null>(null); // see newHere below
  const extras = useExtras();

  useEffect(() => {
    if (!w) return;
    regionStory(w.region || w.country, w.country).then(setRegion);
    // Without a connection to Wikipedia (some previews block it), stop waiting after a few seconds.
    const giveUp = setTimeout(() => setRegion((r) => (r === undefined ? null : r)), 6000);
    if (w.source === "xwines") wineryStory(w.winery).then(setWinery);
    regionPosition(w.region, w.country).then(setPos);
    return () => clearTimeout(giveUp);
  }, [w?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Suggestions: from the answers of the tasting just saved (or the latest one with answers), else by grape.
  const savedId = params.get("saved");
  const answered = tastings.find((t) => t.id === savedId) ?? tastings.find((t) => hasAnswers(t));
  const asked = answered && hasAnswers(answered) ? answered : null;
  useEffect(() => {
    if (!w) return;
    const go = asked
      ? search.likeThis(w.key, { rating: asked.rating, feel: asked.feel, meal: asked.meal, match: asked.match, through: asked.through }, inColl)
      : search.similar(w.key, inColl);
    go.then(setSimilar).catch(() => {});
  }, [w?.key, asked?.id, asked?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arriving from "How to serve" on the result screen: scroll to it.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#serve" && !loading) setTimeout(() => document.getElementById("serve")?.scrollIntoView({ block: "start" }), 50);
  }, [hash, loading]);

  if (loading) return <div className="screen pad top"><Spinner label={tr("Loading…")} /></div>;
  if (!w) return <WineMissing />;

  const theme = regionTheme(w.region, w.country);
  const justSaved = savedId ? tastings.find((t) => t.id === savedId) : undefined;
  const tip = justSaved ? tempTip(justSaved.temp, serving({ type: w.type, grapes: w.grapes ?? [], body: (w as WineEntry).body,
    acidity: (w as WineEntry).acidity, abv: w.abv, year: justSaved.year, name: w.name, region: w.region }).temp) : null;
  const likeBlock = similar.length > 0 && (
    <div className="stack gap-12" id="like">
      <h2 className="rule-head">{asked ? tr("You may also like") : tr("If you liked this")}</h2>
      {asked && <span className="small muted">{tr("Picked from your answers about this wine.")}</span>}
      <div className="hscroll noscroll" style={{ marginInlineEnd: -20 }}>
        {similar.map(({ entry: e, reason }) => (
          <Link key={e.key} to={`/wine/${encodeURIComponent(e.key)}`} className="tile" style={{ width: 140, gap: 6 }}>
            <MiniLabel wineKey={e.key} type={e.type} winery={e.winery} name={e.name} width={140} height={170} />
            <span className="tile-title" dir="auto">{e.winery} {e.name}</span>
            <span className="tiny muted">{reasonText(reason, e, countryName)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
  const vp = params.get("v");
  const picked = vp !== null ? Number(vp) : null; // the vintage asked about (none: the wine as a whole)
  // A wine new to you keeps its first layout for this visit: tapping + makes it yours, and the page
  // must not then rearrange under your finger (the bottle buttons would jump away). Next visit, it does.
  if (stored === false && picked === null) newFor.current = key;
  const newHere = newFor.current === key || (stored === false && picked === null);
  const years = [...new Set([...tastings.map((t) => t.year), ...vintages.map((v) => v.year), ...(picked !== null ? [picked] : [])])].sort((a, b) => b - a);
  const year = picked ?? years[0] ?? null;
  const want = vintages.find((v) => v.year === (picked ?? 0))?.want ?? false;
  const vq = picked !== null ? `?v=${picked}` : "";
  const vintage = vintages.find((v) => v.year === year);
  const labelId = vintage?.labelPhotoId ?? (w as { labelPhotoId?: string }).labelPhotoId;
  const serveLine = (() => { try { return serving({ type: w.type, grapes: w.grapes ?? [], name: w.name, region: w.region, body: (w as WineEntry).body }).temp.c; } catch { return ""; } })();
  const style = [(w as WineEntry).body && tr((w as WineEntry).body!), w.type && tr(w.type)].filter(Boolean).join(" · ");
  const food = (w as WineEntry).food ?? [];
  const buy = `https://www.google.com/search?q=${encodeURIComponent(`${w.winery} ${w.name} ${year ? vintageLabel(year) : ""} buy`.trim())}`;

  // Picking a vintage only says which one this is; the wine joins the cellar when you act on it
  // (a tasting, want to try, bottles), unless it's already there.
  async function addVintage(n: number) {
    setPickVintage(false);
    if (!w) return;
    if (stored) await ensureVintage(w.key, n);
    setParams({ v: String(n) }, { replace: true });
  }
  async function toggleWant() {
    if (!w) return;
    await ensureWine(w);
    await ensureVintage(w.key, picked ?? 0, { want: !want });
  }

  async function addLabel(f?: Blob) {
    if (!f || !w) return;
    const id = await savePhoto(await shrinkImage(f as File, 1200));
    await ensureWine(w);
    if (year !== null) await ensureVintage(w.key, year, { labelPhotoId: id });
    else await db.wines.update(w.key, { labelPhotoId: id });
  }

  return (
    <div className="screen">
      <div style={{ position: "relative" }}>
        <RegionHero theme={theme} region={w.region} country={w.country} height={170} className="hero-with-back" />
        <button onClick={() => exit("back")} className="icon-btn" aria-label={tr("Back")}
          style={{ position: "absolute", top: "calc(16px + env(safe-area-inset-top))", insetInlineStart: 16 }}><BackIcon /></button>
        <button onClick={() => (labelId ? setViewing(true) : labelRef.current?.click())} aria-label={labelId ? tr("Your label") : tr("Add a label photo")}
          style={{ position: "absolute", insetInlineEnd: 20, bottom: -36, width: 72, height: 96, borderRadius: 6, padding: 0, overflow: "hidden",
            background: "var(--surface)", border: labelId ? "3px solid var(--bg)" : "1.5px dashed var(--text)", color: "var(--text)",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "var(--mono)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>
          {labelId ? <Photo id={labelId} alt={tr("Your label")} style={{ width: "100%", height: "100%", objectFit: "contain", background: "var(--surface-2)" }} /> : <><CameraIcon s={20} />{tr("Add label")}</>}
        </button>
        <input ref={labelRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => addLabel(e.target.files?.[0])} />
        {viewing && labelId && <PhotoViewer id={labelId} alt={tr("Your label")} onClose={() => setViewing(false)}
          onReplace={() => { setViewing(false); labelRef.current?.click(); }} />}
      </div>

      <div className="stack gap-22" style={{ padding: "20px 20px 32px" }}>
        <div className="stack gap-6" style={{ paddingInlineEnd: 88 }}>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}><span className="wine-winery"><bdi>{w.winery}</bdi></span><bdi>{w.name}</bdi></h1>
          <span className="small muted">{[w.type && tr(w.type), [regionName(w.region), countryName(w.country)].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}{w.source === "private" ? ` · ${tr("Private wine")}` : ""}</span>
          <ShelfLine wineKey={w.key} />
          {w.source === "private" && <Link to={`/add?edit=${encodeURIComponent(w.key)}`} className="small" style={{ alignSelf: "flex-start" }}>{tr("Edit details")}</Link>}
          {tastings.length > 0 && (() => {
            const a = avg(tastings.map((t) => t.rating))!;
            return <span className="small" style={{ marginTop: 4 }}><b className="gold">★ {num(Number(a))}</b> · {tr(ratingWord(a))} <span className="muted">· {tastings.length === 1 ? tr("1 tasting") : tr("average of {n} tastings", { n: tastings.length })}</span></span>;
          })()}
        </div>

        {params.get("barcode") === "saved" && <div className="notice small" role="status">{tr("Barcode saved: next time, scan the barcode to find this wine.")}</div>}
        {!justSaved && <ScanConfirm w={w} />}
        {!justSaved && <WineStatus w={w} year={year} tastings={tastings} vintages={vintages} controls={newHere} />}
        {!justSaved && <QuickRate w={w} year={picked ?? 0} rated={picked === null ? tastings.length > 0 : tastings.some((t) => t.year === picked)} />}

        <div className="chips" role="group" aria-label={tr("Vintage")}>
          {years.map((y) => {
            const r = avg(tastings.filter((t) => t.year === y).map((t) => t.rating));
            const on = y === year;
            return (
              <button key={y} className="chip" onClick={() => setParams({ v: String(y) }, { replace: true })} aria-pressed={on}
                style={on ? { background: "var(--gold)", color: "var(--bg)", border: 0, fontWeight: 600, minHeight: 44 } : { background: "transparent", borderColor: "var(--border-strong)", minHeight: 44 }}>
                {vintageLabel(y)}{r ? ` · ${stars(r)}` : vintages.find((v) => v.year === y)?.want ? ` · ${tr("Want")}` : ""}
              </button>
            );
          })}
          <button className="chip add" style={{ minHeight: 44 }} onClick={() => setPickVintage(true)}>{years.length ? tr("+ Vintage") : tr("Set vintage")}</button>
        </div>

        {justSaved && (
          <div className="stack gap-16">
            <div className="tip-card"><b>{tr("Tasting saved.")}</b>{tip ? <> {tip}</> : null}</div>
            {likeBlock}
          </div>
        )}

        <FriendsOnWine wineKey={key} />

        {/* A wine you haven't kept yet: the pinned buttons are the way in; bottles come once it's yours */}
        {(stored || picked !== null) && <div id="cellar-box" />}
        {(stored || picked !== null) && <CellarBox w={w} year={year} v={vintage} onPickVintage={() => setPickVintage(true)} />}

        {tastings.length > 0 && (
          <div className="stack gap-10">
            <h2 className="rule-head">{tr("Your tastings")}</h2>
            <div className="card stack gap-10" style={{ paddingTop: 6 }}>
              {tastings.map((t) => (
                <Link key={t.id} to={`/wine/${encodeURIComponent(key)}/taste?v=${t.year}&id=${t.id}`} style={{ color: "inherit" }}>
                  <TastingLine t={t} showYear />
                  {(t.people || t.food || t.aromas.length > 0) && (
                    <p className="tiny muted" style={{ marginTop: 4 }}>
                      {[t.people && tr("With {people}", { people: t.people }), t.food, t.aromas.slice(0, 4).map((a) => tr(a)).join(", ")].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Everything else stays folded: open what you need. */}
        <div className="wfolds">
          <details className="wfold" id="serve">
            <summary><span><b>{tr("Serve")}</b>{serveLine ? <span className="muted"> · <bdi dir="ltr">{serveLine}</bdi></span> : null}</span></summary>
            <div className="wfold-body">
        <div>
          <ServeGuide wine={{ type: w.type, grapes: w.grapes ?? [], body: (w as WineEntry).body, acidity: (w as WineEntry).acidity,
            abv: w.abv, food, year, name: w.name, region: w.region }} bare />
        </div>

            </div>
          </details>
          <details className="wfold">
            <summary><span><b>{tr("About this wine")}</b><span className="muted"> · {tr("grape, region, map")}</span></span></summary>
            <div className="wfold-body stack gap-22">
        <EstimateNote e={w.estimated} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, background: "var(--border)", borderRadius: 0, overflow: "hidden" }}>
          <Fact k={tk("Grape")} v={w.grapes?.length ? grapeNames(w.grapes) + (w.grapes.length > 2 ? "…" : "") : "—"} />
          <Fact k={tk("Style")} v={style || "—"} />
          <Fact k={tk("Alcohol")} v={w.abv ? pct(w.abv) : "—"} />
        </div>

        {!labelId && winery?.image && <WikiPhoto story={winery} wineKey={w.key} onUse={addLabel} />}

        <Summary w={w} />

        {region === undefined && <Spinner label={tr("Looking up the region…")} />}
        {region && <Story s={region} theme={theme} />}
        {winery && winery.title !== region?.title && <Story s={winery} theme={theme} />}

        {pos && (
          <Link to={`/map?focus=${encodeURIComponent(`${w.region}|${w.country}`)}`} aria-label={tr("Open {place} on the map", { place: regionName(w.region) || countryName(w.country) })}
            style={{ height: 150, borderRadius: 0, position: "relative", overflow: "hidden", display: "block" }}>
            <div style={{ pointerEvents: "none", height: "100%" }}>
              <LeafletMap pins={[{ id: "here", pos, colour: "#C8576E", size: 18, label: "", selected: true }]} height={150} zoom={5} interactive={false} countries={[w.country]} />
            </div>
            <span style={{ position: "absolute", insetInlineStart: 14, bottom: 12, fontSize: 13, fontWeight: 600, color: "var(--text)", zIndex: 500, background: "var(--surface)", padding: "2px 8px", borderRadius: 4 }}>
              {[regionName(w.region), countryName(w.country)].filter(Boolean).join(", ")}
            </span>
          </Link>
        )}

            </div>
          </details>
          {!justSaved && (
            <details className="wfold">
              <summary><span><b>{tr("Similar wines")}</b><span className="muted"> · {tr("if you liked this")}</span></span></summary>
              <div className="wfold-body">{likeBlock}</div>
            </details>
          )}
          <details className="wfold">
            <summary><span><b>{tr("Share, find, remove")}</b></span></summary>
            <div className="wfold-body stack gap-10">
        <button className="btn" onClick={() => setSharing(true)}><ShareIcon s={16} /> {tr("Share with a friend")}</button>
        {sharing && (() => {
          const mineT = tastings.filter((t) => year === null || t.year === year).sort((a, b) => b.date.localeCompare(a.date)).find((t) => t.rating > 0);
          return (
            <ShareWine onClose={() => setSharing(false)}
              wine={{ key: w.key, source: w.source, name: w.name, winery: w.winery, country: w.country, region: w.region, type: w.type, grapes: w.grapes ?? [], abv: w.abv ?? null, year }}
              mine={mineT ? { rating: mineT.rating, note: mineT.notes } : undefined} />
          );
        })()}
        <a href={buy} target="_blank" rel="noreferrer" className="btn"><SearchIcon s={16} />{tr("Find online")}</a>
        {stored && (
          <div className="row gap-16" style={{ justifyContent: "center", flexWrap: "wrap" }}>
            {extras && <button className="btn link" onClick={() => setMerging(true)}>{tr("Merge with another wine")}</button>}
            <button className="btn link" style={{ color: "var(--danger)" }} onClick={() => setAskRemove(true)}>{tr("Remove from my cellar")}</button>
          </div>
        )}
            </div>
          </details>
        </div>
        {merging && (
          <MergeWine fromKey={w.key} fromName={`${w.winery} ${w.name}`} onClose={() => setMerging(false)}
            onDone={(k) => { setMerging(false); nav(`/wine/${encodeURIComponent(k)}`, { replace: true }); }} />
        )}
        {askRemove && (
          <Sheet title={tr("Remove this wine?")} onClose={() => setAskRemove(false)}>
            <p className="small muted">
              {tastings.length
                ? tr("{wine} leaves your cellar, with its tastings ({n}), label photos and notes.", { wine: `${w.winery} ${w.name}`, n: tastings.length })
                : tr("{wine} leaves your cellar, with its label photos and notes.", { wine: `${w.winery} ${w.name}` })}{" "}{tr("If you're signed in, it's removed from your account too. This can't be undone.")}</p>
            <button className="btn primary" style={{ background: "var(--danger)" }}
              onClick={async () => { await deleteWine(w.key); nav("/wines", { replace: true }); }}>{tr("Remove from my cellar")}</button>
          </Sheet>
        )}
        {pickVintage && (
          <Sheet title={tr("Add a vintage")} onClose={() => setPickVintage(false)}>
            <VintagePicker value={null} onChange={addVintage} years={[...(w.vintages ?? []), ...years].filter((y) => !years.includes(y) || y === 0)} label={tr("Which year is on the bottle?")} />
          </Sheet>
        )}
        {w.source === "xwines" && <p className="tiny muted">{
          w.origin === 1 ? tr("Wine facts: Wine Enthusiast reviews dataset (CC BY-NC-SA 4.0). Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 2 ? tr("Wine facts: Open Food Facts (ODbL). Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 4 ? tr("Wine facts: Corkino's own list. Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 5 ? tr("Wine facts: Israeli supermarkets' price lists, published by law. Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 6 ? tr("Wine facts: the OU's guide to kosher-for-Passover products. Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 7 ? tr("Wine facts: Royal Wine's catalogue of kosher wines. Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 3 ? tr("Wine facts: added by people using Corkino. Map: Natural Earth; places © OpenStreetMap contributors.")
            : w.origin === 8 ? tr("Wine facts: Wikidata (CC0). Map: Natural Earth; places © OpenStreetMap contributors.")
              : tr("Wine facts: X-Wines dataset (de Azambuja et al., 2023). Map: Natural Earth; places © OpenStreetMap contributors.")}</p>}
      </div>
      {askSave && w && (
        <Sheet title={tr("Save this wine?")} onClose={() => setAskSave(false)}>
          <p className="small">{tr("You scanned {wine} but haven't saved it. Keep it, so you can find it again?", { wine: `${w.winery} ${w.name}` })}</p>
          <div className="stack gap-8">
            <button className="btn primary" onClick={async () => { await ensureWine(w); await ensureVintage(w.key, picked ?? 0, { want: true }); clearUnsaved(key); leave(); }}>
              <BookmarkIcon filled />{tr("Save to Want to try")}</button>
            <button className="btn" onClick={async () => { await ensureWine(w); const v = await ensureVintage(w.key, year ?? picked ?? 0); await ensureVintage(w.key, v.year, { bottles: (v.bottles ?? 0) + 1 }); clearUnsaved(key); leave(); }}>
              {tr("I have a bottle: add it to my cellar")}</button>
            <Link className="btn" to={`/wine/${encodeURIComponent(key)}/taste${vq}`} onClick={() => clearUnsaved(key)}>{tr("I'm drinking it now: rate it")}</Link>
            <button className="btn link" onClick={() => { clearUnsaved(key); leave(); }}>{tr("No thanks")}</button>
          </div>
        </Sheet>
      )}
      <div className="wine-actions">
        <button className="btn home-btn" onClick={() => exit("home")} aria-label={tr("Home")}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7M5.5 9.5V20h5v-6h3v6h5V9.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>
          <span>{tr("Home")}</span>
        </button>
        {tastings.length === 0 && !stored && picked === null && ( // with a vintage, the cellar box has "Want to try"
          <button className="btn" style={{ flex: 1, justifyContent: "center", ...(want ? { borderColor: "var(--gold)", color: "var(--gold)" } : {}) }} onClick={toggleWant} aria-pressed={want}>
            <BookmarkIcon filled={want} /><span style={{ whiteSpace: "nowrap" }}>{want ? tr("On my list") : tr("Want to try")}</span>
          </button>
        )}
        <Link to={`/wine/${encodeURIComponent(key)}/taste${vq}`} className="btn primary" style={{ flex: 1, justifyContent: "center", textAlign: "center", whiteSpace: "nowrap" }}>
          {tr("Taste & rate")}
        </Link>
      </div>
    </div>
  );
}
/**
 * Two boxes at the top: your bottles of this wine, and your rating. Kept apart on purpose: bottles
 * never give a wine stars; only a tasting does.
 */
function WineStatus({ w, year, tastings, vintages, controls }: { w: AnyWine; year: number | null; tastings: Tasting[]; vintages: Vintage[]; controls: boolean }) {
  const bottles = vintages.reduce((n, v) => n + (v.bottles ?? 0), 0);
  const here = year === null ? tastings : tastings.filter((t) => t.year === year);
  const r = avg(here.map((t) => t.rating));
  const other = avg(tastings.map((t) => t.rating));
  const y = year ?? vintages.find((v) => (v.bottles ?? 0) > 0)?.year ?? 0;
  const inYear = vintages.find((v) => v.year === y)?.bottles ?? 0;
  const fit = useFit({ key: w.key, type: w.type, grapes: w.grapes, country: w.country, region: w.region });
  // A wine that's new to you: one answer card (have I had it, will I like it, do I own it), not three.
  if (controls && tastings.length === 0) return (
    <div className="wine-status" role="group" aria-label={tr("You and this wine")}>
      <div className="wine-status-box answer-box">
        <span className="caps">{tr("Have I had it?")}</span>
        <b>{tr("New to you")}</b>
        {fit && <span className="answer-fit" style={{ color: fitColour(fit.pct) }}>{tr("{pct}% your style", { pct: fit.pct })}</span>}
        {fit?.because.filter((b) => b.kind !== "quiz").slice(0, 1).map((b, i) => <span key={i} className="small muted" dir="auto">{becauseText(b)}</span>)}
        {fit && <span className="tiny muted">{fit.because[0]?.kind === "quiz" ? tr("A guess from your taste quiz, not a rating of the wine. Rate wines to sharpen it.") : tr("A guess from your own stars, not a rating of the wine.")}</span>}
        <div className="answer-own">
          <span className="small">{bottles ? tr("In my cellar: {n}", { n: plural(bottles, "1 bottle", "{n} bottles") }) : tr("Have a bottle at home?")}</span>
          <span className="row gap-6">
            <button className="btn" style={{ width: 44, height: 44, padding: 0 }} aria-label={tr("One bottle less")} disabled={!inYear} onClick={() => changeBottles(w, y, -1)}>−</button>
            <button className="btn" style={{ width: 44, height: 44, padding: 0 }} aria-label={tr("One bottle more")} onClick={() => changeBottles(w, y, +1)}>+</button>
          </span>
        </div>
      </div>
    </div>
  );
  return (
    <div className="wine-status" role="group" aria-label={tr("You and this wine")}>
      {controls && <div className="wine-status-box">
        <span className="caps">{tr("Your cellar")}</span>
        <b style={{ color: bottles ? "var(--green)" : "var(--text)" }}>{bottles ? plural(bottles, "1 bottle", "{n} bottles") : tr("None")}</b>
        {controls ? (
          <div className="row gap-6">
            <button className="btn" style={{ width: 40, height: 36, padding: 0 }} aria-label={tr("One bottle less")} disabled={!inYear} onClick={() => changeBottles(w, y, -1)}>−</button>
            <button className="btn" style={{ width: 40, height: 36, padding: 0 }} aria-label={tr("One bottle more")} onClick={() => changeBottles(w, y, +1)}>+</button>
          </div>
        ) : <button className="btn link tiny" style={{ height: 36, padding: 0, alignSelf: "flex-start" }}
          onClick={() => document.getElementById("cellar-box")?.scrollIntoView({ behavior: "smooth", block: "center" })}>{tr("Change below")}</button>}
      </div>}
      <div className="wine-status-box">
        <span className="caps">{tr("Your rating")}</span>
        {r !== null ? <b className="gold">★ {num(r)}</b> : <b>{tr("Not tasted yet")}</b>}
        <span className="tiny muted">{r !== null ? plural(here.length, "1 tasting", "{n} tastings")
          : other !== null ? tr("★ {n} for other vintages", { n: num(other) }) : tr("Stars come when you taste it")}</span>
      </div>
      {tastings.length === 0 && fit && (
        <div className="wine-status-box fit-box">
          <span className="caps">{tr("Will you like it?")}</span>
          <b style={{ color: fitColour(fit.pct) }}>{tr("{pct}% your style", { pct: fit.pct })}</b>
          {fit.because.filter((b) => b.kind !== "quiz").map((b, i) => <span key={i} className="tiny muted" dir="auto">{becauseText(b)}</span>)}
          <span className="tiny muted">{fit.because[0]?.kind === "quiz" ? tr("A guess from your taste quiz, not a rating of the wine. Rate wines to sharpen it.") : tr("A guess from your own stars, not a rating of the wine.")}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Rate it right here, at the table: one tap on the stars saves a tasting (marked to finish later, so the
 * notes can wait). Shown until this vintage has a tasting; then says it's saved, with a way to add notes.
 */
function QuickRate({ w, year, rated }: { w: AnyWine; year: number; rated: boolean }) {
  const [saved, setSaved] = useState<Tasting | null>(null);
  const [busy, setBusy] = useState(false);
  // a bottle at home of this wine: rating it now likely means one was opened, so offer to take it off the count
  const stockYear = useLiveQuery(async () => {
    const vs = await db.vintages.where("wineKey").equals(w.key).toArray();
    return (vs.find((v) => v.year === year && (v.bottles ?? 0) > 0) ?? vs.find((v) => (v.bottles ?? 0) > 0))?.year ?? null;
  }, [w.key, year]);
  const [opened, setOpened] = useState<"ask" | "done" | "no">("ask");
  if (rated && !saved) return null;
  async function rate(n: number) {
    if (busy) return;
    setBusy(true);
    try {
      await ensureWine(w);
      await ensureVintage(w.key, year, { want: false });
      const t: Tasting = saved
        ? { ...saved, rating: n, updatedAt: now() }
        : { id: uid(), wineKey: w.key, year, date: today(), rating: n, aromas: [], palate: {}, photoIds: [], complete: false, createdAt: now(), updatedAt: now() };
      await db.tastings.put(t);
      clearUnsaved(w.key);
      navigator.storage?.persist?.().catch(() => {});
      setSaved(t);
    } finally { setBusy(false); }
  }
  const current = saved?.rating ?? 0;
  return (
    <div className="quick-rate" role="group" aria-label={tr("Quick rating")}>
      <span className="quick-rate-q">{saved ? <><b>{tr("Saved")}</b> · ★ {current} {tr(ratingWord(current))}</> : tr("Drinking it now? Tap the stars")}</span>
      <div className="quick-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={n <= current ? "on" : ""} aria-label={tr("{n} stars", { n })} aria-pressed={n === current} disabled={busy} onClick={() => rate(n)}>★</button>
        ))}
      </div>
      {saved && opened === "ask" && stockYear != null && (
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <span className="small">{tr("Opened a bottle from your cellar?")}</span>
          <button className="btn primary" onClick={async () => { await changeBottles(w, stockYear, -1); setOpened("done"); }}>{tr("Yes, one less")}</button>
          <button className="btn link" onClick={() => setOpened("no")}>{tr("No")}</button>
        </div>
      )}
      {saved && opened === "done" && <span className="small muted" role="status">{tr("Taken off your cellar.")}</span>}
      {saved && (
        <Link className="quick-rate-more" to={`/wine/${encodeURIComponent(w.key)}/taste?id=${saved.id}`}>{tr("Add notes: aromas, food, photo")} ›</Link>
      )}
    </div>
  );
}

/**
 * Found by typing the name after a scan that missed: "is this the bottle you just scanned?" Yes teaches
 * the app that label (its words and picture), so the next scan of it finds this wine.
 */
function ScanConfirm({ w }: { w: AnyWine }) {
  const [state, setState] = useState<"ask" | "done" | "no">(() => (askAbout(w.key) ? "ask" : "no"));
  if (state === "no") return null;
  if (state === "done") return <div className="tip-card" role="status"><b>{tr("Label learned.")}</b> {tr("Next time you scan this bottle, this wine comes up.")}</div>;
  return (
    <div className="scan-confirm" role="group" aria-label={tr("The bottle you just scanned")}>
      <b>{tr("Is this the bottle you just scanned?")}</b>
      <div className="row gap-8">
        <button className="btn primary" onClick={async () => { await confirmScan(w as Parameters<typeof confirmScan>[0]); setState("done"); }}>{tr("Yes, remember this label")}</button>
        <button className="btn" onClick={() => { notThis(w.key); setState("no"); }}>{tr("No")}</button>
      </div>
    </div>
  );
}
