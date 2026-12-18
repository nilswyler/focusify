// End-to-end recovery from the published release. Uses a fresh profile and ~2 GB.
import { _electron as electron } from "playwright"
import { expect } from "@playwright/test"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import assert from "node:assert/strict"
const index = JSON.parse(readFileSync(new URL("../music/atlas.json", import.meta.url)))
const dir = realpathSync(mkdtempSync(join(tmpdir(), "atlas-restore-")))
const executablePath = process.env.FOCUSIFY_BIN
let app
async function launch() {
  app = await electron.launch({
    executablePath,
    args: [...(executablePath ? [`--user-data-dir=${dir}`] : ["."]), "--mute-audio"],
    env: { ...process.env, FOCUSIFY_TEST_DIR: dir, FOCUSIFY_TEST_DOWNLOAD: "1" },
  })
  assert.equal(await app.evaluate(({ app }) => app.getPath("userData")), dir)
  await expect.poll(() => app.windows().some((w) => w.url().endsWith("#main"))).toBeTruthy()
  return app.windows().find((w) => w.url().endsWith("#main"))
}
async function play(page) {
  await expect(page.locator(".album .track")).toHaveCount(100, { timeout: 12000 })
  await page.getByLabel("Play", { exact: true }).click()
  await expect
    .poll(async () => Number(await page.getByLabel("Track position").inputValue()), { timeout: 12000 })
    .toBeGreaterThan(0)
}
try {
  let page = await launch()
  const panel = page.locator(".album-download")
  await expect(panel).toBeVisible()
  let last = -1
  await expect
    .poll(
      async () => {
        if (!(await panel.count())) return true
        const label = await panel.innerText()
        if (label.includes("Retry")) throw new Error(label)
        const progress = Number(
          await panel
            .locator("progress")
            .getAttribute("value", { timeout: 2000 })
            .catch(() => -1),
        )
        if (progress > last) {
          console.log("Recovery", progress, "%")
          last = progress
        }
        return false
      },
      { timeout: 1800000, intervals: [1000] },
    )
    .toBe(true)
  await play(page)
  for (const [i, track] of index.tracks.entries()) {
    const file = join(dir, "Atlas", `${String(i + 1).padStart(2, "0")}.opus`)
    assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"), track.sha256)
  }
  await app.close()
  page = await launch()
  await play(page)
  await expect(page.locator(".album-download")).toHaveCount(0)
  console.log("Verified all 100 checksums, automatic activation, playback and restart.")
} finally {
  await app?.close().catch(() => {})
  rmSync(dir, { recursive: true, force: true })
}
