export const modes = ["Focus", "Relax", "Sleep", "Meditate"] as const
export type Mode = (typeof modes)[number]
export const genres = [
  "Ambient electronic",
  "Deep atmospheric",
  "Cinematic",
  "Minimal electronic",
  "Piano",
  "Lo-fi",
  "Classical",
  "Nature",
] as const
export type Genre = (typeof genres)[number]
export const levels = ["Off", "Low", "Medium", "High"] as const
export const activities = {
  Focus: ["Deep Work", "Motivation", "Creativity", "Learning", "Light Work"],
  Relax: ["Unwind", "Recharge", "Reading", "Daydream"],
  Sleep: ["Deep Sleep", "Wind Down", "Power Nap"],
  Meditate: ["Mindfulness", "Breathing", "Stillness"],
}
export type Track = { mode: Mode; activity: string; genre: Genre; seed: number }
const first = [
  "Quiet",
  "Distant",
  "Satin",
  "Silver",
  "Late",
  "Indigo",
  "Open",
  "Soft",
  "Slow",
  "Inner",
  "Falling",
  "Hidden",
  "Faint",
  "Northern",
  "Glass",
  "Amber",
]
const last = [
  "Meridian",
  "Arc",
  "Current",
  "Basin",
  "Sky",
  "Fields",
  "Water",
  "Drift",
  "Garden",
  "Signal",
  "Tide",
  "Horizon",
  "Light",
  "Orbits",
  "Echo",
  "Bloom",
]
export function hash(n: number) {
  let x = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}
export function title(t: Track) {
  const id = hash(t.seed + genres.indexOf(t.genre) * 73)
  return first[id % 16] + " " + last[(id >>> 8) % 16]
}
