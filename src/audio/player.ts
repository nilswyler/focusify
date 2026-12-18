import { title } from "../shared/catalog"
import { sound, type State } from "../shared/state"
import { Recordings } from "./recordings"
import type { Mix } from "./mixer"
const bridge = window.focusify
export async function start() {
  const ctx = new AudioContext({ latencyHint: "playback", sampleRate: 44100 })
  const album = new Recordings(ctx)
  await ctx.audioWorklet.addModule("./stream.js")
  const bytes = await (await fetch("./chamber.pcm")).arrayBuffer()
  const node = new AudioWorkletNode(ctx, "stream", { numberOfInputs: 0, outputChannelCount: [2] })
  node.onprocessorerror = () => bridge.report("error")
  let active = false,
    ducked = false,
    key = "",
    timer = 0,
    latest = ""
  const resume = () => {
    if (active && ctx.state !== "running") ctx.resume().catch(() => bridge.report("error"))
  }
  let volume = 0
  let recorded = false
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
        album: s.track.recording ? "Atlas" : s.track.genre,
      })
      key = id
    }
    media.playbackState = running ? "playing" : "paused"
    active = running
    ducked = s.ducked
    clearTimeout(timer)
    const previous = recorded
    recorded = Boolean(s.track.recording)
    album.update(mix, s.serial)
    if (recorded) {
      if (!previous) node.port.postMessage({ ...mix, running: false, fade: 18 })
    } else node.port.postMessage(mix)
    if (active) resume()
    else
      timer = window.setTimeout(() => {
        if (!active) void ctx.suspend()
      }, mix.fade + 120)
  }
  node.port.onmessage = ({ data }) => {
    if (data === "ready") {
      bridge.report("ready")
      bridge.watch(update)
    }
    if (!recorded && (data === "tick" || data === "loop")) bridge.report(data)
  }
  node.connect(ctx.destination)
  node.port.postMessage(bytes, [bytes])
}
