import { closeSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs"
import { join } from "node:path"
import { loadBank } from "../src/audio/bank"
import { Engine } from "../src/audio/engine"
import { initial, modulation } from "../src/shared/state"
import { activities, modes, type Genre, genres, levels } from "../src/shared/catalog"
const bank = loadBank(new Uint8Array(readFileSync("public/chamber.pcm")).buffer)
const [
  dest = "samples",
  seconds = "90",
  which = "all",
  level = "all",
  seed = "704",
  modeName = "Focus",
] = process.argv.slice(2)
const mode = modes.find((m) => m === modeName)
if (!mode) throw Error("Unknown listening mode")
const selected = mode
const sr = 44100,
  duration = Number(seconds)
if (!Number.isInteger(duration) || duration < 1 || duration > 5400)
  throw new Error("Duration in whole seconds, 1–5400")
mkdirSync(dest, { recursive: true })
function render(genre: Genre, i: number) {
  const name = join(dest, `${genre} - ${levels[i]}.wav`)
  const pulse = modulation({ ...initial().prefs.sound[selected], amount: i })
  const e = new Engine(
    { genre, seed: +seed, activity: activities[selected][0], mode: selected },
    bank,
    sr,
    pulse,
  )
  const h = Buffer.alloc(44)
  h.write("RIFF")
  h.writeUInt32LE(duration * sr * 4 + 36, 4)
  h.write("WAVEfmt ", 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(2, 22)
  h.writeUInt32LE(sr, 24)
  h.writeUInt32LE(sr * 4, 28)
  h.writeUInt16LE(4, 32)
  h.writeUInt16LE(16, 34)
  h.write("data", 36)
  h.writeUInt32LE(duration * sr * 4, 40)
  const file = openSync(name, "w")
  writeSync(file, h)
  const l = new Float32Array(sr),
    r = l.slice(),
    pcm = new Int16Array(sr * 2)
  let peak = 0,
    sum = 0,
    step = 0,
    last = 0
  for (let s = 0; s < duration; s++) {
    e.render(l, r)
    for (let k = 0; k < sr; k++) {
      const a = l[k],
        b = r[k]
      if (!Number.isFinite(a + b)) throw Error(`Nonfinite at ${s}`)
      peak = Math.max(peak, Math.abs(a), Math.abs(b))
      step = Math.max(step, Math.abs(a - last))
      last = a
      sum += a * a + b * b
      const amp = 32767 * Math.min(1, (duration - s - k / sr) * 0.7, (s + k / sr) * 3)
      pcm[2 * k] = Math.round(a * amp)
      pcm[2 * k + 1] = Math.round(b * amp)
    }
    writeSync(file, pcm)
  }
  closeSync(file)
  console.log(JSON.stringify({ name, peak, step, rmsDB: 10 * Math.log10(sum / (duration * sr * 2)) }))
}
for (const g of genres)
  if (which === "all" || which === g)
    for (const [i, l] of levels.entries()) if (level === "all" || level === l) render(g, i)
