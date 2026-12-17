import type { Command, State } from "./state"
export interface Bridge {
  command: (action: Command) => void
  watch: (callback: (state: State) => void) => void
  report: (kind: "tick" | "loop" | "error" | "ready") => void
  chime: (callback: () => void) => void
  wake: (callback: () => void) => void
}
declare global {
  interface Window {
    focusify: Bridge
  }
}
