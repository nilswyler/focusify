import { test } from "node:test"
import assert from "node:assert/strict"
import { Gate, configuration } from "../src/main/duck"
import { initial, restore } from "../src/shared/state"
test("ignore short sounds and exclusions, hold through playback gaps", () => {
  const g = new Gate(),
    p = initial().prefs.duck
  const input = (n: number, ...a: string[]) => g.update(n, a.length > 0, p)
  assert.equal(input(1, "ping"), false)
  assert.equal(input(360), false)
  assert.equal(input(500, "Chrome"), false)
  assert.equal(input(1600, "Chrome"), true)
  assert.equal(input(3000), true)
  assert.equal(input(3100, "Safari"), true)
  assert.equal(input(4900), true)
  assert.equal(input(5150), false)
  p.exclude = "Spotify, zoom"
  assert.deepEqual(JSON.parse(configuration(p)), { levels: false, excluded: ["spotify", "zoom"] })
})

test("instant resume respects a video hold and the user's zero delay", () => {
  const p = { ...initial().prefs.duck, detectSilence: true, delay: 0, min: 0 }
  const g = new Gate()
  assert.equal(g.update(0, true, p), true)
  assert.equal(g.update(20000, true, p), true)
  assert.equal(g.update(20040, false, p), false)
  assert.equal(JSON.parse(configuration(p)).levels, true)
})

test("upgrading a stream-only profile preserves timing, tracks and preferences without enabling capture", () => {
  const data = initial()
  data.prefs.duck.delay = 0
  data.prefs.duck.volume = 0
  data.prefs.duck.in = 50
  data.recents = [data.track]
  const old = JSON.stringify(data, (key, value) => (key === "detectSilence" ? undefined : value))
  const migrated = restore(old)
  assert.deepEqual(migrated.prefs, data.prefs)
  assert.deepEqual(migrated.recents, data.recents)
  assert.equal(migrated.prefs.duck.detectSilence, false)
})

test("notification tails and video holds cannot qualify a short beep", () => {
  const p = { ...initial().prefs.duck, min: 1000, delay: 0, detectSilence: true }
  const g = new Gate()
  for (const now of [0, 100, 200, 350, 1050, 1400, 1900, 2100, 2450, 3100, 5000]) {
    const audible = now < 300 || (now >= 1900 && now < 2400)
    assert.equal(g.update(now, true, p, audible), false)
  }
  assert.equal(g.update(5100, true, p, true), false)
  assert.equal(g.update(6099, true, p, true), false)
  assert.equal(g.update(6100, true, p, true), true)
  assert.equal(g.update(16000, true, p, false), true)
  assert.equal(g.update(16050, false, p, false), false)
  assert.equal(g.update(16070, true, p, true), false)
})
test("tap setup and interrupted checks do not contribute to minimum playback", () => {
  const g = new Gate()
  const p = initial().prefs.duck
  assert.equal(g.update(0, true, p, false), false)
  assert.equal(g.update(1200, true, p, true), false)
  g.reset()
  assert.equal(g.update(2400, true, p, true), false)
  assert.equal(g.update(3400, true, p, true), true)
  assert.equal(g.update(5200, false, p), true)
  assert.equal(g.update(5400, false, p), false)
})

test("recognized playback bypasses the wait, then stays lowered through silent scenes", () => {
  const g = new Gate()
  const p = { ...initial().prefs.duck, min: 3000, delay: 1000 }
  assert.equal(g.update(0, true, p, false, true), false)
  assert.equal(g.update(60, true, p, true, true), true)
  assert.equal(g.update(60100, true, p, false, false), true)
  assert.equal(g.update(61099, false, p, false, false), true)
  assert.equal(g.update(61100, false, p, false, false), false)
  assert.equal(g.update(61120, true, p, true, false), false)
})
test("a late video assertion promotes pending audio immediately", () => {
  const g = new Gate()
  const p = initial().prefs.duck
  assert.equal(g.update(10, true, p, true, false), false)
  assert.equal(g.update(80, true, p, true, true), true)
})
test("unidentified audio needs half a second by default, including with silent output open", () => {
  const g = new Gate()
  const p = initial().prefs.duck
  assert.equal(p.min, 500)
  assert.equal(g.update(0, true, p, true, false), false)
  assert.equal(g.update(360, true, p, false, false), false)
  assert.equal(g.update(750, true, p, true, false), false)
  assert.equal(g.update(1249, true, p, true, false), false)
  assert.equal(g.update(1250, true, p, true, false), true)
})
test("a beep during meter startup cannot inherit the fallback stream timer", () => {
  const g = new Gate(),
    p = initial().prefs.duck
  const audio = { busy: true, sounding: true, media: false }
  assert(!g.receive(1207, { ...audio, status: "fallback" }, p))
  assert(!g.receive(1456, { ...audio, status: "levels" }, p))
  assert(!g.receive(1823, { ...audio, status: "levels" }, p))
  assert(!g.receive(1890, { ...audio, status: "levels", sounding: false }, p))
  assert(!g.receive(4000, { ...audio, status: "levels" }, p))
  assert(g.receive(4500, { ...audio, status: "levels" }, p))
  assert(!g.receive(4520, { ...audio, status: "unavailable" }, p))
})
