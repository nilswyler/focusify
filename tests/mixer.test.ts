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
    crossfadeSeconds: 2.8,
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

test("instant skips finish within 5 ms and custom fades last the selected duration", () => {
  const bank = loadBank(new Uint8Array(readFileSync("public/chamber.pcm")).buffer)
  for (const seconds of [initial().prefs.crossfadeSeconds, 0.5]) {
    const target = new Mixer(bank, 44100)
    const mixer = new Mixer(bank, 44100)
    const m = {
      track: initial().track,
      key: "1",
      position: 0,
      pulse: { hz: 9, depth: 0 },
      running: true,
      volume: 1,
      fade: 0,
      crossfadeSeconds: seconds,
    }
    const l = new Float32Array(128),
      r = l.slice(),
      ref = l.slice()
    mixer.set(m)
    for (let i = 0; i < 500; i++) mixer.process(l, r)
    const next = { ...m, key: "2", track: { ...m.track, seed: 87 } }
    target.set(next)
    mixer.set(next)
    for (let i = 0; i < 180; i++) {
      mixer.process(l, r)
      target.process(ref, r)
      if (i === 1 && !seconds) assert.deepEqual(l.slice(94), ref.slice(94))
      if (i === 160 && seconds) assert.notDeepEqual(l, ref)
      if (i >= (seconds ? 173 : 2)) assert.deepEqual(l, ref)
    }
  }
})
