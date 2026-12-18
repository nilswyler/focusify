import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createLibrary } from "../src/main/library"
import { restore } from "../src/shared/state"
import { recordings } from "../src/shared/catalog"
test("paused incomplete downloads fall back to generated playback and never issue a request", (t) => {
  const s = restore("")
  s.downloadPaused = true
  s.track = recordings[5]
  s.position = 99
  const dir = mkdtempSync(join(tmpdir(), "album-state-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const unexpected = () => assert.fail("Unexpected state change")
  const library = createLibrary(dir, s, unexpected, unexpected)
  assert(!library.available)
  assert.equal(s.download?.status, "paused")
  assert.equal(s.track.recording, undefined)
  assert.equal(s.position, 0)
  library.dispose()
  library.control("download")
  for (let i = 1; i <= 100; i++) writeFileSync(join(dir, `${String(i).padStart(2, "0")}.opus`), "audio")
  const complete = createLibrary(dir, restore(""), unexpected, unexpected)
  assert(complete.available)
  complete.dispose()
})
