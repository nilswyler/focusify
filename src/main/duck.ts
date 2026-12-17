import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import type { Prefs, State } from "../shared/state"

export class Gate {
  since = 0
  last = 0
  engaged = false
  update(now: number, names: string[], p: Prefs["duck"]) {
    const skip = p.exclude
      .toLowerCase()
      .split(/[,\n]/)
      .map((x) => x.trim())
      .filter(Boolean)
    const busy = names.some((n) => !skip.some((s) => n.toLowerCase().includes(s)))
    if (busy) {
      if (!this.since) this.since = now
      this.last = now
      if (now - this.since >= p.min) this.engaged = true
    } else {
      this.since = 0
      if (now - this.last >= p.delay) this.engaged = false
    }
    return this.engaged
  }
}
export function observe(file: string, state: State, publish: () => void) {
  const gate = new Gate()
  let stopped = false,
    retry: NodeJS.Timeout | undefined
  function notify(status: State["detector"], value = false) {
    if (status === state.detector && state.ducked === value) return
    state.detector = status
    state.ducked = value
    publish()
  }
  const process = spawn(file, [], { stdio: ["ignore", "pipe", "ignore"] })
  let last = Date.now()
  const watchdog = setInterval(() => {
    if (Date.now() - last > 3000) process.kill()
  }, 1000)
  createInterface({ input: process.stdout }).on("line", (line) => {
    if (stopped) return
    last = Date.now()
    try {
      const a: unknown = JSON.parse(line)
      if (!Array.isArray(a) || !a.every((n) => typeof n === "string")) return notify("unavailable")
      notify("active", gate.update(last, a, state.prefs.duck))
    } catch {
      notify("unavailable")
    }
  })
  process.on("error", () => {
    if (!stopped) notify("unavailable")
  })
  let next: (() => void) | undefined
  process.on("close", () => {
    clearInterval(watchdog)
    if (stopped) return
    notify("unavailable")
    retry = setTimeout(() => {
      next = observe(file, state, publish)
    }, 15000)
  })
  return () => {
    stopped = true
    clearInterval(watchdog)
    clearTimeout(retry)
    process.kill()
    next?.()
    notify("off")
  }
}
