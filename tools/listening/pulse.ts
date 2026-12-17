import { focusBand, focusPreset, modulation } from "../../src/shared/modulation"

export function focusPulse(amount: number) {
  return modulation({ ...focusPreset, amount })
}

// Equivalent to PresenceBand and Tremolo on a stereo master. The dry connection
// stays live. Only a filtered copy is multiplied by the zero-mean oscillator.
export function connectPulse(source: AudioNode, amount: number) {
  const ctx = source.context
  const [low, high] = focusBand
  const band = ctx.createBiquadFilter()
  band.type = "bandpass"
  band.frequency.value = Math.sqrt(low * high)
  band.Q.value = band.frequency.value / (high - low)
  const oscillator = ctx.createOscillator()
  const scale = ctx.createGain()
  const wet = ctx.createGain()
  const pulse = focusPulse(amount)
  oscillator.frequency.value = pulse.hz
  scale.gain.value = pulse.depth
  wet.gain.value = 0
  oscillator.connect(scale).connect(wet.gain)
  source.connect(band).connect(wet).connect(ctx.destination)
  source.connect(ctx.destination)
  oscillator.start()
  return (level: number) => {
    // Same smoothing time as Tremolo.next, without restarting the oscillator.
    scale.gain.setTargetAtTime(focusPulse(level).depth, ctx.currentTime, 2000 / ctx.sampleRate)
  }
}
