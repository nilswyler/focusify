import type { Bank } from "./bank"
import type { Event } from "./score"
const tau = Math.PI * 2
const sine = Float32Array.from({ length: 16384 }, (_, i) => Math.sin((i * tau) / 16384))
function sin(p: number) {
  return sine[(p * 16384) & 16383]
}
const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12)
export class Note {
  age = 0
  length: number
  attack: number
  tail: number
  phase = 0
  step: number
  decay = 1
  fall = 1
  lp = 0
  color = 0
  noise: number
  sample?: Float32Array
  l: number
  r: number
  readonly deltaL: number
  readonly deltaR: number
  constructor(
    readonly e: Event,
    private sr: number,
    bank: Bank,
    seed: number,
  ) {
    const { voice: v, note: n, gain, pan } = e
    this.noise = seed | 1
    this.step = pitch(n) / sr
    this.length = Math.floor(e.length * sr)
    const slow = v === "cloud" || v === "surf"
    const bowed = v === "strings"
    this.attack = Math.min(
      this.length * 0.42,
      sr * (slow ? 1.32 : bowed ? 0.53 : v === "sub" ? 0.094 : 0.004),
    )
    this.tail = Math.min(this.length * 0.48, sr * (slow ? 2.3 : bowed ? 0.94 : 0.45))
    this.l = gain * Math.sqrt(1 - pan)
    this.r = gain * Math.sqrt(1 + pan)
    // Move existing instrument positions out a little. Keep bass and ambience in place.
    const movable = (n >= 48 && v !== "sub") || v === "brush" || v === "snare"
    const distance = Math.abs(pan)
    const spread = movable ? Math.min(distance * 0.18, 0.08, 1 - distance) : 0
    const wider = pan + Math.sign(pan) * spread
    this.deltaL = gain * Math.sqrt(1 - wider) - this.l
    this.deltaR = gain * Math.sqrt(1 + wider) - this.r
    if (v === "harp" || v === "piano" || bowed) {
      const entry = bank(v, n)
      this.sample = entry.samples
      this.step = (24000 / sr) * 2 ** ((n - entry.root + (v === "harp" ? 0.09 : 0)) / 12)
      this.length = Math.min(this.length, Math.floor((entry.samples.length - 2) / this.step))
    }
    const time = { tine: 0.74, bell: 0.33, brush: 0.037, kick: 0.128, snare: 0.072 } as Record<
      string,
      number
    >
    if (time[v]) this.fall = Math.exp(-1 / (sr * time[v]))
  }
  tick() {
    const v = this.e.voice,
      p = this.phase,
      t = this.age++ / this.sr
    this.phase += this.step
    let x = 0
    if (this.sample) {
      const i = p | 0
      x = this.sample[i] + (p - i) * (this.sample[i + 1] - this.sample[i])
    } else if (v === "cloud") {
      const drift = sin(t * 0.103 + this.e.pan) * 0.035
      x =
        0.43 * sin(p) +
        0.28 * sin(p * 1.0027 + drift) +
        0.22 * sin(p * 0.9971 - drift) +
        0.1 * sin(p * 2.002 + drift) +
        0.076 * sin(p * 3.001) +
        (0.04 + drift) * sin(p * 4.004) +
        (0.016 + drift * 0.35) * sin(p * 8.011)
    } else if (v === "sub") x = sin(p) * 0.83 + 0.16 * sin(p * 2)
    else if (v === "tine" || v === "bell") {
      x =
        sin(p + this.decay * this.decay * (v === "bell" ? 0.19 : 0.083) * sin(p * 2.001)) +
        0.17 * sin(p * 0.998)
    } else if (v === "kick") x = sin(49 * t + 2.37 * (1 - this.decay ** 6))
    else {
      let y = this.noise
      y ^= y << 13
      y ^= y >>> 17
      y ^= y << 5
      this.noise = y
      const white = y / 2147483648
      this.lp += (white - this.lp) * (v === "surf" ? 0.026 : 0.47)
      this.color += (this.lp - this.color) * 0.004
      x =
        v === "brush"
          ? white - this.lp
          : v === "snare"
            ? this.lp + 0.38 * sin(184 * t)
            : this.lp - this.color + 0.05 * white
    }
    const env = Math.min(1, this.age / this.attack, (this.length - this.age) / this.tail)
    this.decay *= this.fall
    return x * this.decay * env * (2 - env)
  }
}
