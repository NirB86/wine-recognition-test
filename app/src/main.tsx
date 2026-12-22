import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/fraunces/500.css";
import "@fontsource/fraunces/600.css";
import "@fontsource/fraunces/600-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/caveat/500.css";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { startSync } from "./lib/sync";
import { applyTextSize } from "./lib/textSize";

registerSW({ immediate: true });
applyTextSize();
// Safari ignores user-scalable=no; stopping its pinch gesture keeps the page at its size.
// (The map still zooms: it handles touches itself.)
for (const g of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });
void startSync();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
