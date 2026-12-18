// Smoke test a signed build without requiring the Node inspector.
import { execFileSync, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import assert from "node:assert/strict"
import { setTimeout as wait } from "node:timers/promises"

const bundle = realpathSync("release/Focusify-darwin-arm64/Focusify.app")
execFileSync("/usr/bin/codesign", ["--verify", "--strict", "--deep", bundle])
const dir = realpathSync(mkdtempSync(join(tmpdir(), "focusify-verify-")))
const proc = spawn(
  join(bundle, "Contents/MacOS/Focusify"),
  [`--user-data-dir=${dir}`, "--mute-audio", "--background"],
  { env: { ...process.env, FOCUSIFY_TEST_DIR: dir, FOCUSIFY_TEST_DOWNLOAD: "0" }, stdio: "inherit" },
)
const result = new Promise((resolve, reject) => {
  proc.once("error", reject)
  proc.once("exit", resolve)
})
try {
  await Promise.race([
    wait(4500),
    result.then(() => {
      throw Error("Exited during startup")
    }),
  ])
  execFileSync("/usr/bin/swift", [
    "-e",
    "import AppKit; guard NSRunningApplication(processIdentifier: " +
      proc.pid +
      ")?.terminate() == true else {exit(1)}",
  ])
  const timeout = setTimeout(() => proc.kill("SIGKILL"), 10000)
  const code = await result.finally(() => clearTimeout(timeout))
  assert.equal(code, 0)
  const saved = JSON.parse(readFileSync(join(dir, "session.json"), "utf8"))
  assert.equal(saved.track.activity, "Deep Work")
  console.log("Packaged startup, quit and isolated session save passed.")
} finally {
  if (proc.exitCode === null && !proc.signalCode) proc.kill("SIGKILL")
  rmSync(dir, { recursive: true, force: true })
}
