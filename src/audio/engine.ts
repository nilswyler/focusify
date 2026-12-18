import { focusBand } from "../shared/modulation"
import { genres, type Track } from "../shared/catalog"
import type { Bank } from "./bank"
import { bar, type Event, tempo } from "./score"
import { type Pulse, Space, Tremolo, PresenceBand } from "./space"
const tau = Math.PI * 2
const sine = Float32Array.from({ length: 16384 }, (_, i) => Math.sin((i * tau) / 16384))
function sin(p: number) {
  return sine[(p * 16384) & 16383]
}
const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12)
class Note {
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
export class Engine {
  private voices: Note[] = []
  private next: Event[] = []
  repeat = false
  private barIndex: number
  private frame: number
  private readonly framesPerBar: number
  private space: Space
  private panBlend: number
  private readonly panStep: number
  private trem: Tremolo
  private bandL: PresenceBand
  private bandR: PresenceBand
  private warmth: number
  private makeup: number
  private lpL = 0
  private lpR = 0
  constructor(
    readonly track: Track,
    private bank: Bank,
    readonly rate: number,
    public pulse: Pulse,
    offset = 0,
    public wideStereo = true,
  ) {
    const beat = 60 / tempo(track),
      g = genres.findIndex((g) => g === track.genre)
    this.framesPerBar = rate * beat * 4
    this.barIndex = Math.floor((offset * rate) / this.framesPerBar)
    this.frame = Math.round(this.barIndex * this.framesPerBar)
    this.panBlend = Number(wideStereo)
    this.panStep = 1 / (rate * 0.045)
    this.space = new Space(rate, beat, [0.38, 0.51, 0.39, 0.24, 0.28, 0.18, 0.31, 0.43][g])
    const [low, high] =
      track.mode === "Focus" ? focusBand : track.mode === "Sleep" ? [70, 500] : [120, 850]
    this.bandL = new PresenceBand(rate, low, high)
    this.bandR = new PresenceBand(rate, low, high)
    this.trem = new Tremolo(rate, pulse.hz, pulse.depth)
    this.warmth = 1 - Math.exp((-tau * (g === 5 ? 2600 : track.mode === "Sleep" ? 3100 : 8500)) / rate)
    this.makeup = 1.66 * [0.94, 0.69, 0.75, 1.12, 1.22, 1.19, 0.86, 1.09][g]
  }
  render(l: Float32Array, r: Float32Array) {
    let looped = false
    const width = Number(this.wideStereo)
    for (let i = 0; i < l.length; i++, this.frame++) {
      if (this.frame >= Math.round(this.barIndex * this.framesPerBar)) {
        // Wrap only the score clock. Notes and room tails can ring across the seam.
        if (this.repeat && this.barIndex > 0 && this.barIndex % 512 === 0) {
          for (const event of this.next) event.start -= this.frame
          this.frame = 0
          this.barIndex = 0
          looped = true
        }
        const events = bar(this.track, this.barIndex++)
        for (const e of events) e.start = this.frame + Math.round(e.start * this.rate)
        this.next.push(...events)
      }
      while (this.next.length && this.next[0].start <= this.frame) {
        const e = this.next.shift()
        if (e) this.voices.push(new Note(e, this.rate, this.bank, this.frame + this.track.seed))
      }
      const mod = this.trem.next(this.pulse)
      if (this.panBlend !== width)
        this.panBlend += Math.max(-this.panStep, Math.min(this.panStep, width - this.panBlend))
      let a = 0,
        b = 0
      for (let j = this.voices.length - 1; j >= 0; j--) {
        const voice = this.voices[j]
        const x = voice.tick()
        a += x * (voice.l + voice.deltaL * this.panBlend)
        b += x * (voice.r + voice.deltaR * this.panBlend)
        if (voice.age >= voice.length) this.voices.splice(j, 1)
      }
      this.lpL += this.warmth * (a - this.lpL)
      this.lpR += this.warmth * (b - this.lpR)
      this.space.push(this.lpL, this.lpR)
      l[i] = 0.88 * Math.tanh(this.bandL.process(this.space.left, mod) * this.makeup)
      r[i] = 0.88 * Math.tanh(this.bandR.process(this.space.right, mod) * this.makeup)
    }
    return looped
  }
}
