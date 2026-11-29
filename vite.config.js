import glsl from "vite-plugin-glsl";
import legacy from "@vitejs/plugin-legacy";
import { defineConfig, transformWithEsbuild } from "vite";

// Dev-mode plugin so iPhone 7 (iOS <= 15.8 Safari) can also open the Vite LAN dev server
// without crashing on ES2022 `static { ... }` blocks inside pre-bundled dependencies (e.g. three.core.js).
function ios15DevCompatPlugin() {
  return {
    name: "ios15-dev-compat",
    apply: "serve",
    async transform(code, id) {
      if (id.includes(".js") && /static\s*\{/.test(code)) {
        return transformWithEsbuild(code, id, {
          loader: "js",
          target: "safari13",
        });
      }
      return null;
    },
  };
}

export default defineConfig({
  root: "src/",
  publicDir: "../public/",

  build: {
    outDir: "../dist",
    emptyOutDir: true,
    cssTarget: "safari13",
    chunkSizeWarningLimit: 900,
  },

  optimizeDeps: {
    rolldownOptions: {
      transform: {
        target: "safari13",
      },
    },
  },

  plugins: [
    ios15DevCompatPlugin(),
    glsl(),
    legacy({
      targets: ["defaults", "iOS >= 12", "Safari >= 12"],
      modernTargets: "edge>=79, firefox>=67, chrome>=64, safari>=12, chromeAndroid>=64, iOS>=12",
      modernPolyfills: true,
    }),
  ],

  server: {
    host: true,
    port: 5173,
  },
});
