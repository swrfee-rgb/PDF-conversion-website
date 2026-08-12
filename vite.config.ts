import { cpSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";

const root = dirname(fileURLToPath(import.meta.url));

function copyPdfjsAssets(): Plugin {
  const copy = () => {
    const dest = resolve(root, "public/pdfjs");
    mkdirSync(dest, { recursive: true });
    cpSync(
      resolve(root, "node_modules/pdfjs-dist/cmaps"),
      resolve(dest, "cmaps"),
      { recursive: true },
    );
    cpSync(
      resolve(root, "node_modules/pdfjs-dist/standard_fonts"),
      resolve(dest, "standard_fonts"),
      { recursive: true },
    );
  };

  return {
    name: "copy-pdfjs-assets",
    buildStart: copy,
    configureServer: copy,
  };
}

export default defineConfig({
  plugins: [copyPdfjsAssets()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    chunkSizeWarningLimit: 1600,
  },
});
