import { title } from "../shared/catalog"
import { sound, type State } from "../shared/state"
import { Recordings } from "./recordings"
import type { Mix } from "./mixer"
const bridge = window.focusify
export async function start() {
  // A library session stays in the recording path for the life of this process.
  let buffered: State | undefined
  let listening = false
  const library = await new Promise<boolean>((resolve) => {
    bridge.watch((s) => {
      if (listening) update(s)
      else {
        buffered = s
        resolve(s.atlas)
      }
    })
  })
  const ctx = new AudioContext({ latencyHint: "playback", sampleRate: library ? 48000 : 44100 })
  const album = new Recordings(ctx)
  let node: AudioWorkletNode | undefined
  let active = false,
    ducked = false,
    key = "",
    timer = 0,
    latest = ""
  const resume = () => {
    if (active && ctx.state !== "running") ctx.resume().catch(() => bridge.report("error"))
  }
  let volume = 0
  bridge.chime(() => {
    if (!active || !volume) return
    const bell = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime
    bell.frequency.value = 659.25
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(volume * 0.083, now + 0.016)
    gain.gain.exponentialRampToValueAtTime(0.00001, now + 0.86)
    bell.connect(gain).connect(ctx.destination)
    bell.start(now)
    bell.stop(now + 0.9)
  })
  bridge.wake(resume)
  navigator.mediaDevices?.addEventListener("devicechange", resume)
  ctx.onstatechange = resume
  const media = navigator.mediaSession
  for (const [event, action] of [
    ["play", "play"],
    ["pause", "pause"],
    ["nexttrack", "next"],
    ["previoustrack", "previous"],
  ] as const) {
    try {
      media.setActionHandler(event, () => bridge.command(action))
    } catch {
      /* unsupported system command */
    }
  }
  function update(s: State) {
    const d = s.prefs.duck,
      paused = s.ducked && d.pause
    const running = s.playing && !paused
    const id = JSON.stringify(s.track)
    const mix: Mix = {
      track: s.track,
      key: id,
      position: s.position,
      running,
      pulse: sound(s),
      repeat: s.prefs.repeat,
      wideStereo: s.prefs.wideStereo,
      crossfadeSeconds: s.prefs.crossfadeSeconds,
      volume: s.prefs.volume * (s.ducked ? d.volume : 1),
      fade: ducked !== s.ducked ? (s.ducked ? d.out : d.in) : running ? 65 : 160,
    }
    volume = mix.volume
    const version = JSON.stringify({ ...mix, serial: s.serial, position: 0, fade: 0 })
    if (latest === version) return
    latest = version
    if (key !== id) {
      media.metadata = new MediaMetadata({
        title: title(s.track),
        artist: "Focusify",
        album: s.track.genre,
      })
      key = id
    }
    media.playbackState = running ? "playing" : "paused"
    active = running
    ducked = s.ducked
    clearTimeout(timer)
    if (library) album.update(mix, s.serial)
    else node?.port.postMessage(mix)
    if (active) resume()
    else
      timer = window.setTimeout(() => {
        if (!active) void ctx.suspend()
      }, mix.fade + 120)
  }
  if (!library) {
    await ctx.audioWorklet.addModule("./stream.js")
    const bytes = await (await fetch("./chamber.pcm")).arrayBuffer()
    const stream = new AudioWorkletNode(ctx, "stream", { numberOfInputs: 0, outputChannelCount: [2] })
    node = stream
    await new Promise<void>((resolve, reject) => {
      stream.onprocessorerror = () => {
        bridge.report("error")
        reject(new Error("Audio processor failed"))
      }
      stream.port.onmessage = ({ data }) => {
        if (data === "ready") resolve()
        if (data === "tick" || data === "loop") bridge.report(data)
      }
      stream.connect(ctx.destination)
      stream.port.postMessage(bytes, [bytes])
    })
  }
  listening = true
  bridge.report("ready")
  if (buffered) update(buffered)
}
