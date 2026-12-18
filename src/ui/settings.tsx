import { useState } from "react"
import { levels, modes, type Mode } from "../shared/catalog"
import { modulation, crossfades, type Prefs, type State } from "../shared/state"
import { change, dispatch } from "./controls"
function Toggle({ value, name, set }: { value: boolean; name: string; set: (b: boolean) => void }) {
  return (
    <label className="row field">
      {name}
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
    </label>
  )
}
function NumberField({
  name,
  value,
  max,
  min = 0,
  step = 1,
  set,
}: {
  name: string
  value: number
  max: number
  min?: number
  step?: number
  set: (n: number) => void
}) {
  return (
    <label className="row field">
      {name}
      <input
        type="number"
        defaultValue={value}
        max={max}
        min={min}
        step={step}
        onBlur={(e) => {
          const x = e.target.valueAsNumber
          if (e.target.checkValidity() && Number.isFinite(x)) set(x)
          else e.target.value = String(value)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
      />
    </label>
  )
}
const actions = { toggle: "Play or pause", next: "Next", previous: "Previous", show: "Open Focusify" }
export function Settings({ s }: { s: State }) {
  const p = s.prefs,
    d = p.duck
  const [mode, setMode] = useState<Mode>(s.track.mode)
  const pulse = p.sound[mode]
  function sound(delta: Partial<typeof pulse>) {
    change({ sound: { ...p.sound, [mode]: { ...pulse, ...delta } } })
  }
  function duck(delta: Partial<Prefs["duck"]>) {
    change({ duck: { ...d, ...delta } })
  }
  return (
    <>
      <h3>Playback</h3>
      <div className="group">
        <label className="row field">
          Crossfade
          <select
            value={p.crossfadeSeconds}
            onChange={(e) => {
              const seconds = crossfades.find((n) => n === Number(e.target.value))
              if (seconds !== undefined) change({ crossfadeSeconds: seconds })
            }}
          >
            {crossfades.map((n) => (
              <option key={n} value={n}>
                {n ? `${n} ${n === 1 ? "second" : "seconds"}` : "Off · Instant"}
              </option>
            ))}
          </select>
        </label>
        {!s.atlas && (
          <Toggle
            name="Wider stereo"
            value={p.wideStereo}
            set={(wideStereo) => change({ wideStereo })}
          />
        )}
      </div>
      <h3>Desktop</h3>
      <div className="group">
        <Toggle name="Launch at login" value={p.login} set={(login) => change({ login })} />
        <Toggle name="Show Dock icon" value={p.dock} set={(dock) => change({ dock })} />
        <Toggle name="Show timer in menu bar" value={p.timer} set={(timer) => change({ timer })} />
        <Toggle name="Show listening streak" value={p.streak} set={(streak) => change({ streak })} />
      </div>
      <h3>Other audio</h3>
      <div className="group">
        <Toggle name="Automatic ducking" value={d.enabled} set={(enabled) => duck({ enabled })} />
        {d.enabled && (
          <>
            <Toggle
              name="Detect silent streams"
              value={d.detectSilence}
              set={(detectSilence) => duck({ detectSilence })}
            />
            <Toggle name="Pause instead of ducking" value={d.pause} set={(pause) => duck({ pause })} />
            {!d.pause && (
              <NumberField
                name="Duck volume (%)"
                value={Math.round(d.volume * 100)}
                max={100}
                set={(n) => duck({ volume: n / 100 })}
              />
            )}
            {(
              [
                ["out", "Fade out"],
                ["in", "Fade in"],
                ["delay", "Resume delay"],
                ["min", "Other sounds delay"],
              ] as const
            ).map(([key, name]) => (
              <NumberField
                key={key}
                name={`${name} (ms)`}
                value={d[key]}
                max={30000}
                set={(n) => duck({ [key]: n })}
              />
            ))}
            <label className="field block">
              Excluded apps
              <input
                placeholder="Chrome, Spotify, us.zoom"
                value={d.exclude}
                maxLength={1200}
                onChange={(e) => duck({ exclude: e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      {d.enabled && (
        <p>
          Detected videos and recognized players trigger ducking immediately. The delay applies to other
          sounds. Focusify ignores Notification Center.
        </p>
      )}
      {d.enabled && (
        <p>
          {s.detector === "unavailable"
            ? "Detection unavailable. Use manual volume or pause. Retrying automatically."
            : !d.detectSilence
              ? "Open streams can keep music lowered. Silent stream detection needs System Audio Recording access. No audio is saved."
              : s.detector === "fallback"
                ? "Using stream activity. Check System Audio Recording access for Focusify in Privacy & Security, then toggle detection off and on."
                : s.detector === "waiting"
                  ? "Checking sound levels. Allow system audio access if macOS asks."
                  : s.detector === "levels"
                    ? "Sound detection active. Supported video players keep music lowered through quiet scenes. No audio is saved."
                    : "Ready to check levels when another app plays audio. Allow system audio access if macOS asks."}
        </p>
      )}
      {!s.atlas && (
        <>
          {" "}
          <h3>Modulation</h3>
          <div className="group">
            <label className="row field">
              Activity
              <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <NumberField
              key={`${mode}hz`}
              name="Rate (Hz)"
              value={pulse.hz}
              min={0.25}
              max={24}
              step={0.25}
              set={(hz) => sound({ hz })}
            />
            <NumberField
              key={`${mode}depth`}
              name="Maximum depth (%)"
              min={1}
              value={Math.round(pulse.depth * 100)}
              max={60}
              set={(x) => sound({ depth: x / 100 })}
            />
          </div>
          <p>
            {mode} · {levels[pulse.amount]} · {Number((100 * modulation(pulse).depth).toFixed(1))}% depth
            at {pulse.hz} Hz. High uses the full depth, Medium uses two thirds and Low uses one third.
            Off removes the pulse.
          </p>
        </>
      )}
      <h3>Global shortcuts</h3>
      <div className="group">
        {Object.entries(actions).map(([k, name]) => {
          const current = p.keys[k as keyof typeof actions]
          return (
            <label className="row field" key={k}>
              {name}
              <input
                readOnly
                className="key"
                placeholder="Click to set"
                value={current
                  .replace("CommandOrControl+", "⌘ ")
                  .replace("Alt+", "⌥ ")
                  .replace("Shift+", "⇧ ")
                  .replace("Control+", "⌃ ")}
                onKeyDown={(e) => {
                  if (e.key === "Tab") return
                  e.preventDefault()
                  e.stopPropagation()
                  const key = e.code.replace(/^Key|^Digit|^Arrow/, "")
                  const mods = [
                    e.metaKey && "CommandOrControl",
                    e.ctrlKey && "Control",
                    e.shiftKey && "Shift",
                    e.altKey && "Alt",
                  ].filter(Boolean)
                  if (e.key === "Backspace") change({ keys: { ...p.keys, [k]: "" } })
                  else if (mods.length && /^(?:[A-Z0-9]|Space|Left|Right|Up|Down|F\d{1,2})$/.test(key))
                    change({ keys: { ...p.keys, [k]: [...mods, key].join("+") } })
                }}
              />
            </label>
          )
        })}
      </div>
      <p>Click a field and press a shortcut. Delete clears it.</p>
      <button className="quiet" type="button" onClick={() => dispatch("quit")}>
        Quit Focusify
      </button>
    </>
  )
}
