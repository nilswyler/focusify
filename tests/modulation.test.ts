import assert from "node:assert/strict"
import { test } from "node:test"
import { PresenceBand, Tremolo } from "../src/audio/space"
import { initial, modulation, restore } from "../src/shared/state"

test("16 Hz sidebands grow in equal steps on a midrange tone and recede outside the band", () => {
  const sr = 24000,
    tau = 2 * Math.PI
  function strength(carrier: number, amount: number) {
    const filter = new PresenceBand(sr, 200, 1000)
    const preset = modulation({ ...initial().prefs.sound.Focus, amount })
    const trem = new Tremolo(sr, preset.hz, preset.depth)
    let x = 0,
      y = 0
    for (let n = 0; n < sr * 2; n++) {
      const sample = Math.cos((tau * n * carrier) / sr)
      const out = filter.process(sample, trem.next(preset))
      if (amount === 0) assert.equal(out, sample)
      if (n < sr) continue
      const phase = (tau * (carrier + 16) * n) / sr
      x += out * Math.cos(phase)
      y += out * Math.sin(phase)
    }
    return (4 * Math.hypot(x, y)) / sr
  }
  for (const amount of [0, 1, 2, 3]) assert.ok(Math.abs(strength(447, amount) - 0.12 * amount) < 0.001)
  for (const carrier of [40, 5500]) assert.ok(strength(carrier, 3) < 0.07)
})

test("upgrading presets keeps intensity and custom tuning, including a later manual reversal", () => {
  const state = initial()
  const s = state.prefs.sound
  s.Focus = { hz: 9, depth: 0.2, amount: 3 }
  s.Sleep = { hz: 0.75, depth: 0.09, amount: 3 }
  s.Relax = { hz: 2.75, depth: 0.14, amount: 1 }
  const next = restore(JSON.stringify({ ...state, tuning: undefined }))
  assert.deepEqual(next.prefs.sound.Focus, { hz: 16, depth: 0.36, amount: 3 })
  assert.deepEqual(next.prefs.sound.Sleep, { hz: 0.5, depth: 0.24, amount: 3 })
  assert.deepEqual(next.prefs.sound.Relax, s.Relax)
  next.prefs.sound.Focus = s.Focus
  assert.deepEqual(restore(JSON.stringify(next)).prefs.sound.Focus, s.Focus)
})
