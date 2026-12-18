import assert from "node:assert/strict"
import { test } from "node:test"
import { atlas, recordings, title } from "../src/shared/catalog"
import { apply, command, disk, restore, same, tick } from "../src/shared/state"
test("local collection selection, next, previous, timer, favorites and resume", () => {
  const s = restore("")
  apply(s, { track: recordings[0] })
  assert(!s.track.recording)
  s.atlas = true
  for (const track of recordings) assert(command.safeParse({ track }).success)
  apply(s, { track: recordings[0] })
  assert(s.playing)
  tick(s)
  apply(s, "previous")
  assert.equal(title(s.track), "Light Conveyor")
  apply(s, "next")
  assert.equal(title(s.track), "Copper Meridian")
  apply(s, "next")
  apply(s, "favorite")
  apply(s, { seek: 1600 })
  assert.equal(s.position, atlas[1][1] - 1)
  assert.equal(s.elapsed, 1)
  const restored = restore(JSON.stringify(disk.parse(s)))
  assert(same(restored.track, recordings[1]) && same(restored.favorites[0], restored.track))
  assert.equal(restored.position, s.position)
  assert(!restored.playing)
})
test("reject invalid track numbers, mismatched metadata and unsafe seeks", () => {
  for (const recording of [0, 2, 11, -1, "../demo"])
    assert(!command.safeParse({ track: { ...recordings[0], recording } }).success)
  for (const seek of [NaN, -1, 2.5, 2000]) assert(!command.safeParse({ seek }).success)
})
