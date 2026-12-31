// Tasting form. Quick by default: four closed questions, one tap each (the first, how much you enjoyed it,
// sets the stars and is the only required one). The expert part adds the stars to the half, what came
// through most, aromas, appearance, palate and finish; Settings can open it on every tasting.
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Flag } from "../components/RegionHero";
import { CameraIcon } from "../components/Icons";
import { Photo, Spinner } from "../components/bits";
import { Sheet } from "../components/Sheet";
import { MoveTasting } from "../components/MoveTasting";
import { VintagePicker } from "./Scan";
import { changeBottles, db, deleteTasting, ensureVintage, ensureWine, getSetting, now, savePhoto, today, uid } from "../lib/db";
import { useWine } from "../lib/hooks";
import { shareTasting } from "../lib/shareCard";
import { ServeGuide, serveShort } from "../components/ServeGuide";
import { regionTheme } from "../lib/regions";
import { COLOURS_FOR, PALATE_FOR, PALATE_NAMES, aromasFor, styleOf } from "../lib/tasting";
import { ratingWord, vintageLabel, type Palate, type Tasting } from "../lib/types";
import { expectedOf } from "../lib/expected";
import { ENJOY, FEELS, MATCHES, MEALS, TEMPS, THROUGH, enjoyOf, feelLabels } from "../lib/suggest";
import { grapeNames, num, plural, tk, tr } from "../lib/i18n";

/** One closed question: four answers, tap again to clear. */
/** typical: the answer this wine usually gets (expected.ts), marked as a hint, never picked for you. */
// skip: an honest "Not sure" / "Didn't notice", so nobody picks an answer just to fill the form (nothing is saved for it)
function Question<T extends string>({ n, title, options, value, onChange, typical, skip }:
  { n?: number; title: string; options: { v: T; label: string }[]; value?: T; onChange: (v?: T) => void; typical?: T; skip?: string }) {
  const [skipped, setSkipped] = useState(false);
  return (
    <section className="q">
      {n && <span className="q-num">{tr("Question {n}", { n })}</span>}
      <h2 className="form-head">{title}</h2>
      <div className="qgrid" role="group" aria-label={title}>
        {options.map((o) => (
          <button key={o.v} className={`qopt ${value === o.v ? "on" : ""} ${typical === o.v ? "typical" : ""}`} aria-pressed={value === o.v}
            onClick={() => { setSkipped(false); onChange(value === o.v ? undefined : o.v); }}>
            {tr(o.label)}{typical === o.v && <span className="qopt-typical">{tr("Typical")}</span>}
          </button>
        ))}
        {skip && (
          <button className={`qopt ${skipped && !value ? "on" : ""}`} aria-pressed={skipped && !value}
            onClick={() => { const s = !(skipped && !value); setSkipped(s); if (s) onChange(undefined); }}>{tr(skip)}</button>
        )}
      </div>
    </section>
  );
}

function Choice<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value?: T; onChange: (v?: T) => void; label: string }) {
  return (
    <div className="chips big" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} className={`chip ${value === o ? "on" : ""}`} aria-pressed={value === o} onClick={() => onChange(value === o ? undefined : o)}>{tr(o)}</button>
      ))}
    </div>
  );
}

const blank = (wineKey: string, year: number): Tasting => ({
  id: uid(), wineKey, year, date: today(), rating: 0, aromas: [], palate: {}, photoIds: [], complete: false, createdAt: now(), updatedAt: now(),
});

export function TastingForm() {
  const { key: rawKey } = useParams();
  const key = decodeURIComponent(rawKey ?? "");
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { wine: w, loading } = useWine(key);
  const editId = params.get("id");
  const existing = useLiveQuery(() => (editId ? db.tastings.get(editId) : undefined), [editId]);
  const [t, setT] = useState<Tasting | null>(null);
  const [pickedYear, setYear] = useState<number | null>(params.get("v") !== null ? Number(params.get("v")) : null);
  const year = pickedYear;
  const [half, setHalf] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [error, setError] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const [moving, setMoving] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const [allAromas, setAllAromas] = useState(false);
  const [serveOpen, setServe] = useState(false); // the serving guide, folded until asked for
  const [moment, setMoment] = useState<boolean | null>(null);
  const [expert, setExpert] = useState<boolean | null>(null); // null: from Settings and the tasting
  const [expertDefault, setExpertDefault] = useState(false);
  useEffect(() => { getSetting("expertTasting", false).then(setExpertDefault); }, []);
  // Saving a new tasting of a wine with bottles in the cellar asks whether one was opened.
  const [askCellar, setAskCellar] = useState<boolean | null>(null); // the save's "complete", while asking
  // The bottles to ask about: this vintage's, or (no vintage picked, or none of it) the vintage you keep most of.
  const cellar = useLiveQuery(async () => {
    const vs = (await db.vintages.where("wineKey").equals(key).toArray()).filter((v) => (v.bottles ?? 0) > 0);
    const same = vs.find((v) => v.year === year);
    const v = same ?? vs.sort((a, b) => (b.bottles ?? 0) - (a.bottles ?? 0))[0];
    return v ? { year: v.year, n: v.bottles ?? 0 } : null;
  }, [key, year]) ?? null;
  const stock = cellar?.n ?? 0;

  useEffect(() => {
    if (t) return;
    if (editId && existing) {
      setT(existing);
      setYear(existing.year);
      setHalf(existing.rating % 1 !== 0);
      setOtherOpen(!!existing.aromaOther);
    } else if (!editId) {
      // From pouring the glass on Home (?r=4): the first question is already answered.
      const r = Number(params.get("r"));
      setT({ ...blank(key, year ?? 0), rating: [1.5, 3, 4, 5].includes(r) ? r : 0 });
    }
  }, [existing, editId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !t) return <div className="screen pad top"><Spinner label={tr("Loading…")} /></div>;
  if (!w) return <div className="screen pad top">{tr("Wine not found.")}{" "}<Link to="/">{tr("Back")}</Link></div>;

  const set = (patch: Partial<Tasting>) => setT({ ...t, ...patch });
  const full = Math.floor(t.rating);
  const pickStar = (n: number) => {
    setHalf(false);
    set({ rating: n });
    setError("");
  };
  const toggleHalf = () => {
    if (!full) return setError(tr("Pick the stars first."));
    if (full >= 5) return;
    const h = !half;
    setHalf(h);
    set({ rating: full + (h ? 0.5 : 0) });
  };
  const theme = regionTheme(w.region, w.country);

  async function save(complete: boolean, opened?: boolean) {
    if (!t || !w) return;
    if (!t.rating) {
      setError(tr("Answer the first question: how much did you enjoy it?"));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!editId && stock > 0 && opened === undefined) return setAskCellar(complete);
    setAskCellar(null);
    // Not picked: the cellar's vintage if that bottle was opened, else "not sure / no vintage".
    const year = pickedYear ?? (opened && cellar ? cellar.year : 0);
    await ensureWine(w);
    await ensureVintage(w.key, year, { want: false });
    if (!editId && cellar && opened) await changeBottles(w, cellar.year, -1); // opened one from the cellar
    await db.tastings.put({ ...t, year, complete: complete || t.complete, updatedAt: now() });
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to evict the collection
    // Done: back to Home, which says it's saved and links to the wine's serving tip and suggestions.
    nav(complete ? `/?done=tasting&key=${encodeURIComponent(w.key)}&v=${year}&t=${t.id}` : "/", { replace: true });
  }

  async function remove() {
    setAskDelete(false);
    if (!t) return;
    await deleteTasting(t.id);
    nav(`/wine/${encodeURIComponent(key)}`, { replace: true });
  }

  async function addPhotos(files: FileList | null) {
    if (!files || !t) return;
    const ids = await Promise.all([...files].map((f) => savePhoto(f)));
    setT({ ...t, photoIds: [...t.photoIds, ...ids] });
  }

  // Fitted to the wine: no tannin for a Sancerre, bubbles for a Champagne, Sauvignon Blanc's aromas first.
  const style = styleOf(w.type, w.grapes);
  const { typical, all: styleAromas } = aromasFor(style, w.grapes);
  const aromas = [...new Set([...styleAromas, ...t.aromas])];
  const palate = [...new Set([...PALATE_FOR[style], ...(Object.keys(t.palate) as (keyof Palate)[]).filter((k) => t.palate[k])])];
  const grapeList = grapeNames(w.grapes?.filter(Boolean), 2, " & ");
  const shownAromas = allAromas ? aromas : [...new Set([...aromas.slice(0, Math.max(10, typical.length)), ...t.aromas])];
  const hasDetail = !!(t.colour || t.appearance || t.intensity || t.finish || Object.values(t.palate).some(Boolean));
  const hasExpert = hasDetail || !!(t.through || t.aromas.length || t.aromaOther || t.rating % 1);
  const showExpert = expert ?? (expertDefault || hasExpert);
  const enjoy = enjoyOf(t.rating);
  const feels = feelLabels(style);
  const expect = expectedOf({ type: w.type, grapes: w.grapes, country: w.country, region: w.region, name: w.name,
    body: (w as { body?: string }).body, acidity: (w as { acidity?: string }).acidity });
  const throughLabel = (v: string) => tr(THROUGH.find((x) => x.v === v)!.label).toLowerCase();
  const hasMoment = !!(t.place || t.people || t.food || t.occasion || t.date !== today());
  const showServe = serveOpen;
  const showMoment = moment ?? hasMoment;

  return (
    <div className="screen pad top stack gap-22" style={{ paddingTop: "calc(36px + env(safe-area-inset-top))", paddingBottom: 32 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="btn link" style={{ padding: 0 }} onClick={() => nav(-1)}>{tr("Cancel")}</button>
        <span className="small muted">{tr("Only question 1 is required")}</span>
      </div>

      <div className="stack gap-4">
        <h1 className="display" style={{ fontSize: 32, lineHeight: 1.15 }}>{editId ? tr("Edit tasting") : tr("New tasting")}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{w.winery} {w.name}{year !== null ? ` · ${vintageLabel(year)}` : ""}</span>
        <div className="row gap-8" style={{ marginTop: 6 }}>
          <Flag t={theme} w={20} h={14} />
          <span className="display" style={{ fontWeight: 500, fontSize: 16, color: "var(--gold)" }}>{theme.local}</span>
          <span className="grow" style={{ height: 1, background: theme.bg }} />
        </div>
      </div>

      {(year === null || !params.get("v")) && !editId && (
        <div className="card"><VintagePicker value={year} onChange={(y) => setYear(y)} years={w.vintages ?? []} label={tk("Vintage · optional")} /></div>
      )}

      {(() => {
        const serve = { type: w.type, grapes: w.grapes ?? [], body: (w as { body?: string }).body, acidity: (w as { acidity?: string }).acidity,
          food: (w as { food?: string[] }).food, abv: w.abv, year, name: w.name, region: w.region };
        return (
          <div className="stack gap-12">
            <button className="fold" aria-expanded={showServe} onClick={() => setServe(!showServe)}>
              <span>{tr("How to serve")}{" "}<span className="muted">· {serveShort(serve)}</span></span><span aria-hidden="true">{showServe ? "−" : "+"}</span>
            </button>
            {showServe && <ServeGuide wine={serve} bare />}
          </div>
        );
      })()}

      <div className="q">
        <Question n={1} title={tr("How much did you enjoy it?")} value={enjoy === null ? undefined : String(enjoy)}
          options={ENJOY.map((e, i) => ({ v: String(i), label: e.label }))}
          onChange={(v) => { setHalf(false); setError(""); set({ rating: v === undefined ? 0 : ENJOY[Number(v)].rating }); }} />
        {error && <span className="small" style={{ color: "var(--danger)" }}>{error}</span>}
      </div>
      {expect && (
        <div className="expect-card" role="note">
          <span className="caps">{tr("What to expect")}</span>
          <span style={{ fontSize: 15, lineHeight: 1.4 }} dir="auto">
            {tr("Usually {feel}, with {through}.", { feel: tr(feels[expect.feel]).toLowerCase(), through: throughLabel(expect.through) })}
            {expect.aromas.length > 0 && <> {tr("Look for {aromas}.", { aromas: expect.aromas.join(", ") })}</>}
          </span>
          <span className="tiny muted">{tr("Every bottle is different: answer what you taste. Typical marks the usual answer.")}</span>
        </div>
      )}
      <Question n={2} title={tr("How did it feel in your mouth?")} value={t.feel} options={FEELS.map((f) => ({ v: f, label: feels[f] }))}
        onChange={(v) => set({ feel: v })} typical={expect?.feel} skip={tk("Not sure")} />
      <Question n={3} title={tr("What did you have with it?")} value={t.meal} options={MEALS}
        onChange={(v) => set({ meal: v, ...(v === "none" || !v ? { match: undefined } : {}) })} />
      {t.meal && t.meal !== "none" && (
        <Question title={tr("How did they go together?")} value={t.match} options={MATCHES} onChange={(v) => set({ match: v })} skip={tk("Not sure")} />
      )}
      <Question n={4} title={tr("How was the temperature?")} value={t.temp} options={TEMPS} onChange={(v) => set({ temp: v })} skip={tk("Didn't notice")} />

      <section className="stack gap-10">
        <h2 className="form-head">{tr("A note")}{" "}<span className="muted" style={{ fontFamily: "var(--sans)", fontSize: 14, fontWeight: 400 }}>· {tr("optional")}</span></h2>
        <textarea className="textarea" rows={2} aria-label={tr("Notes")} placeholder={tr("What will you want to remember?")} value={t.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} />
      </section>

      <button className="fold" aria-expanded={showExpert} onClick={() => setExpert(!showExpert)}>
        <span>{tr("Expert tasting")}{" "}<span className="muted">· {tr("stars, aromas, colour, palate, finish")}</span></span><span aria-hidden="true">{showExpert ? "−" : "+"}</span>
      </button>
      {showExpert && (<>
      <div className="card stack gap-10">
        <h2 className="form-head">{tr("Stars")}</h2>
        <div className="row gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={n <= full || (half && n === full + 1) ? "" : "star-empty"} onClick={() => pickStar(n)} aria-label={plural(n, "1 star", "{n} stars")} aria-pressed={full === n}
              style={{ width: 44, height: 44, border: 0, background: "transparent", fontSize: 32, lineHeight: 1, padding: 0,
                color: n <= full || (half && n === full + 1) ? "var(--gold)" : "#D6CCBD" }}>★</button>
          ))}
          <span className="gold" style={{ marginInlineStart: "auto", fontSize: 22, fontWeight: 600 }}>{t.rating ? num(t.rating, 1) : "–"}</span>
        </div>
        <button className="chip" onClick={toggleHalf} aria-pressed={half}
          style={{ alignSelf: "flex-start", fontSize: 13, fontWeight: 500, padding: "6px 12px", minHeight: 36, ...(half ? { background: "var(--gold-bg)" } : {}) }}>{tr("+ ½ star")}</button>
        {t.rating > 0 && <span className="small" style={{ fontWeight: 600 }}>{tr(ratingWord(t.rating))}</span>}
        <span className="tiny muted">{tr("1 Poor · 2 Acceptable · 3 Good · 4 Very good · 5 Outstanding (WSET quality). Question 1 sets them; fine-tune here.")}</span>
      </div>

      <Question title={tr("What came through most?")} value={t.through} options={THROUGH} onChange={(v) => set({ through: v })} typical={expect?.through} skip={tk("Not sure")} />

      <section className="stack gap-10">
        <h2 className="form-head">{tr("Nose: aromas")}</h2>
        {typical.length > 0 && <span className="small muted">{tr("The first ones are typical of {grapes}.", { grapes: grapeList ?? "" })}</span>}
        <div className="chips big">
          {shownAromas.map((a) => {
            const on = t.aromas.includes(a);
            return (
              <button key={a} className={`chip ${on ? "on" : ""}`} aria-pressed={on}
                onClick={() => set({ aromas: on ? t.aromas.filter((x) => x !== a) : [...t.aromas, a] })}>{tr(a)}</button>
            );
          })}
          {!allAromas && aromas.length > shownAromas.length && <button className="chip add" onClick={() => setAllAromas(true)}>{tr("More aromas…")}</button>}
          <button className="chip add" onClick={() => setOtherOpen(true)}>+ {tr("Other")}</button>
        </div>
        {otherOpen && <input className="input" placeholder={tr("Other aromas, in your words")} aria-label={tr("Other aromas")} value={t.aromaOther ?? ""} onChange={(e) => set({ aromaOther: e.target.value })} />}
      </section>
      <section className="stack gap-10">
        <h2 className="form-head">{tr("Appearance")}</h2>
        <Choice label={tr("Colour")} options={COLOURS_FOR[style]} value={t.colour} onChange={(v) => set({ colour: v })} />
        <span className="label">{tr("Depth of colour")}</span>
        <Choice label={tr("Depth of colour")} options={[tk("Pale"), tk("Medium"), tk("Deep")] as const} value={t.appearance} onChange={(v) => set({ appearance: v })} />
      </section>
      <section className="stack gap-10">
        <h2 className="form-head">{tr("Nose: intensity")}</h2>
        <Choice label={tr("Intensity")} options={[tk("Light"), tk("Medium"), tk("Pronounced")] as const} value={t.intensity} onChange={(v) => set({ intensity: v })} />
      </section>

      <section className="stack gap-12">
        <h2 className="form-head">{tr("Palate")}</h2>
        {palate.map((p) => (
          <div key={p} className="row gap-12">
            <span style={{ width: 84, fontSize: 14 }}>{tr(PALATE_NAMES[p])}</span>
            <div className="grow" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 4 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} aria-label={tr("{name} {n} of 5", { name: tr(PALATE_NAMES[p]), n })} aria-pressed={t.palate[p] === n}
                  onClick={() => set({ palate: { ...t.palate, [p]: t.palate[p] === n ? undefined : n } })}
                  style={{ height: 40, borderRadius: 6, border: 0, background: n <= (t.palate[p] ?? 0) ? "var(--gold)" : "var(--border-2)" }} />
              ))}
            </div>
          </div>
        ))}
        <div className="row tiny muted" style={{ justifyContent: "space-between", paddingInlineStart: 96 }}><span>{tr("Low")}</span><span>{tr("High")}</span></div>
      </section>

      <section className="stack gap-10">
        <h2 className="form-head">{tr("Finish")}</h2>
        <Choice label={tr("Finish")} options={[tk("Short"), tk("Medium"), tk("Long")] as const} value={t.finish} onChange={(v) => set({ finish: v })} />
      </section>
      </>)}

      <button className="fold" aria-expanded={showMoment} onClick={() => setMoment(!showMoment)}>
        <span>{tr("The moment")}{" "}<span className="muted">· {tr("when, where, who, food")}</span></span><span aria-hidden="true">{showMoment ? "−" : "+"}</span>
      </button>

      {showMoment && (
      <section className="stack gap-12">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <label className="stack gap-4"><span className="label">{tr("Date")}</span>
            <input className="input" type="date" value={t.date} max={today()} onChange={(e) => set({ date: e.target.value || today() })} /></label>
          <label className="stack gap-4"><span className="label">{tr("Where")}</span>
            <input className="input" placeholder={tr("Home, restaurant…")} value={t.place ?? ""} onChange={(e) => set({ place: e.target.value })} /></label>
          <label className="stack gap-4"><span className="label">{tr("With whom")}</span>
            <input className="input" placeholder={tr("Names")} value={t.people ?? ""} onChange={(e) => set({ people: e.target.value })} /></label>
          <label className="stack gap-4"><span className="label">{tr("Food")}</span>
            <input className="input" placeholder={tr("What you ate")} value={t.food ?? ""} onChange={(e) => set({ food: e.target.value })} /></label>
        </div>
        <label className="stack gap-4"><span className="label">{tr("Occasion")}</span>
          <input className="input" placeholder={tr("Birthday, Friday dinner…")} value={t.occasion ?? ""} onChange={(e) => set({ occasion: e.target.value })} /></label>
      </section>
      )}

      <section className="stack gap-12">        {t.photoIds.length > 0 && (
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            {t.photoIds.map((id) => (
              <button key={id} onClick={() => set({ photoIds: t.photoIds.filter((x) => x !== id) })} aria-label={tr("Remove photo")}
                style={{ padding: 0, border: 0, background: "none", position: "relative" }}>
                <Photo id={id} alt={tr("Tasting photo")} style={{ width: 72, height: 72, borderRadius: 0 }} />
                <span style={{ position: "absolute", top: 2, insetInlineEnd: 4, fontSize: 12 }}>✕</span>
              </button>
            ))}
          </div>
        )}
        <button onClick={() => photoRef.current?.click()} className="row gap-8 muted"
          style={{ height: 64, border: "1px dashed var(--dashed)", borderRadius: 0, justifyContent: "center", fontSize: 14, background: "none" }}>
          <CameraIcon s={18} />{tr("Add photos")}</button>
        <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
      </section>

      <div className="stack gap-10">
        {askCellar !== null && (
          <Sheet title={tr("Is it still in your cellar?")} onClose={() => setAskCellar(null)}>
            <p className="small">{tr("You have {n} of {wine} in your cellar. Was the bottle you tasted one of them?", { n: stock, wine: `${w.winery} ${w.name}` })}</p>
            <div className="stack gap-8">
              <button className="btn primary" onClick={() => save(askCellar, true)}>
                {stock === 1 ? tr("Yes, I opened it: none left") : tr("Yes, I opened one: {n} left", { n: stock - 1 })}</button>
              <button className="btn" onClick={() => save(askCellar, false)}>{tr("No, I still have {n}", { n: stock })}</button>
            </div>
          </Sheet>
        )}
        <button className="btn primary" style={{ borderRadius: 0 }} onClick={() => save(true)}>{tr("Save tasting")}</button>
        <button className="btn link" onClick={() => save(false)}>{tr("Save now, finish later")}</button>
        {editId && existing && t.rating > 0 && (
          <button className="btn" onClick={async () => {
            const r = await shareTasting({ ...w, labelPhotoId: (w as { labelPhotoId?: string }).labelPhotoId }, { ...t, year: year ?? t.year });
            if (r === "saved") setError(tr("The picture was saved: look in your Downloads."));
          }}>{tr("Share as a picture")}</button>
        )}
        {editId && <button className="btn link" style={{ color: "var(--danger)" }} onClick={() => setAskDelete(true)}>{tr("Delete tasting")}</button>}
        {editId && existing && <button className="btn link" onClick={async () => {
          // Keep what was changed on this form before moving it.
          if (t.rating) await db.tastings.put({ ...t, year: year ?? t.year, updatedAt: now() });
          setMoving(true);
        }}>{tr("Wrong wine? Move this tasting")}</button>}
        {moving && existing && (
          <MoveTasting tastingId={existing.id} fromKey={key} year={existing.year} onClose={() => setMoving(false)}
            onDone={(k, y) => nav(`/wine/${encodeURIComponent(k)}?v=${y}`, { replace: true })} />
        )}
        {askDelete && (
          <Sheet title={tr("Delete this tasting?")} onClose={() => setAskDelete(false)}>
            <p className="small muted">{tr("The stars, notes and photos of this tasting will be gone. The wine stays in your cellar.")}</p>
            <button className="btn primary" style={{ background: "var(--danger)" }} onClick={remove}>{tr("Delete tasting")}</button>
          </Sheet>
        )}
      </div>
    </div>
  );
}
