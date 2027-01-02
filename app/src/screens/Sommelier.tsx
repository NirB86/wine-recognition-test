// Home (Corkino, 29 Dec 2026): the sommelier is the app's first screen. "Ask the sommelier": the occasion, the food and (only if we don't know it yet) your taste, one tap
// each; then three wines to buy, each with why and how to serve it. Rules in lib/sommelier.ts.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { colourDot } from "../components/bits";
import { CorkLoader } from "../components/CorkLoader";
import { Cork, Wordmark } from "../components/Logo";
import { TopActions } from "../components/TopActions";
import { SavedBanner } from "../components/SavedBanner";
import { UnsavedScan } from "../components/UnsavedScan";
import { CameraIcon, ChevronIcon, SearchIcon } from "../components/Icons";
import { TypeAhead } from "../components/TypeAhead";
import { HomeExtras } from "./Start";
import { TonightButton } from "../components/Tonight";
import { Moment, MomentToast, type MomentKind } from "../components/Moments";
import { useRated, useRealRated } from "../components/Fit";
import { useDataset } from "../lib/hooks";
import { search, type WineEntry } from "../lib/searchClient";
import { serving } from "../lib/serving";
import { allCountries, countryName, grapeName, grapeNames, ltr, money, plural, regionName, tk, tr } from "../lib/i18n";
import { readQuiz } from "../lib/quiz";
import { priceyBecause } from "../lib/pricey";
import { norm } from "../lib/normalize";
import { useLiveQuery } from "dexie-react-hooks";
import { db, ensureVintage, ensureWine } from "../lib/db";
import { useCollection } from "./Collection";
import { HowWasIt } from "../components/HowWasIt";
import { areaById, areaOf, areasIn, globalHome, homesOf, type Area } from "../lib/areas";
import { locate, LocateError } from "../lib/locate";
import { clearNo, gotIt, keepLast, lastAnswers, noList, notTravelling, sayNo, travelAsk, undoNo } from "../lib/sommMemory";
import { FOODS, askFor, KINDS, OCCASIONS, TASTES, cellarScore, classicWhy, dishOf, fromHome, triedKinds, recommend, seasonOf, splitMeal, youWhy, type Answers, type Kind, type Occasion, type Taste } from "../lib/sommelier";
import { DISHES, type DishKind } from "../lib/pairing";

/** The country the phone's time zone points to, when it's one we know (a guess offered as one tap). */
const ZONES: Record<string, string> = {
  Jerusalem: "Israel", Tel_Aviv: "Israel", London: "United Kingdom", Dublin: "Ireland", Paris: "France", Madrid: "Spain",
  Lisbon: "Portugal", Rome: "Italy", Berlin: "Germany", Vienna: "Austria", Zurich: "Switzerland", Amsterdam: "Netherlands",
  Brussels: "Belgium", Athens: "Greece", Stockholm: "Sweden", Oslo: "Norway", Copenhagen: "Denmark", Warsaw: "Poland",
  Prague: "Czech Republic", Budapest: "Hungary", Bucharest: "Romania", Sofia: "Bulgaria", Tbilisi: "Georgia",
  New_York: "United States", Chicago: "United States", Denver: "United States", Los_Angeles: "United States", Phoenix: "United States",
  Toronto: "Canada", Vancouver: "Canada", Mexico_City: "Mexico", Sao_Paulo: "Brazil", Buenos_Aires: "Argentina", Santiago: "Chile",
  Montevideo: "Uruguay", Johannesburg: "South Africa", Sydney: "Australia", Melbourne: "Australia", Adelaide: "Australia",
  Perth: "Australia", Brisbane: "Australia", Auckland: "New Zealand", Tokyo: "Japan", Shanghai: "China", Hong_Kong: "China",
};
function zoneCountry(): string | null {
  try { return ZONES[(Intl.DateTimeFormat().resolvedOptions().timeZone || "").split("/").pop() ?? ""] ?? null; } catch { return null; }
}
const COUNTRY_KEY = "cepage-somm-country", AREA_KEY = "cepage-somm-area";
// Countries that make little wine but where people buy it (the wine list's own countries come from it)
const ELSEWHERE = ["United Kingdom", "Ireland", "Netherlands", "Belgium", "Luxembourg", "Denmark", "Sweden", "Norway", "Finland", "Iceland",
  "Poland", "Estonia", "Latvia", "Lithuania", "Singapore", "Japan", "China", "Hong Kong", "South Korea", "Taiwan", "India", "Thailand",
  "Philippines", "Vietnam", "United Arab Emirates", "Cyprus", "Malta", "Colombia", "Peru", "Costa Rica", "Panama", "Nigeria", "Kenya", "Egypt"];
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* not allowed */ } },
};

// tier: 0 your area, 1 next door, 2 elsewhere in your country, 3 abroad
type Card = { role: "you" | "insists" | "classic" | "star"; kind: string; wine: WineEntry; why: string[]; local: boolean; tier: number; alts: WineEntry[];
  /** the local star: the place and the kinds it's known for */
  star?: { place: string; kinds: string[] } };
const ROLE = { you: tk("Made for you"), insists: tk("The sommelier insists"), classic: tk("The classic"), star: tk("The local star") } as const;

/**
 * The top of Home by the phone's clock: a greeting, the question and a line under it, plus one
 * cheeky extra answer to "What's the occasion?" at hours when wine is not the usual idea.
 */
type TimeOfDay = { hello: string; q: string; sub: string; extra?: { label: string; v: Occasion } };
/** A mixed meal: up to three dishes (fish, cheese and a salad), enough for any real table. */
const MIX_MAX = 3;

export function momentNow(h = new Date().getHours()): TimeOfDay {
  if (h >= 5 && h < 10) return { hello: tk("Good morning. Already thirsty?"), q: tk("Wine for breakfast?"),
    sub: tk("No judgement here. A few taps and I'll pick 3 wines, for later. Probably."), extra: { label: tk("Mimosa brunch, obviously"), v: "celebrate" } };
  if (h >= 10 && h < 12) return { hello: tk("Good morning. Thirsty?"), q: tk("A little early, no?"),
    sub: tk("It's 5 o'clock somewhere. Let's plan tonight's bottle."), extra: { label: tk("Just planning ahead, I promise"), v: "dinner" } };
  if (h >= 12 && h < 15) return { hello: tk("Good afternoon. Thirsty?"), q: tk("A glass with lunch?"),
    sub: tk("Very European of you. A few quick taps and I'll pick 3 wines."), extra: { label: tk("A long lunch, very French"), v: "dinner" } };
  if (h >= 15 && h < 18) return { hello: tk("Good afternoon. Thirsty?"), q: tk("Which wine for later?"),
    sub: tk("Almost wine o'clock. A few quick taps and I'll pick 3 wines.") };
  if (h >= 18 && h < 23) return { hello: tk("Good evening. Thirsty?"), q: tk("Which wine tonight?"),
    sub: tk("A few quick taps and I'll pick 3 wines for you.") };
  return { hello: tk("Still up? Thirsty?"), q: tk("One more glass?"),
    sub: tk("Something gentle before bed. I'll pick 3."), extra: { label: tk("A nightcap"), v: "relax" } };
}

export function Sommelier() {
  const { ready } = useDataset();
  const rated = useRated();
  const real = useRealRated();
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const now = momentNow();
  const [food, setFood] = useState<string | null>(null);
  const [mixing, setMixing] = useState(false); // "Mixed meal": tap every dish on the table, then go on
  const [mix, setMix] = useState<string[]>([]);
  const [taste, setTaste] = useState<Taste | null>(null);
  const [dish, setDish] = useState(""); // a dish typed in words
  // where you are: the first question, asked once and remembered ("*": not listed, wines from anywhere)
  const [where, setWhere] = useState<string | null>(() => store.get(COUNTRY_KEY));
  const country = where && where !== "*" ? where : "";
  const [typed, setTyped] = useState("");
  // where in the country (for countries with wine areas): null not asked yet, "" anywhere in it
  const [area, setAreaState] = useState<string | null>(() => {
    const [c, id] = (store.get(AREA_KEY) ?? "").split("|");
    return c && c === store.get(COUNTRY_KEY) ? id : null;
  });
  const setArea = (id: string | null) => { setAreaState(id); if (id !== null) store.set(AREA_KEY, `${country}|${id}`); };
  const areas = areasIn(country);
  const myArea = area ? areaById(area) : undefined;
  const [countries, setCountries] = useState<string[]>([]);
  // "Use my location": idle, looking, or why it didn't work
  const [gps, setGps] = useState<"idle" | "busy" | "denied" | "failed">("idle");
  const guess = useMemo(() => { const g = zoneCountry(); return g && countries.includes(g) ? g : null; }, [countries]);
  // Abroad? The time zone names another country than the one saved: ask once (lib/sommMemory.ts).
  const [travel, setTravel] = useState<string | null>(null);
  useEffect(() => { const z = zoneCountry(); setTravel(z && countries.includes(z) ? travelAsk(where, z) : null); }, [countries]); // eslint-disable-line react-hooks/exhaustive-deps
  const [wineCountries, setWineCountries] = useState<Set<string> | null>(null);
  const [cards, setCards] = useState<Card[] | null>(null);
  // "Something else?": a colour, a country the wine is from, a grape. Set, the sommelier picks only those.
  const [askType, setAskType] = useState<string | null>(null);
  const [askFrom, setAskFrom] = useState("");
  const [askGrape, setAskGrape] = useState("");
  const [openAsk, setOpenAsk] = useState(false);
  const [grapes, setGrapes] = useState<string[]>([]);
  const [turn, setTurn] = useState<Record<string, number>>({});
  // "not for me": kept on the phone (counts per kind), and hidden from this answer at once
  const [noes, setNoes] = useState<Record<string, number>>(() => noList());
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [last] = useState(() => lastAnswers()); // your last answers, offered back as one tap
  // what you paid for wines you've bought (the highest, per wine), and the wines you want to try
  const mine = useLiveQuery(async () => {
    const paid = new Map<string, number>(), want = new Set<string>();
    for (const v of await db.vintages.toArray()) {
      if (v.price) paid.set(v.wineKey, Math.max(paid.get(v.wineKey) ?? 0, v.price));
      if (v.want) want.add(v.wineKey);
    }
    return { paid, want };
  }, []);
  const paid = mine?.paid;
  const items = useCollection();
  const season = seasonOf(country);
  const scrolled = useRef(false); // the answer scrolls into view once
  // your taste is known from 3 rated wines or the taste quiz; else ask
  const knowsTaste = (real?.length ?? 0) >= 3 || !!readQuiz();
  const placed = where !== null && (!areas.length || area !== null);
  const done = placed && !!wineCountries && !!occasion && !!food && (knowsTaste || !!taste);

  // the cork pops for a moment at least, so the answer doesn't flash in
  const [popping, setPopping] = useState(false);
  useEffect(() => {
    if (!done) return;
    setPopping(true);
    const t = setTimeout(() => setPopping(false), 1400);
    return () => clearTimeout(t);
  }, [done, occasion, food, taste]);
  const [moment, setMoment] = useState<{ kind: MomentKind; text: string } | null>(null);
  const [shops, setShops] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!ready) return;
    search.facets().then((f) => { setCountries(f.countries); setWineCountries(new Set(f.wineCountries)); setGrapes(f.grapes); });
    search.shopWineries().then((w) => setShops(new Set(w)));
  }, [ready]);

  // what was typed counts once it names a country or grape of the list
  const from = countries.find((c) => norm(c) === norm(askFrom) || norm(countryName(c)) === norm(askFrom)) ?? "";
  const grape = grapes.find((g) => norm(g) === norm(askGrape)) ?? "";
  const asked = !!(askType || from || grape);
  // a mixed meal whose dishes pull apart (steak and fish): worked out from the answers, not kept as state,
  // so it can't restart the search for the cards
  const split: { dish: DishKind; kind: Kind }[] | null = useMemo(
    () => (done && occasion && food && rated ? splitMeal({ occasion, food, taste: taste && taste !== "any" ? taste : undefined, season }, rated, noes) : null),
    [done, occasion, food, taste, season, rated, noes]);
  useEffect(() => {
    if (!done || !ready || !rated) return setCards(null);
    let alive = true;
    const a: Answers = { occasion: occasion!, food: food!, taste: taste && taste !== "any" ? taste : undefined, season };
    const r = recommend(a, rated, noes);
    keepLast({ occasion: a.occasion, food: a.food, taste: a.taste });
    const skip = new Set((real ?? []).map((x) => x.key));
    // a place that makes little wine: every pick from its kind's classic home in the world
    const local = country && wineCountries?.has(country) ? country : "";
    if (asked) {
      // asked for something: three wines of it, the best known first, three different producers
      (async () => {
        const res = await search.criteria({ type: askType ?? undefined, grape: grape || undefined, country: from || undefined, n: 60 });
        const seen = new Set<string>();
        const ok = res.results.filter((w) => !skip.has(w.key) && w.name && w.winery && (!grape || norm(w.grapes?.[0] ?? "") === norm(grape)));
        const firsts = ok.filter((w) => !seen.has(w.winery) && seen.add(w.winery)).slice(0, 3);
        const kind = grape ? KINDS.find((k) => norm(k.grape ?? "") === norm(grape) && (!askType || k.type === askType)) : undefined;
        const roles: Card["role"][] = ["you", "insists", "classic"];
        const out: Card[] = firsts.map((w, i) => ({ role: roles[i], kind: kind?.id ?? `asked-${i}`, wine: w, why: kind ? classicWhy(kind, a) : [],
          local: !!from && from === country, tier: 3, alts: ok.filter((x) => x.key !== w.key && !firsts.includes(x)).slice(i * 5, i * 5 + 5) }));
        if (alive) setCards(out);
      })();
      return () => { alive = false; };
    }
    (async () => {
      const used = new Set<string>(), usedKinds = new Set<string>(), usedWineries = new Set<string>();
      // Where to look, nearest first. Each kind of wine has home areas in a country (lib/areas HOMES):
      // 0 its home is your area, 1 its home is next door, 2 its home is elsewhere in your country,
      // 3 anywhere in your country, 4 abroad (no Santorini wine in Paris, no Rhône Pinot in Lyon).
      const where = (kind: (typeof r.you)[number], level: number): { country?: string; areas?: string[] } | null => {
        const homes = local ? homesOf(local, kind.id) : [];
        const mineId = myArea?.id, near = myArea?.near ?? [];
        if (level === 0) return mineId && homes.includes(mineId) ? { country: local, areas: [mineId] } : null;
        if (level === 1) { const a = homes.filter((h) => near.includes(h)); return a.length ? { country: local, areas: a } : null; }
        if (level === 2) { const a = homes.filter((h) => h !== mineId && !near.includes(h)); return a.length ? { country: local, areas: a } : null; }
        if (level === 3) return local ? { country: local } : null;
        // 4: abroad, from the kind's classic home (Pinot Noir from Burgundy, Malbec from Argentina); 5: anywhere
        if (level === 4) { const g = globalHome(kind.id); return g && g.country !== local ? { country: g.country, areas: g.area ? [g.area] : undefined } : null; }
        return {};
      };
      // a wine of this kind from one level, the best known first
      const find = async (kind: (typeof r.you)[number], level: number) => {
        const q = where(kind, level);
        if (!q) return null;
        const c = q.country ?? "";
        {
          const res = await search.criteria({ type: kind.type, grape: kind.grape, country: c || undefined, areas: q.areas, n: 30 });
          // mostly that grape (a blend with a little of it isn't what the sommelier means), and a winery
          // not already on another card
          const ok = res.results.filter((w) => !skip.has(w.key) && !used.has(w.key) && !usedWineries.has(w.winery) && w.name && w.winery
            && (!kind.grape || norm(w.grapes?.[0] ?? "") === norm(kind.grape)));
          // in Israel, a producer the supermarkets sell comes first among the five best known: the easiest to buy
          const shop = c === "Israel" ? ok.slice(0, 5).findIndex((w) => shops.has(w.winery)) : -1;
          if (shop > 0) ok.unshift(...ok.splice(shop, 1));
          if (ok.length) return { wine: ok[0], alts: ok.slice(1, 6), local: !!c && c === local, tier: level };
        }
        return null;
      };
      const out: Card[] = [];
      const take = async (role: Card["role"], options: { kind: (typeof r.you)[number]; why: string[] }[], extra: typeof options = []) => {
        // Made for you and the classic: the nearest wine that fits, every kind tried at a level before
        // going further. The sommelier insists on its kind: from that kind's home in your country, as
        // near as it is (Pinot Noir from Burgundy when you're in Lyon), before any other kind.
        type Step = [number, (typeof options)[number]];
        const plan: Step[] = role === "insists"
          ? [...options.flatMap((o) => [0, 1, 2].map((l) => [l, o] as Step)), ...extra.flatMap((o) => [0, 1, 2].map((l) => [l, o] as Step)),
            ...[3, 4, 5].flatMap((l) => options.map((o) => [l, o] as Step))]
          // only the six best-fitting kinds go first for being local, the eight best for being French
          : [0, 1, 2, 3, 4, 5].flatMap((l) => options.slice(0, l < 2 ? 6 : l < 3 ? 8 : undefined).map((o) => [l, o] as Step));
        {
          for (const [t, o] of plan) {
            if (usedKinds.has(o.kind.id) || hidden.has(o.kind.id)) continue;
            const f = await find(o.kind, t);
            if (!f) continue;
            used.add(f.wine.key); usedKinds.add(o.kind.id); usedWineries.add(f.wine.winery);
            // "From volcanic Santorini" fits only a Santorini bottle: else the wine's own words and the food's rule
            const why = role === "insists" && !fromHome(o.kind.id, f.wine.country) ? classicWhy(o.kind, a).reverse() : o.why;
            out.push({ role, kind: o.kind.id, ...f, why });
            return;
          }
        }
      };
      await take("you", r.you.map((k) => ({ kind: k, why: youWhy(k, a, rated) })));
      // when none of its lines' kinds is at home in your country, the sommelier insists on a kind you
      // haven't tried that is (in its own words), before an oddity like a French Albariño
      const tried = triedKinds(rated);
      const fresh = r.you.filter((k) => !tried.has(k.id) && homesOf(local, k.id).length).slice(1, 8);
      await take("insists", r.insists.map((x) => ({ kind: x.kind, why: [x.why] })), fresh.map((k) => ({ kind: k, why: classicWhy(k, a).reverse() })));
      await take("classic", r.classic.map((k) => ({ kind: k, why: classicWhy(k, a) })));
      // The local star: what your area (or country) is known for, and its best-rated bottle there.
      // "In Burgundy, you have to try Pinot Noir and Chardonnay": the two kinds it makes most of,
      // among those at home there; the bottle wine drinkers rate highest, then the next stars.
      if (local) {
        // your area, or your country when the area makes too little (Paris) or you didn't say
        const homed = KINDS.filter((k) => homesOf(local, k.id).length > 0);
        let at: Area | undefined, st: { id: string; count: number; best: WineEntry[] }[] = [];
        for (const where of myArea ? [myArea, undefined] : [undefined]) {
          const kinds = KINDS.filter((k) => !hidden.has(k.id) && k.id !== "port"
            && (where ? homesOf(local, k.id).includes(where.id) : homed.length === 0 || homed.includes(k)));
          st = (await search.stars({ country: local, areas: where ? [where.id] : undefined, kinds: kinds.map((k) => ({ id: k.id, type: k.type, grape: k.grape })) }))
            .slice(0, 2).map((k) => ({ ...k, best: k.best.filter((w) => !used.has(w.key)) })).filter((k) => k.best.length);
          at = where;
          if (st.length) break;
        }
        if (st.length) {
          const [first, second] = st;
          const alts = first.best.slice(1).flatMap((w, i) => [second?.best[i], w]).filter((w): w is WineEntry => !!w);
          if (second && second.best.length > first.best.length - 1) alts.push(...second.best.slice(first.best.length - 1));
          out.push({ role: "star", kind: first.id, wine: first.best[0], alts, why: [], local: true, tier: -1,
            star: { place: at ? at.name : local, kinds: st.map((k) => KINDS.find((x) => x.id === k.id)?.name ?? k.id) } });
        }
      }
      if (alive) setCards(out);
    })();
    return () => { alive = false; };
  }, [done, ready, rated, real, occasion, food, taste, country, area, season, shops, noes, hidden, wineCountries, asked, askType, from, grape]);

  const reset = () => { scrolled.current = false; scrollTo({ top: 0 }); setOccasion(null); setFood(null); setMixing(false); setMix([]); setDish(""); setTaste(null); setTurn({}); setHidden(new Set()); setAskType(null); setAskFrom(""); setAskGrape(""); setOpenAsk(false); };
  // An answer shrinks its question and the next one slides up under the finger: ignore a second tap that
  // lands within a moment, so a quick double tap can't answer the next question by accident.
  const lastTap = useRef(0);
  const once = <T,>(f: (v: T) => void) => (v: T) => { const t = Date.now(); if (t - lastTap.current < 450) return; lastTap.current = t; f(v); };
  const options = <T extends string>(list: { v: T; label: string }[], on: T | null, pickNow: (v: T) => void, label: string) => { const pick = once(pickNow); return (
    <div className="qgrid" role="group" aria-label={label}>
      {list.map((o) => <button key={o.v} className={`qopt ${on === o.v ? "on" : ""}`} aria-pressed={on === o.v} onClick={() => pick(o.v)}>{tr(o.label)}</button>)}
    </div>
  ); };
  // An answered question shrinks to one line; tap it to change the answer.
  const answered = (q: string, a: string, change: () => void) => (
    <button className="somm-answer" onClick={change}><span className="tiny muted">{q}</span><b>{a}</b><span className="tiny gold">{tr("Change")}</span></button>
  );
  const label = <T extends string>(list: { v: T; label: string }[], v: T) => tr(list.find((o) => o.v === v)!.label);
  // the food answer in words: a button, a mixed meal ("Fish + Cheese"), or the dish as typed
  const foodLabel = (f: string): string => f.startsWith("mix:") ? f.slice(4).split(",").map(foodLabel).join(" + ")
    : FOODS.some((o) => o.v === f) ? label(FOODS, f) : DISHES.find((d) => d.id === f) ? tr(DISHES.find((d) => d.id === f)!.name) : f;

  return (
    <div className="screen with-nav">
      <header className="blendi-top">
        <div className="blendi-bar"><Wordmark size={24} color="#fff" /><TopActions scan /></div>
        <div className="blendi-hero">
          <div className="grow">
            <span className="small">{tr(now.hello)}</span>
            <h1>{tr(now.q)}</h1>
            <span className="small">{tr(now.sub)}</span>
          </div>
          <span className="blendi-art" aria-hidden="true">
            <Moment kind="wave" size={64} />
            <svg width="44" height="96" viewBox="0 0 44 96" aria-hidden="true"><path d="M5.2 22.5C4.6 26 4.8 28.5 5.6 31 7.8 39 14 43.5 22 43.5S36.2 39 38.4 31C39.2 28.5 39.4 26 38.8 22.5Z" fill="#7B1E2E"/><ellipse cx="22" cy="22.5" rx="16.8" ry="2.6" fill="#9B2C40"/><path d="M11 4C7 12 3.6 20 4.4 29 5.4 38.5 13 44 22 44S38.6 38.5 39.6 29C40.4 20 37 12 33 4" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"/><ellipse cx="22" cy="4" rx="11" ry="1.8" fill="none" stroke="#fff" strokeWidth="1.8"/><path d="M9.5 12C7.6 17 7 22 7.6 26" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".55"/><path d="M22 44V87" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"/><path d="M20.4 84.5Q21 88.2 13 89.6H31Q23 88.2 23.6 84.5Z" fill="#fff"/><ellipse cx="22" cy="90.5" rx="14" ry="3" fill="#fff"/></svg>
          </span>
        </div>
      </header>
      <div className="blendi-sheet pad stack" style={{ gap: 18, paddingTop: 22, paddingBottom: 32 }}>
        <SavedBanner />
        <UnsavedScan />
        <HowWasIt />
        {!done && (() => {
          // a short guided path: say how many taps, and which one this is
          // "Where in Spain?" belongs to "Where are you?", so the count stays the same whichever country
          const all = [true, true, true, !knowsTaste].filter(Boolean).length;
          const n = [where !== null && (areas.length === 0 || area !== null), !!occasion, !!food].filter(Boolean).length + 1;
          return (
            <div className="somm-steps" aria-live="polite">
              <span className="somm-steps-dots" aria-hidden="true">{Array.from({ length: all }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</span>
              <span className="small muted">{tr("Step {n} of {total}", { n: Math.min(n, all), total: all })} · {tr("then I pick 3 wines for you")}</span>
            </div>
          );
        })()}
        {where === null ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("Where are you?")}</h2>
            <span className="small muted">{tr("The sommelier picks wines you can find there.")}</span>
            {guess && !typed && (
              <div className="stack gap-4">
                <button className="btn primary somm-guess" onClick={() => { setWhere(guess); store.set(COUNTRY_KEY, guess); setAreaState(null); }}>{countryName(guess)}</button>
                <span className="tiny muted" style={{ textAlign: "center" }}>{tr("Guessed from your phone's time zone")}</span>
              </div>
            )}
            <button className="btn somm-gps" disabled={gps === "busy"} onClick={async () => {
              setGps("busy");
              try {
                const at = await locate([...new Set([...countries, ...ELSEWHERE, ...allCountries()])]);
                setWhere(at.country); store.set(COUNTRY_KEY, at.country); setTyped("");
                if (at.area) { setAreaState(at.area); store.set(AREA_KEY, `${at.country}|${at.area}`); } else setAreaState(null);
                setGps("idle");
              } catch (e) { setGps(e instanceof LocateError && e.message === "denied" ? "denied" : "failed"); }
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
              {gps === "busy" ? tr("Finding where you are…") : tr("Use my location")}
            </button>
            {gps === "denied" && <span className="tiny muted" role="status">{tr("Location is off for Corkino. Pick your country instead, or allow it in the phone's settings.")}</span>}
            {gps === "failed" && <span className="tiny muted" role="status">{tr("Couldn't find where you are. Pick your country instead.")}</span>}
            <input id="somm-country" className="input" dir="auto" autoComplete="off" name="somm-country-search" type="search" enterKeyHint="search" autoCorrect="off" value={typed} placeholder={guess ? tr("Somewhere else? Type a country") : tr("Type your country")}
              aria-label={tr("Where are you?")} onChange={(e) => setTyped(e.target.value)} />
            {(() => {
              const q = norm(typed);
              const all = [...new Set([...countries, ...ELSEWHERE, ...allCountries()])].filter(Boolean).map((c) => ({ c, name: countryName(c) }))
                .sort((a, b) => a.name.localeCompare(b.name));
              const pick = (c: string) => { setWhere(c); store.set(COUNTRY_KEY, c); setTyped(""); setAreaState(null); };
              if (q.length < 2) return null; // suggestions once you've typed two letters
              const hits = all.filter((x) => norm(x.name).split(" ").some((w) => w.startsWith(q)) || norm(x.name).startsWith(q) || norm(x.c).startsWith(q));
              return (
                <div className="qgrid" role="group" aria-label={tr("Where are you?")}>
                  {hits.slice(0, 6).map((x) => <button key={x.c} className="qopt" onClick={() => pick(x.c)}>{x.name}</button>)}
                  <button className="qopt" onClick={() => pick("*")}>{tr("My country isn't listed")}</button>
                </div>
              );
            })()}
          </section>
        ) : travel ? (
          <section className="stack gap-8" aria-live="polite">
            <h2 className="somm-q">{tr("Are you in {country} now?", { country: countryName(travel) })}</h2>
            <span className="small muted">{tr("Your phone's clock says so. I'll pick wines you can find there.")}</span>
            <div className="row gap-8" style={{ flexWrap: "wrap" }}>
              <button className="btn primary" onClick={() => { setWhere(travel); store.set(COUNTRY_KEY, travel); setAreaState(null); setTravel(null); }}>{tr("Yes, I'm in {country}", { country: countryName(travel) })}</button>
              <button className="btn" onClick={() => { notTravelling(travel); setTravel(null); }}>{where === "*" ? tr("No") : tr("No, still in {country}", { country: countryName(where) })}</button>
            </div>
          </section>
        ) : answered(tr("Where you are"), where === "*" ? tr("Anywhere") : countryName(where), () => { setWhere(null); setAreaState(null); setOccasion(null); setFood(null); })}
        {where !== null && areas.length > 0 && (area === null ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("Where in {country}?", { country: countryName(country) })}</h2>
            <span className="small muted">{tr("The sommelier starts with the wines made around you.")}</span>
            <div className="qgrid" role="group" aria-label={tr("Where in {country}?", { country: countryName(country) })}>
              {areas.map((x) => (
                <button key={x.id} className="qopt somm-area" onClick={() => setArea(x.id)}>
                  <span>{tr(x.name)}</span>{x.cities && <span className="tiny muted">{x.cities}</span>}
                </button>
              ))}
              <button className="qopt" onClick={() => setArea("")}>{tr("Elsewhere in {country}", { country: countryName(country) })}</button>
            </div>
          </section>
        ) : answered(tr("Where in {country}", { country: countryName(country) }), myArea ? tr(myArea.name) : tr("Anywhere"), () => { setAreaState(null); setOccasion(null); setFood(null); }))}
        {placed && (!occasion ? (
          <section className="stack gap-8">
            {last && OCCASIONS.some((o) => o.v === last.occasion) && (
              <button className="somm-again" onClick={() => { setOccasion(last.occasion); setFood(last.food); if (last.taste) setTaste(last.taste); }}>
                <b>{tr("Same as last time")}</b>
                <span className="small muted">{[label(OCCASIONS, last.occasion), foodLabel(last.food),
                  !knowsTaste && last.taste ? label(TASTES, last.taste) : ""].filter(Boolean).join(" · ")}</span>
              </button>
            )}
            <h2 className="somm-q">{tr("What's the occasion?")}</h2>
            {now.extra && <button className="qopt somm-extra" onClick={() => once(setOccasion)(now.extra!.v)}>{tr(now.extra.label)}</button>}
            {options(OCCASIONS, occasion, setOccasion, tr("What's the occasion?"))}
          </section>
        ) : answered(tr("The occasion"), label(OCCASIONS, occasion), () => { setOccasion(null); setFood(null); }))}
        {occasion && (!food ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("What are you eating?")}</h2>
            {/* a dish in words ("lamb curry", "shakshuka"): read into dish kinds by lib/pairing.ts */}
            <form className="row gap-8" onSubmit={(e) => { e.preventDefault(); if (dishOf(dish).length) setFood(dish.trim()); }}>
              <input id="somm-dish" className="input grow" dir="auto" autoComplete="off" value={dish} placeholder={tr("Type the dish, e.g. lamb curry")}
                aria-label={tr("Type the dish")} onChange={(e) => setDish(e.target.value)} />
              {dish.trim().length >= 3 && <button className="btn primary" disabled={!dishOf(dish).length}>{tr("Ask")}</button>}
            </form>
            {dish.trim().length >= 3 && (dishOf(dish).length
              ? <span className="small muted">{tr("The sommelier reads: {kinds}", { kinds: dishOf(dish).map((d) => tr(d.name).toLowerCase()).join(" + ") })}</span>
              : <span className="small muted" role="status">{tr("We don't know this dish yet. Pick the closest:")}</span>)}
            {!mixing ? (
              <>
                {options(FOODS, food, setFood, tr("What are you eating?"))}
                <button className="qopt somm-mix" onClick={() => setMixing(true)}>{tr("A mixed meal: a few of these")}</button>
              </>
            ) : (
              <>
                <span className="small muted">{tr("Tap what's on the table, up to 3:")}</span>
                <div className="qgrid" role="group" aria-label={tr("What are you eating?")}>
                  {FOODS.filter((o) => o.v !== "none").map((o) => {
                    const on = mix.includes(o.v);
                    return <button key={o.v} className={`qopt ${on ? "on" : ""}`} aria-pressed={on} disabled={!on && mix.length >= MIX_MAX} onClick={() => setMix(on ? mix.filter((x) => x !== o.v) : [...mix, o.v])}>{tr(o.label)}</button>;
                  })}
                </div>
                <div className="row gap-8">
                  <button className="btn primary grow" disabled={!mix.length} onClick={() => setFood(mix.length === 1 ? mix[0] : `mix:${mix.join(",")}`)}>{tr("Continue")}</button>
                  <button className="btn" onClick={() => { setMixing(false); setMix([]); }}>{tr("Cancel")}</button>
                </div>
              </>
            )}
          </section>
        ) : answered(tr("The food"), foodLabel(food), () => { setFood(null); setDish(""); setMixing(false); setMix([]); }))}
        {occasion && food && !knowsTaste && (!taste ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("What do you like in a wine?")}</h2>
            {options(TASTES, taste, setTaste, tr("What do you like in a wine?"))}
            <Link className="small gold" to="/quiz">{tr("Or take the 1-minute taste quiz")}</Link>
          </section>
        ) : taste && answered(tr("Your taste"), label(TASTES, taste), () => setTaste(null)))}

        {!done && (
          <section className="stack gap-10" aria-labelledby="h-bottle">
            <h2 id="h-bottle" className="somm-q">{tr("Or jump straight in")}</h2>
            <div className="blendi-tiles">
              <Link to="/capture" className="blendi-tile"><span className="blendi-tile-icon" aria-hidden="true"><CameraIcon s={20} /></span><b>{tr("In a shop")}</b><span className="small">{tr("Is it right for you?")}</span></Link>
              {(() => {
                // with bottles at home: one to open tonight, with why; else your wines
                const bottles = (items ?? []).reduce((n, i) => n + i.bottles, 0);
                const inner = <><span className="blendi-tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 11l9-7 9 7M5.5 9.5V20h13V9.5" /></svg></span>
                  <b>{tr("At home")}</b><span className="small">{bottles ? `${tr("Open one tonight")} · ${plural(bottles, "1 bottle", "{n} bottles")}` : tr("My cellar")}</span></>;
                return bottles ? <TonightButton items={items ?? []} className="blendi-tile">{inner}</TonightButton> : <Link to="/wines" className="blendi-tile">{inner}</Link>;
              })()}
              <Link to="/list" className="blendi-tile"><span className="blendi-tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg></span><b>{tr("Restaurant")}</b><span className="small">{tr("Scan the wine list")}</span></Link>
              <Link to="/bring" className="blendi-tile"><span className="blendi-tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="16" height="12" rx="2" /><path d="M12 9v12M4 13h16M12 9c-2-3-6-3-6-1s4 1 6 1c2 0 6 1 6-1s-4-2-6 1" /></svg></span><b>{tr("Invited to dinner?")}</b><span className="small">{tr("Which bottle to bring")}</span></Link>
              <Link to="/wines?search=1" className="blendi-tile"><span className="blendi-tile-icon" aria-hidden="true"><SearchIcon s={20} /></span><b>{tr("Know the name?")}</b><span className="small">{tr("Type it to find the wine")}</span></Link>
            </div>
          </section>
        )}
        {!done && <HomeExtras />}
        {done && (cards === null || popping) && <CorkLoader />}
        {moment && <MomentToast kind={moment.kind} text={moment.text} onDone={() => setMoment(null)} />}
        {done && cards !== null && !popping && (
          <section className="stack gap-12" aria-live="polite" ref={(el) => { if (el && !scrolled.current) { scrolled.current = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); } }}>
            {split && (
              <div className="notice stack gap-6">
                <b>{tr("These dishes pull in different directions")}</b>
                <span className="small">{tr("No one wine is great with all of them. The sommelier's advice: a bottle for each, or the best bridge below.")}</span>
                {split.map((s) => <span key={s.dish.id} className="small"><b>{foodLabel(s.dish.id)}</b> · {tr(s.kind.name)}</span>)}
              </div>
            )}
            {cards.length > 0 && <div className="say"><span className="say-face" aria-hidden="true"><Cork size={36} /></span><p>{tr("Here's what I'd pour. Tap a wine to see more.")}</p></div>}
            {season && <p className="small muted" style={{ margin: 0 }}>{season === "summer"
              ? tr("Warm season in {country}: the sommelier leans to fresher wines.", { country: countryName(country) })
              : tr("Cold season in {country}: the sommelier leans to fuller, warming wines.", { country: countryName(country) })}</p>}
            {(() => {
              // a bottle you already own that fits: before buying anything
              const a: Answers = { occasion: occasion!, food: food!, taste: taste ?? undefined, season };
              const best = (items ?? []).filter((i) => i.bottles > 0).map((i) => ({ i, s: cellarScore(i.w, a) }))
                .filter((x) => x.s > 0).sort((x, y) => y.s - x.s || (y.i.rating ?? 0) - (x.i.rating ?? 0))[0];
              return best && (
                <Link to={`/wine/${encodeURIComponent(best.i.w.key)}`} className="somm-cellar">
                  <span className="eyebrow">{tr("In your cellar already")}</span>
                  <b><bdi>{best.i.w.winery}</bdi> · <bdi>{best.i.w.name}</bdi></b>
                  <span className="small">{tr("It goes with this, no need to buy. Or pick one of these:")}</span>
                  <span className="small" style={{ fontWeight: 600, textDecoration: "underline" }}>{tr("All about this wine")} ›</span>
                </Link>
              );
            })()}
            <section className="somm-ask stack gap-10" aria-labelledby="h-ask">
              <button className="somm-ask-head" aria-expanded={openAsk || asked} onClick={() => setOpenAsk((o) => !o)}>
                <span className="stack gap-2" style={{ textAlign: "start" }}>
                  <b id="h-ask">{tr("Something else?")}</b>
                  <span className="small muted">{asked ? [askType ? tr(askType) : "", grape, from ? countryName(from) : ""].filter(Boolean).join(" · ") : tr("A colour, a country, a grape: tell the sommelier")}</span>
                </span>
                <span aria-hidden="true" className="gold" style={{ transform: openAsk || asked ? "rotate(90deg)" : "none", display: "inline-flex" }}><ChevronIcon /></span>
              </button>
              {(openAsk || asked) && <>
                <div className="qgrid" role="group" aria-label={tr("Colour")}>
                  {["Red", "White", "Rosé", "Sparkling"].map((t) => (
                    <button key={t} className={`qopt${askType === t ? " on" : ""}`} aria-pressed={askType === t} onClick={() => setAskType(askType === t ? null : t)}>
                      <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 10, marginInlineEnd: 8, background: colourDot(t) }} />{tr(t)}
                    </button>
                  ))}
                </div>
                <TypeAhead label={tr("From a country")} field="country" value={askFrom} onChange={setAskFrom} placeholder={tr("e.g. Spain")} />
                <TypeAhead label={tr("A grape")} field="grape" value={askGrape} onChange={setAskGrape} placeholder={tr("e.g. Tempranillo")} />
                {(askFrom && !from) || (askGrape && !grape) ? <span className="tiny muted">{tr("Pick one from the suggestions.")}</span> : null}
                {asked && <button className="somm-next" onClick={() => { setAskType(null); setAskFrom(""); setAskGrape(""); setOpenAsk(false); }}>{tr("Back to the sommelier's own picks")}</button>}
              </>}
            </section>
            {cards.length === 0 && <p className="small">{asked ? tr("No wine of that kind in the list. Try fewer wishes.") : tr("No wine found for this. Try another answer.")}</p>}
            {cards.map((c) => {
              const n = turn[c.role] ?? 0;
              const list = [c.wine, ...c.alts];
              const w = list[n % list.length];
              const s = serving({ type: w.type, grapes: w.grapes ?? [], name: w.name, region: w.region });
              return (
                <article key={c.role} className={`somm-card ${c.role}`}>
                  <span className="eyebrow">{asked ? tr("What you asked for") : tr(ROLE[c.role])}</span>
                  {/* the local star says what the place is known for first, then names the bottle */}
                  {c.star && <p className="somm-quote" style={{ margin: 0 }}>{tr("In {place}, you have to try {kinds}. The one to seek out:", {
                    place: c.star.place === w.country ? countryName(c.star.place) : tr(c.star.place),
                    kinds: c.star.kinds.map((k) => grapeName(tr(k))).join(tr(" and ")) })}</p>}
                  <Link to={`/wine/${encodeURIComponent(w.key)}`} className="stack gap-2" style={{ textDecoration: "none", color: "inherit" }}>
                    <span className="row gap-8" style={{ alignItems: "baseline" }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 9, flexShrink: 0, background: colourDot(w.type) }} /><b><bdi>{w.winery}</bdi></b><span className="gold" aria-hidden="true" style={{ marginInlineStart: "auto", alignSelf: "center" }}><ChevronIcon /></span></span>
                    <span><bdi>{w.name}</bdi></span>
                    <span className="tiny muted">{[grapeNames(w.grapes), regionName(w.region), countryName(w.country)].filter(Boolean).join(" · ")}</span>
                  </Link>
                  {(() => {
                    // The list has no prices: a sommelier's warning when the place or the label says expensive,
                    // with a cheaper wine of the same kind if there is one
                    const what = priceyBecause(w);
                    const you = paid?.get(w.key);
                    // No prices in the list: of the wines not from a costly place or label, the best known (sold
                    // widely, so seldom a rare, pricey bottle)
                    const cheaper = what ? list.reduce((best, x, i) => i === n % list.length || priceyBecause(x) ? best
                      : best < 0 || (x.pop ?? 0) > (list[best].pop ?? 0) ? i : best, -1) : -1;
                    if (!what && !you) return null;
                    return (
                      <p className="somm-price" style={{ margin: 0 }}>
                        {you ? tr("You paid {price} for it.", { price: money(you) }) : tr("A note: usually on the expensive side ({what}).", { what: regionName(what ?? "") || (what ?? "") })}
                        {cheaper >= 0 && <>{" "}<button className="somm-next" onClick={() => setTurn((t) => ({ ...t, [c.role]: cheaper }))}>{tr("One that's usually more affordable")}</button></>}
                      </p>
                    );
                  })()}
                  {(() => {
                    // how near it's made: said when it comes from a home area that isn't yours
                    const from = areaById(areaOf(w.country, w.region, w.name));
                    const there = from ? tr(from.name) : regionName(w.region) || countryName(w.country);
                    const what = grapeName(tr(KINDS.find((k) => k.id === c.kind)?.name ?? ""));
                    if (c.tier === 4) return <span className="somm-local">{tr("From {there}, the classic home of {what}.", { what, there: from ? `${there}, ${countryName(w.country)}` : countryName(w.country) })}</span>;
                    if (!myArea || (c.tier !== 1 && c.tier !== 2)) return null;
                    return <span className="somm-local">{c.tier === 1
                      ? tr("{what} is at home in {there}, next door.", { what, there })
                      : tr("{what} is at home in {there}: worth seeking out.", { what, there })}</span>;
                  })()}
                  {!c.star && <p className={c.role === "insists" ? "somm-quote" : "small"} style={{ margin: 0 }}>{c.why.map((x) => tr(x)).join(" ")}</p>}
                  {c.star && w.q && <span className="somm-rated">★ {tr("Rated {score} of 5 by wine lovers", { score: (w.q / 100).toFixed(1) })}</span>}
                  <span className="tiny muted">{[tr("Serve at {temp}", { temp: ltr(s.temp.c) }), s.decantShort,
                    season === "summer" && w.type === "Red" ? tr("on a hot day, 15 minutes in the fridge first") : ""].filter(Boolean).join(" · ")}</span>
                  {/* two buttons the same size, then the two softer choices on one line */}
                  <div className="somm-actions">
                    {mine?.want.has(w.key)
                      ? <Link className="btn small" to="/wines?tab=want">{tr("✓ On Want to try")}</Link>
                      : <button className="btn small primary" onClick={async () => { await ensureWine(w); await ensureVintage(w.key, 0, { want: true, recommendedBy: tr("The sommelier") }); gotIt(w.key); setMoment({ kind: "cheers", text: tr("Cheers! It's on your Want to try list.") }); }}>{tr("Want to try")}</button>}
                    {/* the whole wine page, as after a scan: taste, food, serving, where it's from, your notes */}
                    <Link className="btn small" to={`/wine/${encodeURIComponent(w.key)}`}>{tr("Wine details")}</Link>
                  </div>
                  <div className="somm-more">
                    {list.length > 1 ? <button className="somm-next" onClick={() => setTurn((t) => ({ ...t, [c.role]: n + 1 }))}>{tr("Another wine like this")}</button> : <span />}
                    <button className="somm-next muted" onClick={() => {
                      // the kind of the wine on screen: the local star and "what you asked for" show more than one kind
                      const g = norm(w.grapes?.[0] ?? "");
                      const kind = c.star ? KINDS.find((k) => k.type === w.type && (k.grape ? norm(k.grape) === g : true))?.id : c.kind;
                      // what you asked for (you chose it), or a wine of no kind the sommelier knows: just the next wine
                      if (asked || !kind) { setTurn((t) => ({ ...t, [c.role]: n + 1 })); return; }
                      setMoment({ kind: "sulk", text: tr("Noted. I won't bring it up again.") }); sayNo(kind); setNoes(noList()); setHidden((h) => new Set(h).add(kind)); setTurn((t) => ({ ...t, [c.role]: 0 })); }}>{tr("Not for me")}</button>
                  </div>
                </article>
              );
            })}
            {!asked && cards.length > 0 && (() => {
              // The wines named may not be on this restaurant's list or this shop's shelf: what to ask for, and
              // the list or the shelf read for the same meal (the answers carry over: lastAnswers)
              const ask = askFor(cards.map((c) => c.kind));
              const names = ask ? ask.names.map((n) => grapeName(tr(n))) : [];
              const list = names.length > 1 ? `${names.slice(0, -1).join(", ")}${tr(" or ")}${names[names.length - 1]}` : names[0] ?? "";
              return (
                <section className="somm-elsewhere stack gap-10" aria-labelledby="h-elsewhere">
                  <b id="h-elsewhere">{tr("Not available here?")}</b>
                  {ask && <p className="small" style={{ margin: 0 }}>{tr("Ask the waiter or the shop for {style}, like {names}.", { style: tr(ask.style), names: list })}</p>}
                  <Link to="/list?meal=1" className="btn">{tr("Scan the wine list")}</Link>
                  <Link to="/capture?meal=1" className="btn">{tr("Photograph the shelf")}</Link>
                  <span className="tiny muted">{tr("We'll pick from what's there, for the same meal.")}</span>
                </section>
              );
            })()}
            {myArea && cards.some((c) => c.tier === 0)
              ? <p className="tiny muted">{tr("Wines from around {area} first: the easiest to find, and local pride.", { area: tr(myArea.name) })}</p>
              : country && wineCountries && !wineCountries.has(country)
                ? <p className="tiny muted">{tr("Little wine is made in {country}: each wine comes from its classic home, the bottles shops everywhere carry.", { country: countryName(country) })}</p>
                : country && cards.some((c) => c.local) && <p className="tiny muted">{tr("Wines from {country} first: the easiest to find where you are.", { country: countryName(country) })}</p>}
            {Object.keys(noes).length > 0 && (
              <p className="tiny muted" style={{ margin: 0 }}>
                {tr("Not for you: {kinds}", { kinds: Object.keys(noes).map((id) => grapeName(tr(KINDS.find((k) => k.id === id)?.name ?? id))).join(", ") })}{" "}
                {(() => {
                  const lastNo = [...hidden].pop();
                  return lastNo && noes[lastNo]
                    ? <button className="somm-next" onClick={() => { undoNo(lastNo); setNoes(noList()); setHidden((h) => { const n = new Set(h); n.delete(lastNo); return n; }); }}>{tr("Undo")}</button>
                    : <button className="somm-next" onClick={() => { clearNo(); setNoes({}); }}>{tr("Clear")}</button>;
                })()}
              </p>
            )}
            <button className="btn" onClick={reset}>{tr("Ask again")}</button>
          </section>
        )}
      </div>
    </div>
  );
}
