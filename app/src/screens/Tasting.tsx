// Tasting form. Only the stars are required; everything else can be filled in later.
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Flag } from "../components/RegionHero";
import { CameraIcon } from "../components/Icons";
import { Photo, Spinner } from "../components/bits";
import { Sheet } from "../components/Sheet";
import { MoveTasting } from "../components/MoveTasting";
import { VintagePicker } from "./Scan";
import { db, deleteTasting, ensureVintage, ensureWine, now, savePhoto, today, uid } from "../lib/db";
import { useWine } from "../lib/hooks";
import { regionTheme } from "../lib/regions";
import { COLOURS_FOR, PALATE_FOR, PALATE_NAMES, aromasFor, styleOf } from "../lib/tasting";
import { vintageLabel, type Palate, type Tasting } from "../lib/types";

function Choice<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value?: T; onChange: (v?: T) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} className={`chip ${value === o ? "on" : ""}`} aria-pressed={value === o} onClick={() => onChange(value === o ? undefined : o)}>{o}</button>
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
  const [year, setYear] = useState<number | null>(params.get("v") !== null ? Number(params.get("v")) : null);
  const [half, setHalf] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [error, setError] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const [moving, setMoving] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (t) return;
    if (editId && existing) {
      setT(existing);
      setYear(existing.year);
      setHalf(existing.rating % 1 !== 0);
      setOtherOpen(!!existing.aromaOther);
    } else if (!editId) setT(blank(key, year ?? 0));
  }, [existing, editId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !t) return <div className="screen pad top"><Spinner label="Loading…" /></div>;
  if (!w) return <div className="screen pad top">Wine not found. <Link to="/">Back</Link></div>;

  const set = (patch: Partial<Tasting>) => setT({ ...t, ...patch });
  const full = Math.floor(t.rating);
  const pickStar = (n: number) => {
    setHalf(false);
    set({ rating: n });
    setError("");
  };
  const toggleHalf = () => {
    if (!full) return setError("Pick the stars first.");
    if (full >= 5) return;
    const h = !half;
    setHalf(h);
    set({ rating: full + (h ? 0.5 : 0) });
  };
  const theme = regionTheme(w.region, w.country);

  async function save(complete: boolean) {
    if (!t || !w) return;
    if (!t.rating) {
      setError("Give it stars first: they are the only required field.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (year === null) {
      setError("Which vintage was it?");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    await ensureWine(w);
    await ensureVintage(w.key, year, { want: false });
    await db.tastings.put({ ...t, year, complete: complete || t.complete, updatedAt: now() });
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to evict the collection
    nav(complete ? `/wine/${encodeURIComponent(w.key)}/details?v=${year}` : "/", { replace: true });
  }

  async function remove() {
    setAskDelete(false);
    if (!t) return;
    await deleteTasting(t.id);
    nav(`/wine/${encodeURIComponent(key)}/details`, { replace: true });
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
  const grapeNames = w.grapes?.filter(Boolean).slice(0, 2).join(" and ");

  return (
    <div className="screen pad top stack gap-22" style={{ paddingTop: "calc(36px + env(safe-area-inset-top))", paddingBottom: 32 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="btn link" style={{ padding: 0 }} onClick={() => nav(-1)}>Cancel</button>
        <span className="small muted">Only the stars are required</span>
      </div>

      <div className="stack gap-4">
        <h1 className="display" style={{ fontSize: 32, lineHeight: 1.15 }}>{editId ? "Edit tasting" : "New tasting"}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{w.winery} {w.name}{year !== null ? ` · ${vintageLabel(year)}` : ""}</span>
        <div className="row gap-8" style={{ marginTop: 6 }}>
          <Flag t={theme} w={20} h={14} />
          <span className="display" style={{ fontWeight: 500, fontSize: 16, color: "var(--gold)" }}>{theme.local}</span>
          <span className="grow" style={{ height: 1, background: theme.bg }} />
        </div>
      </div>

      {(year === null || !params.get("v")) && !editId && (
        <div className="card"><VintagePicker value={year} onChange={(y) => setYear(y)} years={w.vintages ?? []} label="Vintage" /></div>
      )}

      <div className="card stack gap-10">
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Overall</h2>
        <div className="row gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => pickStar(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={full === n}
              style={{ width: 44, height: 44, border: 0, background: "transparent", fontSize: 32, lineHeight: 1, padding: 0,
                color: n <= full || (half && n === full + 1) ? "var(--gold)" : "#D6CCBD" }}>★</button>
          ))}
          <span className="gold" style={{ marginLeft: "auto", fontSize: 22, fontWeight: 600 }}>{t.rating ? t.rating.toFixed(1) : "–"}</span>
        </div>
        <button className="chip" onClick={toggleHalf} aria-pressed={half}
          style={{ alignSelf: "flex-start", fontSize: 13, fontWeight: 500, padding: "6px 12px", minHeight: 36, ...(half ? { background: "var(--gold-bg)" } : {}) }}>+ ½ star</button>
        {error && <span className="small" style={{ color: "var(--danger)" }}>{error}</span>}
      </div>

      <section className="stack gap-10">
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Appearance</h2>
        <Choice label="Colour" options={COLOURS_FOR[style]} value={t.colour} onChange={(v) => set({ colour: v })} />
        <span className="label">Depth of colour</span>
        <Choice label="Depth of colour" options={["Pale", "Medium", "Deep"] as const} value={t.appearance} onChange={(v) => set({ appearance: v })} />
      </section>

      <section className="stack gap-10">
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Nose: aromas</h2>
        {typical.length > 0 && <span className="small muted">The first ones are typical of {grapeNames}.</span>}
        <div className="chips">
          {aromas.map((a) => {
            const on = t.aromas.includes(a);
            return (
              <button key={a} className={`chip ${on ? "on" : ""}`} aria-pressed={on}
                onClick={() => set({ aromas: on ? t.aromas.filter((x) => x !== a) : [...t.aromas, a] })}>{a}</button>
            );
          })}
          <button className="chip add" onClick={() => setOtherOpen(true)}>+ Other</button>
        </div>
        {otherOpen && <input className="input" placeholder="Other aromas, in your words" aria-label="Other aromas" value={t.aromaOther ?? ""} onChange={(e) => set({ aromaOther: e.target.value })} />}
        <span className="label">Intensity</span>
        <Choice label="Intensity" options={["Light", "Medium", "Pronounced"] as const} value={t.intensity} onChange={(v) => set({ intensity: v })} />
      </section>

      <section className="stack gap-12">
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Palate</h2>
        {palate.map((p) => (
          <div key={p} className="row gap-12">
            <span style={{ width: 84, fontSize: 14 }}>{PALATE_NAMES[p]}</span>
            <div className="grow" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 4 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} aria-label={`${PALATE_NAMES[p]} ${n} of 5`} aria-pressed={t.palate[p] === n}
                  onClick={() => set({ palate: { ...t.palate, [p]: t.palate[p] === n ? undefined : n } })}
                  style={{ height: 28, borderRadius: 6, border: 0, background: n <= (t.palate[p] ?? 0) ? "var(--gold)" : "var(--border-2)" }} />
              ))}
            </div>
          </div>
        ))}
        <div className="row tiny muted" style={{ justifyContent: "space-between", paddingLeft: 96 }}><span>Low</span><span>High</span></div>
      </section>

      <section className="stack gap-10">
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Finish</h2>
        <Choice label="Finish" options={["Short", "Medium", "Long"] as const} value={t.finish} onChange={(v) => set({ finish: v })} />
      </section>

      <section className="stack gap-12">
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>The moment</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <label className="stack gap-4"><span className="label">Date</span>
            <input className="input" type="date" value={t.date} max={today()} onChange={(e) => set({ date: e.target.value || today() })} /></label>
          <label className="stack gap-4"><span className="label">Where</span>
            <input className="input" placeholder="Home, restaurant…" value={t.place ?? ""} onChange={(e) => set({ place: e.target.value })} /></label>
          <label className="stack gap-4"><span className="label">With whom</span>
            <input className="input" placeholder="Names" value={t.people ?? ""} onChange={(e) => set({ people: e.target.value })} /></label>
          <label className="stack gap-4"><span className="label">Food</span>
            <input className="input" placeholder="What you ate" value={t.food ?? ""} onChange={(e) => set({ food: e.target.value })} /></label>
        </div>
        <label className="stack gap-4"><span className="label">Occasion</span>
          <input className="input" placeholder="Birthday, Friday dinner…" value={t.occasion ?? ""} onChange={(e) => set({ occasion: e.target.value })} /></label>
        <label className="stack gap-4"><span className="label">Notes</span>
          <textarea className="textarea" rows={3} placeholder="What will you want to remember?" value={t.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} /></label>
        {t.photoIds.length > 0 && (
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            {t.photoIds.map((id) => (
              <button key={id} onClick={() => set({ photoIds: t.photoIds.filter((x) => x !== id) })} aria-label="Remove photo"
                style={{ padding: 0, border: 0, background: "none", position: "relative" }}>
                <Photo id={id} alt="Tasting photo" style={{ width: 72, height: 72, borderRadius: 10 }} />
                <span style={{ position: "absolute", top: 2, right: 4, fontSize: 12 }}>✕</span>
              </button>
            ))}
          </div>
        )}
        <button onClick={() => photoRef.current?.click()} className="row gap-8 muted"
          style={{ height: 64, border: "1px dashed var(--dashed)", borderRadius: 10, justifyContent: "center", fontSize: 14, background: "none" }}>
          <CameraIcon s={18} />Add photos
        </button>
        <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
      </section>

      <div className="stack gap-10">
        <button className="btn primary" style={{ borderRadius: 12 }} onClick={() => save(true)}>Save tasting</button>
        <button className="btn link" onClick={() => save(false)}>Save now, finish later</button>
        {editId && <button className="btn link" style={{ color: "var(--danger)" }} onClick={() => setAskDelete(true)}>Delete tasting</button>}
        {editId && existing && <button className="btn link" onClick={async () => {
          // Keep what was changed on this form before moving it.
          if (t.rating) await db.tastings.put({ ...t, year: year ?? t.year, updatedAt: now() });
          setMoving(true);
        }}>Wrong wine? Move this tasting</button>}
        {moving && existing && (
          <MoveTasting tastingId={existing.id} fromKey={key} year={existing.year} onClose={() => setMoving(false)}
            onDone={(k, y) => nav(`/wine/${encodeURIComponent(k)}/details?v=${y}`, { replace: true })} />
        )}
        {askDelete && (
          <Sheet title="Delete this tasting?" onClose={() => setAskDelete(false)}>
            <p className="small muted">The stars, notes and photos of this tasting will be gone. The wine stays in your cellar.</p>
            <button className="btn primary" style={{ background: "var(--danger)" }} onClick={remove}>Delete tasting</button>
          </Sheet>
        )}
      </div>
    </div>
  );
}
