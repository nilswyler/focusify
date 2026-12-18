import { randomUUID } from "node:crypto"
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { disk, restore, type State } from "../shared/state"

export function loadSession(file: string) {
  try {
    const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const stat = fstatSync(fd)
      if (stat.isFile() && stat.size <= 1024 * 1024) return restore(readFileSync(fd, "utf8"))
    } finally {
      closeSync(fd)
    }
  } catch {
    // The first launch has no session. Unreadable profiles use the same defaults.
  }
  return restore("")
}

export function saveSession(file: string, state: State) {
  const data = JSON.stringify(disk.parse(state))
  const temp = file + "." + randomUUID() + ".tmp"
  const fd = openSync(temp, "wx", 0o600)
  try {
    try {
      writeFileSync(fd, data)
    } finally {
      closeSync(fd)
    }
    renameSync(temp, file)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}
