import assert from "node:assert/strict"
import test from "node:test"
import { bar, tempo } from "../src/audio/score"
import { genres, type Track } from "../src/shared/catalog"
test("each style develops through 40 minutes with distinct eight-bar phrases", () => {
  for (const genre of genres) {
    const t: Track = { genre, mode: "Focus", seed: 567, activity: "Deep Work" }
    const signatures = new Set<string>()
    for (let i = 0; i < tempo(t) * 10; i++) {
      const notes = bar(t, i)
      assert.deepEqual(notes, bar(t, i))
      for (const e of notes) assert.ok(e.start >= 0 && e.start < 240 / tempo(t) && e.note <= 96)
      if (i % 8 === 0)
        signatures.add(
          JSON.stringify(
            Array.from({ length: 8 }, (_, j) =>
              bar(t, i + j).map((e) => [e.voice, e.note, Math.round(e.start * 10)]),
            ),
          ),
        )
    }
    assert.ok(signatures.size > tempo(t) * 0.58, `${genre} ${signatures.size}`)
  }
})
