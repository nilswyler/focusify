// Exercise the installed browser in a temporary profile against a local test tone.
import { chromium } from "playwright"
import assert from "node:assert/strict"
export async function interrupt(pop) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--autoplay-policy=no-user-gesture-required", "--disable-background-networking"],
  })
  try {
    const tab = await browser.newPage()
    await tab.setContent("<title>focusify interruption test</title>")
    await tab.evaluate(async () => {
      const context = new AudioContext()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      gain.gain.value = 0.0004
      oscillator.connect(gain).connect(context.destination)
      await context.resume()
      oscillator.start()
      oscillator.stop(context.currentTime + 4)
      oscillator.onended = () => context.close()
    })
    await tab.waitForTimeout(2400)
    const state = await pop.locator(".status").textContent()
    console.log("Chrome interruption", state)
    assert.match(state, /Lowered/)
  } finally {
    await browser.close()
  }
  await new Promise((r) => setTimeout(r, 3300))
  assert.equal(await pop.locator(".status").textContent(), "")
}
