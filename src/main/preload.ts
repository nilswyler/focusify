import { contextBridge, ipcRenderer } from "electron"
import type { Bridge } from "../shared/bridge"
const api: Bridge = {
  command: (action) => ipcRenderer.send("action", action),
  watch: (callback) => {
    ipcRenderer.on("state", (_, s) => callback(s))
    ipcRenderer.send("sync")
  },
  report: (kind) => ipcRenderer.send("audio", kind),
  chime: (fn) => {
    ipcRenderer.on("chime", () => fn())
  },
  wake: (fn) => {
    ipcRenderer.on("wake", () => fn())
  },
}
contextBridge.exposeInMainWorld("focusify", api)
