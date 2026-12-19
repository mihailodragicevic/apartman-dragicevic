import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://apartmandragicevic.com",
  trailingSlash: "always",
  build: { inlineStylesheets: "always", assets: "_a" },
  compressHTML: true,
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 0 } },
});
