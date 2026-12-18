import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  net,
  powerMonitor,
  protocol,
  screen,
  session,
  type IpcMainEvent,
} from "electron"
import { readFileSync, writeFileSync, renameSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import {
  apply,
  activateLibrary,
  command,
  clock,
  phase,
  disk,
  restore,
  tick,
  type Command,
  type State,
} from "../shared/state"
import { AlbumError, downloadAlbum } from "./download"
import { collection } from "./collection"
import { observe } from "./duck"
import { startMenu } from "./menu"
import { placement } from "./geometry"

const root = join(__dirname, "../web")
const isTest =
  Boolean(process.env.FOCUSIFY_TEST_DIR) &&
  (!app.isPackaged || app.commandLine.getSwitchValue("user-data-dir") === process.env.FOCUSIFY_TEST_DIR)
if (isTest) app.setPath("userData", String(process.env.FOCUSIFY_TEST_DIR))
// Keep the original profile on case-sensitive volumes when the display name changes.
else if (!app.commandLine.hasSwitch("user-data-dir"))
  app.setPath("userData", join(app.getPath("appData"), "focusify"))
const file = join(app.getPath("userData"), "session.json")
const base = "focusify://app/index.html"
protocol.registerSchemesAsPrivileged([
  {
    scheme: "focusify",
    privileges: { standard: true, stream: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
])
const albumPath = join(app.getPath("userData"), "Atlas")
let album: ReturnType<typeof collection>
let transfer: AbortController | undefined
let state: State
let menu: ReturnType<typeof startMenu> | undefined
let main: BrowserWindow, pop: BrowserWindow, audio: BrowserWindow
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
  menu?.update(text, state.playing)
}
function openMain(settings = false) {
  if (main.isMinimized()) main.restore()
  main.show()
  main.focus()
  if (settings) main.webContents.send("wake")
}
function popup() {
  if (pop.isVisible()) {
    pop.hide()
    return
  }
  const cursor = screen.getCursorScreenPoint()
  const area = screen.getDisplayNearestPoint(cursor).workArea
  const anchor = { ...cursor, width: 1, height: 1 }
  pop.setBounds(placement(anchor, area))
  pop.show()
  pop.focus()
}
let refresh: NodeJS.Timeout | undefined
function restartDetector() {
  clearTimeout(refresh)
  monitor?.()
  monitor = undefined
  configure()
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
function openAlbum() {
  if (!album.available || state.atlas) return
  state.playing = false
  state.download = undefined
  state.downloadPaused = undefined
  activateLibrary(state)
  // Recreate the audio context at the recording sample rate.
  audio.reload()
  publish(true)
}

async function fetchAlbum() {
  if (transfer || album.available || quitting) return
  const controller = new AbortController()
  transfer = controller
  state.downloadPaused = undefined
  state.download = { status: "loading", percent: 0 }
  publish(true)
  try {
    await downloadAlbum(
      albumPath,
      (percent) => {
        if (!controller.signal.aborted && state.download) {
          state.download.percent = percent
          publish()
        }
      },
      controller.signal,
    )
    if (controller.signal.aborted) return
    album = collection(albumPath)
    if (!album.available) throw new AlbumError("Check your Atlas folder")
    if (state.playing) {
      state.download = { status: "ready", percent: 100 }
      publish()
    } else openAlbum()
  } catch (error) {
    if (quitting) return
    const percent = state.download?.percent ?? 0
    state.download = controller.signal.aborted
      ? { status: "paused", percent }
      : {
          status: "error",
          percent,
          message: error instanceof AlbumError ? error.message : "Couldn’t download Atlas",
        }
    publish(true)
  } finally {
    transfer = undefined
  }
}
function act(c: Command) {
  if (c === "download") return void fetchAlbum()
  if (c === "openAlbum") return openAlbum()
  if (c === "pauseDownload") {
    if (transfer) {
      state.downloadPaused = true
      transfer.abort()
      publish(true)
    }
    return
  }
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
    const { duck } = state.prefs
    if (duck.enabled !== last.duck.enabled || duck.detectSilence !== last.duck.detectSilence) {
      restartDetector()
    } else if (duck.exclude !== last.duck.exclude) {
      clearTimeout(refresh)
      refresh = setTimeout(restartDetector, 400)
    }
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
  album = collection(albumPath)
  if (album.available) activateLibrary(state)
  else {
    if (state.track.recording) {
      state.track = restore("").track
      state.position = 0
    }
    if (state.downloadPaused) state.download = { status: "paused", percent: 0 }
  }
  protocol.handle("focusify", (request) => {
    const url = new URL(request.url)
    if (url.host === "app" && url.pathname.startsWith("/atlas/"))
      return album.serve(url.pathname, request)
    if (
      url.host !== "app" ||
      !/^\/(?:index\.html|chamber\.pcm|stream\.js|assets\/[\w.-]+\.(js|css|woff2))$/.test(url.pathname)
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
    if (typeof value === "object" && value && state.track.recording && value.serial === state.serial) {
      if (value.kind === "ended" && state.playing) {
        if (state.prefs.repeat) act({ seek: 0 })
        else act("next")
      }
      if (value.kind === "failed") {
        state.playing = false
        state.warning = "Could not play this recording. Try another track."
        publish()
      }
      if (value.kind === "tick" && state.playing) value = "tick"
    } else if (state.track.recording && value === "tick") return
    if (value === "loop" && state.prefs.repeat) state.position = 0
    if (value === "tick") {
      const before = phase(state)
      tick(state)
      if (before && before !== phase(state)) audio.webContents.send("chime")
      publish(state.elapsed % 10 === 0 || state.completed, !state.completed)
    }
    if (value === "error") {
      state.playing = false
      state.warning = "Audio unavailable. Restart Focusify."
      publish()
    }
  })
  main = windowFor("main")
  pop = windowFor("popup")
  audio = windowFor("audio")
  const menuFile = app.isPackaged
    ? join(process.resourcesPath, "../Helpers/Focusify Menu.app/Contents/MacOS/FocusifyMenu")
    : join(__dirname, "../bin/focusify-menu")
  function connectMenu() {
    if (quitting) return
    menu = startMenu(menuFile, act, () => {
      if (quitting) return
      menu = undefined
      state.warning = "Menu bar unavailable. Open the mini player with ⇧⌘M."
      publish()
      setTimeout(connectMenu, 10000)
    })
    publish()
  }
  if (!isTest) connectMenu()
  if (!state.prefs.dock) app.dock?.hide()
  if (!process.argv.includes("--background") && !app.getLoginItemSettings().wasOpenedAtLogin)
    main.once("ready-to-show", () => openMain())
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Focusify",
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
          { label: "Open Focusify", click: () => openMain() },
          { label: "Mini player", accelerator: "Cmd+Shift+M", click: () => popup() },
          { role: "minimize" },
          { role: "close" },
        ],
      },
    ]),
  )
  shortcuts()
  configure()
  if (
    !album.available &&
    !state.downloadPaused &&
    (!isTest || process.env.FOCUSIFY_TEST_DOWNLOAD === "1")
  )
    void fetchAlbum()
  powerMonitor.on("resume", () => {
    audio.webContents.send("wake")
    restartDetector()
  })
  app.on("activate", () => openMain())
  app.on("second-instance", () => openMain())
}
if (!app.requestSingleInstanceLock()) app.quit()
else void app.whenReady().then(start)
app.on("before-quit", () => {
  quitting = true
  transfer?.abort()
  clearTimeout(refresh)
  menu?.stop()
  monitor?.()
  save()
  globalShortcut.unregisterAll()
})
