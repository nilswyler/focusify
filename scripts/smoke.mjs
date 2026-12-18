import { _electron as electron } from "playwright"
import { expect } from "@playwright/test"
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
const profile = realpathSync(mkdtempSync(join(tmpdir(), "focusify-")))
process.once("exit", () => rmSync(profile, { recursive: true, force: true }))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const launch = async () =>
  electron.launch({
    executablePath: process.env.FOCUSIFY_BIN,
    args: [
      ...(process.env.FOCUSIFY_BIN ? [`--user-data-dir=${profile}`] : ["."]),
      ...(process.env.FOCUSIFY_TEST_NO_DUCK === "1" ? ["--mute-audio"] : []),
    ],
    env: { ...process.env, FOCUSIFY_TEST_DIR: profile },
  })
const app = await launch()
const log = []
app.on("console", (m) => {
  if (m.type() === "error") console.log(m.text(), m.location().url)
})
try {
  app.process().stderr.on("data", (s) => console.log(s.toString().slice(0, 400)))
  app.on("window", (w) => {
    w.on("console", (m) => {
      if (m.type() === "error") console.log(m.text(), m.location().url)
    })
    w.on("pageerror", (e) => log.push(e.message))
  })
  await wait(1900)
  const page = app.windows().find((w) => w.url().endsWith("#main"))
  console.log(
    app.windows().map((w) => w.url()),
    log,
  )
  if (!page) throw Error("Missing main")
  page.setDefaultTimeout(4000)
  const shot = async (w, name) => {
    if (process.env.SHOTS)
      await w.screenshot({ scale: "css", path: join(process.env.SHOTS, `${name}.png`) })
  }
  assert.equal(await page.title(), "Focusify")
  assert.equal((await page.locator(".brand").innerText()).trim(), "focusify")
  assert.equal(await app.evaluate(({ app }) => app.getPath("userData")), profile)
  await page.mouse.move(4, 80)
  await shot(page, "full")
  await page.locator("nav").getByText("Settings").click()
  const wideStereo = page.getByLabel("Wider stereo")
  assert.equal(await wideStereo.isChecked(), true)
  await wideStereo.click()
  await expect(wideStereo).not.toBeChecked()
  const crossfade = page.getByLabel("Crossfade")
  assert.equal(await crossfade.inputValue(), "0")
  await crossfade.selectOption("2.8")
  await shot(page, "preferences")
  if (process.env.FOCUSIFY_TEST_NO_DUCK === "1") {
    await page.getByLabel("Automatic ducking").click()
  }
  await page.locator("nav").getByText("Start").click()
  await page.mouse.move(4, 80)
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().endsWith("#main"))
      .setSize(800, 600),
  )
  await wait(250)
  await shot(page, "small")
  await page.getByLabel("Volume", { exact: true }).fill("1")
  await page.getByLabel("Play", { exact: true }).click()
  await wait(2400)
  console.log(await page.locator(".timer").innerText(), await page.locator("aside").allTextContents())
  assert.match(await page.locator(".timer").innerText(), /0:0[1-4]/)
  await page.getByLabel("Mini player").click()
  const pop = app.windows().find((w) => w.url().endsWith("#popup"))
  pop.setDefaultTimeout(3500)
  await wait(400)
  await pop.mouse.move(5, 64)
  await shot(pop, "popup")
  const bottom = await pop.locator("nav").boundingBox()
  assert.ok(bottom && bottom.y + bottom.height >= (await pop.evaluate(() => innerHeight)) - 20)
  assert.equal(
    await app.evaluate(({ BrowserWindow, screen }) => {
      const window = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith("#popup"))
      return window.getBounds().y - screen.getDisplayMatching(window.getBounds()).workArea.y
    }),
    0,
  )
  const repeat = pop.getByLabel("Repeat track")
  assert.equal(await repeat.getAttribute("aria-pressed"), "false")
  await repeat.click()
  await page.waitForSelector('.repeat[aria-pressed="true"]')
  await repeat.click()
  await page.waitForSelector('.repeat[aria-pressed="false"]')
  console.log(
    "windows",
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().map((w) => [w.getBounds(), w.isVisible()]),
    ),
  )
  const cover = () => pop.locator(".hero canvas").evaluate((c) => c.toDataURL().slice(0, 16000))
  const original = await cover()
  await pop.getByLabel("Next", { exact: true }).click()
  await expect.poll(async () => (await cover()) !== original).toBe(true)
  await shot(pop, "next")
  await pop.getByLabel("Previous", { exact: true }).click()
  await expect.poll(async () => (await cover()) === original).toBe(true)
  await pop.getByLabel("Next", { exact: true }).click()
  await pop.getByLabel("Browse", { exact: true }).click()
  await wait(320)
  await shot(pop, "browse")
  await pop.locator("nav").getByText("Settings").click()
  assert.equal(await pop.getByLabel("Crossfade").inputValue(), "2.8")
  await pop.getByLabel("Crossfade").selectOption("1")
  const spatial = pop.getByLabel("Wider stereo")
  assert.equal(await spatial.isChecked(), false)
  await spatial.click()
  await expect(spatial).toBeChecked()
  await shot(pop, "compact-settings")
  await pop.getByText("Explore", { exact: true }).click()
  await shot(pop, "explore")
  await pop.getByLabel("Filter genres").fill("Pia")
  assert.equal(await pop.locator(".genres button").count(), 1)
  await pop.getByText("Piano", { exact: true }).click()
  await pop.getByLabel("Add favorite").click()
  await pop.getByText("High", { exact: true }).click()
  await pop.getByTitle("Session duration").click()
  await wait(240)
  await shot(pop, "duration")
  await pop.getByText("25 min", { exact: true }).click()
  await wait(350)
  await app.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.close()
  })
  await wait(2400)

  const visible = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .filter((w) => w.isVisible())
      .map((w) => w.webContents.getURL()),
  )
  assert.deepEqual(visible, [])
  assert.equal(await pop.locator(".status").textContent(), "")
  await app.evaluate(({ app }) => app.getAppMetrics())
  await wait(4000)
  console.log(
    "hidden CPU and working set KiB",
    await app.evaluate(({ app }) =>
      app.getAppMetrics().map((m) => [m.type, m.cpu.percentCPUUsage, m.memory.workingSetSize]),
    ),
  )
  if (process.env.CHROME_TEST) await (await import("./interrupt.mjs")).interrupt(pop)
  if (process.env.DUCK_FILE) {
    const sound = spawn("afplay", ["-v", "0.002", "-t", "3", process.env.DUCK_FILE])
    await wait(1950)
    console.log("duck", await pop.locator(".status").textContent())
    assert.match(await pop.locator(".status").textContent(), /Lowered/)
    if (sound.exitCode === null) await new Promise((r) => sound.once("close", r))
    await wait(3100)
    assert.equal(await pop.locator(".status").textContent(), "")
  }
  const elapsed = await page.evaluate(
    () => new Promise((resolve) => window.focusify.watch((s) => resolve(s.elapsed))),
  )
  assert(elapsed >= 5, `Only ${elapsed}s of background playback`)
  await page.evaluate(() => window.focusify.command("show"))
  await expect(page.locator(".timer")).toHaveText(/24:(?:[34]\d|5[0-5])/, { timeout: 2500 })
  console.log("background", await page.locator(".timer").innerText())
  await page.getByText("Settings", { exact: true }).click()
  assert.equal(await crossfade.inputValue(), "1")
  assert.equal(await wideStereo.isChecked(), true)
  await wideStereo.click()
  await expect(wideStereo).not.toBeChecked()
  await shot(page, "settings")
  await page.locator("nav").getByText("Library").click()
  await shot(page, "library")
  await page.getByLabel("Pause", { exact: true }).click()
  console.log(
    "metrics",
    await app.evaluate(({ app }) =>
      app.getAppMetrics().map((m) => [m.type, m.cpu.percentCPUUsage, m.memory.workingSetSize]),
    ),
  )
  assert.deepEqual(log, [])
} finally {
  await app.close()
}
const saved = JSON.parse(readFileSync(join(profile, "session.json")))
assert.equal(saved.track.genre, "Piano")
assert.equal(saved.favorites.length, 1)
assert.equal(saved.prefs.crossfadeSeconds, 1)
assert.equal(saved.prefs.wideStereo, false)
const again = await launch()
try {
  await wait(1300)
  const p = again.windows().find((w) => w.url().endsWith("#main"))
  assert.match(await p.locator(".details").innerText(), /Piano/)
  await expect(p.getByLabel("Play", { exact: true })).toHaveCount(1)
  console.log("restart OK")
} finally {
  await again.close()
}
