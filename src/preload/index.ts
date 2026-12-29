import { contextBridge, ipcRenderer } from "electron";
import type { Change } from "../core/records";

contextBridge.exposeInMainWorld("records", {
  read: () => ipcRenderer.invoke("records:read"),
  save: (batch: Change[], overwrite: boolean) =>
    ipcRenderer.invoke("records:save", batch, overwrite),
  discardAndClose: () => ipcRenderer.send("records:closed"),
  onClose: (flush: () => Promise<boolean>) => {
    ipcRenderer.on("records:closing", async () => {
      if (await flush()) ipcRenderer.send("records:closed");
    });
    ipcRenderer.send("records:ready");
  },
});
