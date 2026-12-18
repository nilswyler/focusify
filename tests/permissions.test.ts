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
