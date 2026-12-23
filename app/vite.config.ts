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
      includeAssets: ["icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"],
      manifest: {
        name: "Cépage",
        short_name: "Cépage",
        description: "Have I tasted it? Your tasting journal and cellar, grape by grape.",
        theme_color: "#F4EEE3",
        background_color: "#F4EEE3",
        display: "standalone",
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
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024, // the world map's country outlines
        // The on-device text reader is big and only needed without Claude: cached when first used.
        globIgnores: ["ocr/**", "bottle-model/**"],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          // The 100K-wine list: cached after the first load so search works offline.
          { urlPattern: /\/bottle-model\//, handler: "CacheFirst", options: { cacheName: "bottle-model", expiration: { maxEntries: 4 } } },
          { urlPattern: /\/ocr\//, handler: "CacheFirst", options: { cacheName: "text-reader", expiration: { maxEntries: 8 } } },
          { urlPattern: /\/data\/wines\.json$/, handler: "CacheFirst", options: { cacheName: "wine-data", expiration: { maxEntries: 2 } } },
        ],
      },
    }),
  ],
  worker: { format: "es" },
  test: { environment: "node" },
} as Parameters<typeof defineConfig>[0]);
