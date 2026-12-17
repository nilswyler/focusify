import assert from "node:assert/strict"
import { test } from "node:test"
import { initial } from "../src/shared/state"
import { artworkSeed, paintForm } from "../src/ui/form"

test("forms are repeatable, vary between neighboring compositions and fit the thumbnail", () => {
  const make = (seed: number) => {
    const pixels = new Uint8ClampedArray(126 * 84 * 4)
    paintForm(pixels, 126, 84, seed)
    const alpha = pixels.filter((_, i) => i % 4 === 3)
    assert.ok(alpha.filter((x) => x > 0).length > 1000)
    assert.equal(
      alpha.slice(0, 126).some((x) => x > 0),
      false,
    )
    return pixels
  }
  const track = initial().track
  const first = make(artworkSeed(track))
  const other = make(artworkSeed({ ...track, seed: track.seed + 1 }))
  assert.notDeepEqual(first, other)
  assert.deepEqual(first, make(artworkSeed({ ...track })))
  for (let i = 0; i < 7; i++) make(i)
})
