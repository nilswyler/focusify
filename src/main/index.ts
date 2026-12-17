import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  powerMonitor,
  protocol,
  screen,
  session,
  Tray,
  type IpcMainEvent,
} from "electron"
import { readFileSync, writeFileSync, renameSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import {
  apply,
  command,
  clock,
  phase,
  disk,
  restore,
  tick,
  type Command,
  type State,
} from "../shared/state"
import { observe } from "./duck"
import { placement } from "./geometry"

const root = join(__dirname, "../web")
const isTest = !app.isPackaged && Boolean(process.env.FOCUSIFY_TEST_DIR)
if (isTest) app.setPath("userData", String(process.env.FOCUSIFY_TEST_DIR))
const file = join(app.getPath("userData"), "session.json")
const base = "focusify://app/index.html"
protocol.registerSchemesAsPrivileged([
  {
    scheme: "focusify",
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
])
let state: State
let tray: Tray, main: BrowserWindow, pop: BrowserWindow, audio: BrowserWindow
let quitting = false,
  monitor: (() => void) | undefined,
  saving: NodeJS.Timeout | undefined
function save() {
  if (!state) return
  try {
    writeFileSync(`${file}.tmp`, JSON.stringify(disk.parse(state)), { mode: 0o600 })
    renameSync(`${file}.tmp`, file)
  } catch {
    state.warning = "Could not save to Application Support."
  }
}
function publish(persist = false, clockOnly = false) {
  if (persist && !saving)
    saving = setTimeout(() => {
      save()
      saving = undefined
    }, 350)
  for (const w of [main, pop, audio])
    if (w && !w.isDestroyed() && !w.webContents.isDestroyed() && (!clockOnly || w.isVisible()))
      w.webContents.send("state", state)
  const text = state.prefs.timer ? (state.prefs.minutes ? "" : "∞ ") + clock(state) : ""
  if (tray && tray.getTitle() !== text) tray.setTitle(text, { fontType: "monospacedDigit" })
}
function openMain(settings = false) {
  if (main.isMinimized()) main.restore()
  main.show()
  main.focus()
  if (settings) main.webContents.send("wake")
}
function popup(click?: Electron.Point) {
  if (pop.isVisible()) {
    pop.hide()
    return
  }
  const rect = tray.getBounds()
  const cursor = click ?? screen.getCursorScreenPoint()
  const area = screen.getDisplayNearestPoint(cursor).workArea
  const valid =
    rect.width > 0 &&
    rect.height > 0 &&
    rect.x >= area.x &&
    rect.x + rect.width <= area.x + area.width &&
    rect.x !== area.x
  const anchor =
    valid && (!click || Math.abs(rect.x + rect.width / 2 - cursor.x) <= rect.width)
      ? rect
      : { ...cursor, width: 1, height: 1 }
  pop.setBounds(placement(anchor, area))
  pop.show()
  pop.focus()
}
function configure() {
  if (state.prefs.duck.enabled && !monitor)
    monitor = observe(
      app.isPackaged ? join(process.resourcesPath, "activity") : join(__dirname, "../bin/activity"),
      state,
      publish,
    )
  if (!state.prefs.duck.enabled && monitor) {
    monitor()
    monitor = undefined
  }
}
function shortcuts() {
  globalShortcut.unregisterAll()
  if (isTest) return
  for (const [action, key] of Object.entries(state.prefs.keys)) {
    if (!key) continue
    try {
      if (globalShortcut.register(key, () => act(action as Command))) continue
    } catch {}
    state.warning = `Shortcut unavailable · ${key}`
  }
}
function act(c: Command) {
  if (c === "show") return openMain()
  if (c === "settings") return openMain(true)
  if (c === "popup") return popup()
  if (c === "quit") return app.quit()
  if (c === "dismiss") {
    state.warning = ""
    publish()
    return
  }
  const last = state.prefs
  apply(state, c)
  if (typeof c === "object" && "prefs" in c) {
    if (last.keys !== state.prefs.keys) {
      state.warning = ""
      shortcuts()
    }
    if (last.dock !== state.prefs.dock) state.prefs.dock ? void app.dock?.show() : app.dock?.hide()
    if (last.login !== state.prefs.login && !isTest) {
      try {
        if (!app.isPackaged) throw Error()
        app.setLoginItemSettings({ openAtLogin: state.prefs.login, args: ["--background"] })
      } catch {
        state.prefs.login = false
        state.warning = "Login launch requires the installed application."
      }
    }
    configure()
  }
  publish(true)
}
function windowFor(role: "main" | "popup" | "audio") {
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
    backgroundColor: compact ? "#00000000" : "#11111c",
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
  w.webContents.on("will-navigate", (event) => event.preventDefault())
  w.on("show", () => w.webContents.send("state", state))
  w.on("close", (e) => {
    if (!quitting) {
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
    if (quitting) return
    if (role === "audio") {
      state.playing = false
      state.warning = "Audio stopped. Press play to restart."
      publish()
    }
    setTimeout(() => {
      if (!quitting) void w.loadURL(`${base}#${role}`)
    }, 1000)
  })
  void w.loadURL(`${base}#${role}`)
  return w
}
function trusted(e: IpcMainEvent) {
  return (
    [main, pop, audio].some((w) => w?.webContents === e.sender) &&
    e.senderFrame === e.sender.mainFrame &&
    e.senderFrame.url.startsWith(`${base}#`)
  )
}
function start() {
  let json = ""
  try {
    json = readFileSync(file, "utf8")
  } catch {}
  state = restore(json)
  protocol.handle("focusify", (request) => {
    const url = new URL(request.url)
    if (
      url.host !== "app" ||
      !/^\/(?:index\.html|scene[0-7]\.webp|chamber\.pcm|stream\.js|assets\/[\w.-]+\.(js|css|woff2))$/.test(
        url.pathname,
      )
    )
      return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(join(root, url.pathname)).href)
  })
  session.defaultSession.setPermissionRequestHandler((_wc, _name, done) => done(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  ipcMain.on("action", (e, value) => {
    if (!trusted(e)) return
    const parsed = command.safeParse(value)
    if (parsed.success) act(parsed.data)
  })
  ipcMain.on("sync", (e) => {
    if (trusted(e)) e.reply("state", state)
  })
  ipcMain.on("audio", (e, value) => {
    if (!trusted(e) || e.sender !== audio.webContents) return
    if (value === "tick") {
      const before = phase(state)
      tick(state)
      if (before && before !== phase(state)) audio.webContents.send("chime")
      publish(state.elapsed % 10 === 0 || state.completed, !state.completed)
    }
    if (value === "error") {
      state.playing = false
      state.warning = "Audio unavailable. Restart focusify."
      publish()
    }
  })
  const icon = nativeImage
    .createFromPath(join(root, "markTemplate@2x.png"))
    .resize({ width: 18, height: 18 })
  icon.setTemplateImage(true)
  tray = new Tray(icon)
  tray.setToolTip("focusify")
  tray.on("click", () => popup(screen.getCursorScreenPoint()))
  tray.on("right-click", () =>
    tray.popUpContextMenu(
      Menu.buildFromTemplate([
        { label: state.playing ? "Pause" : "Play", click: () => act("toggle") },
        { label: "Next composition", click: () => act("next") },
        { type: "separator" },
        { label: "Open focusify", click: () => openMain() },
        { label: "Settings…", click: () => openMain(true) },
        { role: "quit" },
      ]),
    ),
  )
  main = windowFor("main")
  pop = windowFor("popup")
  audio = windowFor("audio")
  if (!state.prefs.dock) app.dock?.hide()
  if (!process.argv.includes("--background") && !app.getLoginItemSettings().wasOpenedAtLogin)
    main.once("ready-to-show", () => openMain())
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "focusify",
        submenu: [
          { role: "about" },
          { label: "Settings…", accelerator: "Cmd+,", click: () => openMain(true) },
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
          { label: "Open focusify", click: () => openMain() },
          { role: "minimize" },
          { role: "close" },
        ],
      },
    ]),
  )
  shortcuts()
  configure()
  powerMonitor.on("resume", () => {
    audio.webContents.send("wake")
    monitor?.()
    monitor = undefined
    configure()
  })
  app.on("activate", () => openMain())
  app.on("second-instance", () => openMain())
}
if (!app.requestSingleInstanceLock()) app.quit()
else void app.whenReady().then(start)
app.on("before-quit", () => {
  quitting = true
  monitor?.()
  save()
  globalShortcut.unregisterAll()
})
