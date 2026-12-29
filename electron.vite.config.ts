import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { defineConfig } from "electron-vite";

export default defineConfig({
  main: {
    plugins: [
      {
        name: "offline-python",
        writeBundle() {
          mkdirSync("out/practice", { recursive: true });
          cpSync("src/practice", "out/practice", { recursive: true });
          for (const file of [
            "pyodide.mjs",
            "pyodide.asm.mjs",
            "pyodide.asm.wasm",
            "pyodide-lock.json",
            "python_stdlib.zip",
            "package.json",
          ])
            copyFileSync(`node_modules/pyodide/${file}`, `out/practice/${file}`);
        },
      },
    ],
  },
  preload: { build: { rollupOptions: { output: { format: "cjs", entryFileNames: "index.cjs" } } } },
  renderer: { build: { license: { fileName: "licenses.md" } }, server: { host: "127.0.0.1" } },
});
