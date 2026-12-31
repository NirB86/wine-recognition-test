import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

// The wine list's version: a hash of its contents. It goes into the list's address, so a phone that
// cached an older list (cache first, for offline search) downloads the new one once it changes.
const winesFile = new URL("./public/data/wines.json", import.meta.url);
const WINES_VERSION = fs.existsSync(winesFile)
  ? crypto.createHash("sha1").update(fs.readFileSync(winesFile)).digest("hex").slice(0, 10) : "dev";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// In `npm run dev`, serve api/claude.ts the way Vercel does in production.
function devApi(): Plugin {
  return {
    name: "dev-api",
    configureServer(server) {
      server.middlewares.use("/api/claude", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const mod = await server.ssrLoadModule("/api/claude.ts");
        const r: Response = await mod.POST(new Request("http://local/api/claude", {
          method: req.method, headers: req.headers as Record<string, string>, body: Buffer.concat(chunks),
        }));
        res.statusCode = r.status;
        res.setHeader("content-type", r.headers.get("content-type") ?? "application/json");
        res.end(await r.text());
      });
    },
  };
}

// The install sheet shows the app's description: one manifest per language, swapped in by i18n.ts.
const MANIFEST_TEXT: Record<string, { description: string; dir?: "rtl" }> = {
  he: { description: "הסומלייה שבכיס: איזה יין הערב, והאם הבקבוק הזה מתאים לכם?", dir: "rtl" },
  es: { description: "Tu sumiller de bolsillo: qué vino esta noche y si esta botella es para ti." },
  fr: { description: "Votre sommelier de poche : quel vin ce soir, et cette bouteille est-elle pour vous ?" },
};
function langManifests(): Plugin {
  let outDir = "dist";
  return {
    name: "lang-manifests",
    apply: "build",
    enforce: "post",
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    // After the PWA plugin has written manifest.webmanifest.
    closeBundle: {
      sequential: true,
      order: "post",
      handler() {
        const file = path.join(outDir, "manifest.webmanifest");
        if (!fs.existsSync(file)) return;
        const m = JSON.parse(fs.readFileSync(file, "utf8"));
        for (const [lang, t] of Object.entries(MANIFEST_TEXT)) {
          fs.writeFileSync(path.join(outDir, `manifest-${lang}.webmanifest`), JSON.stringify({ ...m, ...t, lang }));
        }
      },
    },
  };
}

export default defineConfig({
  define: { __WINES_VERSION__: JSON.stringify(WINES_VERSION), __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace("T", " ")) },
  // GitHub Pages serves the app from /<repo>/; the workflow sets BASE_PATH.
  base: process.env.BASE_PATH || "/",
  plugins: [
    react(),
    devApi(),
    langManifests(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"],
      manifest: {
        name: "Corkino",
        short_name: "Corkino",
        description: "Your pocket sommelier: which wine tonight, and is this bottle right for you?",
        theme_color: "#123C30",
        background_color: "#123C30",
        display: "standalone",
        orientation: "portrait",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        importScripts: ["push-sw.js"], // bottle reminders: lib/push.ts
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024, // the world map's country outlines
        // The on-device text reader is big and only needed without Claude: cached when first used.
        globIgnores: ["ocr/**", "bottle-model/**", "paddle/**", "splash/**"],
        navigateFallbackDenylist: [/^\/api\//, /^\/invite\//],
        runtimeCaching: [
          // The 100K-wine list: cached after the first load so search works offline.
          { urlPattern: /\/bottle-model\//, handler: "CacheFirst", options: { cacheName: "bottle-model", expiration: { maxEntries: 4 } } },
          { urlPattern: /\/ocr\//, handler: "CacheFirst", options: { cacheName: "text-reader", expiration: { maxEntries: 8 } } },
          // The label reader (lib/paddleOcr.ts): 28 MB, fetched on the first scan.
          { urlPattern: /\/paddle\//, handler: "CacheFirst", options: { cacheName: "label-reader", expiration: { maxEntries: 6 } } },
          { urlPattern: /\/data\/wines\.json/, handler: "CacheFirst", options: { cacheName: "wine-data", expiration: { maxEntries: 2 } } },
          // supermarket prices and kosher marks: fresh when online (refreshed weekly), the last copy offline
          { urlPattern: /\/data\/shelf\.json/, handler: "NetworkFirst", options: { cacheName: "shelf-data", networkTimeoutSeconds: 3, expiration: { maxEntries: 1 } } },
        ],
      },
    }),
  ],
  worker: { format: "es" },
  test: { environment: "node" },
} as Parameters<typeof defineConfig>[0]);
