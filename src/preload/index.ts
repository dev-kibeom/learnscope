import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("records", {
  read: () => ipcRenderer.sendSync("records:read"),
  save: (body: string) => ipcRenderer.sendSync("records:save", body),
});
