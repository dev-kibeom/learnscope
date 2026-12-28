import { join } from "node:path";
import { app, BrowserWindow } from "electron";

app.on("window-all-closed", () => app.quit());

async function openWorkspace() {
  await app.whenReady();
  const window = new BrowserWindow({
    title: "LearnScope",
    width: 1120,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => {
    if (event.url !== window.webContents.getURL()) event.preventDefault();
  });
  const server = process.env.ELECTRON_RENDERER_URL;
  if (import.meta.env.DEV && server) await window.loadURL(server);
  else await window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
}

openWorkspace().catch((error) => {
  console.error(error);
  app.exit(1);
});
