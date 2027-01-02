// Label photo -> the phone's own text reader (free) -> fuzzy match in the wine list -> when the phone isn't
// sure, the AI reader (Claude, when set up: lib/ai.ts) reads it too -> the user confirms wine and vintage.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CameraIcon, CheckIcon, CloseIcon, PlusIcon, SearchIcon } from "../components/Icons";
import { Photo, Spinner, colourDot } from "../components/bits";
import { Moment } from "../components/Moments";
import { StatusBadge } from "./Home";
import { AiError, claudeOn, readLabel, shrinkImage } from "../lib/ai";
import { Sheet } from "../components/Sheet";
import { AccountForm } from "../components/AccountForm";
import { collectionKeys, db, ensureVintage, ensureWine } from "../lib/db";
import { readBottles, readHebrewOnDevice, readLabelOnDevice } from "../lib/ocr";
import { readHebrew } from "../lib/hebrewNames";
import { handoff } from "../lib/handoff";
import { logOutcome, logScan } from "../lib/scanLog";
import { combine, needsReread } from "../lib/reread";
import { useStatuses } from "../lib/hooks";
import { looksHebrew } from "../lib/labelLanguage";
import { producerRead } from "../lib/recognize";
import { photoPrints, rememberLabel, rememberPicture, seenPicture } from "../lib/labelMemory";
import { search, type ScoredEntry } from "../lib/searchClient";
import { keepScan } from "../lib/correction";
import { checkWine, type WineCheck } from "../lib/notWine";
import { winePicture } from "../lib/bottleCheck";
import type { LabelReading } from "../lib/types";
import { countryName, fmtDate, grapeNames, plural, regionName, tk, tr } from "../lib/i18n";
import { useLiveQuery } from "dexie-react-hooks";
import { tellApart, type Hint } from "../lib/tellApart";
import { markUnsaved } from "../lib/unsaved";
import { norm } from "../lib/normalize";
import type { Draft } from "../lib/draftWine";
import { abvOf } from "../lib/abvRead";
import { lastAnswers } from "../lib/sommMemory";
import { foodWords, mealFit } from "../lib/sommelier";
import { teachBarcode } from "../lib/barcode";
import { ShelfLine } from "../components/ShelfLine";
import { queueConfirm } from "../lib/community";

/** "Look for “Ardanza”" — quotes inside the text, so each language can use its own. */
function hintText(h: NonNullable<Hint>): string {
  const words = `\u2068${h.words}\u2069`; // Latin names stay in order inside Hebrew text
  if (h.kind === "has") return tr("Look for “{words}”", { words });
  if (h.kind === "lacks") return tr("No “{words}” on the label", { words });
  return tr("From {place}", { place: words });
}

const MATCH = 80; // same threshold as the recognition test
// Below this, the best match is as likely a guess as right (on the 100 test labels, 17 of 53 wrong first
// picks scored under it, and 7 of 47 right ones): the screen says it isn't sure.
const UNSURE = 35;
const TIE = 5; // the first two closer than this: a tie, nothing recommended
const isTie = (h: { score: number }[]) => h.length > 1 && h[0].score - h[1].score < TIE;
/** The first three wines are one winery's and within this many points: the winery was read, not the wine. */
const SAME_WINERY = { gap: 10 };
export { SURE, CERTAIN, certainOf, leads } from "../lib/sureness";
import { CERTAIN, aiList, certainOf, leads, preferYours, unreadColour, colourChoice } from "../lib/sureness";
/** A "look for" word of the first wine was read ("Vino" on a Carmel Vino label): the wine is known, not only its winery. */
const hintRead = (h: Hint, read: string) => {
  if (h?.kind !== "has") return false;
  const got = new Set(norm(read).split(" "));
  return norm(h.words).split(" ").some((w) => w.length >= 3 && got.has(w));
};
const BOTTLE_MIN = 25; // a bottle's best wine is offered from this score (the four bottles of a kitchen-table photo: 30-56)

/** The text reader on the phone (free); the AI reader only if the phone's reader can't run. */
async function readAnyway(photo: Blob, onFallback: (why: AiError) => void, onProgress?: (stage: "loading" | "reading", share: number) => void, label?: Blob): Promise<LabelReading> {
  try {
    return await readLabelOnDevice(photo, onProgress, label);
  } catch (e) {
    try {
      return await readLabel(photo);
    } catch (e2) {
      if (e2 instanceof AiError) onFallback(e2);
      // The AI reader couldn't be reached: say it's the connection, not the photo (else they'd keep retaking it).
      if (e2 instanceof AiError && e2.kind === "network") throw e2;
      throw e;
    }
  }
}


export function VintagePicker({ value, onChange, years, label = tk("Vintage") }: {
  value: number | null; onChange: (y: number) => void; years: number[]; label?: string;
}) {
  const [other, setOther] = useState("");
  const list = [...new Set(years)].filter((y) => y > 1900).sort((a, b) => b - a).slice(0, 12);
  if (value && value > 0 && !list.includes(value)) list.unshift(value);
  return (
    <div className="stack gap-8">
      <span className="label">{tr(label)}</span>
      <div className="chips">
        {list.map((y) => (
          <button key={y} className={`chip ${value === y ? "on" : ""}`} onClick={() => onChange(y)}>{y}</button>
        ))}
        <button className={`chip ${value === 0 ? "on" : ""}`} onClick={() => onChange(0)}>{tr("Not sure / no vintage")}</button>
        <input className="input" style={{ width: 96, height: 40, borderRadius: 999 }} inputMode="numeric" placeholder={tr("Other")}
          aria-label={tr("Other vintage")} value={other} maxLength={4}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            setOther(v);
            if (v.length === 4 && +v > 1900 && +v <= new Date().getFullYear() + 1) onChange(+v);
          }} />
      </div>
    </div>
  );
}

export function Scan() {
  const { photoId } = useParams();
  const nav = useNavigate();
  // Sent from the sommelier's picks ("Photograph the shelf"): the meal told there, to say which bottle goes with it.
  const [params] = useSearchParams();
  const [food] = useState(() => {
    const a = params.get("meal") ? lastAnswers() : null;
    return a && a.food !== "none" ? a.food : "";
  });
  const mealWords = food ? foodWords(food, tr) : "";
  const statuses = useStatuses();
  const [reading, setReading] = useState<LabelReading | null>(null);
  const [readText, setReadText] = useState(""); // the label's words, normalised (is a colour named?)
  const [hits, setHits] = useState<ScoredEntry[] | null>(null);
  const [error, setError] = useState<AiError | Error | null>(null);
  const [noClaude, setNoClaude] = useState<AiError | null>(null);
  const [pick, setPick] = useState<ScoredEntry | null>(null);
  const [bottles, setBottles] = useState(0); // several bottles found in the photo: one wine offered for each
  const [notWine, setNotWine] = useState<WineCheck | null>(null);
  const [showAnyway, setShowAnyway] = useState(false);
  const [vintage, setVintage] = useState<number | null>(null);
  const [backBusy, setBackBusy] = useState(false);
  const backRef = useRef<HTMLInputElement>(null);
  const started = useRef(false);
  // Signed out and unsure: "Sign in for a sharper read". After signing in the same photo is read again,
  // this time with Claude (the label cut from the camera is kept for it).
  const [round, setRound] = useState(0);
  const [joining, setJoining] = useState(false);
  const keptLabel = useRef<Blob | undefined>(undefined);
  const looked = useRef<Blob | null>(null); // the picture read: remembered with the wine you confirm
  // The phone's words, kept when the AI reading is used: learned with the wine you confirm, so the next
  // scan of this bottle is found on the phone, for free.
  const phoneWords = useRef<[string, number][] | undefined>(undefined);
  const [aiRead, setAiRead] = useState<LabelReading | null>(null);
  const [progress, setProgress] = useState<{ stage: "loading" | "reading"; share: number } | null>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!photoId || started.current) return;
    started.current = true;
    (async () => {
      const t0 = Date.now();
      const at = new Date().toISOString();
      // Your wines (cellar, tasted, want to try), read now: a live query would still be empty on the first look.
      const inColl = await collectionKeys().catch(() => [] as string[]);
      let label: Blob | undefined;
      let fellBack: AiError | null = null;
      try {
        const p = await db.photos.get(photoId);
        if (!p) throw new Error(tr("Photo not found."));
        const original = p.blob;
        const small = await shrinkImage(p.blob);
        await db.photos.update(photoId, { blob: small }); // keep the smaller copy
        const pictureCheck = winePicture(small); // alongside the reading: is there a wine bottle in the photo?
        label = handoff.take(photoId) ?? keptLabel.current; // the label cut from the camera picture, when it came from there
        keptLabel.current = label;
        looked.current = label ?? small;
        const pictureSeen = photoPrints(looked.current).then(seenPicture).catch(() => null); // a label photographed before?
        const onProgress = (stage: "loading" | "reading", share: number) => setProgress({ stage, share });
        let r = await readAnyway(small, (why) => { fellBack = why; setNoClaude(why); }, onProgress, label);
        if (!r.onDevice) setAiRead(r); // the phone's reader couldn't run: the AI read it
        let h = await search.matchReading(r, inColl);
        let reread = false;
        const firstScore = Math.round(h[0]?.score ?? 0);
        // An Israeli label with no English reads as noise: read it in Hebrew when there is no sure match,
        // or the reader was sure of fewer than two words. Used only when it finds two known names
        // (grape, winery, region...), so English labels are left as they were (reports/20261223-hebrew).
        let hebrew = false;
        let heRead: [string, number][] | undefined;
        const sure = (r.readerWords ?? []).filter(([t, c]) => c >= 80 && /\p{L}{3,}/u.test(t)).length;
        // Also on a near tie: the Hebrew words can tell two wines of one winery apart (Teperberg Vision
        // Cabernet Sauvignon-Petite Sirah, 96, behind another Vision, 99, on the English words alone).
        const tie = !!h[1] && h[0].score - h[1].score < 5;
        if (r.hebrewOnly) hebrew = true;
        else if (r.onDevice && ((h[0]?.score ?? 0) < MATCH || sure < 2 || tie)) {
          try {
            const hw = await readHebrewOnDevice(small, onProgress, label);
            heRead = hw;
            const heText = hw.map(([t]) => t).join(" ");
            if (readHebrew(heText, { misread: true }).text.split(" ").filter(Boolean).length >= 2) {
              r = { ...r, wine_name: `${heText} ${r.wine_name}`.trim(), readerWords: [...(r.readerWords ?? []).filter(([, c]) => c >= 85), ...hw] };
              h = await search.matchReading(r, inColl);
              hebrew = true;
            } else if (looksHebrew(hw)) {
              // Hebrew on the label, though no name we know ("לבן חצי יבש"): most likely an Israeli wine.
              r = { ...r, hebrewSeen: true };
              h = await search.matchReading(r, inColl);
            }
          } catch { /* keep the English reading */ }
        }
        // A weak match from the phone's reader: read again with a small label enlarged (lib/reread.ts).
        if (r.onDevice && !hebrew && needsReread(h)) {
          reread = true;
          try {
            const r2 = await readLabelOnDevice(small, onProgress, label, true);
            const c = combine(h, await search.matchReading(r2, inColl));
            if (c.use === "second") r = r2;
            h = c.list;
          } catch { /* keep the first reading */ }
        }
        // Still no sure match from a photo (not the bottle camera, which frames one bottle): perhaps several
        // bottles stand in it. Read each column of words on its own and offer the best wine of each.
        let bottles = 0;
        if (r.onDevice && !label && (h[0]?.score ?? 0) < MATCH) {
          try {
            const parts = await readBottles(original);
            if (parts.length >= 2) {
              const picks: ScoredEntry[] = [];
              for (const part of parts) {
                const [top] = await search.matchReading(part, inColl);
                if (top && top.score >= BOTTLE_MIN && !picks.some((x) => x.key === top.key)) picks.push(top);
              }
              if (picks.length >= 2) { h = picks; bottles = parts.length; }
            }
          } catch { /* keep the reading of the whole photo */ }
        }
        // Still not sure: ask the AI reader, when it is set up (off, offline or over the day's limit: the
        // phone's list stays). Its reading is kept to fill in the form when the wine isn't in the list.
        phoneWords.current = r.onDevice ? r.readerWords : undefined;
        // A white or rosé whose "Bianco"/"Blanc" wasn't read drops behind its unmarked red (lib/sureness.ts).
        const words = norm([r.producer, r.wine_name, ...(r.visible_text ?? []), ...(r.readerWords ?? []).map(([t]) => t)].join(" "));
        setReadText(words);
        if (!bottles) h = unreadColour(h, words);
        // A near tie, and one of the wines is yours: yours (lib/sureness.ts).
        const yours = bottles ? { list: h, yours: false } : preferYours(h, new Set(inColl));
        h = yours.list;
        let ai: LabelReading | null = null;
        if (r.onDevice && !bottles && !leads(h)) {
          try {
            ai = await readLabel(small);
            const ha = await search.matchReading(ai, inColl);
            const best = aiList(h, ha);
            if (best !== h) { r = ai; h = best; }
            setAiRead(ai);
          } catch (e) {
            if (!(e instanceof AiError)) throw e;
            fellBack = e;
            setNoClaude(e);
          }
        }
        // The picture looks like a label you confirmed: that wine first when the words agree, and offered when
        // they don't (a look-alike alone is never taken as sure: lib/labelPrint.ts).
        const seen = await pictureSeen;
        if (seen) {
          const idx = h.findIndex((x) => x.key === seen.key);
          if (idx >= 0) h = h.map((x, i) => (i === idx ? { ...x, score: Math.min(100, x.score + 12) } : x)).sort((a, b) => b.score - a.score);
          else {
            // The words don't name it: offered below what the words found, never recommended on its own. Two
            // bottles shot one after the other in the same light can look alike (a Guigal taken for the
            // Mont-Redon confirmed a minute before: the scan log of 30 Dec).
            const [e] = await search.get([seen.key]);
            const below = Math.min(UNSURE - 1, (h[0]?.score ?? UNSURE) - 1);
            if (e) h = [...h, { ...e, score: below, recall: 0 }].sort((a, b) => b.score - a.score).slice(0, Math.max(5, h.length + 1));
          }
        }
        const readMs = Date.now() - t0;
        setReading(r);
        setVintage(r.vintage ?? ai?.vintage ?? null);
        setHits(h);
        setBottles(bottles);
        // Water, beer, juice: no wine guesses (they would always find some wine sharing a word).
        const picture = await pictureCheck;
        const check = r.onDevice
          ? checkWine(r.wine_name, h[0]?.score, undefined, picture, r.readerWords)
          : r.is_wine === false || !(h[0] && h[0].score >= MATCH) ? checkWine([r.producer, r.wine_name, ...(r.visible_text ?? [])].join(" "), h[0]?.score, r.is_wine, picture) : { wine: true };
        if (!check.wine && !bottles && !(yours.yours && check.doubt)) setNotWine(check);
        else if (h[0] && !bottles && check.wine && (h[0].score >= MATCH || h[0].score >= UNSURE) && !isTie(h)) setPick(h[0]);
        const why = fellBack as AiError | null;
        void logScan({
          id: photoId, at, source: label ? "camera" : "photo", reader: r.onDevice ? "phone" : "claude", why: why?.message, ai: ai ? (r === ai ? "used" : "asked") : undefined,
          read: (r.onDevice ? r.wine_name : `${r.producer} ${r.wine_name}`).slice(0, 160), vintage: r.vintage ?? null,
          words: phoneWords.current?.slice(0, 120), he: heRead?.slice(0, 40), hebrewSeen: r.hebrewSeen || undefined,
          suggestions: h.slice(0, 5).map((x) => ({ key: x.key, name: `${x.winery} ${x.name}`, score: Math.round(x.score) })),
          readMs, totalMs: Date.now() - t0, outcome: "pending", reread, seen: seen ? { key: seen.key, like: Math.round(seen.like * 100) / 100 } : undefined, hebrew: hebrew || undefined, firstScore, notWine: !check.wine || undefined, picture: picture == null ? undefined : Math.round(picture * 1000) / 1000,
        });
      } catch (e) {
        setError(e as Error);
        void logScan({ id: photoId, at, source: label ? "camera" : "photo", reader: "failed", why: (e as Error).message, read: "", vintage: null,
          suggestions: [], totalMs: Date.now() - t0, outcome: "left" });
      }
    })();
  }, [photoId, round]); // eslint-disable-line react-hooks/exhaustive-deps

  function readAgain() {
    setJoining(false);
    setReading(null); setHits(null); setError(null); setNoClaude(null); setAiRead(null); setPick(null);
    setNotWine(null); setBottles(0); setProgress(null);
    started.current = false;
    setRound((n) => n + 1);
  }
  const askJoin = claudeOn && noClaude?.kind === "setup";

  async function backLabel(f?: File) {
    if (!f) return;
    setBackBusy(true);
    try {
      const r = await readAnyway(await shrinkImage(f), setNoClaude);
      if (r.vintage) setVintage(r.vintage);
      else setError(new AiError(tr("No vintage found on that photo either. Pick it below."), "server", true));
    } catch (e) {
      setError(e as Error);
    } finally {
      setBackBusy(false);
    }
  }

  // A scan left without picking a wine counts as "left" in the scan log.
  const outcome = useRef<"pending" | "done">("pending");
  useEffect(() => () => {
    if (photoId && outcome.current === "pending") void logOutcome(photoId, { outcome: "left" });
  }, [photoId]);

  // Typing the name instead: what this scan read waits for the wine found (lib/correction.ts).
  const leaveToSearch = () => keepScan(phoneWords.current, looked.current, photoId ?? null);

  async function confirm(chosen?: ScoredEntry) {
    const it = chosen ?? pick;
    if (!it) return;
    if (photoId) {
      outcome.current = "done";
      const rank = (hits ?? []).findIndex((h) => h.key === it.key) + 1;
      void logOutcome(photoId, { outcome: "picked", rank: rank || undefined, chosen: it.key });
    }
    await ensureWine(it);
    // Learn the label: the next time it is read like this, this wine comes straight up (lib/learned.ts).
    if (phoneWords.current?.length) await rememberLabel(it.key, phoneWords.current).catch(() => {});
    void queueConfirm(it.key); // a wine someone shared: your pick backs it for everyone
    if (looked.current) await rememberPicture(it.key, looked.current).catch(() => {});
    const w = await db.wines.get(it.key);
    if (w && !w.labelPhotoId && photoId) await db.wines.update(it.key, { labelPhotoId: photoId });
    if (vintage !== null) await ensureVintage(it.key, vintage, { labelPhotoId: photoId });
    const taught = await teachBarcode(it.key);
    markUnsaved(it.key, `${it.winery} ${it.name}`);
    const q = [vintage !== null ? `v=${vintage}` : "", taught ? "barcode=saved" : "", "scan=1"].filter(Boolean).join("&");
    nav(`/wine/${encodeURIComponent(it.key)}${q ? `?${q}` : ""}`, { replace: true });
  }

  // Read on the phone: the raw words make a poor name, so draft the form from what the wine list knows.
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => {
    if (!reading?.onDevice || !reading.readerWords?.length || reading.hebrewOnly) return setDraft(null);
    let alive = true;
    search.draft(reading.readerWords).then((d) => alive && setDraft(d)).catch(() => {});
    return () => { alive = false; };
  }, [reading]);

  const privateLink = () => {
    const p = new URLSearchParams();
    // The AI reader's producer and name beat a draft from the phone's words.
    const read = reading && !reading.onDevice ? reading : aiRead?.is_wine !== false && aiRead?.wine_name ? aiRead : null;
    if (!read && reading?.onDevice && draft) {
      for (const [k, v] of [["name", draft.name], ["producer", draft.producer], ["type", draft.type], ["country", draft.country],
        ["region", draft.region], ["grapes", draft.grapes.join(", ")]] as const) if (v) p.set(k, v);
      if (vintage !== null) p.set("v", String(vintage));
      else if (reading.vintage) p.set("v", String(reading.vintage));
      p.set("drafted", "1");
    } else if (read) {
      p.set("name", read.wine_name);
      p.set("producer", read.producer);
      if (read.wine_type !== "unknown") p.set("type", read.wine_type);
      if (read.country) p.set("country", read.country);
      if (read.region) p.set("region", read.region);
      if (read.grapes.length) p.set("grapes", read.grapes.join(", "));
      if (vintage !== null) p.set("v", String(vintage));
      else if (read.vintage) p.set("v", String(read.vintage));
    }
    // The alcohol printed on the label ("12% vol"): the wine page shows it instead of "—".
    {
      const words = reading?.onDevice ? (reading.readerWords ?? []).map(([t]) => t).join(" ") || reading.wine_name : "";
      const text = [words, ...(read ? [read.producer, read.wine_name, ...(read.visible_text ?? [])] : [])].join(" ");
      const abv = abvOf(text);
      if (abv !== null) p.set("abv", String(abv));
    }
    if (photoId) p.set("photo", photoId);
    return `/add?${p}`;
  };

  const strong = hits?.filter((h) => h.score >= MATCH) ?? [];
  // Words read on the phone score low even when right, so show their top 5 whatever the score.
  const weak = hits?.filter((h) => h.score < MATCH && (reading?.onDevice || h.score >= 50)) ?? [];

  const pairOf = (h: { type: string; grapes?: string[]; name?: string; region?: string }) => (food ? mealFit(h, food) : null);
  // A shelf photo for a meal: the bottles that go best with it first.
  const shown = hits ? [...strong, ...weak] : [];
  if (food && bottles) shown.sort((a, b) => (pairOf(b)?.score ?? 0) - (pairOf(a)?.score ?? 0));
  const mealBottle = food && bottles && shown[0] && ["great", "good"].includes(pairOf(shown[0])?.level ?? "") ? shown[0] : undefined;
  const hints = tellApart(shown);
  // Nothing scored well: say so, lead with what was clearly read (the producer), and call the list guesses.
  // A firm "not a wine" (a word like "water", or nothing read) hides the guesses; a doubt from the picture only adds a note.
  const blocked = !!notWine && !showAnyway && !(notWine.doubt && hits?.length);
  const unsure = !!hits && strong.length === 0 && (hits[0]?.score ?? 0) < UNSURE;
  // The winery was read but not which of its wines (the name is often lower on the label, out of the photo):
  // the first three are all the same winery's and close in score.
  const oneWinery = !unsure && shown.length >= 3 && shown.slice(0, 3).every((h) => h.winery === shown[0].winery)
    && shown[0].score - shown[2].score < SAME_WINERY.gap && !hintRead(hints[0], reading?.wine_name ?? "") ? shown[0].winery : undefined;
  // The first wines score about the same (only common words like "Mas", "Brut", "Nature" matched): the app
  // doesn't know which, so it says so; nothing is marked Recommended or chosen for you.
  const tied = !oneWinery && isTie(shown);
  // One wine stands out: mark it as recognised, ready to confirm.
  const sure = !notWine && !unsure && !oneWinery && !bottles && leads(shown) ? shown[0] : undefined;
  // Recommended: the app's pick when nothing is certain, first on the list, bold and already selected.
  const recommended = !notWine && !unsure && !bottles && !sure && !oneWinery && !tied ? shown[0] : undefined;
  // Certain: open it after a moment, unless "Not this one" is tapped.
  const certain = sure && certainOf(shown) ? sure : undefined;
  // The AI reader read the label but the wine isn't in the list: name it, and add it from there.
  const aiName = !!hits && strong.length === 0 && aiRead?.is_wine !== false && aiRead?.wine_name ? [aiRead.producer, aiRead.wine_name].filter(Boolean).join(" ") : undefined;
  const readProducer = unsure && !aiName && reading?.onDevice && draft?.producer && producerRead(draft.producer, reading.readerWords ?? []) ? draft.producer : undefined;

  // Red or white? The same wine in two colours and no colour on the label: ask (lib/sureness.ts).
  const colours = reading && !blocked && !bottles && !unsure && !sure && !aiName ? colourChoice(shown, readText) : null;
  // The wine on show is already yours: say so (in your cellar, when you last tasted it).
  const yourKey = !notWine && !bottles ? (pick ?? sure ?? recommended)?.key : undefined;
  const yourInfo = useLiveQuery(async () => {
    if (!yourKey) return null;
    const [t, v] = await Promise.all([db.tastings.where("wineKey").equals(yourKey).toArray(), db.vintages.where("wineKey").equals(yourKey).toArray()]);
    const last = t.sort((a, b) => b.date.localeCompare(a.date))[0];
    const n = v.reduce((x, y) => x + (y.bottles ?? 0), 0);
    return n || last || v.some((x) => x.want) ? { n, last, want: v.some((x) => x.want) } : null;
  }, [yourKey]);
  const yourWine = yourKey ? shown.find((x) => x.key === yourKey) : undefined;

  const [stay, setStay] = useState(false);
  const [showGuesses, setShowGuesses] = useState(false);
  const confirmRef = useRef(confirm);
  confirmRef.current = confirm;
  useEffect(() => {
    if (!certain || stay || pick?.key !== certain.key) return;
    const t = setTimeout(() => void confirmRef.current(), CERTAIN.waitMs);
    return () => clearTimeout(t);
  }, [certain, stay, pick]);

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <Link to="/" className="icon-btn" aria-label={tr("Close")} style={{ background: "var(--surface)" }}><CloseIcon /></Link>
        <h1 className="display" style={{ fontSize: 30 }}>{!reading ? (error ? tr("Couldn't read the label") : tr("Reading the label")) : bottles ? tr("{n} bottles in this photo. Which one?", { n: bottles }) : blocked ? tr("Not a wine?") : unsure ? tr("Not sure. Is it one of these?") : oneWinery ? tr("Which {winery} wine?", { winery: oneWinery }) : sure ? tr("Recognized") : tied ? tr("Not sure. Is it one of these?") : tr("Is this it?")}</h1>
      </div>

      <div className="pad stack gap-16" style={{ paddingTop: 16, paddingBottom: 32 }}>
        <div className="row gap-12" style={{ alignItems: "flex-start" }}>
          <Photo id={photoId} alt={tr("Your label photo")} style={{ width: 84, height: 112, borderRadius: 0, border: "1px solid var(--border)" }} />
          <div className="grow stack gap-6">
            {!reading && !error && <span className="scan-moment"><Moment kind="scan" size={56} /></span>}
            {!reading && !error && (
              <Spinner label={
                !noClaude ? tr("Reading producer, name and vintage…")
                  : progress?.stage === "reading" ? tr("Reading the words on this device… {pct}%", { pct: Math.round(progress.share * 100) })
                    : tr("Getting the text reader ready (the first time takes a little while)…")
              } />
            )}
            {!reading && !error && slow && (
              <div className="stack gap-6" style={{ marginTop: 6 }}>
                <span className="tiny muted">{tr("Taking a while? You don't have to wait.")}</span>
                <Link to="/wines?search=1" onClick={leaveToSearch} className="btn" style={{ alignSelf: "flex-start", height: 40 }}>{tr("Type the name instead")}</Link>
              </div>
            )}
            {reading?.onDevice && (
              <>
                {/* The raw words read are mostly noise on a real photo: not shown, only the vintage when read. */}
                {reading.vintage && <><span className="caps">{tr("Vintage")}</span><span className="small">{reading.vintage}</span></>}
              </>
            )}
            {reading && !reading.onDevice && (
              <>
                <span className="caps">{tr("Read on the label")}</span>
                <span style={{ fontWeight: 600 }}>{reading.producer || "—"}</span>
                <span>{reading.wine_name || "—"}</span>
                <span className="small muted">
                  {[reading.vintage ? String(reading.vintage) : tr("No vintage read"), reading.wine_type !== "unknown" && tr(reading.wine_type), reading.region]
                    .filter(Boolean).join(" · ")}
                </span>
              </>
            )}
          </div>
        </div>

        {yourInfo && yourWine && (
          <div className="notice yours-note stack gap-4" role="status">
            <span className="small" dir="auto" style={{ fontWeight: 600 }}>{yourWine.winery} {yourWine.name}</span>
            {yourInfo.n > 0 && <span style={{ fontSize: 16, fontWeight: 600 }}>{tr("Already in your cellar: {n}", { n: plural(yourInfo.n, "1 bottle", "{n} bottles") })}</span>}
            {yourInfo.last && <span style={{ fontSize: 16 }}>{tr("You tasted it on {date}", { date: fmtDate(yourInfo.last.date, { day: "numeric", month: "long", year: "numeric" }) })}{yourInfo.last.rating ? ` · ★ ${yourInfo.last.rating}` : ""}</span>}
            {!yourInfo.n && !yourInfo.last && yourInfo.want && <span style={{ fontSize: 16 }}>{tr("It's on your want-to-try list")}</span>}
          </div>
        )}

        {reading?.onDevice && askJoin && !sure && !blocked && (
          <div className="card stack gap-8" style={{ padding: 16 }}>
            <strong style={{ fontSize: 16 }}>{tr("Sign in for a sharper read")}</strong>
            <span className="small">{tr("The phone read this label alone and isn't sure. With a free account, Claude reads labels too and finds the wine much more often. Your wines are kept safe as well.")}</span>
            <button className="btn primary" onClick={() => setJoining(true)}>{tr("Create a free account")}</button>
          </div>
        )}
        {joining && <Sheet title={tr("Your account")} onClose={() => setJoining(false)}><AccountForm onDone={readAgain} /></Sheet>}
        {reading?.onDevice && noClaude && !askJoin && (
          <div className="notice stack gap-6">
            <span className="small">{noClaude.kind === "off"
              ? tr("Read on this device. It finds about half of labels first time, so check the match.")
              : tr("Read without Claude ({why}). It gets about half of labels right, so check the match.", { why: noClaude.message.replace(/\.$/, "") })}</span>
            {(noClaude.kind === "setup" || noClaude.kind === "auth") && <Link to="/settings" className="small">{tr("Open Settings")}</Link>}
            {noClaude.kind === "off" && <span className="small muted">{tr("Tip: on an iPhone, press and hold the text in a photo to copy it (Live Text), then tap Paste on the Cellar screen.")}</span>}
          </div>
        )}

        {error && (
          <div className="notice error stack gap-8">
            {/* The photo couldn't be made out: Corkino puzzles over it. Anything else (no connection, the reader down): corked. */}
            {(error as { photo?: boolean }).photo
              ? <span className="moment-row" style={{ color: "var(--text)" }}><Moment kind="puzzled" size={64} /><b>{tr("Hmm, I can't make this one out.")}</b></span>
              : <span className="moment-row" style={{ color: "var(--text)" }}><Moment kind="corked" size={64} /><b>{tr("Corked! That didn't work.")}</b></span>}
            <span>{error.message}</span>
            {error instanceof AiError && (error.kind === "setup" || error.kind === "auth") && <Link to="/settings">{tr("Open Settings")}</Link>}
            <Link to="/wines?search=1" onClick={leaveToSearch}>{tr("Type the name instead")}</Link>
          </div>
        )}

        {hits && blocked && (
          <div className="notice stack gap-10">
            <span className="moment-row"><Moment kind="puzzled" size={64} /><span style={{ fontWeight: 600 }}>{notWine.unreadable
              ? tr("I couldn't read this label.")
              : tr("This doesn't look like a wine label.")}</span></span>
            <span className="small">{notWine.unreadable
              ? tr("Take it again: fill the frame with the front label, hold still, and avoid glare.")
              : notWine.instead
              ? tr("The photo says “{word}”. Photograph the front label of a wine bottle.", { word: notWine.instead })
              : tr("No wine words could be read. Photograph the front label of a wine bottle, close up and in good light.")}</span>
            <div className="row gap-8" style={{ flexWrap: "wrap" }}>
              <Link to="/capture" className="btn primary" style={{ height: 40 }}><CameraIcon s={16} /> {tr("Take another photo")}</Link>
              <Link to="/wines?search=1" onClick={leaveToSearch} className="btn" style={{ height: 40 }}>{tr("Type the name instead")}</Link>
            </div>
            {hits.length > 0 && <button className="small muted" style={{ background: "none", border: 0, padding: 0, textDecoration: "underline", alignSelf: "flex-start" }}
              onClick={() => setShowAnyway(true)}>{tr("It is a wine: show the closest wines anyway")}</button>}
          </div>
        )}

        {certain && !stay && (
          <div className="sure-card stack gap-10" role="status">
            <span className="caps" style={{ color: "var(--green)" }}>{tr("Recognized")}</span>
            <span className="display" style={{ fontSize: 24, lineHeight: 1.15 }} dir="auto">{certain.winery} <i style={{ fontWeight: 500 }}>{certain.name}</i></span>
            <span className="small muted">{[[regionName(certain.region), countryName(certain.country)].filter(Boolean).join(", "), certain.type && tr(certain.type)].filter(Boolean).join(" · ")}</span>
            <ShelfLine wineKey={certain.key} compact />
            <span className="row gap-6 small" style={{ color: "var(--green)", fontWeight: 600 }}>✓ {tr("A sure match. Opening it…")}</span>
            <div className="sure-bar" aria-hidden="true"><div style={{ animationDuration: `${CERTAIN.waitMs}ms` }} /></div>
            <button className="btn sure-open" onClick={() => void confirmRef.current()}>{tr("Open now")}</button>
            <button className="btn link" style={{ height: 40 }} onClick={() => setStay(true)}>{tr("Not this one: show other matches")}</button>
          </div>
        )}
        {hits && !blocked && (!certain || stay) && (
          <>
            {notWine?.doubt && !showAnyway && !colours && <div className="notice small">{tr("This may not be a wine label. If it is, check the guesses below.")}</div>}
            {readProducer && (
              <div className="card stack gap-8">
                <span>{tr("We read “{producer}” on the label.", { producer: readProducer })}</span>
                <span className="small muted">{tr("Its wines that we know come first below. If yours isn't one of them, add it.")}</span>
                <Link to={privateLink()} className="btn primary" style={{ alignSelf: "flex-start", height: 40 }} onClick={() => {
                  if (!photoId) return;
                  outcome.current = "done";
                  void logOutcome(photoId, { outcome: "private" });
                }}><PlusIcon /> {tr("Add this wine")}</Link>
              </div>
            )}
            {(unsure || aiName) && !readProducer && (
              // Nothing fits well: no odd guesses up front. Ask for help adding it instead.
              <div className="help-card stack gap-10" role="status">
                {aiName ? <>
                  <span className="display" style={{ fontSize: 22, lineHeight: 1.2 }} dir="auto">{aiName}{aiRead?.vintage ? ` ${aiRead.vintage}` : ""}</span>
                  <span style={{ fontSize: 15, lineHeight: 1.45 }}>{tr("This wine isn't in our list yet. Add it in one tap: the details are filled in, and we'll recognise it the next time.")}</span>
                </> : <>
                  <span className="display" style={{ fontSize: 22, lineHeight: 1.2 }}>{tr("We don't know this wine yet")}</span>
                  <span style={{ fontSize: 15, lineHeight: 1.45 }}>{tr("Help us add it: a few taps, and we'll recognise it the next time you scan it. Your tastings of it stay yours.")}</span>
                </>}
                <Link to={privateLink()} className="btn primary" onClick={() => {
                  if (!photoId) return;
                  outcome.current = "done";
                  void logOutcome(photoId, { outcome: "private" });
                }}><PlusIcon /> {tr("Add this wine")}</Link>
                <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                  <Link to="/capture" className="btn" style={{ minHeight: 40, height: "auto", padding: "8px 12px", flex: 1 }}><CameraIcon s={16} /> {tr("Take another photo")}</Link>
                  <Link to="/wines?search=1" onClick={leaveToSearch} className="btn" style={{ minHeight: 40, height: "auto", padding: "8px 12px", flex: 1 }}>{tr("Type the name")}</Link>
                </div>
                <span className="tiny muted">{tr("Tip: a closer photo of the front label, in good light, is read best.")}</span>
              </div>
            )}
            {(unsure || aiName) && !readProducer && shown.length > 0 && !showGuesses && (
              <button className="btn link small" style={{ alignSelf: "flex-start", height: 40, padding: 0 }} onClick={() => setShowGuesses(true)}>
                {tr("Show our best guesses anyway ({n})", { n: shown.length })}</button>
            )}
            {colours && (
              <div className="help-card stack gap-10" role="group" aria-label={tr("Red or white?")}>
                <span className="display" style={{ fontSize: 22, lineHeight: 1.2 }}>{colours.length > 2 ? tr("Which colour is it?") : tr("Red or white?")}</span>
                <span style={{ fontSize: 15, lineHeight: 1.45 }}>{tr("We found the wine, but its label doesn't say the colour. One tap and we have it.")}</span>
                <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                  {colours.map((c) => (
                    <button key={c.key} className="btn" style={{ flex: 1, minWidth: 96, gap: 8 }} onClick={() => { setPick(c); void confirm(c); }}>
                      <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 999, background: colourDot(c.type ?? ""), border: "1px solid var(--border-strong)" }} />{tr(c.type ?? "")}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {oneWinery && !colours && <div className="notice small">{tr("We read “{winery}”, but not which of its wines. Check the wine's name or grape on the label (often under the winery's name), or photograph the whole front label.", { winery: oneWinery })}</div>}
            {(unsure || aiName) && shown.length > 0 && (readProducer || showGuesses) && <span className="caps">{tr("Guesses")}</span>}
            {strong.length > 0 && <span className="caps">{strong.length === 1 ? tr("Match") : tr("Matches")}</span>}
            {strong.length === 0 && !reading?.onDevice && !unsure && !aiName && <div className="notice moment-row"><Moment kind="puzzled" size={40} /><span>{tr("No sure match in the wine list. It may be missing from it, or the photo was hard to read.")}</span></div>}
            {food && bottles > 0 && (mealBottle
              ? <div className="notice small" role="status">{tr("For {food}, the best in this photo:", { food: mealWords })} <b dir="auto">{mealBottle.winery} {mealBottle.name}</b></div>
              : <div className="notice small" role="status">{tr("Nothing in this photo is a great match for {food}. Ask the shop for a wine to go with it.", { food: mealWords })}</div>)}
            {!sure && shown.length > 1 && hints.some(Boolean) && <span className="small muted">{tr("Not sure which? Under each wine: what to look for on the bottle.")}</span>}
            {((!unsure && !aiName) || readProducer || showGuesses) && <div className="list">
              {shown.map((h, i) => (
                <button key={h.key} className="list-row" onClick={() => setPick(h)} aria-pressed={pick?.key === h.key}
                  style={pick?.key === h.key ? { background: "var(--gold-bg)" } : undefined}>
                  <div className="bar" style={{ background: colourDot(h.type) }} />
                  <div className="grow stack gap-4">
                    <span style={{ fontWeight: recommended?.key === h.key || sure?.key === h.key ? 800 : 500 }}>{h.winery} {h.name}</span>
                    <span className="tiny muted">{[[regionName(h.region), countryName(h.country)].filter(Boolean).join(", "), h.type && tr(h.type), grapeNames(h.grapes, 3)].filter(Boolean).join(" · ")}</span>
                    {hints[i] && <span className="tiny gold">{hintText(hints[i]!)}</span>}
                    {food && (() => {
                      const p = pairOf(h);
                      if (!p) return null;
                      return p.level === "great" ? <span className="tiny" style={{ color: "var(--green)", fontWeight: 600 }}>{tr("Great with {food}", { food: mealWords })}</span>
                        : p.level === "good" ? <span className="tiny" style={{ color: "var(--green)" }}>{tr("Goes well with {food}", { food: mealWords })}</span>
                        : <span className="tiny muted">{tr("Not the best with {food}", { food: mealWords })}</span>;
                    })()}
                    <ShelfLine wineKey={h.key} compact />
                  </div>
                  {sure?.key === h.key ? <span className="badge sure row gap-4"><CheckIcon s={12} />{tr("Recognized")}</span>
                    : recommended?.key === h.key ? <span className="badge recommended">{tr("Recommended")}</span> : <StatusBadge s={statuses.get(h.key)} />}
                </button>
              ))}
              <Link to={privateLink()} className="list-row" onClick={() => {
                if (!photoId) return;
                outcome.current = "done";
                void logOutcome(photoId, { outcome: "private" });
              }}>
                <span className="gold row"><PlusIcon /></span>
                <span className="small gold" style={{ fontWeight: 500 }}>{tr("None of these: add it as a private wine")}</span>
              </Link>
              <Link to="/wines?search=1" className="list-row" onClick={leaveToSearch}>
                <span className="gold row"><SearchIcon /></span>
                <span className="small gold" style={{ fontWeight: 500 }}>{tr("Not listed? Search for it, and the app learns this label")}</span>
              </Link>
            </div>}
          </>
        )}

        {pick && (!certain || stay) && (
          <div className="card stack gap-12">
            <VintagePicker value={vintage} onChange={setVintage} years={[...(reading?.vintage ? [reading.vintage] : []), ...pick.vintages]}
              label={reading?.vintage ? tr("Vintage: {year} read on the label, please check", { year: reading.vintage }) : tr("Vintage (optional)")} />
            <button className="btn" onClick={() => backRef.current?.click()} disabled={backBusy}>
              {backBusy ? <div className="spinner" /> : <CameraIcon s={18} />}{" "}{tr("Photo the back or neck label")}</button>
            <input ref={backRef} type="file" accept="image/*" capture="environment" hidden
              onChange={(e) => backLabel(e.target.files?.[0])} />
          </div>
        )}

        {pick && (!certain || stay) && (
          <button className="btn primary" onClick={() => void confirm()}>
            {tr("Yes, this one")}
          </button>
        )}
      </div>
    </div>
  );
}
