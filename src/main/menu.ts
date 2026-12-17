import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import type { Command } from "../shared/state"

const actions = ["popup", "toggle", "next", "previous", "show", "settings", "quit"] as const

export function startMenu(file: string, act: (command: Command) => void, onExit: () => void) {
  const helper = spawn(file, [], { stdio: ["pipe", "pipe", "inherit"] })
  let last = ""
  let stopped = false
  createInterface({ input: helper.stdout }).on("line", (line) => {
    const command = actions.find((action) => action === line)
    if (command && !stopped) act(command)
  })
  helper.stdin.on("error", () => helper.kill())
  helper.on("error", () => {
    /* close also fires on spawn failure */
  })
  helper.once("close", () => {
    if (!stopped) onExit()
  })
  return {
    update(timer: string, playing: boolean) {
      const message = JSON.stringify({ timer, playing })
      if (message === last || !helper.stdin.writable) return
      helper.stdin.write(`${message}\n`)
      last = message
    },
    stop() {
      stopped = true
      helper.stdin.end()
      helper.kill()
    },
  }
}
