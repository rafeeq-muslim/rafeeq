import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"
import { viteSingleFile } from "vite-plugin-singlefile"
import { PRECACHE_GLOB_IGNORES, PRECACHE_GLOB_PATTERNS, chunkFileName } from "./src/sw/plt11-precache.ts"

// `vite build --mode review` produces one self-contained HTML file of the
// design gallery (see scripts/build-review.mjs). Every other mode builds the
// PWA.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === "review"
      ? [viteSingleFile()]
      : [
          VitePWA({
            strategies: "injectManifest",
            srcDir: "src",
            filename: "sw.ts",
            injectRegister: false,
            manifest: {
              name: "Rafeeq",
              short_name: "Rafeeq",
              description: "A companion for your first year",
              lang: "ar",
              dir: "rtl",
              start_url: "/app/",
              scope: "/app/",
              display: "standalone",
              orientation: "portrait",
              background_color: "#1d1645",
              theme_color: "#1d1645",
              icons: [
                { src: "/brand/rafeeq-app-icon-180.png", sizes: "180x180", type: "image/png" },
                { src: "/brand/rafeeq-app-icon-512.png", sizes: "512x512", type: "image/png" },
                { src: "/brand/rafeeq-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
              ],
            },
            // PLT-11 R2/R3: learner shell only (src/sw/plt11-precache.ts); the manifest
            // icons are already matched by the glob, so they are not added twice.
            includeManifestIcons: false,
            injectManifest: { globPatterns: PRECACHE_GLOB_PATTERNS, globIgnores: PRECACHE_GLOB_IGNORES, maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
            devOptions: { enabled: false },
          }),
        ]),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build:
    mode === "review"
      ? { outDir: "dist-review", emptyOutDir: true, copyPublicDir: false }
      : { chunkSizeWarningLimit: 900, rolldownOptions: { output: { chunkFileNames: chunkFileName } } }, // PLT-11 R2: predictable cities-data chunk
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  // The token contrast test (PLT-04) reads these stylesheets as text; the Urdu tests (PLT-03) read urdu.css and landing.css.
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["src/test-setup.ts"],
    testTimeout: 15000,
    css: { include: [/src\/styles\/tokens\.css/, /src\/index\.css/, /src\/styles\/urdu\.css/, /public\/landing\/landing\.css/] },
  },
}))
