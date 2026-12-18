import { Note } from "./voice"
import { focusBand } from "../shared/modulation"
import { genreIndex, type Track } from "../shared/catalog"
import type { Bank } from "./bank"
import { bar, type Event, tempo } from "./score"
import { type Pulse, Space, Tremolo, PresenceBand } from "./space"
const tau = Math.PI * 2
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
      g = genreIndex(track.genre)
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
