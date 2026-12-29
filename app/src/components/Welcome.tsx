// The welcome: one page the first time Corkino opens on a device (with an empty cellar): what it is,
// the language, Start. Opened again from
// Settings → About. Seen-or-not is kept on the device only (localStorage), not synced.
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { db } from "../lib/db";
import { LANGS, currentLang, setLang, tr } from "../lib/i18n";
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
  const nav = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const show = () => setOpen(true);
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
  // One page: what it is, the language, start. (It used to be three; friends found the app easier
  // to learn by using it, so the how-to now lives in Home's two big buttons.)
  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-label={tr("Welcome to Corkino")}>
      <div className="welcome-track">
        <section className="welcome-page">
          <Sunset type="Red" height={270}>
            <div className="stack gap-8" style={{ alignItems: "center" }}>
              <LogoMark size={84} />
              <Wordmark size={44} />
            </div>
          </Sunset>
          <div className="welcome-body">
            <h2 className="display welcome-title">{tr("Your pocket sommelier")}</h2>
            <p>{tr("Tell me the occasion and the food, and I'll pick 3 wines. Scan a bottle to see if it's right for you.")}</p>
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
      </div>
      <div className="welcome-foot">
        <button className="btn primary" style={{ width: "100%" }} onClick={() => close()}>{tr("Start")}</button>
      </div>
    </div>
  );
}
