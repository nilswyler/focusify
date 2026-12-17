import { test } from "node:test"
import assert from "node:assert/strict"
import { Headphones } from "../src/audio/headphones"

test("headphone reflections separate upper layers while keeping bass centered", () => {
  for (const rate of [24000, 44100, 48000]) {
    function spread(low: number, high: number) {
      const stage = new Headphones(rate)
      let mid = 0,
        side = 0
      for (let i = 0; i < rate; i++) {
        const t = i / rate
        const x = Math.sin(2 * Math.PI * t * (low + ((high - low) * t) / 2))
        stage.push(x, x)
        mid += (stage.left + stage.right) ** 2
        side += (stage.left - stage.right) ** 2
      }
      assert.ok(mid > rate && mid < rate * 3)
      return Math.sqrt(side / mid)
    }
    assert.ok(spread(40, 85) < 0.08)
    assert.ok(spread(500, 4000) > 0.3)
  }
})

test("disabling the headphone mix fades to a transparent signal and flushes echoes", () => {
  const stage = new Headphones(44100, false)
  stage.push(0.4, -0.2)
  assert.equal(stage.left, 0.4)
  assert.equal(stage.right, -0.2)
  stage.enabled = true
  stage.push(0.4, -0.2)
  assert.ok(Math.abs(stage.left - 0.4) < 0.001)
  for (let i = 0; i < 44100; i++) stage.push(0.2, -0.3)
  stage.enabled = false
  for (let i = 0; i < 44100; i++) stage.push(0.2, -0.3)
  assert.equal(stage.left, 0.2)
  assert.equal(stage.right, -0.3)
  stage.enabled = true
  for (let i = 0; i < 3000; i++) {
    stage.push(0, 0)
    assert.equal(stage.left, 0)
    assert.equal(stage.right, 0)
  }
})
