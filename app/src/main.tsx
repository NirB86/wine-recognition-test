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
import { startLang } from "./lib/i18n";

registerSW({ immediate: true });
applyTextSize();
// Safari ignores user-scalable=no; stopping its pinch gesture keeps the page at its size.
// (The map still zooms: it handles touches itself.)
for (const g of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });
void startSync();
// The language's words load first, so the first screen is already in it.
startLang().finally(() => createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>));
