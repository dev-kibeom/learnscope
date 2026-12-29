import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, protocol } from "electron";
import type { Change } from "../core/records";
import { openRecords } from "./records";

protocol.registerSchemesAsPrivileged([
  { scheme: "practice", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
app.on("window-all-closed", () => app.quit());

async function openWorkspace() {
  await app.whenReady();
  protocol.handle("practice", async (request) => {
    const url = new URL(request.url);
    const file = url.pathname.slice(1);
    if (url.host !== "local" || !/^[a-z0-9_.-]+$/i.test(file) || file.startsWith("."))
      return new Response(null, { status: 404 });
    try {
      const bytes = await readFile(join(import.meta.dirname, "../practice", file));
      return new Response(bytes, {
        headers: {
          "Content-Type": file.endsWith(".mjs")
            ? "text/javascript"
            : file.endsWith(".html")
              ? "text/html"
              : file.endsWith(".wasm")
                ? "application/wasm"
                : "application/octet-stream",
          "Content-Security-Policy":
            "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'",
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  const window = new BrowserWindow({
    title: "LearnScope",
    width: 1340,
    height: 920,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, "../preload/index.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => {
    if (event.url !== window.webContents.getURL()) event.preventDefault();
  });
  let db: ReturnType<typeof openRecords> | undefined;
  function check(event: Electron.IpcMainInvokeEvent) {
    if (event.senderFrame !== window.webContents.mainFrame) throw Error("잘못된 기록 요청");
  }
  ipcMain.handle("records:read", (event) => {
    check(event);
    db ??= openRecords(join(app.getPath("userData"), "learning.sqlite"));
    return db.read();
  });
  ipcMain.handle("records:save", (event, batch: Change[], overwrite: boolean) => {
    check(event);
    if (!db) throw Error("학습 기록을 열지 못했습니다");
    db.save(batch, overwrite);
  });
  let ready = false;
  ipcMain.on("records:ready", (event) => {
    if (event.senderFrame === window.webContents.mainFrame) ready = true;
  });
  window.webContents.on("did-start-navigation", () => {
    ready = false;
  });
  window.on("close", (event) => {
    if (!ready || window.webContents.isCrashed()) return;
    event.preventDefault();
    window.webContents.send("records:closing");
  });
  ipcMain.on("records:closed", (event) => {
    if (event.senderFrame === window.webContents.mainFrame) window.destroy();
  });
  app.on("will-quit", () => db?.close());
  const server = process.env.ELECTRON_RENDERER_URL;
  if (import.meta.env.DEV && server) await window.loadURL(server);
  else await window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
}

openWorkspace().catch((error) => {
  console.error(error);
  app.exit(1);
});
