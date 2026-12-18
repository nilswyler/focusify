// Exercise the installed app using a temporary profile, quiet local sounds,
// and a fresh Chrome profile. Run on a desktop with no other playback.
import { _electron as electron, chromium } from "playwright"
import { mkdtempSync, realpathSync, rmSync, existsSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { setTimeout as wait } from "node:timers/promises"
import { execFileSync, execFile } from "node:child_process"
import { promisify } from "node:util"
import { pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const run = promisify(execFile)
const dir = realpathSync(mkdtempSync(join(tmpdir(), "focusify-adaptive-")))
const bin = process.env.FOCUSIFY_BIN ?? "/Applications/Focusify.app/Contents/MacOS/Focusify"
const clip = join(dir, "video.mp4")
const wav = join(dir, "pings.wav")
const music = join(dir, "music.wav")
function render(dest, signal, video = false) {
  execFileSync("ffmpeg", [
    "-nostdin",
    "-v",
    "error",
    ...(video ? ["-f", "lavfi", "-i", "color=c=0x2066bb:s=640x360:r=24:d=11"] : []),
    "-f",
    "lavfi",
    "-i",
    signal,
    ...(video ? ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"] : []),
    dest,
  ])
}
const tone = "0.00042*sin(2*PI*345*t)"
let app, browser
try {
  render(
    wav,
    `aevalsrc='${tone}*(between(t,0.4,0.66)+between(t,1.15,1.47)+between(t,4,6.4))':d=10:s=48000`,
  )
  render(music, `aevalsrc='${tone}':d=2.5:s=48000`)
  render(clip, `aevalsrc='${tone}*lt(t,2)':d=11:s=48000`, true)
  app = await electron.launch({
    executablePath: bin,
    args: [`--user-data-dir=${dir}`, "--mute-audio"],
    env: { ...process.env, FOCUSIFY_TEST_DIR: dir },
  })
  await app.firstWindow()
  for (let i = 0; i < 80 && !app.windows().some((w) => w.url().endsWith("#main")); i++) await wait(100)
  const main = app.windows().find((w) => w.url().endsWith("#main"))
  await main.evaluate(() => {
    window.events = []
    window.focusify.watch((s) => {
      window.duck = s.prefs.duck
      const z = window.events.at(-1)
      if (!z || z.busy !== s.ducked || z.det !== s.detector)
        window.events.push({ at: Date.now(), busy: s.ducked, det: s.detector })
    })
  })
  await main.waitForFunction(() => window.duck)
  async function configure(min) {
    await main.evaluate(
      (min) =>
        window.focusify.command({
          prefs: { duck: { ...window.duck, min, detectSilence: true, delay: 500 } },
        }),
      min,
    )
    await main.waitForFunction((n) => window.duck.min === n && window.duck.detectSilence, min)
    await wait(900)
  }
  async function log(start, tag) {
    const events = await main.evaluate(() => window.events)
    const rows = events.filter((e) => e.at >= start).map((e) => ({ ...e, at: e.at - start }))
    console.log(tag, rows)
    return rows
  }
  await configure(500)
  let start = Date.now()
  await run("/usr/bin/afplay", [wav])
  await wait(1200)
  const pings = await log(start, "Short alerts followed by sustained audio")
  assert(pings.some((e) => e.det === "levels"))
  assert(!pings.some((e) => e.busy && e.at < 4400))
  assert(pings.some((e) => e.busy && e.at >= 4400 && e.at < 6000))
  assert(!pings.at(-1).busy)
  // A longer test threshold than the entire audible section proves the bypass.
  await configure(4000)
  const vlc = "/Applications/VLC.app/Contents/MacOS/VLC"
  if (existsSync(vlc)) {
    start = Date.now()
    await run(vlc, ["-I", "dummy", "--ignore-config", "--no-media-library", "--play-and-exit", music], {
      timeout: 12000,
    })
    await wait(1400)
    const player = await log(start, "VLC")
    assert(player.some((e) => e.busy && e.at < 2500))
    assert(!player.at(-1).busy)
  }
  browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--autoplay-policy=no-user-gesture-required", "--disable-background-networking"],
  })
  const tab = await browser.newPage()
  await tab.goto(pathToFileURL(clip).href)
  await tab.bringToFront()
  start = Date.now()
  await tab.evaluate(() => document.querySelector("video").play())
  await wait(6500)
  const video = await log(start, "Chrome video with silence")
  assert(video.some((e) => e.busy && e.at < 2000))
  assert(video.at(-1).busy)
  start = Date.now()
  await tab.evaluate(() => document.querySelector("video").pause())
  await wait(2900)
  const pause = await log(start, "Pause")
  assert(pause.some((e) => !e.busy))
  console.log("Adaptive ducking passed")
} finally {
  await browser?.close()
  await app?.close()
  rmSync(dir, { recursive: true, force: true })
}
