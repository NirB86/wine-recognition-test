// The glass guide: which glass for which wine, how much to pour, how many swirls, how cold; and which of
// your own wines go in each. Plain glass names first; the expert name is in the text under it.
import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { useCollection, type CollItem } from "./Collection";
import { GUIDE, guideGlassFor, type GlassInfo } from "../lib/glassGuide";
import { fillRange, liquid, outline, pathOf, liquidColour } from "../lib/glass";
import { tr } from "../lib/i18n";

const SAMPLE: Record<string, string> = { tall: "Red", round: "Red", medium: "White", narrow: "Sparkling", small: "Dessert" };

export function GlassPicture({ g, size = 76 }: { g: GlassInfo; size?: number }) {
  const pts = outline(g.shape);
  const { top, bottom } = fillRange(g.shape);
  const w = liquid(pts, bottom - (bottom - top) * g.fill);
  const colour = g.id === "round" ? "#8a1c2b" : liquidColour(SAMPLE[g.id]);
  return (
    <svg width={size} height={size * 290 / 220} viewBox="0 0 220 290" aria-hidden="true" className="glass-pic">
      {w.body && <path d={w.body} fill={colour} opacity={0.9} />}
      <path d={pathOf(pts)} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
      <path d={`M110 ${g.shape[7]} V270`} stroke="currentColor" strokeWidth="6" />
      <ellipse cx="110" cy="274" rx="48" ry="9" fill="none" stroke="currentColor" strokeWidth="5" />
    </svg>
  );
}

function Swirls({ n }: { n: number }) {
  if (!n) return <span className="swirls none" aria-hidden="true">✕</span>;
  return <span className="swirls" aria-hidden="true">{"↻".repeat(Math.min(n, 6))}</span>;
}

export function Glasses() {
  const nav = useNavigate();
  const items = useCollection();
  const mine = (id: string): CollItem[] => (items ?? []).filter((i) => (i.bottles > 0 || i.want || i.rating !== null) && guideGlassFor(i.w.type, i.w.grapes ?? [], i.w.name) === id)
    .sort((a, b) => b.bottles - a.bottles || (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 4);
  // #/glasses?g=tall: open on that glass (from a wine's page).
  const want = new URLSearchParams(location.hash.split("?")[1] ?? "").get("g");
  useEffect(() => { if (want) document.getElementById(`glass-${want}`)?.scrollIntoView({ block: "start" }); }, [want]);

  return (
    <div className="screen">
      <div className="pad top row gap-8" style={{ alignItems: "center" }}>
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={tr("Back")}><BackIcon /></button>
        <h1 className="display" style={{ fontSize: 30, margin: 0 }}>{tr("Glasses")}</h1>
      </div>
      <div className="pad stack gap-14" style={{ paddingTop: 6, paddingBottom: 32 }}>
        <p className="small muted" style={{ margin: 0 }}>{tr("The right glass makes the same wine taste better. Find your wine's glass: how much to pour, how many swirls, how cold.")}</p>
        <nav className="glass-jump" aria-label={tr("Glasses")}>
          {GUIDE.map((g) => (
            <a key={g.id} href={`#/glasses?g=${g.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`glass-${g.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
              <GlassPicture g={g} size={34} /><span>{tr(g.short)}</span>
            </a>
          ))}
        </nav>

        {GUIDE.map((g) => {
          const yours = mine(g.id);
          return (
            <section key={g.id} id={`glass-${g.id}`} className={`glass-card ${want === g.id ? "on" : ""}`} aria-labelledby={`gh-${g.id}`}>
              <div className="row gap-14" style={{ alignItems: "flex-start" }}>
                <GlassPicture g={g} />
                <div className="stack gap-4 grow">
                  <h2 id={`gh-${g.id}`} className="glass-card-name">{tr(g.name)}</h2>
                  <b className="small">{tr(g.forWhat)}</b>
                  <span className="tiny muted">{g.grapes.map((x) => tr(x)).join(" · ")}</span>
                  <span className="tiny muted" style={{ fontStyle: "italic" }}>{tr(g.called)}</span>
                </div>
              </div>
              <dl className="glass-facts">
                <div><dt>{tr("Pour")}</dt><dd>{tr(g.pour)}</dd></div>
                <div><dt>{tr("Swirl")}</dt><dd><Swirls n={g.swirls} /> {tr(g.swirl)}</dd></div>
                <div><dt>{tr("Serve at")}</dt><dd><bdi dir="ltr">{tr(g.temp)}</bdi></dd></div>
              </dl>
              <p className="tiny muted" style={{ margin: 0 }}>{tr(g.why)}</p>
              {yours.length > 0 && (
                <div className="stack gap-6">
                  <span className="caps">{tr("Your wines for this glass")}</span>
                  <div className="glass-yours">
                    {yours.map((i) => (
                      <Link key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}`} className="glass-wine">
                        <b><bdi>{i.w.winery}</bdi></b><span><bdi>{i.w.name}</bdi></span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>
          );
        })}

        <div className="tip-card stack gap-6">
          <b>{tr("Only one kind of glass at home?")}</b>
          <span className="small">{tr("A medium glass with a bowl that narrows at the top works for every wine. Hold it by the stem, so your hand doesn't warm the wine.")}</span>
        </div>
        <Link to="/glass" className="btn" style={{ alignSelf: "flex-start" }}>{tr("Practise swirling and rating")}</Link>
      </div>
    </div>
  );
}
