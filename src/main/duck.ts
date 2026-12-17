import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import { z } from "zod"
import type { Prefs, State } from "../shared/state"

const report = z.object({
  status: z.enum(["active", "ready", "waiting", "levels", "fallback", "unavailable"]),
  busy: z.boolean(),
})
export function configuration(p: Prefs["duck"]) {
  return JSON.stringify({
    levels: p.detectSilence,
    excluded: p.exclude
      .toLowerCase()
      .split(/[,\n]/)
      .map((x) => x.trim())
      .filter(Boolean),
  })
}

export class Gate {
  since: number | undefined
  last = 0
  engaged = false
  update(now: number, busy: boolean, p: Prefs["duck"]) {
    if (busy) {
      this.since ??= now
      this.last = now
      if (now - this.since >= p.min) this.engaged = true
    } else {
      this.since = undefined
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
    if (process.env.FOCUSIFY_DUCK_DIAGNOSTICS === "1")
      console.error(Date.now(), "Focusify detector", status, "ducked", value)
    state.detector = status
    state.ducked = value
    publish()
  }
  const helper = spawn(file, [], { stdio: ["pipe", "pipe", "ignore"] })
  helper.stdin.on("error", () => helper.kill())
  helper.stdin.end(`${configuration(state.prefs.duck)}\n`)
  let last = performance.now()
  const watchdog = setInterval(() => {
    if (performance.now() - last > (state.detector === "waiting" ? 120000 : 3000)) helper.kill()
  }, 1000)
  createInterface({ input: helper.stdout }).on("line", (line) => {
    if (stopped) return
    last = performance.now()
    try {
      const { status, busy } = report.parse(JSON.parse(line))
      if (status === "unavailable") return notify(status)
      notify(status, gate.update(last, busy, state.prefs.duck))
    } catch {
      notify("unavailable")
    }
  })
  helper.on("error", () => {
    if (!stopped) notify("unavailable")
  })
  let next: (() => void) | undefined
  helper.on("close", () => {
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
    helper.kill()
    next?.()
    notify("off")
  }
}
