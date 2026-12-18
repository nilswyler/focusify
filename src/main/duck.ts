import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import { z } from "zod"
import type { Prefs, State } from "../shared/state"

const report = z.object({
  status: z.enum(["active", "ready", "waiting", "levels", "fallback", "unavailable"]),
  busy: z.boolean(),
  sounding: z.boolean(),
  media: z.boolean(),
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
  private measured = false
  receive(now: number, input: z.infer<typeof report>, prefs: Prefs["duck"]) {
    const { status, busy, sounding, media } = input
    if (status === "unavailable") {
      this.reset()
      return false
    }
    // Time reported by an unverified stream is not evidence that a newly
    // measured sound was present for the entire qualifying interval.
    const measured = status === "levels"
    if (measured !== this.measured) this.since = undefined
    this.measured = measured
    return this.update(now, busy, prefs, sounding, media)
  }
  reset() {
    this.since = undefined
    this.engaged = false
  }
  update(now: number, busy: boolean, p: Prefs["duck"], sounding = busy, media = false) {
    // A hold bridges dialogue gaps only after real playback has qualified.
    if (!this.engaged) {
      if (!busy || !sounding) {
        this.since = undefined
        return false
      }
      this.since ??= now
      if (!media && now - this.since < p.min) return false
      this.engaged = true
      this.since = undefined
    }
    if (busy) this.last = now
    else if (now - this.last >= p.delay) this.engaged = false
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
      const input = report.parse(JSON.parse(line))
      notify(input.status, gate.receive(last, input, state.prefs.duck))
    } catch {
      gate.reset()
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
