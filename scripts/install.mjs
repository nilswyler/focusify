// Local maintainer install. Only manage the package built by this checkout and
// our own /Applications bundle. Never search a user's drives for apps to delete.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs"
import { join } from "node:path"
import { homedir } from "node:os"
import { setTimeout as wait } from "node:timers/promises"
import assert from "node:assert/strict"

const run = (program, ...args) => execFileSync(program, args, { encoding: "utf8" }).trim()
const installed = "/Applications/Focusify.app"
const built = "release/Focusify-darwin-arm64/Focusify.app"
const { version } = JSON.parse(readFileSync("package.json", "utf8"))
const info = (bundle, key) =>
  run("/usr/bin/plutil", "-extract", key, "raw", join(bundle, "Contents/Info.plist"))
function validate(bundle) {
  assert(lstatSync(bundle).isDirectory())
  assert.equal(info(bundle, "CFBundleIdentifier"), "org.focusify.desktop")
  run("/usr/bin/codesign", "--verify", "--deep", "--strict", bundle)
  return info(bundle, "CFBundleShortVersionString")
}
const processes = () =>
  run("/bin/ps", "-axo", "pid=,comm=")
    .split("\n")
    .flatMap((line) => {
      const match = line.trim().match(/^(\d+) (.+)$/)
      return match?.[2] === join(installed, "Contents/MacOS/Focusify") ? [Number(match[1])] : []
    })
const older = (v) => v.localeCompare(version, "en", { numeric: true }) < 0
assert.equal(process.platform, "darwin")
assert.equal(validate(built), version)
const replacing = existsSync(installed)
if (replacing) {
  const previous = validate(installed)
  assert(previous === version || older(previous), "Refusing a downgrade")
}
const temp = mkdtempSync("/Applications/.focusify-")
const staged = join(temp, "new")
const backup = join(temp, "previous")
const session = join(homedir(), "Library/Application Support/focusify/session.json")
const snapshot = join(temp, "session.json")
try {
  run("/usr/bin/ditto", built, staged)
  assert.equal(validate(staged), version)
  for (const pid of processes()) process.kill(pid, "SIGTERM")
  for (let i = 0; i < 50 && processes().length; i++) await wait(100)
  assert(!processes().length, "Quit Focusify and retry")
  if (existsSync(session)) copyFileSync(session, snapshot)
  if (replacing) renameSync(installed, backup)
  try {
    renameSync(staged, installed)
    run("/usr/bin/open", installed)
    await wait(3000)
    assert.equal(processes().length, 1, "Focusify failed to launch")
    assert.equal(validate(installed), version)
  } catch (error) {
    if (existsSync(backup) && !processes().length) {
      if (existsSync(installed)) renameSync(installed, staged)
      // Do not launch an older binary against a newer profile.
      if (existsSync(snapshot)) copyFileSync(snapshot, session)
      renameSync(backup, installed)
    }
    throw error
  }
  rmSync(backup, { recursive: true, force: true })
} finally {
  if (!existsSync(backup)) rmSync(temp, { recursive: true, force: true })
  else console.warn("Previous build retained for recovery at", backup)
}
rmSync(built, { recursive: true })
for (const file of readdirSync("release")) {
  const match = file.match(/^focusify-(\d+\.\d+\.\d+)-arm64\.dmg$/)
  if (!match || !older(match[1])) continue
  const path = join("release", file)
  const checksum = `${path}.sha256`
  if (!existsSync(checksum) || !lstatSync(path).isFile() || !lstatSync(checksum).isFile()) continue
  const hash = createHash("sha256").update(readFileSync(path)).digest("hex")
  if (readFileSync(checksum, "utf8").trim() !== `${hash}  ${file}`) continue
  rmSync(path)
  rmSync(checksum)
}
console.log("Installed and launched Focusify", version)
