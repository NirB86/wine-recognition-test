// Home: one glass of wine. The glass fits the wine (a wide bowl for a red, a flute for bubbles…).
// Swirl it to see the smells to look for; pour it to rate (how full = how much you liked it).
// Your bottles stand on a shelf below: tap one to pour it. The dashed bottle scans a new one.
// Someone new to wine gets a practice glass and three short steps that teach the gestures,
// each with the reason behind it in plain words. Your full list lives under "My wines".
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { WineGlass } from "../components/WineGlass";
import { SavedBanner } from "../components/SavedBanner";
import { UnsavedScan } from "../components/UnsavedScan";
import { CameraIcon, GearIcon, SearchIcon } from "../components/Icons";
import { LogoMark, Wordmark } from "../components/Logo";
import { GLASSES, POUR, glassFor, liquidColour, stepOfRating, type GlassKind } from "../lib/glass";
import { aromasFor, styleOf } from "../lib/tasting";
import { nextToOpen } from "../lib/nextToOpen";
import { vintageLabel } from "../lib/types";
import { plural, tk, tr } from "../lib/i18n";
import { useCollection, type CollItem } from "./Collection";

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage not allowed here */ } },
};

interface Pour {
  key: string | null; // null: the practice glass
  name: string;
  sub: string;
  short: string;
  type: string;
  grapes: string[];
  rating: number | null;
  aromas: string[];
  ownAromas: boolean;
  year: number | null;
}

const PRACTICE: Pour = {
  key: null, name: tk("A practice glass"), sub: tk("Try the glass here. Nothing is saved."), short: tk("Practice"),
  type: "Red", grapes: ["Merlot"], rating: null, aromas: [], ownAromas: false, year: null,
};

function pourOf(i: CollItem): Pour {
  const noted = i.tastings.flatMap((t) => t.aromas);
  const own = [...new Set(noted)];
  const { typical, all } = aromasFor(styleOf(i.w.type, i.w.grapes), i.w.grapes);
  const facts = [i.w.winery, i.lastYear !== null ? vintageLabel(i.lastYear) : "", i.bottles ? plural(i.bottles, "1 bottle", "{n} bottles") : ""];
  return {
    key: i.w.key, name: i.w.name || i.w.winery, sub: facts.filter(Boolean).join(" · "), short: (i.w.name || i.w.winery).split(/\s+/).slice(0, 2).join(" "),
    type: i.w.type, grapes: i.w.grapes ?? [], rating: i.rating, year: i.lastYear,
    aromas: (own.length >= 2 ? own : typical.length ? typical : all).slice(0, 4), ownAromas: own.length >= 2,
  };
}

/** Up to four bottles for the shelf: the one to open next, the rest in stock, wines you want, then your latest. */
function shelfOf(items: CollItem[]): CollItem[] {
  const next = nextToOpen(items.map((i) => ({ ...i, key: i.w.key })))?.item;
  const rest = items.slice().sort((a, b) => b.last.localeCompare(a.last));
  const order = [...(next ? [next] : []), ...rest.filter((i) => i.bottles > 0), ...rest.filter((i) => i.want), ...rest];
  return [...new Map(order.map((i) => [i.w.key, i])).values()].slice(0, 4);
}

// The three steps for someone new. Each says what to do and why.
type Step = "swirl" | "pour" | "own";
const STEPS: Step[] = ["swirl", "pour", "own"];

export function GlassHome() {
  const nav = useNavigate();
  const items = useCollection();
  const shelf = useMemo(() => shelfOf(items ?? []), [items]);
  const [picked, setPicked] = useState<string | null>(() => store.get("glassWine"));
  const item = shelf.find((i) => i.w.key === picked) ?? shelf[0];
  const wine = item ? pourOf(item) : PRACTICE;
  const practice = wine.key === null;
  const kind: GlassKind = glassFor(wine.type, wine.grapes);
  const glass = GLASSES[kind];
  const practiceAromas = useMemo(() => aromasFor("red", ["Merlot"]).typical.slice(0, 4), []);
  const aromas = practice ? practiceAromas : wine.aromas;

  const [mode, setMode] = useState<"swirl" | "pour">("swirl");
  const [sniffs, setSniffs] = useState(0);
  const [step, setStep] = useState<number | null>(stepOfRating(wine.rating));
  const [poured, setPoured] = useState(false);
  const [done, setDone] = useState<Step[]>(() => (store.get("glassGuide") ?? "").split(",").filter(Boolean) as Step[]);
  const [guideOff, setGuideOff] = useState(() => store.get("glassGuideOff") === "1");
  // Back on the glass: "My wines" opens fresh next time, not on an old search.
  useEffect(() => { try { sessionStorage.removeItem("home-q"); } catch { /* storage not allowed here */ } }, []);

  // A new wine in the glass: start over.
  useEffect(() => {
    setSniffs(0);
    setPoured(false);
    setStep(stepOfRating(wine.rating));
    setMode("swirl");
  }, [wine.key, wine.rating]);

  const finish = (s: Step) => {
    if (done.includes(s)) return;
    const next = [...done, s];
    setDone(next);
    store.set("glassGuide", next.join(","));
  };
  // Having your own wine on the shelf ends the last step.
  useEffect(() => { if (shelf.length) finish("own"); }, [shelf.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const guideStep = guideOff ? undefined : STEPS.find((s) => !done.includes(s));
  const pick = (k: string) => { setPicked(k); store.set("glassWine", k); };

  const fill = mode === "pour" ? (step === null ? 0.5 : POUR[step].fill) : 0.38;
  const shown = Math.min(aromas.length, sniffs);
  const hint = mode === "pour"
    ? step === null ? tr("Drag up or down on the glass") : tr(POUR[step].label)
    : shown === 0 ? tr("Swirl the wine: draw circles on the glass")
      : shown < aromas.length ? tr("Keep swirling…") : tr("Now taste it, then pour to rate.");

  const save = () => {
    if (step === null || practice || !wine.key) return;
    const v = wine.year !== null ? `&v=${wine.year}` : "";
    nav(`/wine/${encodeURIComponent(wine.key)}/taste?r=${POUR[step].rating}${v}`);
  };

  return (
    <div className="screen with-nav glass-home">
      <h1 className="sr-only">{tr("Practice glass")}</h1>
      <header className="glass-top">
        <span className="row gap-8" style={{ alignItems: "center" }}><LogoMark size={34} /><Wordmark size={28} /></span>
        <div className="row" style={{ alignItems: "center" }}>
          {/* Scanning is the main thing: always in sight, not only on the shelf under the glass. */}
          <Link to="/capture" className="btn primary glass-scan" aria-label={tr("Scan a bottle")}><CameraIcon s={18} />{tr("Scan")}</Link>
          <Link to="/wines?search=1" aria-label={tr("Search: have I tasted it?")} className="icon-btn"><SearchIcon /></Link>
          <Link to="/settings" aria-label={tr("Settings")} className="icon-btn"><GearIcon /></Link>
        </div>
      </header>
      <SavedBanner />
      <UnsavedScan />

      <div className="glass-body">
        <div className="stack gap-2">
          <span className="glass-kicker">{practice ? tr("New to wine? Start here") : tr("In your glass")}</span>
          <h2 className="glass-name" dir="auto">{tr(wine.name)}</h2>
          <span className="glass-sub" dir="auto">{practice ? tr(wine.sub) : wine.sub}</span>
        </div>
        {/* What the glass is for, in plain words: not everyone guesses it. */}
        <p className="glass-what">{practice
          ? tr("This glass is how you rate a wine in Cépage: swirl it to smell, then pour to say how much you liked it.")
          : tr("Drinking this wine now? Swirl the glass to smell it, then pour to say how much you liked it. It's saved with your wines.")}</p>

        <div className="glass-modes" role="group" aria-label={tr("What your finger does")}>
          {([["swirl", tk("Swirl to smell")], ["pour", tk("Pour to rate")]] as const).map(([m, label]) => (
            <button key={m} aria-pressed={mode === m} className={mode === m ? "on" : ""}
              onClick={() => { setMode(m); setPoured(false); }}>{tr(label)}</button>
          ))}
        </div>

        <div className="glass-kind" aria-live="polite">
          <b>{tr(glass.name)}</b><span>{tr(glass.why)}</span>
          {!practice && <span className="glass-small">{tr("The glass changes with the bottle you pick below.")}</span>}
        </div>
        <div className="glass-stage">
          <WineGlass kind={kind} colour={liquidColour(wine.type, wine.grapes)} fill={fill} mode={mode}
            label={mode === "pour" ? tr("Pour to rate: drag up or down. The fuller the glass, the more you liked it.") : tr("Swirl the wine: draw circles on the glass")}
            onSniff={() => { setSniffs((n) => n + 1); if (sniffs + 1 >= 2) finish("swirl"); }}
            onPour={(s) => { setStep(s); setPoured(false); }}
            onPourEnd={() => { setPoured(true); finish("pour"); }} />
        </div>

        <div className="glass-say" aria-live="polite">
          <span className="glass-hint">{hint}</span>
          {mode === "swirl" && shown > 0 && (
            <>
              <span className="glass-small">{wine.ownAromas ? tr("What you smelled last time:") : tr("Smells often found in this wine. Can you find them?")}</span>
              <div className="aroma-row">
                {aromas.slice(0, shown).map((a) => <span key={a} className="aroma-pop">{tr(a)}</span>)}
              </div>
            </>
          )}
          {mode === "pour" && poured && step !== null && (practice
            ? <span className="glass-small">{tr("That's how you rate a wine. Now try it with a bottle of your own.")}</span>
            : <button className="btn primary" onClick={save}>{tr("Save: {answer}", { answer: tr(POUR[step].label) })}</button>)}
        </div>

        {guideStep && <Guide step={guideStep} practice={practice} n={STEPS.indexOf(guideStep) + 1} glass={`${tr(glass.name)}. ${tr(glass.why)}`}
          onScan={() => nav("/capture")} onSkip={() => { setGuideOff(true); store.set("glassGuideOff", "1"); }} />}
        {!guideStep && (
          <button className="btn link glass-help" onClick={() => { setDone([]); store.set("glassGuide", shelf.length ? "own" : ""); setGuideOff(false); store.set("glassGuideOff", ""); }}>
            {tr("How does the glass work?")}
          </button>
        )}

        <div className="shelf">
          <span className="glass-small shelf-cap">{shelf.length ? tr("Your wines: tap a bottle to pour it into the glass") : tr("Scan a bottle to pour your own wine")}</span>
          {shelf.length > 1 && <span className="shelf-now" dir="auto">{tr("In the glass now: {wine}", { wine: `${item.w.winery} ${item.w.name}`.trim() })}</span>}
          <div className="shelf-row">
            {shelf.length ? shelf.map((i) => {
              const p = pourOf(i), on = i === item;
              return (
                <button key={i.w.key} className={`bottle ${on ? "on" : ""}`} aria-pressed={on} aria-label={tr("Pour {wine}", { wine: `${i.w.winery} ${i.w.name}` })}
                  onClick={() => pick(i.w.key)}>
                  <Bottle kind={glassFor(i.w.type, i.w.grapes)} colour={liquidColour(i.w.type, i.w.grapes)} />
                  <span className="bottle-name" dir="auto">{p.short}</span>
                  {on && <span className="bottle-mark" aria-hidden="true" />}
                </button>
              );
            }) : (
              <button className="bottle on" aria-pressed="true" aria-label={tr("A practice glass")}>
                <Bottle kind="red" colour={liquidColour("Red")} />
                <span className="bottle-name">{tr("Practice")}</span>
              </button>
            )}
            <button className={`bottle scan ${guideStep === "own" ? "nudge" : ""}`} onClick={() => nav("/capture")} aria-label={tr("Scan a bottle")}>
              <svg width="30" height="74" viewBox="0 0 30 74" aria-hidden="true">
                <path d="M11 2h8v16c0 4 8 6 8 14v38a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V32c0-8 8-10 8-14z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 3" />
                <path d="M15 40v16M7 48h16" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span className="bottle-name">{tr("Scan")}</span>
            </button>
          </div>
          <div className="shelf-board" aria-hidden="true" />
          <div className="row shelf-links" style={{ gap: 20 }}>
            <Link to="/wines?search=1" className="small">{tr("Type a name")}</Link>
            <Link to="/wheel" className="small">{tr("What do you feel like?")}</Link>
            {shelf.length > 0 && <Link to="/wines" className="small">{tr("All my wines")}</Link>}
          </div>
        </div>
      </div>
    </div>
  );
}

const GUIDE: Record<Step, { title: string; body: string; bodyOwn?: string }> = {
  swirl: { title: tk("Swirl"), body: tk("Draw circles on the glass with your finger. Swirling lets air into the wine, so it smells stronger. Smell first, then sip.") },
  pour: { title: tk("Pour to rate"), body: tk("Tap “Pour to rate”, then drag up or down. The fuller the glass, the more you liked it. No wine knowledge needed.") },
  own: { title: tk("Your own bottle"), body: tk("Tap the dashed bottle and point the camera at a wine label. Cépage finds the wine and puts it on your shelf.") },
};

function Guide({ step, n, practice, glass, onSkip, onScan }: { step: Step; n: number; practice: boolean; glass: string; onSkip: () => void; onScan: () => void }) {
  const g = GUIDE[step];
  return (
    <div className="glass-guide" role="note">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <span className="glass-kicker">{tr("Step {n} of {total}", { n, total: STEPS.length })} · {tr(g.title)}</span>
        <button className="btn link" style={{ height: 32, padding: 0 }} onClick={onSkip}>{tr("Hide tips")}</button>
      </div>
      <p className="glass-small" style={{ color: "var(--text)" }}>{tr(g.body)}</p>
      {step === "swirl" && <p className="glass-small">{glass}</p>}
      {practice && step === "pour" && <p className="glass-small">{tr("This is a practice glass, so you can learn without a bottle.")}</p>}
      {step === "own" && <button className="btn primary guide-scan" onClick={onScan}>{tr("Scan a label")}</button>}
    </div>
  );
}

/** A bottle for the shelf, shaped by its kind of wine. */
export function Bottle({ kind, colour }: { kind: GlassKind; colour: string }) {
  const d = {
    red: "M11 2h8v16c0 4 8 6 8 14v38a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V32c0-8 8-10 8-14z",
    white: "M11 2h8v12c0 9 9 13 9 22v34a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V36c0-9 9-13 9-22z",
    rose: "M11 2h8v12c0 9 9 13 9 22v34a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V36c0-9 9-13 9-22z",
    sparkling: "M10 2h10v10c0 10 9 14 9 24v34a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V36c0-10 9-14 9-24z",
    dessert: "M12 2h6v18c0 3 4 5 4 11v39a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V31c0-6 4-8 4-11z",
  }[kind];
  const glassTint = kind === "white" || kind === "rose" ? colour : "#2b3a26";
  return (
    <svg width="30" height="74" viewBox="0 0 30 74" aria-hidden="true">
      <path d={d} fill={glassTint} opacity={kind === "white" || kind === "rose" ? 0.75 : 1} />
      <rect x={kind === "dessert" ? 9 : 5} y="44" width={kind === "dessert" ? 12 : 20} height="15" fill="#f4eee3" opacity="0.9" />
      <rect x={kind === "dessert" ? 9 : 5} y="44" width={kind === "dessert" ? 12 : 20} height="3" fill={colour} />
    </svg>
  );
}
