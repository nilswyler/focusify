// Diffuse-field KEMAR measurements by Bill Gardner and Keith Martin, MIT Media Lab.
// See ASSETS.md for provenance, terms and channel orientation.
import ears from "./kemar.json"

// Unequal paths break up discrete echoes without sweeping the sound around the head.
class Reflection {
  private ring: Float32Array
  private at = 0
  constructor(
    rate: number,
    ms: number,
    private feedback: number,
  ) {
    this.ring = new Float32Array(Math.round((ms * rate) / 1000))
  }
  clear() {
    this.ring.fill(0)
  }
  step(x: number) {
    const y = this.ring[this.at] - this.feedback * x
    this.ring[this.at] = x + this.feedback * y
    if (++this.at === this.ring.length) this.at = 0
    return y
  }
}

// Use the measured filter unchanged at the app's 44.1 kHz playback rate.
// Other render rates use windowed sinc interpolation at initialization only.
function impulse(rate: number, sign: number) {
  const source = ears.near.map((v, i) => (v + sign * ears.far[i]) / 32768)
  if (rate === 44100) return Float32Array.from(source)
  const ratio = rate / 44100
  const cutoff = Math.min(1, ratio)
  return Float32Array.from({ length: Math.ceil(source.length * ratio) }, (_, i) =>
    source.reduce((sum, v, j) => {
      const dt = i / ratio - j
      if (Math.abs(dt) >= 12) return sum
      const x = Math.PI * dt * cutoff
      const window = 0.5 + 0.5 * Math.cos((Math.PI * dt) / 12)
      return sum + (v * window * (x ? Math.sin(x) / x : 1) * cutoff) / ratio
    }, 0),
  )
}

export class Headphones {
  left = 0
  right = 0
  private midFilter: Float32Array
  private sideFilter: Float32Array
  private mid: Float32Array
  private side: Float32Array
  private cursor = 0
  private l1: Reflection
  private l2: Reflection
  private r1: Reflection
  private r2: Reflection
  private lowMid = 0
  private lowSide = 0
  private bass = 0
  private cutoff: number
  private blend: number
  private glide: number
  constructor(
    rate: number,
    public enabled = true,
  ) {
    this.midFilter = impulse(rate, 1)
    this.sideFilter = impulse(rate, -1)
    this.mid = new Float32Array(2 * this.midFilter.length)
    this.side = new Float32Array(this.mid.length)
    this.l1 = new Reflection(rate, 8.3, 0.56)
    this.l2 = new Reflection(rate, 17.7, -0.44)
    this.r1 = new Reflection(rate, 11.9, 0.49)
    this.r2 = new Reflection(rate, 21.1, -0.52)
    this.cutoff = 1 - Math.exp((-2 * Math.PI * 205) / rate)
    this.blend = Number(enabled)
    this.glide = 1 - Math.exp(-1 / (0.035 * rate))
  }
  push(left: number, right: number) {
    this.blend += (Number(this.enabled) - this.blend) * this.glide
    if (this.blend < 1e-6) {
      if (this.blend !== 0) {
        this.blend = this.lowMid = this.lowSide = this.bass = 0
        this.mid.fill(0)
        this.side.fill(0)
        this.l1.clear()
        this.l2.clear()
        this.r1.clear()
        this.r2.clear()
      }
      this.left = left
      this.right = right
      return
    }
    const m = (left + right) * 0.5,
      s = (left - right) * 0.5
    this.lowMid += this.cutoff * (m - this.lowMid)
    this.lowSide += this.cutoff * (s - this.lowSide)
    // Two high-pass stages keep the centered bass out of the room returns.
    const hi = m - this.lowMid,
      width = s - this.lowSide
    this.bass += this.cutoff * (hi - this.bass)
    const a = this.l2.step(this.l1.step(hi - this.bass + width * 0.5))
    const b = this.r2.step(this.r1.step(hi - this.bass - width * 0.5))
    // Mirror the two virtual sources. A sum/difference matrix reduces four
    // ear convolutions to two. Mirrored ring writes keep the inner loop linear.
    const n = this.midFilter.length,
      p = this.cursor
    this.mid[p + n] = this.mid[p] = (a + b) * 0.5
    this.side[p + n] = this.side[p] = (a - b) * 0.5
    this.cursor = p ? p - 1 : n - 1
    let center = 0,
      spread = 0
    for (let k = 0; k < n; k++) {
      center += this.midFilter[k] * this.mid[p + k]
      spread += this.sideFilter[k] * this.side[p + k]
    }
    const ambient = 0.18 * center
    const sides = 0.55 * width - 0.36 * this.lowSide + 0.57 * spread
    this.left = left + this.blend * (ambient + sides)
    this.right = right + this.blend * (ambient - sides)
  }
}
