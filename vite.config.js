import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      // Open cabinets from earlier releases also use this public startGame API.
      input: { index: "index.html", "arcade-engine-v1": "src/games.js" },
      preserveEntrySignatures: "strict",
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "arcade-engine-v1"
            ? "assets/arcade-engine-v1.js"
            : "assets/[name]-[hash].js",
      },
    },
  },
});
