// Add a wine that isn't in X-Wines: name, producer, colour, country, region, grapes, label photo.
// With ?edit=<key>, the same form edits a private wine you already saved.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BackIcon, CameraIcon } from "../components/Icons";
import { Photo } from "../components/bits";
import { db, ensureVintage, now, savePhoto, uid } from "../lib/db";
import { search, type ScoredEntry } from "../lib/searchClient";
import { WINE_COLOURS, type StoredWine } from "../lib/types";
import { VintagePicker } from "./Scan";
import { countryName, tr } from "../lib/i18n";
import { teachBarcode } from "../lib/barcode";

export function PrivateWine() {
  const nav = useNavigate();
  const [p] = useSearchParams();
  const [name, setName] = useState(p.get("name") ?? "");
  const [winery, setWinery] = useState(p.get("producer") ?? "");
  const [type, setType] = useState(WINE_COLOURS.find((c) => c === p.get("type")) ?? "");
  const [country, setCountry] = useState(p.get("country") ?? "");
  const [region, setRegion] = useState(p.get("region") ?? "");
  const [grapes, setGrapes] = useState(p.get("grapes") ?? "");
  const [photoId, setPhotoId] = useState(p.get("photo") ?? "");
  const v = p.get("v");
  const [vintage, setVintage] = useState<number | null>(v !== null && v !== "" ? +v : null);
  const [countries, setCountries] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<ScoredEntry[]>([]);
  const [focus, setFocus] = useState<"" | "name" | "winery">("");
  const editKey = p.get("edit");
  // Typed in search ("liber pater ippolito ciro"): split it into name, producer, region… as a scan does.
  const [typedDraft, setTypedDraft] = useState(false);
  useEffect(() => {
    const q = p.get("typed") && p.get("name");
    if (!q || editKey) return;
    let alive = true;
    search.draft(q.split(/\s+/).filter(Boolean).map((w) => [w, 100] as [string, number])).then((d) => {
      if (!alive || !d) return;
      const more = d.producer || d.region || d.country || d.type || d.grapes.length;
      if (!more) return; // nothing learned beyond the name as typed
      const named = d.name || q;
      // "liber pater" typed in a hurry: "Liber Pater"
      setName(named === named.toLowerCase() ? named.replace(/(^|\s)(\p{L})/gu, (_m, s: string, c: string) => s + c.toUpperCase()) : named);
      if (d.producer) setWinery(d.producer);
      if (d.type) setType(WINE_COLOURS.find((c) => c === d.type) ?? "");
      if (d.country) setCountry(d.country);
      if (d.region) setRegion(d.region);
      if (d.grapes.length) setGrapes(d.grapes.join(", "));
      setTypedDraft(true);
    }).catch(() => {});
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [editing, setEditing] = useState<StoredWine | null | undefined>(editKey ? undefined : null);

  // Editing: fill the form from the saved wine, once.
  useEffect(() => {
    if (!editKey) return;
    db.wines.get(editKey).then((w) => {
      if (!w || w.source !== "private") return setEditing(null);
      setEditing(w);
      setName(w.name);
      setWinery(w.winery);
      setType(WINE_COLOURS.find((c) => c === w.type) ?? "");
      setCountry(w.country);
      setRegion(w.region);
      setGrapes(w.grapes.join(", "));
      setPhotoId(w.labelPhotoId ?? "");
    });
  }, [editKey]);

  // As you type: wines already in the list (to avoid a duplicate) and producer names to fill in.
  const typed = `${winery} ${name}`.trim();
  useEffect(() => {
    if (typed.length < 3) return setMatches([]);
    let alive = true;
    const t = setTimeout(() => {
      search.query(typed, [], { limit: 8 }).then((r) => alive && setMatches(r.filter((h) => h.source === "xwines" && h.score >= 50))).catch(() => {});
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [typed]);
  const producers = focus === "winery" && winery.trim()
    ? [...new Set(matches.map((m) => m.winery))].filter((w) => w.toLowerCase() !== winery.trim().toLowerCase()).slice(0, 4)
    : [];
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    search.facets().then((f) => setCountries(f.countries)).catch(() => {});
  }, []);

  const ok = !!name.trim(); // the producer helps but isn't needed: many bottles don't make it obvious
  const [missing, setMissing] = useState(false);

  async function save() {
    if (!ok) { setMissing(true); return; }
    setBusy(true);
    try {
    if (editing) {
      await db.wines.update(editing.key, {
        name: name.trim(), winery: winery.trim(), country: country.trim(), region: region.trim(), type,
        grapes: grapes.split(",").map((g) => g.trim()).filter(Boolean), labelPhotoId: photoId || undefined,
        summary: undefined, // the auto summary described the old details: write a new one
      });
      await db.kv.delete(`summary:${editing.key}`);
      nav(-1);
      return;
    }
    const w: StoredWine = {
      key: `p:${uid()}`, source: "private", name: name.trim(), winery: winery.trim(), country: country.trim(), region: region.trim(),
      type, grapes: grapes.split(",").map((g) => g.trim()).filter(Boolean), labelPhotoId: photoId || undefined, createdAt: now(),
    };
    await db.wines.put(w);
    if (vintage !== null) await ensureVintage(w.key, vintage, photoId ? { labelPhotoId: photoId } : {});
    const taught = !editing && (await teachBarcode(w.key));
    // Back to Home, which says it's saved and offers "Taste it now"
    const q = [`done=wine&key=${encodeURIComponent(w.key)}`, vintage !== null ? `v=${vintage}` : "", taught ? "barcode=saved" : ""].filter(Boolean).join("&");
    nav(`/?${q}`, { replace: true });
    } catch (e) {
      setBusy(false);
      alert(tr("The wine wasn't saved: {error}", { error: e instanceof Error ? e.message : String(e) }));
    }
  }

  return (
    <div className="screen">
      <div className="pad top row gap-10" style={{ justifyContent: "space-between" }}>
        <div className="stack gap-4">
          <span className="eyebrow">{editing ? tr("Private wine") : tr("Not in the list")}</span>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{editing ? tr("Edit wine") : tr("Add a private wine")}</h1>
        </div>
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
      </div>
      <div className="pad stack gap-14" style={{ paddingTop: 18, paddingBottom: 32, gap: 14 }}>
        {p.get("drafted") && !editing && <div className="notice small">{tr("Filled in from the words on the label. Check each field before saving.")}</div>}
        {typedDraft && !editing && <div className="notice small">{tr("Filled in from what you typed. Check each field before saving.")}</div>}
        {editKey && editing === null && <p className="small" style={{ color: "var(--danger)" }}>{tr("This wine can't be edited here: only your private wines can.")}</p>}
        <p className="small muted">{editing ? tr("Your tastings stay with it.") : tr("It stays in your collection only.")}{" "}{tr("Only the name is needed; the rest helps you find it later.")}</p>
        <Field label={tr("Wine name *")} value={name} onChange={setName} placeholder={tr("e.g. Yarden Cabernet Sauvignon")} onFocus={() => setFocus("name")} />
        <Field label={tr("Producer")} value={winery} onChange={setWinery} placeholder={tr("e.g. Golan Heights Winery")} onFocus={() => setFocus("winery")} />
        {producers.length > 0 && (
          <div className="chips" aria-label={tr("Producer suggestions")}>
            {producers.map((w) => <button key={w} className="chip" onClick={() => { setWinery(w); setFocus(""); }}>{w}</button>)}
          </div>
        )}
        {!editing && matches.length > 0 && (
          <div className="stack gap-6">
            <span className="label">{tr("Is it one of these? They're already in the wine list")}</span>
            <div className="list">
              {matches.slice(0, 5).map((m) => (
                <Link key={m.key} to={`/wine/${encodeURIComponent(m.key)}${vintage !== null ? `?v=${vintage}` : ""}`} className="list-row" replace>
                  <span className="stack grow" style={{ minWidth: 0 }}>
                    <span className="ellipsis" dir="auto" style={{ fontWeight: 600 }}>{m.winery} {m.name}</span>
                    <span className="small muted ellipsis">{[m.type && tr(m.type), m.region, m.country && countryName(m.country)].filter(Boolean).join(" · ")}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
        <div className="stack gap-8">
          <span className="label">{tr("Colour")}</span>
          <div className="chips">
            {WINE_COLOURS.map((c) => (
              <button key={c} className={`chip ${type === c ? "on" : ""}`} aria-pressed={type === c} onClick={() => setType(type === c ? "" : c)}>{tr(c)}</button>
            ))}
          </div>
        </div>
        <label className="stack gap-6">
          <span className="label">{tr("Country")}</span>
          <input className="input" list="countries" value={country} onChange={(e) => setCountry(e.target.value)} placeholder={tr("e.g. Israel")} />
          <datalist id="countries">{countries.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <Field label={tr("Region")} value={region} onChange={setRegion} placeholder={tr("e.g. Galilee")} />
        <Field label={tr("Grapes (comma separated)")} value={grapes} onChange={setGrapes} placeholder={tr("e.g. Cabernet Sauvignon, Merlot")} />
        <div className="stack gap-8">
          <span className="label">{tr("Label photo")}</span>
          {photoId && <Photo id={photoId} alt={tr("Label")} style={{ width: 120, height: 160, borderRadius: 0 }} />}
          <button className="btn" onClick={() => fileRef.current?.click()}><CameraIcon s={18} /> {photoId ? tr("Replace photo") : tr("Add a photo")}</button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setPhotoId(await savePhoto(f));
            }} />
        </div>
        {!editKey && <VintagePicker value={vintage} onChange={setVintage} years={[]} label={tr("Vintage (optional now, needed for a tasting)")} />}
        {missing && !ok && <p className="small" role="alert" style={{ color: "var(--danger)" }}>{tr("Add the wine's name first.")}</p>}
        <button className="btn primary" disabled={busy || (!!editKey && !editing)} onClick={save}>{editing ? tr("Save changes") : tr("Save wine")}</button>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, onFocus }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; onFocus?: () => void }) {
  return (
    <label className="stack gap-6">
      <span className="label">{label}</span>
      <input className="input" value={value} placeholder={placeholder} autoComplete="off" onFocus={onFocus} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
