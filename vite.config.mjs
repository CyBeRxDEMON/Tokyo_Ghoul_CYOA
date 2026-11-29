import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: "./",
  build: {
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1800,
    rollupOptions: { output: { inlineDynamicImports: mode === "offline" } },
  },
}));
