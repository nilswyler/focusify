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
test("interval timer hands off to the break and stops after four work periods", () => {
  const s = restore("")
  apply(s, { prefs: { minutes: 115, intervals: true } })
  apply(s, "play")
  s.elapsed = 1499
  assert.equal(clock(s), "0:01")
  tick(s)
  assert.equal(clock(s), "5:00")
  s.elapsed = 6899
  tick(s)
  assert.equal(clock(s), "0:00")
  assert.ok(restore(JSON.stringify(s)).completed)
})
test("existing profiles keep their data and get instant skips, crossfade survives edits and restart", () => {
  const s = restore("")
  assert.equal(s.prefs.crossfadeSeconds, 0)
  const old = restore(
    JSON.stringify({ ...s, prefs: { ...s.prefs, volume: 0.33, crossfadeSeconds: undefined } }),
  )
  assert.equal(old.prefs.volume, 0.33)
  assert.equal(old.prefs.crossfadeSeconds, 0)
  apply(old, command.parse({ prefs: { crossfadeSeconds: 2.8 } }))
  apply(old, command.parse({ prefs: { volume: 0.29 } }))
  assert.equal(restore(JSON.stringify(old)).prefs.crossfadeSeconds, 2.8)
  for (const invalid of [-1, 100, "2"])
    assert.ok(!command.safeParse({ prefs: { crossfadeSeconds: invalid } }).success)
})

test("wider stereo migrates without resetting listening data and persists when disabled", () => {
  const session = restore("")
  const s = restore(
    JSON.stringify({
      ...session,
      position: 320,
      favorites: [session.track],
      prefs: { ...session.prefs, volume: 0.4, wideStereo: undefined, headphones: true },
    }),
  )
  assert.equal(s.prefs.wideStereo, true)
  assert.equal(s.position, 320)
  assert.deepEqual(s.favorites, [session.track])
  assert.ok(!("headphones" in s.prefs))
  for (const headphones of [undefined, false]) {
    const prefs = { ...session.prefs, wideStereo: undefined, headphones }
    assert.equal(restore(JSON.stringify({ ...session, prefs })).prefs.wideStereo, headphones ?? true)
  }
  assert.equal(s.prefs.volume, 0.4)
  apply(s, command.parse({ prefs: { wideStereo: false } }))
  apply(s, command.parse({ prefs: { volume: 0.73 } }))
  assert.equal(restore(JSON.stringify(s)).prefs.wideStereo, false)
  assert.equal(command.safeParse({ prefs: { wideStereo: "on" } }).success, false)
})
