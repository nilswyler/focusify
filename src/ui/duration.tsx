import { useState } from "react"

import type { State } from "../shared/state"
import { change, Choice, dispatch } from "./controls"
export function Duration({ s, close }: { s: State; close: () => void }) {
  const [custom, set] = useState("")
  function save(minutes: number) {
    change({ minutes, intervals: false })
    dispatch("reset")
    close()
  }
  return (
    <>
      <div className="times">
        {[0, 10, 15, 20, 25, 30, 45, 60, 90].map((m) => (
          <button
            type="button"
            className={s.prefs.minutes === m ? "active" : ""}
            key={m}
            onClick={() => save(m)}
          >
            {m ? `${m} min` : "∞ Infinite"}
          </button>
        ))}
      </div>
      <Choice
        on={Boolean(s.prefs.intervals)}
        click={() => {
          change({ minutes: 115, intervals: true })
          dispatch("reset")
          close()
        }}
      >
        Pomodoro · 4 × 25 min with 5 min breaks
      </Choice>
      <form
        className="row custom"
        onSubmit={(e) => {
          e.preventDefault()
          save(+custom)
        }}
      >
        <input
          type="number"
          min={1}
          max={720}
          required
          placeholder="Custom minutes"
          value={custom}
          onChange={(e) => set(e.target.value)}
        />
        <button type="submit">Set timer</button>
      </form>
    </>
  )
}
