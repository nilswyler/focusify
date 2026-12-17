// Damped four-line Hadamard feedback network and a cross-channel musical delay.
export class Space {
  private lines: Float32Array[]
  private taps = [0, 0, 0, 0, 0, 0]
  private tone = [0, 0, 0, 0, 0, 0]
  left = 0
  right = 0
  constructor(
    rate: number,
    beat: number,
    private wet: number,
  ) {
    this.lines = [0.0371, 0.0437, 0.0533, 0.0611, beat * 0.75, beat].map(
      (s) => new Float32Array(Math.round(s * rate) | 1),
    )
  }
  private step(i: number, x: number) {
    const line = this.lines[i],
      p = this.taps[i]
    this.tone[i] += 0.32 * (line[p] - this.tone[i])
    line[p] = x
    this.taps[i] = p + 1 === line.length ? 0 : p + 1
  }
  push(l: number, r: number) {
    const s = this.tone,
      a = s[0] + s[1],
      b = s[0] - s[1],
      c = s[2] + s[3],
      d = s[2] - s[3]
    const el = s[4],
      er = s[5]
    this.left = l + this.wet * (a - b * 0.4 + el * 0.76)
    this.right = r + this.wet * (d + c * 0.4 + er * 0.76)
    this.step(0, l * 0.31 + (a + c) * 0.426)
    this.step(1, r * 0.31 + (b + d) * 0.426)
    this.step(2, el * 0.25 + (a - c) * 0.426)
    this.step(3, er * 0.25 + (b - d) * 0.426)
    this.step(4, r + er * 0.31)
    this.step(5, l + el * 0.31)
  }
}
export interface Pulse {
  hz: number
  depth: number
}
export class Tremolo {
  private phase = 0
  constructor(
    private rate: number,
    private hz: number,
    private depth: number,
  ) {}
  next(p: Pulse) {
    this.hz += (p.hz - this.hz) * 0.0005
    this.depth += (p.depth - this.depth) * 0.0005
    this.phase += this.hz / this.rate
    if (this.phase >= 1) this.phase--
    return 1 + this.depth * Math.sin(this.phase * 2 * Math.PI)
  }
}
