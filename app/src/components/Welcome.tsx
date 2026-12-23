// The welcome guide: three short pages the first time Cépage opens on a device (with an empty cellar),
// swiped or stepped through, then "Scan your first bottle" or "Look around first". Opened again from
// Settings → About. Seen-or-not is kept on the device only (localStorage), not synced.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { db } from "../lib/db";
import { LANGS, currentLang, setLang, tr } from "../lib/i18n";
import { CameraIcon } from "./Icons";
import { LogoMark, Wordmark } from "./Logo";
import { Sunset } from "./Sunset";

const SEEN = "guideSeen";
const OPEN = "cepage:guide";

/** Show the guide again (Settings). */
export function openGuide() {
  window.dispatchEvent(new Event(OPEN));
}

export function Welcome() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const show = () => { setPage(0); setOpen(true); };
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);

  useEffect(() => {
    // First time on this device, before any tasting (people who already use the app skip it). Not over a
    // wine a friend sent: it shows once they move on.
    if (localStorage.getItem(SEEN) || pathname === "/shared") return;
    Promise.all([db.tastings.count(), db.wines.count()]).then(([t, w]) => (t === 0 && w <= 1 ? setOpen(true) : localStorage.setItem(SEEN, "1")));
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const close = (to?: string) => {
    localStorage.setItem(SEEN, "1");
    setOpen(false);
    if (to) nav(to);
  };
  const go = (i: number) => {
    const el = track.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    setPage(i);
  };
  // Swiping: which page is in view (scrollLeft runs negative in right-to-left pages).
  const onScroll = () => {
    const t = track.current;
    if (t) setPage(Math.round(Math.abs(t.scrollLeft) / t.clientWidth));
  };
  const last = 2;

  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-label={tr("Welcome to Cépage")}>
      <div className="welcome-top">
        <span className="tiny muted">{tr("{n} of {total}", { n: page + 1, total: last + 1 })}</span>
        <button className="btn link small" onClick={() => close()}>{tr("Skip")}</button>
      </div>

      <div className="welcome-track" ref={track} onScroll={onScroll}>
        <section className="welcome-page" aria-hidden={page !== 0}>
          <Sunset type="Red" height={270}>
            <div className="stack gap-8" style={{ alignItems: "center" }}>
              <LogoMark size={84} />
              <Wordmark size={44} />
            </div>
          </Sunset>
          <div className="welcome-body">
            <h2 className="display welcome-title">{tr("Your wine notebook")}</h2>
            <p>{tr("Remember every bottle you open: what it was, how you liked it, and what to drink next.")}</p>
            <div className="stack gap-8" style={{ marginTop: 8 }}>
              <span className="label">{tr("Language")}</span>
              <div className="row gap-8" role="group" aria-label={tr("Language")} style={{ flexWrap: "wrap" }}>
                {LANGS.map((l) => (
                  <button key={l.v} className={`chip ${currentLang() === l.v ? "on" : ""}`} aria-pressed={currentLang() === l.v} lang={l.v}
                    style={{ minHeight: 44, fontSize: 13, letterSpacing: "0.04em", textTransform: "none" }}
                    onClick={() => currentLang() !== l.v && setLang(l.v)}>{l.label}</button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="welcome-page" aria-hidden={page !== 1}>
          <Sunset type="White" height={270}>
            <div className="welcome-bottle" aria-hidden="true"><CameraIcon s={44} /></div>
          </Sunset>
          <div className="welcome-body">
            <h2 className="display welcome-title">{tr("Scan the label")}</h2>
            <p>{tr("Hold the bottle inside the outline until it turns green. Cépage reads the label and finds the wine among 100,000.")}</p>
            <p className="small muted">{tr("Not sure it got it right? Pick from the closest wines, or type the name. Labels in Hebrew work too.")}</p>
          </div>
        </section>

        <section className="welcome-page" aria-hidden={page !== 2}>
          <Sunset type="Rosé" height={270}>
            <span className="welcome-stars" aria-hidden="true">★★★★☆</span>
          </Sunset>
          <div className="welcome-body">
            <h2 className="display welcome-title">{tr("Taste, rate, remember")}</h2>
            <p>{tr("Four quick questions after the first glass. Your cellar keeps the label, your notes, how to serve it and wines you may like.")}</p>
            <p className="small muted">{tr("Your wines stay on this device. Sign in under Settings to back them up and see them everywhere.")}</p>
          </div>
        </section>
      </div>

      <div className="welcome-foot">
        <div className="welcome-dots" role="tablist" aria-label={tr("Pages")}>
          {[0, 1, 2].map((i) => (
            <button key={i} role="tab" aria-selected={page === i} aria-label={tr("Page {n}", { n: i + 1 })}
              className={page === i ? "on" : ""} onClick={() => go(i)} />
          ))}
        </div>
        {page < last ? (
          <button className="btn primary" style={{ width: "100%" }} onClick={() => go(page + 1)}>{tr("Next")}</button>
        ) : (
          <div className="stack gap-8">
            <button className="btn primary" style={{ width: "100%" }} onClick={() => close("/capture")}><CameraIcon s={18} /> {tr("Scan your first bottle")}</button>
            <button className="btn" style={{ width: "100%" }} onClick={() => close()}>{tr("Look around first")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
