// A shop receipt, photographed: the wines on it, with how many and the price, go into the cellar in one
// tap. Read on the phone (lib/ocr.ts readListLines, Hebrew too), each line cleaned (lib/receipt.ts) and
// looked up in the wine list. Lines that aren't wine (bread, milk) are dropped and never kept; wine lines
// that match nothing can be added as your own wine, and go with the shared scan log when sharing is on.
import { Moment } from "../components/Moments";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon, CameraIcon } from "../components/Icons";
import { readListLines } from "../lib/ocr";
import { search, type ScoredEntry, type WineEntry } from "../lib/searchClient";
import { norm } from "../lib/normalize";
import { useCollectionKeys } from "../lib/hooks";
import { itemsOf, namesWine, wineLike, type Item } from "../lib/receipt";
import { countryName, money, plural, tr } from "../lib/i18n";
import { vintageLabel } from "../lib/types";
import { logListScan } from "../lib/scanLog";
import { db, ensureVintage, ensureWine } from "../lib/db";
import { colourDot } from "../components/bits";

const SURE = 75; // a line names this wine: the same bar as a wine list
const SURE_NOT_WINE_WORDS = 90; // a line with no wine word ("Yarden 2 x 89.90") must match better

interface Line { item: Item; w: ScoredEntry | WineEntry; on: boolean; qty: number }

/** The wines on a receipt. A barcode the wine list knows names the wine for sure; else the line's words
 *  are looked up, and kept only if they name the wine itself (its producer or its own name). The Hebrew
 *  reader can't read figures, so a Hebrew line takes its quantity and price from the figures read beside it. */
async function matchItems(latin: Item[], hebrew: Item[], inColl: string[]): Promise<{ lines: Line[]; unmatched: string[] }> {
  const grapes = new Set((await search.facets()).grapes.flatMap((g) => norm(g).split(" ")).filter((g) => g.length > 2));
  const ys = [...latin, ...hebrew].map((i) => i.y ?? 0).sort((a, b) => a - b);
  const gaps = ys.slice(1).map((y, i) => y - ys[i]).filter((g) => g > 2).sort((a, b) => a - b);
  const near = Math.max(8, (gaps[Math.floor(gaps.length / 2)] ?? 30) * 0.5); // half a line
  const beside = (i: Item, among: Item[]) => among.find((o) => o !== i && Math.abs((o.y ?? 0) - (i.y ?? 0)) < near);
  const lines: Line[] = [];
  const add = (item: Item, w: ScoredEntry | WineEntry) => {
    const had = lines.find((l) => l.w.key === w.key && l.item.year === item.year);
    if (had) { had.qty += item.qty; had.item = { ...had.item, qty: had.qty }; } else lines.push({ item, w, on: true, qty: item.qty });
  };
  const done: Item[] = [];
  for (const item of [...latin, ...hebrew].filter((i) => i.barcode)) {
    const w = await search.barcode(item.barcode!).catch(() => null);
    if (!w) continue;
    const he = beside(item, hebrew);
    const words = item.text ? item : he ?? item;
    // The count misread beside the barcode: the Hebrew line's own figures, if they agree on the price
    const qty = item.qty === 1 && he && he.qty > 1 && (!item.price || Math.abs((he.price ?? 0) - item.price) < 0.05) ? he.qty : item.qty;
    add({ ...item, qty, price: item.price ?? (qty > 1 ? he?.price ?? null : null), text: words.text || item.barcode! }, w);
    done.push(item);
  }
  // The shop's name and address come before the first line with a price or a barcode: never a wine.
  const firstItemY = Math.min(...[...latin, ...hebrew].filter((i) => i.price || i.barcode).map((i) => i.y ?? 0));
  const unmatched: string[] = [];
  for (const item of [...latin, ...hebrew]) {
    if ((item.y ?? 0) < firstItemY - near) continue;
    if (!item.text || done.includes(item) || done.some((d) => Math.abs((d.y ?? 0) - (item.y ?? 0)) < near)) continue;
    const figures = hebrew.includes(item) ? beside(item, latin) : undefined;
    const it = figures?.price ? { ...item, qty: figures.qty, price: figures.price } : item;
    const [top] = await search.query(it.text, inColl, { limit: 1 }).catch(() => [] as ScoredEntry[]);
    const wineWords = wineLike(it.text);
    if (top && top.score >= (wineWords ? SURE : SURE_NOT_WINE_WORDS) && namesWine(it.text, top, grapes)) add(it, top);
    else if (wineWords) unmatched.push(it.text);
  }
  return { lines, unmatched };
}

/** The vintage to stock: the year on the receipt; else the one of this wine you already hold; else no year. */
async function yearFor(key: string, year: number | null): Promise<number> {
  if (year) return year;
  const held = (await db.vintages.where("wineKey").equals(key).toArray()).filter((v) => (v.bottles ?? 0) > 0);
  return held.length === 1 ? held[0].year : 0;
}

export function Receipt() {
  const nav = useNavigate();
  const inColl = useCollectionKeys();
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState("");
  const [state, setState] = useState<"" | "reading" | "done" | "error" | "saved">("");
  const [lines, setLines] = useState<Line[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [shop, setShop] = useState("");
  const [saved, setSaved] = useState(0);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  async function read(f?: File) {
    if (!f) return;
    setPhoto(URL.createObjectURL(f));
    setState("reading"); setLines([]); setUnmatched([]);
    try {
      const read = await readListLines(f, true, undefined, true);
      const r = await matchItems(itemsOf(read.latin), itemsOf(read.hebrew), inColl);
      setLines(r.lines); setUnmatched(r.unmatched); setState("done");
      void logListScan(r.lines.length, r.unmatched, "receipt");
    } catch {
      setState("error");
    }
  }

  const chosen = lines.filter((l) => l.on);
  const bottles = chosen.reduce((n, l) => n + l.qty, 0);
  const set = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  async function save() {
    for (const l of chosen) {
      const w = await ensureWine(l.w);
      const year = await yearFor(w.key, l.item.year);
      const v = await db.vintages.get(`${w.key}|${year}`);
      await ensureVintage(w.key, year, {
        bottles: (v?.bottles ?? 0) + l.qty, want: false,
        ...(l.item.price ? { price: l.item.price } : {}), ...(shop.trim() ? { shop: shop.trim() } : {}),
      });
    }
    setSaved(bottles); setState("saved");
  }

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("After shopping")}</span>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{tr("Scan a receipt")}</h1>
        </div>
      </div>
      <div className="pad stack gap-14" style={{ paddingTop: 12, paddingBottom: 32 }}>
        {state === "saved" ? (
          <div className="help-card stack gap-10" role="status">
            <b>{tr("Added {n} to your cellar.", { n: plural(saved, "1 bottle", "{n} bottles") })}</b>
            <span className="small">{tr("Tap a wine in your cellar to set its year or when to drink it.")}</span>
            <div className="row gap-8">
              <Link to="/wines" className="btn primary" style={{ flex: 1 }}>{tr("See my cellar")}</Link>
              <button className="btn" style={{ flex: 1 }} onClick={() => { setState(""); setLines([]); setUnmatched([]); setShop(""); }}>{tr("Another receipt")}</button>
            </div>
          </div>
        ) : (
          <>
            {state === "" && (
              <>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>{tr("Photograph the receipt from the wine shop or supermarket. We find the wines on it and add the bottles to your cellar, with the price.")}</p>
                <span className="tiny muted">{tr("Tip: the whole receipt, flat, in good light. Read on your phone; other items on it are ignored and never kept.")}</span>
              </>
            )}
            <div className="row gap-8">
              <button className="btn primary" style={{ flex: 1 }} onClick={() => camRef.current?.click()} disabled={state === "reading"}><CameraIcon s={18} /> {state ? tr("Another photo") : tr("Take a photo")}</button>
              <button className="btn" style={{ flex: 1 }} onClick={() => fileRef.current?.click()} disabled={state === "reading"}>{tr("Choose a photo")}</button>
            </div>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />

            {state === "reading" && (
              <div className="row gap-12" role="status" style={{ alignItems: "center" }}>
                {photo && <img src={photo} alt="" style={{ width: 56, height: 72, objectFit: "cover", borderRadius: 6 }} />}
                <div className="spinner" /><span className="small">{tr("Reading the receipt… (up to a minute the first time)")}</span>
              </div>
            )}
            {state === "error" && <p className="small moment-row" role="alert"><Moment kind="puzzled" size={56} /><span>{tr("Couldn't read this photo. Try a closer, flatter photo of the receipt.")}</span></p>}

            {state === "done" && lines.length === 0 && (
              <div className="help-card stack gap-8" role="status">
                <b>{tr("We didn't find wines we know on this receipt")}</b>
                <span className="small">{tr("Try a closer photo, flat and in good light. Or add the wines below as your own.")}</span>
              </div>
            )}

            {state === "done" && lines.length > 0 && (
              <section className="stack gap-10">
                <p className="small" role="status" style={{ margin: 0 }}>{tr("Found {n} on the receipt. Untick any that aren't right.", { n: plural(lines.length, "1 wine", "{n} wines") })}</p>
                <div className="list">
                  {lines.map((l, i) => (
                    <div key={l.w.key + i} className="list-row" style={{ opacity: l.on ? 1 : 0.5 }}>
                      <input type="checkbox" checked={l.on} onChange={(e) => set(i, { on: e.target.checked })} aria-label={tr("Add {name}", { name: `${l.w.winery} ${l.w.name}` })} style={{ width: 22, height: 22, flexShrink: 0, accentColor: "var(--gold)" }} />
                      <div className="bar" style={{ background: colourDot(l.w.type) }} />
                      <div className="grow stack gap-4" style={{ minWidth: 0 }}>
                        <b><bdi>{l.w.winery}</bdi></b>
                        <span><bdi>{l.w.name}{l.item.year ? ` ${vintageLabel(l.item.year)}` : ""}</bdi></span>
                        <span className="tiny muted">{[countryName(l.w.country), l.w.type && tr(l.w.type), l.item.price ? money(l.item.price) : ""].filter(Boolean).join(" · ")}</span>
                        <span className="tiny muted" dir="auto">{tr("On the receipt: {text}", { text: l.item.text })}</span>
                      </div>
                      <div className="row gap-4" style={{ flexShrink: 0, alignItems: "center" }}>
                        <button className="btn" style={{ width: 36, height: 36, padding: 0 }} aria-label={tr("One less")} disabled={l.qty <= 1} onClick={() => set(i, { qty: l.qty - 1 })}>−</button>
                        <b style={{ minWidth: 22, textAlign: "center" }} aria-live="polite">{l.qty}</b>
                        <button className="btn" style={{ width: 36, height: 36, padding: 0 }} aria-label={tr("One more")} onClick={() => set(i, { qty: l.qty + 1 })}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
                <label className="stack gap-6"><span className="caps">{tr("Shop")}</span>
                  <input className="input" value={shop} onChange={(e) => setShop(e.target.value)} placeholder={tr("Where you bought them (optional)")} /></label>
                <button className="btn primary big-action" disabled={!bottles} onClick={save}>
                  {tr("Add {n} to my cellar", { n: plural(bottles, "1 bottle", "{n} bottles") })}</button>
              </section>
            )}

            {state === "done" && unmatched.length > 0 && (
              <section className="stack gap-8" style={{ marginTop: 8 }}>
                <h2 className="caps" style={{ margin: 0 }}>{tr("Wines we couldn't match ({n})", { n: unmatched.length })}</h2>
                <div className="list">
                  {unmatched.slice(0, 20).map((t, i) => (
                    <Link key={i} to={`/add?name=${encodeURIComponent(t)}&typed=1`} className="list-row small">
                      <span className="grow" dir="auto">{t}</span><span className="tiny muted" style={{ flexShrink: 0 }}>{tr("Add as my own")} ›</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
