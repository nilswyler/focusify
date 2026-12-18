import { _electron as electron } from "playwright"
import { expect } from "@playwright/test"
import { mkdtempSync, realpathSync, cpSync, readFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import assert from "node:assert/strict"
const dir = realpathSync(mkdtempSync(join(tmpdir(), "atlas-smoke-")))
if (!process.env.FOCUSIFY_ALBUM)
  throw Error("Set FOCUSIFY_ALBUM to the directory of numbered Opus files")
cpSync(process.env.FOCUSIFY_ALBUM, join(dir, "Atlas"), { recursive: true })
const bin = process.env.FOCUSIFY_BIN
const launch = async () =>
  electron.launch({
    executablePath: bin,
    args: [...(bin ? [`--user-data-dir=${dir}`] : ["."]), "--mute-audio"],
    env: { ...process.env, FOCUSIFY_TEST_DIR: dir },
  })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function windowFor(app, role) {
  for (let i = 0; i < 80; i++) {
    const p = app.windows().find((w) => w.url().endsWith(`#${role}`))
    if (p) {
      p.setDefaultTimeout(4500)
      return p
    }
    await wait(100)
  }
  throw Error(`No ${role}`)
}
let app = await launch()
try {
  app.on("console", (m) => {
    if (m.type() === "error") console.error(m.text())
  })
  const p = await windowFor(app, "main")
  const audio = await windowFor(app, "audio")
  const pop = await windowFor(app, "popup")
  await p.waitForSelector(".album")
  await expect(p.locator(".album .track")).toHaveCount(10)
  await audio.evaluate(() => {
    const original = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (element) {
      const src = original.call(this, element)
      const meter = this.createAnalyser()
      src.connect(meter)
      window.deck = { meter, element }
      return src
    }
  })
  await p.locator(".play-album").click()
  await audio.waitForFunction(() => window.deck?.element.currentTime > 0.35)
  await p.screenshot({ path: "build/atlas.png" })
  const heard = async () =>
    audio.waitForFunction(() => {
      const data = new Float32Array(2048)
      window.deck.meter.getFloatTimeDomainData(data)
      return data.some((x) => Math.abs(x) > 0.00005)
    })
  for (let i = 0; i < 10; i++) {
    if (i) await p.getByLabel("Next", { exact: true }).click()
    await audio.waitForFunction(
      (i) =>
        window.deck.element.src.endsWith(`${String(i + 1).padStart(2, "0")}.opus`) &&
        window.deck.element.currentTime > 0.28,
      i,
    )
    await heard()
    console.log(await p.locator("h1").innerText())
  }
  await p.getByLabel("Next", { exact: true }).click()
  await p.getByLabel("Track position").fill("216")
  await audio.waitForFunction(
    () => window.deck.element.currentTime > 216 && window.deck.element.currentTime < 219,
  )
  await heard()
  await p.getByLabel("Mini player").click()
  await pop.waitForSelector(".recorded")
  await pop.screenshot({ path: "build/atlas-pop.png" })
  await pop.getByLabel("Previous", { exact: true }).click()
  await expect(p.locator("h1")).toHaveText("Light Conveyor")
  await pop.getByLabel("Repeat track").click()
  await pop.getByLabel("Track position").fill("1151")
  await audio.waitForFunction(() => window.deck.element.currentTime > 1150)
  await audio.waitForFunction(() => window.deck.element.currentTime < 2 && !window.deck.element.paused)
  await expect(p.locator("h1")).toHaveText("Light Conveyor")
  await pop.getByLabel("Repeat track").click()
  await pop.getByLabel("Track position").fill("1151")
  await expect(p.locator("h1")).toHaveText("Copper Meridian")
  await p.evaluate(() => window.focusify.command({ seek: 131 }))
  await audio.waitForFunction(() => window.deck.element.currentTime >= 131)
  await app.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.hide()
  })
  await audio.waitForFunction(() => window.deck.element.currentTime > 132.2)
  await heard()
  await p.evaluate(() => window.focusify.command("pause"))
  await wait(600)
  assert(await audio.evaluate(() => window.deck.element.paused))
  assert.equal(await p.locator("aside").count(), 0)
  await app.close()
  const s = JSON.parse(readFileSync(join(dir, "session.json"), "utf8"))
  assert(s.track.recording === 1 && s.position >= 132)
  app = await launch()
  const q = await windowFor(app, "main")
  await expect(q.locator("h1")).toHaveText("Copper Meridian")
  await q.getByLabel("Play", { exact: true }).click()
  await wait(1500)
  assert(Number(await q.getByLabel("Track position").inputValue()) > s.position)
  await q.locator("nav").getByText("Start").click()
  await q.locator(".activities button").first().click()
  await expect(q.locator(".recorded")).toHaveCount(0)
  await wait(1200)
  assert.equal(await q.locator("aside").count(), 0)
  console.log(
    "Track order, audio signal, seek, repeat, advance, background, resume and generator passed.",
  )
} finally {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
}
