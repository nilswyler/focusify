import { type Track, genres, hash } from "../shared/catalog"
import type { Instrument } from "./bank"
export type Voice = Instrument | "cloud" | "sub" | "tine" | "bell" | "kick" | "brush" | "snare" | "surf"
export interface Event {
  voice: Voice
  note: number
  start: number
  length: number
  gain: number
  pan: number
}
const paths = [
  [0, 4, 5, 3, 0, 2, 3, 4],
  [5, 3, 0, 4, 5, 1, 3, 0],
  [3, 0, 1, 5, 3, 2, 1, 0],
  [0, 2, 5, 1, 3, 0, 4, 5],
  [1, 3, 0, 5, 1, 4, 0, 0],
  [5, 2, 3, 0, 1, 5, 4, 3],
]
const shapes = [
  [0, 1, 3, 2, 1, 0],
  [3, 2, 0, 1, 2, 1],
  [1, 0, 2, 4, 3, 1],
  [2, 3, 4, 2, 0, 1],
  [0, 2, 1, 2, 3, 2],
]
const scale = [0, 2, 4, 5, 7, 9, 11]
const arc = [0.4, 0.67, 0.8, 0.52, 0.72, 1, 0.58, 0.28]
function degree(i: number) {
  return 12 * Math.floor(i / 7) + scale[((i % 7) + 7) % 7]
}
export function tempo(t: Track) {
  const energy = { Focus: 1, Relax: 0.87, Sleep: 0.64, Meditate: 0.72 }[t.mode]
  const accent =
    (
      { Motivation: 1.14, Learning: 0.91, Creativity: 1.05, "Deep Sleep": 0.9 } as Record<string, number>
    )[t.activity] ?? 1
  return Math.round(
    ([83, 63, 78, 108, 74, 82, 88, 70][genres.findIndex((g) => g === t.genre)] +
      (hash(t.seed) % 9) -
      4) *
      energy *
      accent,
  )
}
// Every bar is independently addressable. Changing the render quantum never changes the score.
export function bar(t: Track, index: number): Event[] {
  const events: Event[] = []
  const random = (i: number) => hash(Math.imul(t.seed, 719) + i) / 4294967296
  let counter = 10000 + index * 512
  const roll = () => random(counter++)
  const g = genres.findIndex((g) => g === t.genre)
  const quiet = t.mode === "Sleep" || t.mode === "Meditate"
  const movement = Math.floor(index / 64)
  const phrase = Math.floor(index / 8)
  const section = Math.floor(index / 16)
  const dy = arc[movement % 8] + 0.16 * Math.sin((index * Math.PI) / 32)
  const intensity = Math.min(1, dy * (quiet ? 0.58 : 1))
  const home = 46 + Math.floor(random(8) * 8)
  const cycle = Math.floor(movement / 8)
  const key = home + [0, 0, -5, 0, 2, 2, -5, 0][movement % 8] + (cycle % 3)
  const pattern =
    (Math.floor(random(12 + cycle) * paths.length) +
      [0, 0, 1, 2, 0, 3, 1, 0][section % 8] +
      (phrase % 2 && movement % 2 ? 1 : 0)) %
    paths.length
  const root = paths[pattern][Math.floor(index / 2) % 8]
  const voicing = [0, 2, 4, 6, 8].map((i) => key + degree(root + i))
  const chord = voicing.map((n) => (n > 69 ? n - 12 : n)).sort((a, b) => a - b)
  const bass = voicing[0] - (voicing[0] > 54 ? 24 : 12)
  const beat = 60 / tempo(t)
  const put = (voice: Voice, note: number, at: number, beats: number, gain: number, pan = 0) => {
    events.push({
      voice,
      note,
      start: at * beat,
      length: beats * beat,
      gain: gain * (0.9 + 0.18 * roll()),
      pan,
    })
  }
  const synth = [0, 1, 3, 5].includes(g)
  const groove = (g === 3 || g === 5 || g === 0) && !quiet
  const rest = index % 16 === 15
  const bed = [0.097, 0.125, 0.067, 0.06, 0.022, 0.04, 0.022, 0.075][g]
  if (index % 2 === 0) {
    for (let i = 0; i < (g === 1 ? 5 : 4); i++)
      put(
        "cloud",
        chord[i] - (g === 1 ? 12 : 0),
        i * 0.08,
        10,
        bed * (0.87 + 0.21 * intensity),
        [-0.48, 0.38, 0.05, 0.59, -0.3][i],
      )
    if (g !== 4 && g !== 6) put("sub", bass, 0, 8.25, g === 5 ? 0.092 : 0.073)
  }
  if (g === 7) put("surf", 0, 0, 9, 0.15, (index % 2 ? 1 : -1) * 0.62)
  if (g === 2 || g === 6) {
    const bow = g === 6 ? 0.25 : 0.33
    put("strings", bass + 12, 0, 4.9, bow, -0.33)
    put("strings", chord[2] + (section % 3 === 1 ? 12 : 0), 0.13, 4.65, bow * 0.68, 0.33)
    if (intensity > 0.63) put("strings", chord[1], 0.21, 4.4, bow * 0.48, -0.05)
  }
  if (g === 4 || g === 5 || g === 6) {
    const left = g === 5 ? "tine" : "piano"
    put(left, bass + (bass < 34 ? 12 : 0), 0.01, 4.6, g === 5 ? 0.13 : 0.44, -0.24)
    for (let i = 0; i < 3; i++)
      put(
        left,
        chord[i],
        (g === 5 ? 0.42 : 0.064) + i * 0.027,
        3.9,
        g === 5 ? 0.055 : 0.19,
        (i - 1) * 0.18,
      )
    if (g === 4 && roll() > 0.3) put(left, chord[1], 2.04, 2.8, 0.16, 0.2)
  }
  // Revoice and answer a six-note figure across two-bar phrases.
  const motif = shapes[(Math.floor(random(3) * 5) + (section % 4 === 2 ? 1 : 0) + cycle) % 5]
  const pulse = g === 3 || g === 6
  const hits = pulse
    ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]
    : g === 5
      ? [0.08, 0.62, 1.6, 2.12, 3.57]
      : [0.02, 1.5, 2.02, 3.49]
  const lead: Voice =
    g === 4
      ? "piano"
      : g === 5
        ? "tine"
        : synth
          ? g === 3
            ? "bell"
            : "tine"
          : g === 2 && section % 2
            ? "piano"
            : "harp"
  for (const [i, at] of hits.entries()) {
    if (rest && at >= 1.5) break
    const chance =
      ([0.35, 0.14, 0.44, 0.82, 0.56, 0.42, 0.79, 0.31][g] + 0.38 * (intensity - 0.44)) *
      (quiet ? 0.55 : 1)
    if (roll() > chance && !(i === 0 && index % 4 === 0)) continue
    let pos = motif[(i + (index % 2) * 3 + (phrase % 4 === 3 ? 2 : 0)) % 6]
    if (index % 8 === 7) pos = i % 2 ? 2 : 0
    const note = voicing[pos] + (section % 4 === 2 && pos < 2 ? 12 : 0)
    const weight = lead === "piano" ? 0.39 : lead === "harp" ? 0.27 : 0.079
    put(
      lead,
      note,
      at + roll() * 0.034,
      pulse ? 1.8 : 3.5,
      weight * (i === 0 ? 1 : 0.72) * (0.73 + 0.34 * intensity),
      roll() * 0.56 - 0.28,
    )
  }
  if (intensity > 0.59 && index % 4 === 2 && g !== 4)
    put(synth ? "bell" : "harp", chord[3] + 12, 2.57, 4, synth ? 0.034 : 0.135, 0.37)
  if (groove && (g !== 0 || intensity > 0.55)) {
    const swing = g === 5 ? 0.095 : 0
    const strength = (g === 0 ? 0.46 : 1) * (rest ? 0.52 : 1)
    for (const at of g === 3 ? [0, 1, 2, 3] : [0, 2 + (index % 2 ? 0.56 : 0)])
      put("kick", 0, at, 0.72, 0.19 * strength)
    if (g !== 0) for (const at of [1, 3]) put("snare", 0, at + 0.038, 0.46, 0.113 * strength, -0.08)
    for (let i = 0; i < 8; i++)
      if (i % 2 || roll() < intensity * 0.55)
        put("brush", 0, i * 0.5 + (i % 2 ? swing : 0), 0.17, (i % 2 ? 0.039 : 0.018) * strength, 0.28)
  }
  return events.sort((a, b) => a.start - b.start)
}
