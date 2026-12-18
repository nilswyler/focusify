import { app, BrowserWindow, Menu } from "electron"
import { join } from "node:path"
import type { Command, State } from "../shared/state"

export const base = "focusify://app/index.html"
export function createWindowFactory(state: State, publish: () => void, quitting: () => boolean) {
  return function windowFor(role: "main" | "popup" | "audio") {
    const compact = role === "popup"
    const w = new BrowserWindow({
      width: compact ? 392 : 1060,
      height: compact ? 690 : 740,
      minWidth: compact ? 0 : 800,
      minHeight: compact ? 0 : 600,
      show: false,
      frame: !compact,
      resizable: !compact,
      fullscreenable: !compact,
      skipTaskbar: role !== "main",
      transparent: compact,
      backgroundColor: compact ? "#00000000" : "#ffffff",
      titleBarStyle: compact ? "default" : "hiddenInset",
      trafficLightPosition: { x: 20, y: 20 },
      webPreferences: {
        preload: join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        backgroundThrottling: role !== "audio",
        autoplayPolicy: "no-user-gesture-required",
        devTools: !app.isPackaged,
      },
    })
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
    w.webContents.on("will-attach-webview", (event) => event.preventDefault())
    w.webContents.on("will-frame-navigate", (event) => event.preventDefault())
    w.on("show", () => w.webContents.send("state", state))
    w.on("close", (e) => {
      if (!quitting()) {
        e.preventDefault()
        w.hide()
      }
    })
    if (compact) {
      w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      w.setAlwaysOnTop(true, "pop-up-menu")
      w.on("blur", () => w.hide())
      w.webContents.on("before-input-event", (_, key) => {
        if (key.key === "Escape" && key.type === "keyDown") w.hide()
      })
    }
    w.webContents.on("render-process-gone", () => {
      if (quitting()) return
      if (role === "audio") {
        state.playing = false
        state.warning = "Audio stopped. Press play to restart."
        publish()
      }
      setTimeout(() => {
        if (!quitting()) void w.loadURL(`${base}#${role}`)
      }, 1000)
    })
    void w.loadURL(`${base}#${role}`)
    return w
  }
}
export function installMenu(act: (command: Command) => void) {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Focusify",
        submenu: [
          { role: "about" },
          { label: "Settings…", accelerator: "Cmd+,", click: () => act("settings") },
          { role: "hide" },
          { role: "quit" },
        ],
      },
      { role: "editMenu" },
      {
        label: "Playback",
        submenu: [
          { label: "Play or pause", accelerator: "Cmd+P", click: () => act("toggle") },
          { label: "Next", accelerator: "Cmd+Right", click: () => act("next") },
          { label: "Previous", accelerator: "Cmd+Left", click: () => act("previous") },
        ],
      },
      {
        label: "Window",
        submenu: [
          { label: "Open Focusify", click: () => act("show") },
          { label: "Mini player", accelerator: "Cmd+Shift+M", click: () => act("popup") },
          { role: "minimize" },
          { role: "close" },
        ],
      },
    ]),
  )
}
