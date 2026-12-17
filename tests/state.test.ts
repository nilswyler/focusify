import { test } from "node:test"
import assert from "node:assert/strict"
import { apply, clock, command, disk, restore, tick } from "../src/shared/state"
test("timer follows audible playback and persists safely", () => {
  const s = restore("")
  apply(s, { prefs: { minutes: 1 } })
  apply(s, "toggle")
  tick(s)
  apply(s, "next")
  assert.equal(clock(s), "0:59")
  s.ducked = true
  s.prefs.duck.pause = true
  tick(s)
  assert.equal(s.elapsed, 1)
  s.ducked = false
  for (let i = 0; i < 59; i++) tick(s)
  assert.ok(s.completed && !s.playing)
  apply(s, "play")
  assert.equal(s.elapsed, 0)
  apply(s, "favorite")
  const t = restore(JSON.stringify(disk.parse(s)))
  assert.ok(!t.playing && t.favorites.length === 1 && t.recents.length === 2)
})
test("reject malformed IPC, infinite session keeps going", () => {
  const s = restore("garbage")
  for (const c of [
    { prefs: { volume: NaN } },
    { prefs: { dock: "no" } },
    { track: { ...s.track, mode: "Relax" } },
    "open",
  ])
    assert.ok(!command.safeParse(c).success)
  apply(s, "play")
  for (let i = 0; i < 100000; i++) tick(s)
  assert.ok(s.playing && s.elapsed === 100000)
})
