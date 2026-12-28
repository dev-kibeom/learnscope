import { defineConfig } from "electron-vite";

export default defineConfig({
  main: {},
  renderer: { build: { license: { fileName: "licenses.md" } }, server: { host: "127.0.0.1" } },
});
