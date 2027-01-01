// Add a wine that isn't in X-Wines: name, producer, colour, country, region, grapes, label photo.
// With ?edit=<key>, the same form edits a private wine you already saved.
import { TypeAhead } from "../components/TypeAhead";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BackIcon, CameraIcon } from "../components/Icons";
import { Photo } from "../components/bits";
import { db, ensureVintage, now, savePhoto, uid } from "../lib/db";
import { rememberLabel, rememberPicture } from "../lib/labelMemory";
import { scanLog } from "../lib/scanLog";
import { search, type ScoredEntry } from "../lib/searchClient";
import { WINE_COLOURS, type StoredWine } from "../lib/types";
import { VintagePicker } from "./Scan";
import { countryName, tr } from "../lib/i18n";
import { teachBarcode } from "../lib/barcode";
import { grapeChoices } from "../lib/grapeChoices";
import { serving } from "../lib/serving";
import { expectedOf } from "../lib/expected";
import { feelLabels } from "../lib/suggest";
import { styleOf } from "../lib/tasting";
import { colourDot } from "../components/bits";
import { suggestWine } from "../lib/suggestWine";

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
  // The alcohol: read from the label by the scan (lib/abvRead.ts), or typed; optional.
  const [abv, setAbv] = useState(p.get("abv") ?? "");
  const abvNum = Number(abv.replace(",", "."));
  const abvOk = abv.trim() !== "" && abvNum >= 4.5 && abvNum <= 23;
  const [vintage, setVintage] = useState<number | null>(v !== null && v !== "" ? +v : null);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<ScoredEntry[]>([]);
  const [extra, setExtra] = useState(""); // a grape being typed that isn't one of the chips
  const [share, setShare] = useState(false); // the person chooses; asked once more after saving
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
      setAbv(w.abv ? String(w.abv) : "");
    });
  }, [editKey]);

  // As you type: wines already in the list (to avoid a duplicate) and producer names to fill in.
  const typed = `${winery} ${name}`.trim();
  useEffect(() => {
    if (typed.length < 3) return setMatches([]);
    let alive = true;
    const t = setTimeout(() => {
      search.query(typed, [], { limit: 8 }).then((r) => alive && setMatches(r.filter((h) => h.source === "xwines" && h.score >= 70))).catch(() => {});
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [typed]);
  const fileRef = useRef<HTMLInputElement>(null);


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
        abv: abvOk ? abvNum : null,
        summary: undefined, // the auto summary described the old details: write a new one
      });
      await db.kv.delete(`summary:${editing.key}`);
      nav(-1);
      return;
    }
    // No place given: take it from the name or the winery's wines (lib/place.ts), as the wine page would.
    const place = !region.trim() && !country.trim() ? await search.place(winery.trim(), name.trim()).catch(() => null) : null;
    const w: StoredWine = {
      key: `p:${uid()}`, source: "private", name: name.trim(), winery: winery.trim(), country: country.trim() || place?.country || "", region: region.trim() || place?.region || "",
      type, grapes: grapes.split(",").map((g) => g.trim()).filter(Boolean), labelPhotoId: photoId || undefined, createdAt: now(),
      ...(abvOk ? { abv: abvNum } : {}),
      ...(share ? {} : { unshared: true }),
    };
    await db.wines.put(w);
    if (share) void suggestWine(w).catch(() => {}); // waits on the phone when offline
    if (vintage !== null) await ensureVintage(w.key, vintage, photoId ? { labelPhotoId: photoId } : {});
    // Added from a scan: learn its label, so the next scan of it finds this wine (lib/learned.ts).
    const read = photoId ? (await scanLog()).find((e) => e.id === photoId)?.words : undefined;
    if (read?.length) await rememberLabel(w.key, read).catch(() => {});
    const pic = photoId && (await db.photos.get(photoId));
    if (pic) await rememberPicture(w.key, pic.blob).catch(() => {});
    const taught = !editing && (await teachBarcode(w.key));
    // Back to Home, which says it's saved and offers "Taste it now"
    const q = [`done=wine&key=${encodeURIComponent(w.key)}`, vintage !== null ? `v=${vintage}` : "", taught ? "barcode=saved" : "", share ? "" : "ask=1"].filter(Boolean).join("&");
    nav(`/?${q}`, { replace: true });
    } catch (e) {
      setBusy(false);
      alert(tr("The wine wasn't saved: {error}", { error: e instanceof Error ? e.message : String(e) }));
    }
  }

  const grapeList = grapes.split(",").map((g) => g.trim()).filter(Boolean);
  const toggleGrape = (g: string) => setGrapes((grapeList.includes(g) ? grapeList.filter((x) => x !== g) : [...grapeList, g]).join(", "));
  const choices = grapeChoices(type);
  const others = grapeList.filter((g) => !choices.includes(g));
  // Step by step: the colour once there's a name, the grapes once there's a colour. Editing shows it all.
  const showColour = !!editing || !!name.trim() || !!type;
  const showRest = !!editing || !!type;

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-4">
          <span className="eyebrow">{editing ? tr("Private wine") : tr("New to Corkino")}</span>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{editing ? tr("Edit wine") : tr("Help us get to know this wine")}</h1>
        </div>
      </div>
      <div className="pad stack gap-14" style={{ paddingTop: 14, paddingBottom: 32, gap: 18 }}>
        {!editing && (
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>{tr("We don't know this one yet. Tell us what the label says: it's saved with your wines, we'll know it the next time you scan it, and the more you tell us, the more we can tell you about it.")}</p>
        )}
        {p.get("drafted") && !editing && <div className="notice small">{tr("Filled in from the words on the label. Check each field before saving.")}</div>}
        {typedDraft && !editing && <div className="notice small">{tr("Filled in from what you typed. Check each field before saving.")}</div>}
        {editKey && editing === null && <p className="small" style={{ color: "var(--danger)" }}>{tr("This wine can't be edited here: only your private wines can.")}</p>}
        {editing && <p className="small muted">{tr("Your tastings stay with it.")}</p>}

        <section className="add-step">
          <h2 className="add-step-head"><span>1</span>{tr("What's it called?")}</h2>
          <Field label={tr("Wine name *")} value={name} onChange={setName} placeholder={tr("e.g. Yarden Cabernet Sauvignon")} />
          <TypeAhead field="winery" label={tr("Producer")} value={winery} onChange={setWinery} placeholder={tr("e.g. Golan Heights Winery")} />
          {!editing && matches.length > 0 && (
            <div className="stack gap-6">
              <span className="label">{tr("Is it one of these? They're already in the wine list")}</span>
              <div className="list">
                {matches.slice(0, 3).map((m) => (
                  <Link key={m.key} to={`/wine/${encodeURIComponent(m.key)}${vintage !== null ? `?v=${vintage}` : ""}`} className="list-row" replace>
                    <span className="stack grow" style={{ minWidth: 0 }}>
                      <span dir="auto" style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{m.winery} {m.name}</span>
                      <span className="small muted ellipsis">{[m.type && tr(m.type), m.region, m.country && countryName(m.country)].filter(Boolean).join(" · ")}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {showColour && (
          <section className="add-step">
            <h2 className="add-step-head"><span>2</span>{tr("What colour is it?")}</h2>
            <div className="add-colours" role="group" aria-label={tr("Colour")}>
              {WINE_COLOURS.map((c) => (
                <button key={c} className={`add-colour ${type === c ? "on" : ""}`} aria-pressed={type === c} onClick={() => setType(type === c ? "" : c)}>
                  <span className="add-dot" style={{ background: colourDot(c) }} aria-hidden="true" />{tr(c)}
                </button>
              ))}
            </div>
          </section>
        )}

        {showRest && (
          <section className="add-step">
            <h2 className="add-step-head"><span>3</span>{tr("Which grapes?")}</h2>
            <span className="small muted">{type ? tr("The usual grapes for a {colour} wine. Tap all that are on the label, or type another.", { colour: tr(type).toLowerCase() }) : tr("Tap all that are on the label, or type another.")}</span>
            {choices.length > 0 && (
              <div className="chips" role="group" aria-label={tr("Grapes")}>
                {[...choices, ...others].map((g) => (
                  <button key={g} className={`chip ${grapeList.includes(g) ? "on" : ""}`} aria-pressed={grapeList.includes(g)} onClick={() => toggleGrape(g)}>{g}</button>
                ))}
              </div>
            )}
            <TypeAhead field="grape" list label={choices.length ? tr("Another grape") : tr("Grapes (comma separated)")} value={choices.length ? extra : grapes}
              onChange={choices.length ? (v) => {
                // a picked suggestion ends with ", ": add it as a chip
                if (/,\s*$/.test(v)) { const g = v.replace(/,\s*$/, "").split(",").pop()!.trim(); if (g && !grapeList.includes(g)) setGrapes([...grapeList, g].join(", ")); setExtra(""); }
                else setExtra(v);
              } : setGrapes} placeholder={tr("e.g. Cabernet Sauvignon, Merlot")} />
            {choices.length > 0 && extra.trim() && (
              <button className="btn" style={{ alignSelf: "flex-start", height: 40 }} onClick={() => { const g = extra.trim(); if (!grapeList.includes(g)) setGrapes([...grapeList, g].join(", ")); setExtra(""); }}>
                {tr("Add “{grape}”", { grape: extra.trim() })}</button>
            )}
          </section>
        )}

        {showRest && (
          <section className="add-step">
            <h2 className="add-step-head"><span>4</span>{tr("Where is it from?")}</h2>
            <TypeAhead field="country" label={tr("Country")} value={country} onChange={setCountry} placeholder={tr("e.g. Israel")} />
            <TypeAhead field="region" label={tr("Region")} value={region} onChange={setRegion} country={country} placeholder={tr("e.g. Galilee")} />
          </section>
        )}

        {showRest && type && <WhatWeKnow type={type} grapes={grapeList} country={country} region={region} name={name} />}

        {showRest && (
          <section className="add-step">
            <h2 className="add-step-head"><span>5</span>{tr("The label and the year")}{" "}<span className="muted" style={{ fontFamily: "var(--sans)", fontSize: 14, fontWeight: 400 }}>· {tr("optional")}</span></h2>
            {photoId && <Photo id={photoId} alt={tr("Label")} style={{ width: 120, height: 160, borderRadius: 0 }} />}
            <button className="btn" onClick={() => fileRef.current?.click()}><CameraIcon s={18} /> {photoId ? tr("Replace photo") : tr("Add a photo")}</button>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setPhotoId(await savePhoto(f));
              }} />
            <label className="stack gap-6">
              <span className="small">{tr("Alcohol, % (optional)")}</span>
              <input inputMode="decimal" value={abv} onChange={(e) => setAbv(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
                placeholder={tr("e.g. 13.5")} style={{ maxWidth: 120 }} aria-label={tr("Alcohol, % (optional)")} />
            </label>
            {!editKey && <VintagePicker value={vintage} onChange={setVintage} years={[]} label={tr("Vintage (optional now, needed for a tasting)")} />}
          </section>
        )}

        {!editing && (
          <label className="row gap-10 add-share">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0, marginTop: 2 }} />
            <span className="stack gap-2">
              <span style={{ fontWeight: 600 }}>{tr("Help Corkino grow: suggest this wine for everyone")}</span>
              <span className="tiny muted">{tr("It joins the wine list everyone searches. Only the wine's details above (name, producer, colour, grapes, where from): never your notes, photos or name.")}</span>
            </span>
          </label>
        )}
        {missing && !ok && <p className="small" role="alert" style={{ color: "var(--danger)" }}>{tr("Add the wine's name first.")}</p>}
        <button className="btn primary" disabled={busy || (!!editKey && !editing)} onClick={save}>{editing ? tr("Save changes") : tr("Save wine")}</button>
      </div>
    </div>
  );
}

/** From what was told so far: how to serve it and what to expect, the way a wine in the list gets it. */
function WhatWeKnow({ type, grapes, country, region, name }: { type: string; grapes: string[]; country: string; region: string; name: string }) {
  const s = serving({ type, grapes, region, name });
  const e = expectedOf({ type, grapes, country, region, name });
  const feel = e ? tr(feelLabels(styleOf(type)) [e.feel]).toLowerCase() : "";
  return (
    <section className="expect-card" aria-label={tr("What we can tell you so far")}>
      <span className="caps">{tr("What we can tell you so far")}</span>
      <span className="small"><b>{tr("Serve at")}</b> {s.temp.c}{s.decantShort ? ` · ${s.decantShort}` : ""}</span>
      {e && <span className="small"><b>{tr("Usually")}</b> {feel}</span>}
      {s.notes.aromas.length > 0 && <span className="small"><b>{tr("Look for")}</b> {s.notes.aromas.slice(0, 4).join(", ")}</span>}
      {s.food.length > 0 && <span className="small"><b>{tr("With")}</b> {s.food.slice(0, 3).map((f) => tr(f).toLowerCase()).join(", ")}</span>}
      <span className="tiny muted">{grapes.length ? tr("Worked out from the colour, grapes and place you picked.") : tr("Pick the grapes to make this more precise.")}</span>
    </section>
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
