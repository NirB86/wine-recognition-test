// "Put Corkino on your home screen": most people open the link in Safari or Chrome and never install
// it, so the app feels like a web page. Shown once, on a later visit (not over the welcome), only in a
// browser tab; also from More. Android's own install prompt is used when the browser offers one.
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { db } from "../lib/db";
import { tr } from "../lib/i18n";
import { LogoMark } from "./Logo";

const SEEN = "installTipSeen";
const VISITS = "visits";

type Prompt = Event & { prompt: () => Promise<void> };
let deferred: Prompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as Prompt; });
}

export const isInstalled = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const platform = () => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
};

export function InstallHelp({ onClose }: { onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const p = platform();
  const installed = isInstalled();
  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    deferred = null;
    onClose();
  }
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet stack gap-12" role="dialog" aria-modal="true" aria-labelledby="inst-head" onClick={(e) => e.stopPropagation()}>
        <div className="row gap-12">
          <LogoMark size={44} />
          <h2 id="inst-head" className="serif" style={{ fontSize: 22, margin: 0 }}>{tr("Put Corkino on your home screen")}</h2>
        </div>
        {installed ? (
          <p>{tr("It's already on your home screen. You're using the app.")}</p>
        ) : (
          <>
            <p className="small muted">{tr("It then opens like an app: full screen, quicker, and the camera remembers its permission.")}</p>
            {p === "ios" ? (
              <ol className="install-steps">
                <li>{tr("In Safari, tap the Share button (the square with an arrow, at the bottom).")}</li>
                <li>{tr("Scroll down and tap \"Add to Home Screen\".")}</li>
                <li>{tr("Tap \"Add\". Open Corkino from its icon from now on.")}</li>
              </ol>
            ) : deferred ? (
              <button className="btn primary" onClick={install}>{tr("Add to home screen")}</button>
            ) : (
              <ol className="install-steps">
                <li>{tr("Open the browser's menu (⋮ at the top right).")}</li>
                <li>{tr("Tap \"Add to Home screen\" or \"Install app\".")}</li>
                <li>{tr("Open Corkino from its icon from now on.")}</li>
              </ol>
            )}
            {p === "ios" && <p className="tiny muted">{tr("On iPhone this works in Safari. In another browser, open the link in Safari first.")}</p>}
          </>
        )}
        <button className="btn" onClick={onClose}>{installed ? tr("Close") : tr("Not now")}</button>
      </div>
    </div>
  );
}

/** Once, on the second visit or after the first wine, in a browser tab, on a phone. */
export function InstallTip() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    const n = Number(sessionStorage.getItem("counted") ? localStorage.getItem(VISITS) : (localStorage.getItem(VISITS) ?? 0)) || 0;
    if (!sessionStorage.getItem("counted")) { localStorage.setItem(VISITS, String(n + 1)); sessionStorage.setItem("counted", "1"); }
  }, []);
  useEffect(() => {
    if (open || localStorage.getItem(SEEN) || isInstalled() || platform() === "other") return;
    if (pathname !== "/" || !localStorage.getItem("guideSeen")) return;
    const visits = Number(localStorage.getItem(VISITS)) || 0;
    db.tastings.count().then((t) => { if (visits >= 2 || t > 0) setOpen(true); });
  }, [pathname, open]);
  if (!open) return null;
  return <InstallHelp onClose={() => { localStorage.setItem(SEEN, "1"); setOpen(false); }} />;
}
