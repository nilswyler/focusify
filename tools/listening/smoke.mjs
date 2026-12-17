// Exercise the actual local player and all of its audio in a disposable, offline profile.
import { chromium, expect } from "@playwright/test"
import assert from "node:assert/strict"
import { readFile, mkdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

const work = resolve(process.argv[2] || ".listening")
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
async function playing(i, at = 0) {
  await page.waitForFunction(
    ({ file, at }) => {
      const a = document.querySelector("audio")
      return (
        a.currentSrc.endsWith(file) &&
        a.readyState >= 2 &&
        !a.paused &&
        a.duration > 60 &&
        a.currentTime > at
      )
    },
    { file: `/${String(i).padStart(2, "0")}.mp3`, at },
  )
  await expect(button("Pause")).toBeVisible()
}
try {
  await page.goto(pathToFileURL(join(work, "index.html")).href)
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
  assert.deepEqual(errors, [])
  console.log(
    "Offline playback passed for all 30 tracks. Pair switching, seek, advance, repeat, ratings, filters, notes, restore, export, import and narrow layouts passed.",
  )
} finally {
  await browser.close()
}
