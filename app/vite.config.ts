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

export default defineConfig({
  // GitHub Pages serves the app from /<repo>/; the workflow sets BASE_PATH.
  base: process.env.BASE_PATH || "/",
  plugins: [
    react(),
    devApi(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icon-192.png", "icon-512.png"],
      manifest: {
        name: "Wine memory",
        short_name: "Wine memory",
        description: "Have I tasted it? Your personal wine memory.",
        theme_color: "#140D10",
        background_color: "#140D10",
        display: "standalone",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // The on-device text reader is big and only needed without Claude: cached when first used.
        globIgnores: ["ocr/**"],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          // The 100K-wine list: cached after the first load so search works offline.
          { urlPattern: /\/ocr\//, handler: "CacheFirst", options: { cacheName: "text-reader", expiration: { maxEntries: 6 } } },
          { urlPattern: /\/data\/wines\.json$/, handler: "CacheFirst", options: { cacheName: "wine-data", expiration: { maxEntries: 2 } } },
          { urlPattern: /^https:\/\/tile\.openstreetmap\.org\//, handler: "CacheFirst",
            options: { cacheName: "map-tiles", expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 } } },
        ],
      },
    }),
  ],
  worker: { format: "es" },
  test: { environment: "node" },
} as Parameters<typeof defineConfig>[0]);
