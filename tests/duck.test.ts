import { test } from "node:test"
import assert from "node:assert/strict"
import { Gate } from "../src/main/duck"
import { initial } from "../src/shared/state"
test("ignore short sounds and exclusions, hold through playback gaps", () => {
  const g = new Gate(),
    p = initial().prefs.duck
  const input = (n: number, ...a: string[]) => g.update(n, a, p)
  assert.equal(input(1, "ping"), false)
  assert.equal(input(360), false)
  assert.equal(input(500, "Chrome"), false)
  assert.equal(input(1600, "Chrome"), true)
  assert.equal(input(3000), true)
  assert.equal(input(3100, "Safari"), true)
  assert.equal(input(4900), true)
  assert.equal(input(5150), false)
  p.exclude = "Spotify, zoom"
  assert.equal(input(6000, "us.zoom.xos"), false)
  assert.equal(input(8000, "com.spotify.client"), false)
})
