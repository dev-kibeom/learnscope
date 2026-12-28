import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { app, BrowserWindow, ipcMain } from "electron";

app.on("window-all-closed", () => app.quit());

async function openWorkspace() {
  await app.whenReady();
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
  let db: DatabaseSync | undefined;
  function database() {
    if (!db) {
      const store = new DatabaseSync(join(app.getPath("userData"), "learning.sqlite"));
      store.exec(
        "CREATE TABLE IF NOT EXISTS notebook (id INTEGER PRIMARY KEY, body TEXT NOT NULL)",
      );
      db = store;
    }
    return db;
  }
  for (const op of ["read", "save"]) {
    ipcMain.on(`records:${op}`, (event, body) => {
      try {
        if (event.senderFrame !== window.webContents.mainFrame) throw Error("잘못된 기록 요청");
        if (op === "read") {
          event.returnValue =
            database().prepare("SELECT body FROM notebook WHERE id=1").get() ?? {};
        } else {
          if (typeof body !== "string") throw Error("잘못된 기록 형식");
          database().prepare("INSERT OR REPLACE INTO notebook VALUES(1,?)").run(body);
          event.returnValue = {};
        }
      } catch (error) {
        event.returnValue = { error: String(error) };
      }
    });
  }
  app.on("will-quit", () => db?.close());
  const server = process.env.ELECTRON_RENDERER_URL;
  if (import.meta.env.DEV && server) await window.loadURL(server);
  else await window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
}

openWorkspace().catch((error) => {
  console.error(error);
  app.exit(1);
});
