import test from "node:test"
import assert from "node:assert/strict"
import { placement } from "../src/main/geometry"
test("anchor to either edge and fit a secondary display", () => {
  const r = { x: -800, y: -50, width: 800, height: 600 }
  for (const x of [-800, -23]) {
    const p = placement({ x, y: -70, width: 22, height: 20 }, r)
    assert.equal(p.y, -44)
    assert.equal(p.height, 588)
    assert.ok(p.x >= -794 && p.x + p.width <= -6)
  }
})
