import { checkPulse } from "./check-pulse.mjs"
// Exercise the actual local player and all of its audio in a disposable, offline profile.
import { chromium, expect } from "@playwright/test"
import assert from "node:assert/strict"
import { readFile, mkdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

const work = resolve(process.argv[2] || ".listening")
const library = process.argv.includes("--recordings")
  ? JSON.parse(await readFile(join(work, "catalog.json"), "utf8"))
  : null
const voices = library?.[0]?.variant === "voices"
const arrangements = library?.[0]?.variant === "arrangement"
const livePulse = arrangements || voices || library?.[0]?.variant === "motion"
const reference = voices ? "Centered" : "Stereo"
const screenshot = async (name) => {
  if (!process.env.ROOM_SCREENSHOTS) return
  await mkdir(join(work, "qa"), { recursive: true })
  await page.screenshot({ path: join(work, "qa", `${name}.png`) })
}
const browser = await chromium.launch({
  channel: process.env.ROOM_BROWSER || "chrome",
  headless: true,
  args: ["--mute-audio"],
})
const page = await browser.newPage({
  offline: true,
  acceptDownloads: true,
  viewport: { width: 1320, height: 880 },
})
const errors = []
page.on("pageerror", (e) => errors.push(e.message))
page.on("request", (r) => {
  if (/^https?:/i.test(r.url())) errors.push(r.url())
})
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text())
})
page.setDefaultTimeout(7000)
const button = (name) => page.getByRole("button", { name, exact: true })
const audio = page.locator("audio")
const queue = page.locator(".track")
const title = page.locator("h1")
const notes = page.getByLabel("Listening notes")
const progress = page.locator(".progress")
async function playing(i, at = 0, stereo = false) {
  await page.waitForFunction(
    ({ file, at }) => {
      const a = document.querySelector("audio")
      return (
        (a.currentSrc.endsWith(file) || (a.currentSrc.startsWith("blob:") && a.dataset.file === file)) &&
        a.readyState >= 2 &&
        !a.paused &&
        a.duration > 0 &&
        a.currentTime > at
      )
    },
    {
      file: library
        ? stereo
          ? library[i - 1].stereo.file
          : library[i - 1].file
        : `/${String(i).padStart(2, "0")}.mp3`,
      at,
    },
  )
  await expect(button("Pause")).toBeVisible()
}
try {
  await checkPulse(page)
  if (livePulse)
    await page.addInitScript(() => {
      const createSource = AudioContext.prototype.createMediaElementSource
      AudioContext.prototype.createMediaElementSource = function (element) {
        const source = createSource.call(this, element)
        const analyser = this.createAnalyser()
        source.connect(analyser)
        window.hasSignal = () => {
          const data = new Float32Array(analyser.fftSize)
          analyser.getFloatTimeDomainData(data)
          return data.some((value) => Math.abs(value) > 0.002)
        }
        return source
      }
    })
  await page.goto(pathToFileURL(join(work, "index.html")).href)
  if (library) await checkLibrary(library)
  else await checkStudy()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

async function checkLibrary(rows) {
  const count = rows.length
  await expect(queue).toHaveCount(count)
  await expect(progress).toContainText(`0 / ${count}`)
  await expect(audio).toHaveJSProperty("paused", true)
  await page.evaluate(() => document.fonts.ready)
  await screenshot("desktop")
  const by = (name) => page.getByLabel(name, { exact: true })
  if (rows[0].stereo) {
    const alternate = voices
      ? "Stereo synth"
      : livePulse
        ? "Motion"
        : rows[0].variant === "width"
          ? "Wider"
          : "Headphones"
    if (voices) await expect(button("Off")).toHaveAttribute("aria-pressed", "true")
    await expect(button(alternate)).toHaveAttribute("aria-pressed", "true")
    await button(reference).click()
    await expect(audio).toHaveJSProperty("paused", true)
    await button(alternate).click()
  } else if (arrangements) {
    await expect(button("Off")).toHaveAttribute("aria-pressed", "true")
    await button("Play excerpts").click()
    for (const [index, t] of rows.entries()) {
      const offset = t.excerptSeconds ?? t.seconds * 0.42
      await playing(index + 1, offset - 0.3)
      await expect(page.locator(".stagebar")).toContainText(`Excerpts · ${index + 1} / ${count}`)
      await page.waitForFunction(() => window.hasSignal())
      await audio.evaluate((a, start) => {
        a.currentTime = start + 29.85
      }, offset)
    }
    await expect(button("Play excerpts")).toBeVisible()
    await expect(audio).toHaveJSProperty("paused", true)
    await queue.first().click()
    await playing(1)
    await button("Pause").click()
  } else {
    for (const [name, field] of [
      ["Activity", "activities"],
      ["Style", "style"],
      ["Mood", "moods"],
    ]) {
      for (const label of new Set(rows.flatMap((t) => t[field]))) {
        await by(name).selectOption({ label })
        const matches = rows.filter((t) =>
          name === "Style" ? t.style === label : t[field].includes(label),
        )
        await expect(queue).toHaveCount(matches.length)
        assert.deepEqual(
          await queue.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("aria-label"))),
          matches.map((t) => t.title),
        )
        if (name === "Activity")
          await expect(by("Style").locator("optgroup option:not([value])")).toHaveCount(
            new Set(matches.map((t) => t.style)).size,
          )
      }
      await by(name).selectOption("")
    }
    await button("Style tour").click()
    const route = rows.filter((t, i) => rows.findIndex((r) => r.style === t.style) === i)
    await expect(queue).toHaveCount(route.length)
    for (const [n, t] of route.entries()) {
      const offset = Math.max(0, Math.min(t.seconds - 30, t.seconds * 0.42))
      await playing(rows.indexOf(t) + 1, Math.max(0, offset - 0.3))
      await expect(page.locator(".stagebar")).toContainText(`Style tour · ${n + 1} / ${route.length} ·`)
      if (!n) await screenshot("tour")
      await audio.evaluate((a, start) => {
        a.currentTime = Math.min(a.duration - 0.18, start + 29.85)
      }, offset)
    }
    await expect(button("Style tour")).toBeVisible()
    await expect(audio).toHaveJSProperty("paused", true)
    await queue.first().click()
    await playing(1)
    await button("Pause").click()
    await button("30+ min").click()
    await expect(queue).toHaveCount(rows.filter((t) => t.seconds >= 1800).length)
    await button("All").click()
  }
  await button("Midpoint").click()
  await playing(1, rows[0].seconds / 2 - 0.3)
  if (livePulse) {
    await page.waitForFunction(() => window.hasSignal?.())
    const before = await audio.evaluate((a) => [a.currentSrc, a.currentTime])
    for (const [level, depth] of [
      ["Off", 0],
      ["Low", 12],
      ["Medium", 24],
      ["High", 36],
    ]) {
      if (level === (voices || arrangements ? "Low" : "Off")) await page.keyboard.press("m")
      else await button(level).click()
      await expect(button(level)).toHaveAttribute("aria-pressed", "true")
      await expect(page.locator(".pulse-row small")).toHaveText(`16 Hz · ${depth}%`)
      await expect(audio).toHaveJSProperty("paused", false)
      await page.waitForFunction(() => window.hasSignal())
    }
    const after = await audio.evaluate((a) => [a.currentSrc, a.currentTime])
    assert.equal(after[0], before[0])
    assert.ok(after[1] > before[1] && after[1] < before[1] + 4)
  }
  await page.keyboard.press("Space")
  await expect(audio).toHaveJSProperty("paused", true)
  await button("Rate 4 stars").click()
  await notes.fill("Keep this bass line")
  await page.reload()
  await expect(notes).toHaveValue("Keep this bass line")
  await expect(button("Rate 4 stars")).toHaveAttribute("aria-pressed", "true")
  await button("Top rated").click()
  await expect(queue).toHaveCount(1)
  await button("Ratings").click()
  const [dl] = await Promise.all([page.waitForEvent("download"), button("Export ratings").click()])
  const file = await dl.path()
  const saved = JSON.parse(await readFile(file, "utf8"))
  assert.equal(
    saved.collection,
    arrangements
      ? "focusify.arrangement.1"
      : voices
        ? "focusify.voices.1"
        : livePulse
          ? "focusify.motion.1"
          : rows[0].variant === "width"
            ? "focusify.width.1"
            : rows[0].stereo
              ? "focusify.headphones.1"
              : "focusify.recordings.1",
  )
  assert.equal(saved.tracks[0].artist, rows[0].artist)
  assert.equal(saved.tracks[0].stars, 4)
  assert.equal(saved.tracks.length, count)
  await button("Close").click()
  await button("Clear rating").click()
  await expect(queue).toHaveCount(0)
  await button("Ratings").click()
  await page.locator('input[type="file"]').setInputFiles(file)
  await button("Replace feedback").click()
  await expect(queue).toHaveCount(1)
  await button("All").click()
  await button("Track credits").click()
  await expect(page.getByRole("dialog")).toContainText(rows[0].artist)
  await page.keyboard.press("Escape")
  await page.setViewportSize({ width: 1100, height: 700 })
  if (livePulse) await screenshot("compact")
  for (const [i, t] of rows.entries()) {
    await queue.nth(i).click()
    await playing(i + 1)
    if (t.stereo) {
      await button("Midpoint").click()
      const at = t.seconds / 2
      await playing(i + 1, at - 0.25)
      const start = await audio.evaluate((a) => a.currentSrc)
      await button(reference).click()
      await playing(i + 1, at - 0.25, true)
      assert.notEqual(await audio.evaluate((a) => a.currentSrc), start)
      if (livePulse) await page.waitForFunction(() => window.hasSignal())
      await page.keyboard.press("b")
      await playing(i + 1, at - 0.25)
      assert((await audio.evaluate((a) => a.currentTime)) < at + 3)
      assert.equal(await audio.evaluate((a) => a.currentSrc), start)
      if (livePulse) await page.waitForFunction(() => window.hasSignal())
    }
    await expect(title).toHaveText(t.title)
    assert(Math.abs((await audio.evaluate((a) => a.duration)) - t.seconds) < 0.25)
    await expect(button("Next unrated")).toBeInViewport({ ratio: 1 })
    if (t.title === rows.reduce((a, b) => (a.title.length > b.title.length ? a : b)).title)
      await screenshot("long")
  }
  await button("Pause").click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(button("Browse all tracks")).toBeInViewport({ ratio: 1 })
  await screenshot("mobile")
  await button("Browse all tracks").click()
  await expect(queue.first()).toBeVisible()
  await screenshot("browse")
  await by("Search").fill(rows[0].artist)
  await queue.first().click()
  if (count > 1) await playing(1)
  await expect(title).toHaveText(rows[0].title)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log(
    `Passed offline playback and duration checks for ${count} recordings, filters, midpoint seek, ratings, notes, export, restore and narrow layouts.`,
  )
}

async function checkStudy() {
  await expect(queue).toHaveCount(30)
  await expect(page.locator(".queue h3")).toHaveCount(15)
  await expect(audio).toHaveCount(1)
  await expect(progress).toContainText("0 / 30")
  await expect(audio).toHaveJSProperty("paused", true)
  await page.evaluate(() => document.fonts.ready)
  await screenshot("desktop")
  await button("Play").click()
  await playing(1)
  await page.getByLabel("Seek", { exact: true }).click()
  const at = await audio.evaluate((a) => a.currentTime)
  assert(at > 30)
  await page.locator(".swap").click()
  await playing(2, at - 0.5)
  assert((await audio.evaluate((a) => a.currentTime)) < at + 3)
  await page.keyboard.press("b")
  await playing(2, at - 0.5)
  await page.keyboard.press("a")
  await playing(1, at - 0.5)
  await page.keyboard.press("Space")
  await expect(audio).toHaveJSProperty("paused", true)
  await button("Rate 4 stars").click()
  await notes.fill("Keep the pulse. Less percussion. 5 / a / b")
  await notes.press("ArrowLeft")
  await page.reload()
  await expect(notes).toHaveValue("Keep the pulse. Less percussion. 5 / a / b")
  await expect(button("Rate 4 stars")).toHaveAttribute("aria-pressed", "true")
  await button("Next unrated").click()
  await playing(2)
  await page.keyboard.press("2")
  await expect(progress).toContainText("2 / 30")
  await button("Unrated").click()
  await expect(queue).toHaveCount(28)
  await button("Rated").click()
  await expect(queue).toHaveCount(2)
  await button("Top rated").click()
  await expect(queue).toHaveCount(1)
  await queue.first().click()
  await playing(1)
  await button("Pause").click()
  await button("Ratings").click()
  const [dl] = await Promise.all([page.waitForEvent("download"), button("Export ratings").click()])
  const file = await dl.path()
  const saved = JSON.parse(await readFile(file, "utf8"))
  assert.equal(saved.tracks.length, 30)
  assert.equal(saved.tracks[0].stars, 4)
  assert.equal(saved.tracks[1].stars, 2)
  assert.match(saved.tracks[0].note, /Keep the pulse/)
  await button("Close").click()
  await button("Clear rating").click()
  await expect(progress).toContainText("1 / 30")
  await button("Ratings").click()
  const input = page.locator('input[type="file"]')
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  })
  await expect(page.getByRole("alert")).toBeVisible()
  await expect(button("Replace feedback")).toHaveCount(0)
  await input.setInputFiles(file)
  await button("Replace feedback").click()
  await expect(progress).toContainText("2 / 30")
  await expect(button("Rate 4 stars")).toHaveAttribute("aria-pressed", "true")
  await button("All").click()
  await button("Track credits").click()
  await expect(page.getByRole("dialog")).toContainText("Music credits")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await button("Repeat preview").click()
  await expect(audio).toHaveJSProperty("loop", true)
  await button("Repeat preview").click()
  await audio.evaluate((a) => {
    a.currentTime = a.duration - 0.25
  })
  await button("Play").click()
  await playing(2)
  await button("Pause").click()
  await page.setViewportSize({ width: 1100, height: 700 })
  if (livePulse) await screenshot("compact")
  await expect(button("Next unrated")).toBeInViewport({ ratio: 1 })
  await screenshot("small")
  for (let idx = 0; idx < 30; idx++) {
    const row = queue.nth(idx)
    const name = await row.getAttribute("aria-label")
    await row.click()
    await playing(idx + 1)
    await expect(title).toHaveText(name)
    await expect(button("Next unrated")).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole("alert")).toHaveCount(0)
  }
  await button("Pause").click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(button("Browse all previews")).toBeInViewport({ ratio: 1 })
  await screenshot("mobile")
  await button("Browse all previews").click()
  await page.getByLabel("Search").fill("deep pulse")
  await expect(queue).toHaveCount(2)
  await screenshot("search")
  await queue.first().click()
  await playing(1)
  await expect(button("Rate 4 stars")).toBeVisible()
  console.log(
    "Offline playback passed for all 30 tracks. Pair switching, seek, advance, repeat, ratings, filters, notes, restore, export, import and narrow layouts passed.",
  )
}
