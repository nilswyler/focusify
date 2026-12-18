import assert from "node:assert/strict"
import { test } from "node:test"
import { audioReport, mediaCommand } from "../src/shared/schema"

test("media controls cannot manage preferences, downloads or the app lifecycle", () => {
  for (const value of ["play", "pause", "next", "previous"])
    assert(mediaCommand.safeParse(value).success)
  for (const value of ["quit", "download", { prefs: { login: true } }])
    assert(!mediaCommand.safeParse(value).success)
})

test("audio reports must identify a valid event and playback serial", () => {
  for (const value of ["tick", "loop", "ready", "error", { kind: "ended", serial: 7 }])
    assert(audioReport.safeParse(value).success)
  for (const value of [
    null,
    {},
    { kind: "tick" },
    { kind: "ended", serial: -1 },
    { kind: "tick", serial: 2, extra: true },
    { kind: "unknown", serial: 2 },
  ])
    assert(!audioReport.safeParse(value).success)
})

import { mkdtempSync, readdirSync, rmSync, statSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadSession, saveSession } from "../src/main/session"

test("save private session snapshots without following links", () => {
  const dir = mkdtempSync(join(tmpdir(), "focusify-session-"))
  try {
    const file = join(dir, "session.json")
    const link = join(dir, "link")
    const state = loadSession(file)
    state.prefs.volume = 0.19
    saveSession(file, state)
    assert.equal(statSync(file).mode & 0o777, 0o600)
    symlinkSync(file, link)
    assert.notEqual(loadSession(link).prefs.volume, 0.19)
    state.prefs.volume = 0.65
    saveSession(link, state)
    assert.equal(loadSession(file).prefs.volume, 0.19)
    assert.equal(loadSession(link).prefs.volume, 0.65)
    assert.deepEqual(readdirSync(dir).sort(), ["link", "session.json"])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
