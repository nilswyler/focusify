import { loadBank } from "./bank"
import { Mixer } from "./mixer"
declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: typeof Stream): void
class Stream extends AudioWorkletProcessor {
  mixer?: Mixer
  frames = 0
  constructor() {
    super()
    this.port.onmessage = ({ data }) => {
      if (data instanceof ArrayBuffer) {
        this.mixer = new Mixer(loadBank(data), sampleRate)
        this.port.postMessage("ready")
      } else this.mixer?.set(data)
    }
  }
  process(_: unknown, outputs: Float32Array[][]) {
    const [l, r] = outputs[0]
    if (this.mixer?.process(l, r)) {
      if (this.mixer.looped) this.port.postMessage("loop")
      this.frames += l.length
      if (this.frames >= sampleRate) {
        this.frames -= sampleRate
        this.port.postMessage("tick")
      }
    }
    return true
  }
}
registerProcessor("stream", Stream)
