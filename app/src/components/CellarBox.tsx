// "In your cellar": bottles owned of one vintage, with price, shop, drinking window and, for the
// want list, who recommended it. Shown on the wine's page for the vintage that is selected.
import { Moment } from "./Moments";
import { usualWindow } from "../lib/drinkWindow";
import { useExtras } from "../lib/extras";
import { useState } from "react";
import { changeBottles, ensureVintage, ensureWine } from "../lib/db";
import type { AnyWine } from "../lib/hooks";
import { vintageLabel, type Vintage } from "../lib/types";
import { Sheet } from "./Sheet";
import { serving, type ServeInput } from "../lib/serving";
import { currencySign, money, plural, tk, tr } from "../lib/i18n";
import { PinIcon } from "./Icons";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";

/** A name typed by the user keeps its own direction inside a sentence (Latin shop names in Hebrew). */
const iso = (s: string) => `\u2068${s}\u2069`;

export type DrinkTone = "wait" | "ready" | "soon" | "past";

/** Where this year falls in a drinking window: wait, ready, soon (this or next year is the last) or past. */
export function drinkTone(drinkFrom?: number, drinkTo?: number, thisYear = new Date().getFullYear()): DrinkTone | null {
  if (!drinkFrom && !drinkTo) return null;
  if (drinkFrom && thisYear < drinkFrom) return "wait";
  if (drinkTo && thisYear > drinkTo) return "past";
  if (drinkTo && drinkTo - thisYear <= 1) return "soon";
  return "ready";
}
export const TONE_COLOUR: Record<DrinkTone, string> = { wait: "var(--muted)", ready: "var(--green, #2F5D44)", soon: "var(--gold)", past: "var(--danger)" };

/** "Ready to drink · by 2030", "Wait until 2028", "Drink soon: by 2026" or nothing. */
export function drinkWindow(v?: Pick<Vintage, "drinkFrom" | "drinkTo">, thisYear = new Date().getFullYear()): string {
  const tone = drinkTone(v?.drinkFrom, v?.drinkTo, thisYear);
  if (!v || !tone) return "";
  if (tone === "wait") return tr("Wait until {year}", { year: v.drinkFrom! }) + (v.drinkTo ? ` · ${tr("drink by {year}", { year: v.drinkTo })}` : "");
  if (tone === "past") return tr("Past its window ({year}): drink soon", { year: v.drinkTo! });
  if (tone === "soon") return v.drinkTo === thisYear ? tr("Last year of its window") : tr("Drink soon: by {year}", { year: v.drinkTo! });
  return tr("Ready to drink") + (v.drinkTo ? ` · ${tr("drink by {year}", { year: v.drinkTo })}` : "");
}

export function CellarBox({ w, year, v, onPickVintage }: { w: AnyWine; year: number | null; v?: Vintage; onPickVintage: () => void }) {
  const [edit, setEdit] = useState(false);
  const [pickYear, setPickYear] = useState(false);
  const extras = useExtras();
  const n = v?.bottles ?? 0;
  const want = !!v?.want;

  if (year === null) {
    return (
      <div className="card row gap-12" style={{ justifyContent: "space-between" }}>
        <span className="small">{tr("Own a bottle, or want to try it?")}</span>
        <button className="btn" style={{ height: 40 }} onClick={onPickVintage}>{tr("Pick the vintage")}</button>
      </div>
    );
  }

  // your own window, else the usual one for the style and vintage (marked as an estimate)
  const usual = !v?.drinkFrom && !v?.drinkTo && n > 0 ? usualWindow(w, year) : null;
  const shownV = usual ? { drinkFrom: usual.from, drinkTo: usual.to } : v;
  // with the usual years shown below, "Ready to drink" alone (not "drink by" twice)
  const window = drinkWindow(usual && drinkTone(usual.from, usual.to) === "ready" ? { drinkFrom: usual.from } : shownV);
  const tone = drinkTone(shownV?.drinkFrom, shownV?.drinkTo);
  const facts = [
    v?.price ? tr("{price} a bottle", { price: money(v.price) }) : "",
    v?.shop ? (n > 0 ? tr("from {shop}", { shop: iso(v.shop) }) : tr("seen at {shop}", { shop: iso(v.shop) })) : "",
    v?.recommendedBy ? tr("recommended by {who}", { who: iso(v.recommendedBy) }) : "",
  ].filter(Boolean).join(" · ");

  return (
    <div className="card stack gap-12" aria-label={tr("In your cellar")}>
      <div className="row gap-12" style={{ justifyContent: "space-between" }}>
        <div className="stack gap-2">
          <span className="caps">{tr("In your cellar")} · {vintageLabel(year)}</span>
          <span style={{ fontSize: 15, fontWeight: 600 }}>{n ? plural(n, "1 bottle", "{n} bottles") : tr("No bottles")}</span>
        </div>
        <div className="row gap-6">
          <button className="btn" style={{ width: 44, height: 44, padding: 0, fontSize: 20 }} aria-label={tr("One bottle less")} disabled={!n}
            onClick={() => changeBottles(w, year, -1)}>−</button>
          <button className="btn" style={{ width: 44, height: 44, padding: 0, fontSize: 20 }} aria-label={tr("One bottle more")}
            onClick={() => changeBottles(w, year, +1)}>+</button>
        </div>
      </div>
      {n > 0 && <BottlePlace w={w} year={year} place={v?.place ?? ""} />}
      {(window || facts) && (
        <div className="stack gap-2">
          {window && tone && (tone === "wait"
            ? <span className="moment-row small" style={{ fontWeight: 600, color: TONE_COLOUR[tone] }}><Moment kind="nap" size={36} /><span>{tr("Shh, it's napping.")} {window}</span></span>
            : <span className="small" style={{ fontWeight: 600, color: TONE_COLOUR[tone] }}>{window}</span>)}
          {usual && <span className="tiny muted">{tr("Usually best {from}–{to}, for the style and vintage (our estimate)", { from: usual.from, to: usual.to })}</span>}
          {facts && <span className="tiny muted">{facts}</span>}
        </div>
      )}
      <div className="row gap-8" style={{ flexWrap: "wrap" }}>
        <button className={`chip ${want ? "on" : ""}`} aria-pressed={want} style={{ minHeight: 40 }}
          onClick={async () => { await ensureWine(w); await ensureVintage(w.key, year, { want: !want }); }}>
          {want ? tr("✓ On my want list") : tr("+ Want to try")}
        </button>
        {extras && <button className="chip" style={{ minHeight: 40 }} onClick={() => setEdit(true)}>{tr("Price, shop, when to drink…")}</button>}
        {n > 0 && !v?.drinkTo && !pickYear && (
          <button className="chip add" style={{ minHeight: 40 }} onClick={() => setPickYear(true)}>{usual ? tr("Set your own years") : tr("+ Drink by year")}</button>
        )}
      </div>
      {pickYear && <DrinkByYears w={w} year={year} onDone={() => setPickYear(false)} />}
      {edit && <BottleDetails w={w} year={year} v={v} onClose={() => setEdit(false)} />}
    </div>
  );
}

// "Drink by": one tap on a year, nothing to type (price, shop and the rest stay under "Price, shop, when to drink…").
function DrinkByYears({ w, year, onDone }: { w: AnyWine; year: number; onDone: () => void }) {
  const now = new Date().getFullYear();
  const years = [0, 1, 2, 3, 5, 10].map((d) => now + d);
  const save = async (y: number) => { await ensureWine(w); await ensureVintage(w.key, year, { drinkTo: y }); onDone(); };
  return (
    <div className="stack gap-6">
      <span className="small" style={{ fontWeight: 600 }}>{tr("Drink by")}</span>
      <div className="chips" role="group" aria-label={tr("Drink by")}>
        {years.map((y) => <button key={y} className="chip" style={{ minHeight: 40 }} onClick={() => void save(y)}>{y}</button>)}
        <button className="btn link tiny" style={{ height: 40 }} onClick={onDone}>{tr("Cancel")}</button>
      </div>
    </div>
  );
}

// Where the bottles are kept: one tap on a place used before (or a usual one), or type another.
const USUAL_PLACES = [tk("Wine fridge"), tk("Kitchen"), tk("Cellar")];
function BottlePlace({ w, year, place }: { w: AnyWine; year: number; place: string }) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const used = useLiveQuery(async () => {
    const n = new Map<string, number>();
    for (const v of await db.vintages.toArray()) if (v.place) n.set(v.place, (n.get(v.place) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  }, []) ?? [];
  const save = async (p: string) => {
    await ensureWine(w);
    await ensureVintage(w.key, year, { place: p.trim().slice(0, 60) || undefined });
    setTyping(false);
  };
  if (place && !typing) return (
    <div className="row gap-8 wine-place" style={{ justifyContent: "space-between" }}>
      <span className="small" dir="auto"><PinIcon s={14} /> {tr("Kept in: {place}", { place })}</span>
      <button className="btn link tiny" style={{ height: 36, padding: 0 }} onClick={() => { setText(place); setTyping(true); }}>{tr("Change")}</button>
    </div>
  );
  const options = [...new Set([...used, ...USUAL_PLACES.map((p) => tr(p))])].filter((p) => p !== place).slice(0, 4);
  return (
    <div className="stack gap-6">
      <span className="small" style={{ fontWeight: 600 }}>{tr("Where is it kept?")} <span className="muted" style={{ fontWeight: 400 }}>· {tr("so you can find it later")}</span></span>
      {!typing ? (
        <div className="chips" role="group" aria-label={tr("Where is it kept?")}>
          {options.map((p) => <button key={p} className="chip" style={{ minHeight: 40 }} onClick={() => void save(p)}><bdi>{p}</bdi></button>)}
          <button className="chip add" style={{ minHeight: 40 }} onClick={() => { setText(""); setTyping(true); }}>{tr("+ Another place")}</button>
        </div>
      ) : (
        <form className="row gap-8" onSubmit={(e) => { e.preventDefault(); void save(text); }}>
          <input className="input grow" autoFocus value={text} maxLength={60} onChange={(e) => setText(e.target.value)}
            placeholder={tr("e.g. Top shelf, Mom's place")} aria-label={tr("Where is it kept?")} />
          <button className="btn primary" style={{ height: 44 }}>{tr("Save")}</button>
          {place && <button type="button" className="btn" style={{ height: 44 }} onClick={() => void save("")}>{tr("Clear")}</button>}
        </form>
      )}
    </div>
  );
}

function BottleDetails({ w, year, v, onClose }: { w: AnyWine; year: number; v?: Vintage; onClose: () => void }) {
  const [price, setPrice] = useState(v?.price ? String(v.price) : "");
  const [shop, setShop] = useState(v?.shop ?? "");
  const [from, setFrom] = useState(v?.drinkFrom ? String(v.drinkFrom) : "");
  const [to, setTo] = useState(v?.drinkTo ? String(v.drinkTo) : "");
  const [by, setBy] = useState(v?.recommendedBy ?? "");
  const num = (s: string) => (s.trim() && !Number.isNaN(Number(s)) ? Number(s) : undefined);
  // The usual window for this style and grape, offered when none is set yet.
  const usual = year ? serving({ ...(w as ServeInput), year }).window : null;
  // Shops used before, most used first, to pick instead of typing.
  const shops = useLiveQuery(async () => {
    const count = new Map<string, number>();
    for (const x of await db.vintages.toArray()) if (x.shop) count.set(x.shop, (count.get(x.shop) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, 20);
  }, []) ?? [];

  async function save() {
    await ensureWine(w);
    await ensureVintage(w.key, year, {
      price: num(price.replace(",", ".")), shop: shop.trim() || undefined,
      drinkFrom: num(from), drinkTo: num(to), recommendedBy: by.trim() || undefined,
    });
    onClose();
  }

  return (
    <Sheet title={`${w.name} ${vintageLabel(year)}`} onClose={onClose}>
      <div className="row gap-10">
        <label className="stack gap-6 grow"><span className="caps">{tr("Price a bottle")} ({currencySign()})</span>
          <input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 89" /></label>
        <label className="stack gap-6 grow"><span className="caps">{tr("Shop / where seen")}</span>
          <input className="input" value={shop} onChange={(e) => setShop(e.target.value)} placeholder={tr("Shop, restaurant…")} list="shops-used" />
          <datalist id="shops-used">{shops.map((s) => <option key={s} value={s} />)}</datalist></label>
      </div>
      <div className="row gap-10">
        <label className="stack gap-6 grow"><span className="caps">{tr("Drink from")}</span>
          <input className="input" inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value)} placeholder={year ? String(year + 2) : "year"} /></label>
        <label className="stack gap-6 grow"><span className="caps">{tr("Drink by")}</span>
          <input className="input" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} placeholder={year ? String(year + 8) : "year"} /></label>
      </div>
      {usual && !from && !to && (
        <button className="chip add" style={{ minHeight: 40, alignSelf: "flex-start" }} onClick={() => { setFrom(String(usual.from)); setTo(String(usual.to)); }}>
          {tr("Use the usual window: {from}–{to}", { from: usual.from, to: usual.to })}
        </button>
      )}
      <label className="stack gap-6"><span className="caps">{tr("Recommended by")}</span>
        <input className="input" value={by} onChange={(e) => setBy(e.target.value)} placeholder={tr("A friend, a sommelier, a review…")} /></label>
      <button className="btn primary" onClick={save}>{tr("Save")}</button>
    </Sheet>
  );
}
