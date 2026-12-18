import assert from "node:assert/strict"
import { test } from "node:test"
import {
  activities,
  atlas,
  libraryGenres,
  matching,
  moods,
  recordings,
  title,
} from "../src/shared/catalog"
import { apply, command, disk, restore, same, tick, activateLibrary } from "../src/shared/state"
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
  assert.equal(title(s.track), "Across the Moor")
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
import { mkdtempSync, writeFileSync, rmSync, symlinkSync, renameSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { collection } from "../src/main/collection"
test("stream only complete local albums and honor bounded requests", async () => {
  const dir = mkdtempSync(join(tmpdir(), "test-album-"))
  try {
    assert(!collection(dir).available)
    for (const { recording } of recordings)
      writeFileSync(join(dir, `${String(recording).padStart(2, "0")}.opus`), "abcdef")
    const { available, serve } = collection(dir)
    assert(available)
    const req = (range: string) =>
      new Request("focusify://app/atlas/01.opus", { headers: { Range: range } })
    const res = serve("/atlas/01.opus", req("bytes=1-3"))
    assert.equal(res.status, 206)
    assert.equal(await res.text(), "bcd")
    assert.equal(await serve("/atlas/01.opus", req("bytes=-2")).text(), "ef")
    assert.equal(serve("/atlas/01.opus", req("bytes=17-")).status, 416)
    assert.equal(serve("/atlas/../session.json", req("bytes=0-")).status, 404)
    const first = join(dir, "01.opus")
    renameSync(first, join(dir, "original"))
    writeFileSync(first, "abcdef")
    assert.equal(serve("/atlas/01.opus", req("bytes=0-")).status, 404)
    rmSync(first)
    symlinkSync(join(dir, "original"), first)
    assert.equal(serve("/atlas/01.opus", req("bytes=0-")).status, 404)
    assert(!collection(dir).available)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test("100 titles cover each genre, mood and session", () => {
  assert.equal(new Set(recordings.map(title)).size, 100)
  assert.equal(libraryGenres.length, 20)
  assert.equal(moods.length, 23)
  for (const activity of Object.values(activities).flat()) assert(matching({ activity }).length >= 2)
  for (const mood of moods) assert(matching({ mood }).length)
  for (const genre of libraryGenres) assert(matching({ genre }).length)
  assert.equal(matching({ kind: "Nature" }).length, 16)
  assert.equal(matching({ kind: "Music" }).length, 84)
  assert.equal(matching({ genre: "Electronic" }).length, 20)
  assert.equal(matching({ genre: "Chimes & Bowls" }).length, 8)
  assert.equal(matching({ genre: "Drone" }).length, 8)
  assert.deepEqual(matching({ query: "  meridian driving ", mood: "Hopeful", kind: "Music" }), [
    recordings[0],
  ])
  assert.equal(matching({ query: "meridian", kind: "Nature" }).length, 0)
  for (const [, duration] of atlas) assert(duration >= 900 && duration <= 1800)
})
test("migrate old trial tags and hide generated tracks, retaining playback and preferences", () => {
  const legacy = restore("")
  const trial = { ...recordings[3], genre: "Ambient electronic" as const, activity: "Deep Work" }
  const old = legacy.track
  legacy.recents = [old, trial]
  legacy.favorites = [trial, old]
  legacy.track = trial
  legacy.position = 347
  legacy.prefs.volume = 0.73
  const s = restore(JSON.stringify(legacy))
  activateLibrary(s)
  assert.equal(s.position, 347)
  assert.equal(s.prefs.volume, 0.73)
  assert.deepEqual(s.favorites, [recordings[3]])
  assert.deepEqual(s.recents, [recordings[3]])
  apply(s, { track: old })
  assert.deepEqual(s.track, recordings[3])
  const start = restore("")
  activateLibrary(start)
  assert.deepEqual(start.track, recordings[0])
})
test("filtered queues wrap within the selection, including after restart", () => {
  const s = restore("")
  activateLibrary(s)
  const selected = matching({ genre: "Rain" })
  const queue = selected.map((t) => t.recording)
  for (const invalid of [[], [1], [-1, ...queue], [...queue, ...queue], [...queue, 101]])
    assert(!command.safeParse({ track: selected[0], queue: invalid }).success)
  apply(s, command.parse({ track: selected[0], queue }))
  apply(s, "previous")
  assert.deepEqual(s.track, selected.at(-1))
  const next = restore(JSON.stringify(disk.parse(s)))
  activateLibrary(next)
  apply(next, "next")
  assert.deepEqual(next.track, selected[0])
  apply(next, "next")
  assert.deepEqual(next.track, selected[1])
})
