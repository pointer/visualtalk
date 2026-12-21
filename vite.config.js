import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite"; // Add this
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

// const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  // The media-E2EE feasibility probe (Phase 0, docs/e2ee-media-feasibility.md)
  // is dev tooling: unless the dev server runs or a probe build is explicitly
  // requested, alias its modules to stubs so the inline SDK E2EE worker and
  // the loopback JWT helper never enter a shipping bundle.
  const probeActive = command === "serve" || process.env.VITE_ENABLE_PROBE === "1";
  const stub = (rel) => path.resolve(here, rel);

  // Background blur runs Google's MediaPipe selfie segmenter (ADR 0018). It is
  // a Pro feature (ADR 0008): Community builds get the no-op stub instead, so
  // neither the code nor the ~14 MB WebAssembly and the .tflite model are
  // emitted into a CE bundle. Kept separate from __PRO_EDITION__ dead-code
  // elimination because a dynamic import is not reliably tree-shaken.
  const proEdition = process.env.VITE_EDITION === "pro";

  return {
    plugins: [tailwindcss(), solid()],

    resolve: {
      alias: [
        ...(probeActive
          ? []
          : [
              { find: "./lib/e2eeProbe", replacement: stub("src/lib/e2eeProbe.disabled.js") },
              { find: "../lib/e2eeProbe", replacement: stub("src/lib/e2eeProbe.disabled.js") },
              {
                find: "./components/E2eeProbePanel",
                replacement: stub("src/components/E2eeProbePanel.disabled.jsx"),
              },
              {
                find: "./E2eeProbePanel",
                replacement: stub("src/components/E2eeProbePanel.disabled.jsx"),
              },
            ]),
        ...(proEdition
          ? []
          : [
              {
                find: "../lib/backgroundSegmenter",
                replacement: stub("src/lib/backgroundSegmenter.disabled.js"),
              },
              {
                find: "./lib/backgroundSegmenter",
                replacement: stub("src/lib/backgroundSegmenter.disabled.js"),
              },
            ]),
      ],
    },

  // Compile-time constants for edition gating.
  //  * __PRO_EDITION__ is the edition flag: streaming, recording, backgrounds
  //    and the AI assistant are paid features gated on it (docs/decisions/0008).
  //  * __E2EE_ENABLED__ is the crypto flag (chat/file encryption only).
  define: {
    __PRO_EDITION__: JSON.stringify(process.env.VITE_EDITION === "pro"),
    __E2EE_ENABLED__: JSON.stringify(process.env.VITE_ENABLE_E2EE === "true"),
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: "0.0.0.0",
    // host: host ||  "0.0.0.0",   // 👈 Allow access from other devices
    // hmr: host
    //   ? {
    //       protocol: "ws",
    //       host,
    //       port: 1420,
    //     }
    //   : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
  };
});
