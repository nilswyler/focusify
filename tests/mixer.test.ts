import { readFileSync } from "node:fs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { Mixer } from "../src/audio/mixer"
import { loadBank } from "../src/audio/bank"
import { initial } from "../src/shared/state"
test("smooth skip and duck ramps, pause idles the stream", () => {
  const mixer = new Mixer(loadBank(new Uint8Array(readFileSync("public/chamber.pcm")).buffer), 44100)
  const m = {
    track: initial().track,
    key: "1",
    position: 0,
    running: true,
    pulse: { hz: 9, depth: 0.12 },
    volume: 0.65,
    fade: 300,
  }
  mixer.set(m)
  const l = new Float32Array(128),
    r = l.slice()
  let last = 0,
    step = 0
  for (let i = 0; i < 3000; i++) {
    if (i === 1100) mixer.set({ ...m, track: { ...m.track, seed: 87 }, key: "2" })
    if (i === 2300) mixer.set({ ...m, key: "2", volume: 0.065 })
    if (i === 2700) mixer.set({ ...m, key: "2", running: false })
    const live = mixer.process(l, r)
    if (i > 2900) assert.ok(!live)
    for (const x of l) {
      step = Math.max(step, Math.abs(x - last))
      last = x
    }
  }
  assert.ok(step < 0.08 && step > 0.001)
})
