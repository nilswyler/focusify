import { readFileSync } from "node:fs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { Engine } from "../src/audio/engine"
import { tempo } from "../src/audio/score"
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

test("repeat wraps on the exact score boundary without cutting ringing notes", () => {
  const track = { mode: "Focus", genre: "Ambient electronic", activity: "Deep Work", seed: 1 } as const
  const rate = 24000
  const seconds = (512 * 240) / tempo(track)
  const e = new Engine(track, bank, rate, { hz: 16, depth: 0.15 }, seconds - 1)
  const end = Math.round(seconds * rate) - Math.round((511 * 240 * rate) / tempo(track))
  const a = new Float32Array(end)
  e.repeat = true
  assert.equal(e.render(a, a.slice()), false)
  const b = new Float32Array(128)
  assert.equal(e.render(b, b.slice()), true)
  assert.ok(Math.abs(a[end - 1] - b[0]) < 0.05)
  assert.equal(e.render(b, b.slice()), false)
  const free = new Engine(track, bank, rate, { hz: 16, depth: 0.15 }, seconds - 1)
  assert.equal(free.render(new Float32Array(end + 1), new Float32Array(end + 1)), false)
})

test("wider stereo increases separation gently while preserving level and mono balance", () => {
  const track = { mode: "Focus", genre: "Ambient electronic", activity: "Deep Work", seed: 704 } as const
  const render = (wider: boolean) => {
    const engine = new Engine(track, bank, 24000, { hz: 16, depth: 0.1 }, 0, wider)
    const left = new Float32Array(24000 * 15),
      right = left.slice()
    engine.render(left, right)
    let mid = 0,
      side = 0
    for (let i = 0; i < left.length; i++) {
      mid += (left[i] + right[i]) ** 2
      side += (left[i] - right[i]) ** 2
    }
    return { mid, side, total: mid + side }
  }
  const stereo = render(false),
    wider = render(true)
  const change = 10 * Math.log10(wider.side / stereo.side)
  assert.ok(change > 0.1 && change < 2, String(change))
  assert.ok(Math.abs(10 * Math.log10(wider.mid / stereo.mid)) < 0.3)
  assert.ok(Math.abs(10 * Math.log10(wider.total / stereo.total)) < 0.1)
})

test("switching stereo width ramps sounding notes without restarting them", () => {
  const track = { mode: "Focus", genre: "Ambient electronic", activity: "Deep Work", seed: 704 } as const
  const play = (change: boolean) => {
    const engine = new Engine(track, bank, 24000, { hz: 16, depth: 0 }, 0, false)
    engine.render(new Float32Array(48000), new Float32Array(48000))
    engine.wideStereo = change
    const output = new Float32Array(2400)
    engine.render(output, output.slice())
    return output
  }
  const original = play(false),
    changed = play(true)
  const diff = changed.map((s, i) => Math.abs(s - original[i]))
  assert.ok(diff[0] < 0.0001)
  assert.ok(diff.subarray(1100).some((s) => s > 0.001))
})
