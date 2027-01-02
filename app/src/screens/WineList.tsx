// A restaurant's wine list, photographed: which wines on it you've tasted (with your stars), and how
// well the others fit your taste. Read on the phone (lib/ocr.ts readListLines), each row looked up in
// the wine list (lib/wineList.ts). Nothing is saved; tap a wine to open its page.
import { Moment } from "../components/Moments";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BackIcon, CameraIcon } from "../components/Icons";
import { becauseText, fitColour, useRated } from "../components/Fit";
import { fitOf, type Fit } from "../lib/match";
import { readListLines } from "../lib/ocr";
import { search, type ScoredEntry } from "../lib/searchClient";
import { useCollectionKeys, useStatuses } from "../lib/hooks";
import { queriesOf, rowsOf, type Row } from "../lib/wineList";
import { countryName, currentLang, num, plural, regionName, tr } from "../lib/i18n";
import { vintageLabel } from "../lib/types";
import { logListScan } from "../lib/scanLog";
import { colourDot } from "../components/bits";
import { lastAnswers } from "../lib/sommMemory";
import { foodWords, mealFit } from "../lib/sommelier";
import type { Pairing } from "../lib/pairing";

const LIST_MATCH = 75; // a row names this wine: the same bar as a sure search
interface Found { w: ScoredEntry; year: number | null; price: string }

async function matchRows(rows: Row[], inColl: string[]): Promise<{ found: Found[]; unmatched: string[] }> {
  const best = new Map<number, { w: ScoredEntry; year: number | null; price: string; score: number }>();
  for (const q of queriesOf(rows)) {
    const [top] = await search.query(q.text, inColl, { limit: 1 }).catch(() => [] as ScoredEntry[]);
    if (!top || top.score < LIST_MATCH) continue;
    for (const i of q.rows) {
      const had = best.get(i);
      if (!had || top.score > had.score) best.set(i, { w: top, year: q.year, price: q.price, score: top.score });
    }
  }
  const byKey = new Map<string, Found & { score: number }>();
  for (const f of best.values()) {
    const had = byKey.get(f.w.key);
    if (!had || f.score > had.score) byKey.set(f.w.key, f);
  }
  const unmatched = rows.filter((r, i) => r.alone && !best.has(i)).map((r) => r.text);
  return { found: [...byKey.values()], unmatched };
}

export function WineList() {
  const nav = useNavigate();
  const inColl = useCollectionKeys();
  const statuses = useStatuses();
  const rated = useRated();
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string>("");
  const [state, setState] = useState<"" | "reading" | "done" | "error">("");
  const [found, setFound] = useState<Found[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [showUnmatched, setShowUnmatched] = useState(false);
  // Sent from the sommelier's picks ("Not available here?"): the meal told there, to pick from this list for it.
  const [params] = useSearchParams();
  const [meal] = useState(() => (params.get("meal") ? lastAnswers() : null));
  const food = meal && meal.food !== "none" ? meal.food : "";
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  async function read(f?: File) {
    if (!f) return;
    setPhoto(URL.createObjectURL(f));
    setState("reading"); setFound([]); setUnmatched([]);
    try {
      const grapes = new Set((await search.facets()).grapes.flatMap((g) => [g.toLowerCase(), ...g.toLowerCase().split(/[/ ]/)]).filter((g) => g.length > 2));
      const he = currentLang() === "he";
      let lines = await readListLines(f, he);
      let r = await matchRows(rowsOf(lines.latin, grapes), inColl);
      // Few wines in Latin letters: the list may be in Hebrew.
      if (!he && r.found.length < 3) {
        lines = await readListLines(f, true);
        const h = await matchRows(rowsOf(lines.hebrew, grapes), inColl);
        r = { found: [...r.found, ...h.found.filter((x) => !r.found.some((y) => y.w.key === x.w.key))], unmatched: [...r.unmatched, ...h.unmatched] };
      } else if (he) {
        const h = await matchRows(rowsOf(lines.hebrew, grapes), inColl);
        r = { found: [...r.found, ...h.found.filter((x) => !r.found.some((y) => y.w.key === x.w.key))], unmatched: [...r.unmatched, ...h.unmatched] };
      }
      setFound(r.found); setUnmatched(r.unmatched); setState("done");
      void logListScan(r.found.length, r.unmatched);
    } catch {
      setState("error");
    }
  }

  // Tasted first (your stars, best first); then the rest by how well they fit you. With a meal: by how well
  // they go with it first, your taste breaking ties.
  const fits = new Map<string, Fit | null>(found.map((f) => [f.w.key, rated ? fitOf(f.w, rated) : null]));
  const pairs = new Map<string, Pairing | null>(found.map((f) => [f.w.key, food ? mealFit(f.w, food) : null]));
  const byMeal = (a: Found, b: Found) => (pairs.get(b.w.key)?.score ?? 0) - (pairs.get(a.w.key)?.score ?? 0);
  const tasted = found.filter((f) => statuses.get(f.w.key)?.tasted).sort((a, b) => (food ? byMeal(a, b) : 0) || (statuses.get(b.w.key)?.avg ?? 0) - (statuses.get(a.w.key)?.avg ?? 0));
  const others = found.filter((f) => !statuses.get(f.w.key)?.tasted).sort((a, b) => (food ? byMeal(a, b) : 0) || (fits.get(b.w.key)?.pct ?? -1) - (fits.get(a.w.key)?.pct ?? -1));
  // For the meal: the best on the whole list, only when it really goes with it; else an honest "nothing fits".
  const forMeal = food ? [...found].sort((a, b) => byMeal(a, b) || (fits.get(b.w.key)?.pct ?? -1) - (fits.get(a.w.key)?.pct ?? -1)) : [];
  const mealBest = forMeal[0] && ["great", "good"].includes(pairs.get(forMeal[0].w.key)?.level ?? "") ? forMeal[0] : undefined;
  const closest = !mealBest && forMeal[0] && pairs.get(forMeal[0].w.key)?.level === "ok" ? forMeal[0] : undefined;
  const mealWords = food ? foodWords(food, tr) : "";
  // The best fit, only when one clearly leads (no card for a tie)
  const [p1, p2] = others.map((f) => fits.get(f.w.key)?.pct ?? 0);
  const pick = !food && p1 >= 70 && p1 - (p2 ?? 0) >= 4 ? others[0] : undefined;
  const enoughRated = (rated?.length ?? 0) >= 3;

  const row = (f: Found) => {
    const s = statuses.get(f.w.key);
    const fit = fits.get(f.w.key);
    return (
      <Link key={f.w.key} to={`/wine/${encodeURIComponent(f.w.key)}${f.year ? `?v=${f.year}` : ""}`} className="list-row">
        <div className="bar" style={{ background: colourDot(f.w.type) }} />
        <div className="grow stack gap-4" style={{ minWidth: 0 }}>
          <b><bdi>{f.w.winery}</bdi></b>
          <span><bdi>{f.w.name}{f.year ? ` ${vintageLabel(f.year)}` : ""}</bdi></span>
          <span className="tiny muted">{[[regionName(f.w.region), countryName(f.w.country)].filter(Boolean).join(", "), f.w.type && tr(f.w.type), f.price].filter(Boolean).join(" · ")}</span>
          {food && pairs.get(f.w.key)?.level === "great" && <span className="tiny" style={{ color: "var(--green)", fontWeight: 600 }}>{tr("Great with {food}", { food: mealWords })}</span>}
          {food && pairs.get(f.w.key)?.level === "good" && <span className="tiny" style={{ color: "var(--green)" }}>{tr("Goes well with {food}", { food: mealWords })}</span>}
          {!s?.tasted && fit?.because[0] && <span className="tiny muted"><bdi>{becauseText(fit.because[0])}</bdi></span>}
        </div>
        <div className="stack" style={{ alignItems: "flex-end", gap: 2, flexShrink: 0 }}>
          {s?.tasted && s.avg !== null ? <b className="gold">★ {num(s.avg)}</b>
            : fit ? <b style={{ color: fitColour(fit.pct) }}>{fit.pct}%</b> : null}
          {s?.tasted ? <span className="tiny muted">{tr("your stars")}</span> : fit ? <span className="tiny muted">{tr("your style")}</span> : null}
          {s && s.bottles > 0 && <span className="tiny" style={{ color: "var(--green)" }}>{tr("×{n} at home", { n: s.bottles })}</span>}
        </div>
      </Link>
    );
  };

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("At a restaurant")}</span>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{tr("Scan a wine list")}</h1>
        </div>
      </div>
      <div className="pad stack" style={{ gap: state ? 14 : 24, paddingTop: 16, paddingBottom: 32 }}>
        {mealWords && <div className="notice small" role="status">{tr("Picking for your meal: {food}", { food: mealWords })}</div>}
        {state === "" && (
          <>
            <p style={{ margin: "4px 0 0", fontSize: 16, lineHeight: 1.5 }}>{tr("A long wine list, and no idea what to order? Take one photo and let Corkino read it for you.")}</p>
            <section className="wl-why" aria-label={tr("What you get")}>
              <h2 className="wl-why-title">{tr("What you get")}</h2>
              <ol className="wl-steps">
                <li><b>{tr("The wines you already know")}</b><span>{tr("Tasted before? You see your own stars next to it.")}</span></li>
                <li><b>{tr("Your best match")}</b><span>{tr("Each new wine gets a score for how well it fits your taste.")}</span></li>
                <li><b>{tr("No guessing, no embarrassment")}</b><span>{tr("Order with confidence, even from a list you can't pronounce.")}</span></li>
              </ol>
            </section>
            {!enoughRated && <p className="small muted" style={{ margin: 0 }}>{tr("To see how well each wine fits you, rate 3 wines or")}{" "}<Link to="/quiz">{tr("take the 30-second taste quiz")}</Link>.</p>}
          </>
        )}
        <div className="row gap-8">
          <button className="btn primary" style={{ flex: 1 }} onClick={() => camRef.current?.click()} disabled={state === "reading"}><CameraIcon s={18} /> {state ? tr("Another photo") : tr("Take a photo")}</button>
          <button className="btn" style={{ flex: 1 }} onClick={() => fileRef.current?.click()} disabled={state === "reading"}>{tr("Choose a photo")}</button>
        </div>
        {state === "" && <span className="small muted" style={{ textAlign: "center" }}>{tr("Tip: one page at a time, flat, in good light. Read on your phone; nothing is saved.")}</span>}
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />

        {state === "reading" && (
          <div className="row gap-12" role="status" style={{ alignItems: "center" }}>
            {photo && <img src={photo} alt="" style={{ width: 56, height: 72, objectFit: "cover", borderRadius: 6 }} />}
            <div className="spinner" /><span className="small">{tr("Reading the list… (up to a minute the first time)")}</span>
          </div>
        )}
        {state === "error" && <p className="small moment-row" role="alert"><Moment kind="puzzled" size={56} /><span>{tr("Couldn't read this photo. Try a closer, flatter photo of one page.")}</span></p>}

        {state === "done" && found.length === 0 && (
          <div className="help-card stack gap-8" role="status">
            <b>{tr("We didn't find wines we know on this list")}</b>
            <span className="small">{tr("Try a closer photo of one page, flat and in good light. Or search a wine by its name.")}</span>
            <Link to="/wines?search=1" className="btn" style={{ alignSelf: "flex-start", height: 40 }}>{tr("Type a name")}</Link>
          </div>
        )}

        {state === "done" && found.length > 0 && (
          <>
            <p className="small" role="status" style={{ margin: 0 }}>{tr("Found {n} on the list.", { n: plural(found.length, "1 wine", "{n} wines") })}</p>
            {mealBest && (
              <div className="expect-card">
                <span className="caps">{tr("Best with your meal")}</span>
                <span dir="auto"><b>{mealBest.w.winery} {mealBest.w.name}</b>{mealBest.price ? ` · ${mealBest.price}` : ""}</span>
                <span className="small" style={{ color: "var(--green)", fontWeight: 600 }}>{pairs.get(mealBest.w.key)?.level === "great" ? tr("Great with {food}", { food: mealWords }) : tr("Goes well with {food}", { food: mealWords })}</span>
              </div>
            )}
            {food && !mealBest && (
                <div className="notice stack gap-6" role="status">
                  <b>{tr("Nothing on this list is a great match for {food}", { food: mealWords })}</b>
                  {closest
                    ? <span className="small" dir="auto">{tr("The closest:")} <b>{closest.w.winery} {closest.w.name}</b>{closest.price ? ` · ${closest.price}` : ""}</span>
                    : <span className="small">{tr("Ask the waiter what they'd pour with it, or order by the glass.")}</span>}
                </div>
            )}
            {pick && (
              <div className="expect-card">
                <span className="caps">{tr("Best fit for you")}</span>
                <span dir="auto"><b>{pick.w.winery} {pick.w.name}</b>{pick.price ? ` · ${pick.price}` : ""}</span>
                <span className="small" style={{ color: "var(--green)", fontWeight: 600 }}>{tr("{pct}% your style", { pct: fits.get(pick.w.key)!.pct })}</span>
              </div>
            )}
            {tasted.length > 0 && (
              <section className="stack gap-8">
                <h2 className="caps" style={{ margin: 0 }}>{tr("You've tasted")}</h2>
                <div className="list">{tasted.map(row)}</div>
              </section>
            )}
            {others.length > 0 && (
              <section className="stack gap-8">
                <h2 className="caps" style={{ margin: 0 }}>{tasted.length ? tr("New to you") : tr("On the list")}</h2>
                <div className="list">{others.map(row)}</div>
                {enoughRated && <span className="tiny muted">{tr("% is a guess from your own stars, not a rating of the wine.")}</span>}
              </section>
            )}
          </>
        )}
        {state === "done" && unmatched.length > 0 && (
          <div className="stack gap-6">
            <button className="btn link small" style={{ alignSelf: "flex-start", height: 40, padding: 0 }} aria-expanded={showUnmatched} onClick={() => setShowUnmatched(!showUnmatched)}>
              {tr("Lines we couldn't match ({n})", { n: unmatched.length })}</button>
            {showUnmatched && (
              <div className="list">
                {unmatched.slice(0, 30).map((t, i) => (
                  <Link key={i} to={`/wines?search=1&q=${encodeURIComponent(t)}`} className="list-row small" dir="auto">{t}</Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
