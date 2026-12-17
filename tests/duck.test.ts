import { test } from "node:test"
import assert from "node:assert/strict"
import { Gate, configuration } from "../src/main/duck"
import { initial } from "../src/shared/state"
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
