import { readFileSync } from "node:fs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { Engine } from "../src/audio/engine"
import { loadBank } from "../src/audio/bank"
import { genres } from "../src/shared/catalog"
const bank = loadBank(new Uint8Array(readFileSync("public/chamber.pcm")).buffer)
test("sample clocks agree across render block sizes", () => {
  const produce = (block: number) => {
    const e = new Engine(
      { mode: "Focus", activity: "Deep Work", seed: 47, genre: "Piano" },
      bank,
      24000,
      { hz: 9, depth: 0.09 },
    )
    const x = new Float32Array(240000)
    for (let i = 0; i < x.length; i += block) e.render(x.subarray(i, i + block), new Float32Array(block))
    return x
  }
  assert.deepEqual(produce(128), produce(3000))
})
test("finite, active stereo output and headroom", () => {
  for (const genre of genres) {
    const e = new Engine({ mode: "Sleep", activity: "Wind Down", seed: 89, genre }, bank, 24000, {
      hz: 6,
      depth: 0.2,
    })
    const x = new Float32Array(240000),
      y = x.slice()
    e.render(x, y)
    assert.ok(x.every((s, i) => Math.abs(s) < 0.9 && Math.abs(y[i]) < 0.9))
    assert.ok(x.some((s, i) => Math.abs(s - y[i]) > 0.012))
  }
})
