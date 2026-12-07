import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

/** cada build ganha uma versão própria no Service Worker (public/sw.js), o que renova o cache do app */
function swVersion(): Plugin {
  let outDir = "dist";
  return {
    name: "olimpo-sw-version",
    apply: "build",
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const file = path.resolve(outDir, "sw.js");
      if (!fs.existsSync(file)) return;
      const version = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
      fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("__BUILD__", version));
    },
  };
}

// O build gera um único index.html autocontido em dist/ (+ arquivos da PWA vindos de public/)
export default defineConfig({
  plugins: [react(), viteSingleFile(), swVersion()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
