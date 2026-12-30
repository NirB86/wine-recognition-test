import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/800.css";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { startSync } from "./lib/sync";
import { applyTextSize } from "./lib/textSize";
import { startLang, tr } from "./lib/i18n";

// The Corkino screen (index.html) stays while the app starts, and comes back while a new version loads:
// each time the app opens or returns to the front it asks for a new version; when there is one, the
// screen says so and the app reloads with it (registerType autoUpdate), instead of showing the old one.
const splash = document.getElementById("splash");
let updating = false;
function hideSplash() {
  if (updating || !splash) return;
  splash.classList.add("gone");
  setTimeout(() => { if (!updating) splash.style.display = "none"; }, 300);
}
function showUpdating() {
  if (!navigator.serviceWorker?.controller || !splash) return; // the very first visit: nothing old to replace
  updating = true;
  splash.style.display = "flex";
  splash.classList.remove("gone");
  const msg = document.getElementById("splash-msg");
  if (msg) msg.textContent = tr("Getting the new version…");
  setTimeout(() => { updating = false; hideSplash(); }, 12000); // never stuck: carry on with this version
}
// The start screen stays until the check for a new version has answered (at most 4 s; none offline).
let checked: () => void = () => {};
const versionChecked = new Promise<void>((ok) => { checked = ok; setTimeout(ok, 4000); });
if (!("serviceWorker" in navigator) || !navigator.onLine) checked();
registerSW({
  immediate: true,
  onRegisteredSW(_url, r) {
    if (!r) return checked();
    r.update().catch(() => {}).finally(checked);
    r.addEventListener("updatefound", showUpdating);
    if (r.installing) showUpdating();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") r.update().catch(() => {});
    });
  },
});
applyTextSize();
// Safari ignores user-scalable=no; stopping its pinch gesture keeps the page at its size.
// (The map still zooms: it handles touches itself.)
for (const g of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });
void startSync();
// The language's words load first, so the first screen is already in it.
startLang().finally(() => {
  createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
  // Gone once the first screen is drawn, 3 s have passed (the cork pops and Corki smiles), and the new-version check has answered.
  // A new version found later brings it back (showUpdating).
  const drawn = new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  const onePop = new Promise<void>((ok) => setTimeout(ok, Math.max(0, 3000 - performance.now()))); // 3 s: the cork pops and Corki smiles
  void Promise.all([drawn, onePop, versionChecked]).then(hideSplash);
});
