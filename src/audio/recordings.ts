import type { Mix } from "./mixer"

// The album already contains the adaptive pulse and stereo treatment. Stream
// one recording at a time, allowing an overlap only during a transition.
type Deck = {
  audio: HTMLAudioElement
  source: MediaElementAudioSourceNode
  fader: GainNode
  number: number
  serial: number
  timer?: number
  second: number
  running: boolean
  ended: boolean
}
export class Recordings {
  private deck?: Deck
  private outgoing?: Deck
  private fade = 0
  private repeating = false
  constructor(private ctx: AudioContext) {}
  private gain(d: Deck, level: number, seconds: number) {
    const gain = d.fader.gain,
      now = this.ctx.currentTime
    gain.cancelAndHoldAtTime(now)
    gain.linearRampToValueAtTime(level, now + Math.max(0.004, seconds))
  }
  private dispose(d: Deck) {
    clearTimeout(d.timer)
    d.audio.onended = d.audio.ontimeupdate = d.audio.onerror = null
    d.audio.pause()
    d.audio.removeAttribute("src")
    d.audio.load()
    d.source.disconnect()
    d.fader.disconnect()
  }
  private release(seconds: number) {
    const old = this.deck
    this.deck = undefined
    if (this.outgoing) {
      this.dispose(this.outgoing)
      this.outgoing = undefined
    }
    if (!old) return
    clearTimeout(old.timer)
    if (old.audio.paused || old.audio.ended) {
      this.dispose(old)
      return
    }
    this.outgoing = old
    this.gain(old, 0, seconds)
    old.timer = window.setTimeout(
      () => {
        if (this.outgoing === old) {
          this.dispose(old)
          this.outgoing = undefined
        }
      },
      seconds * 1000 + 30,
    )
  }
  private create(number: number, serial: number): Deck {
    const audio = new Audio()
    const source = this.ctx.createMediaElementSource(audio)
    const fader = this.ctx.createGain()
    fader.gain.value = 0
    source.connect(fader).connect(this.ctx.destination)
    const d: Deck = { audio, source, fader, number, serial, second: 0, running: false, ended: false }
    const finish = () => {
      if (this.deck !== d || !d.running || d.ended) return
      d.ended = true
      window.focusify.report({ kind: "ended", serial: d.serial })
    }
    audio.onerror = () => {
      if (this.deck === d) window.focusify.report({ kind: "failed", serial: d.serial })
    }
    audio.onended = finish
    audio.ontimeupdate = () => {
      if (this.deck !== d || !d.running || audio.seeking || d.ended) return
      const now = Math.floor(audio.currentTime)
      while (d.second < now) {
        window.focusify.report({ kind: "tick", serial: d.serial })
        d.second++
      }
      if (this.fade && !this.repeating && audio.duration - audio.currentTime <= this.fade) finish()
    }
    audio.preload = "auto"
    audio.src = `./atlas/${String(number).padStart(2, "0")}.opus`
    return d
  }
  update(m: Mix, serial: number) {
    const id = m.track.recording
    if (!id) {
      if (this.deck) this.release(0.026)
      return
    }
    if (!m.running && !this.deck) return
    this.fade = m.crossfadeSeconds
    this.repeating = Boolean(m.repeat)
    const replacing = this.deck?.number !== id || Boolean(this.deck.audio.error)
    const overlap =
      replacing && this.deck?.running && m.running && !this.deck.audio.ended ? this.fade : 0
    if (replacing) {
      this.release(overlap || 0.012)
      this.deck = this.create(id, serial)
    }
    const d = this.deck
    if (!d) return
    if (replacing || serial !== d.serial) {
      d.serial = serial
      d.ended = false
      d.second = m.position
      if (m.position || !replacing) d.audio.currentTime = m.position
    }
    if (!m.running && this.outgoing) {
      this.dispose(this.outgoing)
      this.outgoing = undefined
    }
    if (this.outgoing && !overlap && m.volume === 0) this.gain(this.outgoing, 0, 0.01)
    const wasRunning = d.running
    d.running = m.running
    clearTimeout(d.timer)
    this.gain(d, m.running ? m.volume : 0, overlap || m.fade / 1000)
    if (m.running && (!wasRunning || d.audio.paused)) {
      d.ended = false
      d.audio.play().catch((e) => {
        if (e.name !== "AbortError" && this.deck === d && d.running)
          window.focusify.report({ kind: "failed", serial: d.serial })
      })
    } else if (!m.running) {
      d.timer = window.setTimeout(() => d.audio.pause(), m.fade + 10)
    }
  }
}
