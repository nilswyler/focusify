import type { Bank } from "./bank"
import { Engine } from "./engine"
import type { Track } from "../shared/catalog"
import type { Pulse } from "./space"
export interface Mix {
  track: Track
  key: string
  position: number
  pulse: Pulse
  running: boolean
  volume: number
  fade: number
  repeat?: boolean
  headphones?: boolean
  crossfadeSeconds: number
}
export class Mixer {
  looped = false
  private key = ""
  private current?: Engine
  private previous?: Engine
  private cross = 0
  private crossStep = 0
  private gain = 0
  private target = 0
  private ramp = 0
  private active = false
  private left = new Float32Array(128)
  private right = new Float32Array(128)
  constructor(
    private bank: Bank,
    private sr: number,
  ) {}
  set(m: Mix) {
    if (m.key !== this.key) {
      this.previous = this.gain > 0 && m.running ? this.current : undefined
      // A brief de-click at the splice keeps instant skips free of waveform jumps.
      this.crossStep = 1 / Math.round(this.sr * (m.crossfadeSeconds || 0.004))
      this.current = new Engine(m.track, this.bank, this.sr, m.pulse, m.position, m.headphones)
      this.cross = this.previous ? 0 : 1
      this.key = m.key
    }
    if (this.current) {
      this.current.headphones.enabled = m.headphones ?? true
      this.current.pulse = m.pulse
      this.current.repeat = Boolean(m.repeat)
    }
    if (this.previous) this.previous.headphones.enabled = m.headphones ?? true
    const target = m.running ? m.volume : 0
    this.active = m.running
    if (target !== this.target) {
      this.ramp = Math.max(64, Math.round((m.fade * this.sr) / 1000))
      this.target = target
    }
  }
  process(l: Float32Array, r: Float32Array) {
    if (!this.current || (!this.active && this.gain === 0)) return false
    this.looped = this.current.render(l, r)
    if (this.previous) {
      if (l.length !== this.left.length) {
        this.left = new Float32Array(l.length)
        this.right = new Float32Array(l.length)
      }
      this.previous.render(this.left, this.right)
    }
    for (let i = 0; i < l.length; i++) {
      if (this.ramp > 0) this.gain += (this.target - this.gain) / this.ramp--
      if (this.previous) {
        const w = 0.5 - 0.5 * Math.cos(this.cross * Math.PI)
        l[i] = l[i] * w + this.left[i] * (1 - w)
        r[i] = r[i] * w + this.right[i] * (1 - w)
        this.cross += this.crossStep
        if (this.cross >= 1) this.previous = undefined
      }
      l[i] *= this.gain
      r[i] *= this.gain
    }
    return this.active
  }
}
