import { atlas } from "./collection"
export { atlas }
export const libraryGenres = [...new Set(atlas.map((row) => row[3]))].sort()
export const moods = [...new Set(atlas.flatMap((row) => [row[4], row[5]]))].sort()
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
export type Genre = (typeof genres)[number] | (typeof libraryGenres)[number]
export function genreIndex(genre: Genre) {
  const generated: readonly Genre[] = genres
  return generated.indexOf(genre)
}
export const levels = ["Off", "Low", "Medium", "High"] as const
export const activities = {
  Focus: ["Deep Work", "Motivation", "Creativity", "Learning", "Light Work"],
  Relax: ["Unwind", "Recharge", "Reading", "Daydream"],
  Sleep: ["Deep Sleep", "Wind Down", "Power Nap"],
  Meditate: ["Mindfulness", "Breathing", "Stillness"],
}
export type Track = { mode: Mode; activity: string; genre: Genre; seed: number; recording?: number }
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
export const recordings = atlas.map((row, index) => {
  const activity = row[6]
  const mode = modes.find((m) => activities[m].includes(activity))
  if (!mode) throw new Error(`Unknown activity: ${activity}`)
  return { mode, activity, genre: row[3], seed: 10031 + index * 273, recording: index + 1 }
})
export type Recording = (typeof recordings)[number]
export type Filter = {
  kind?: "Music" | "Nature"
  genre?: string
  mood?: string
  activity?: string
  query?: string
}
export function matching({ kind, genre, mood, activity, query }: Filter) {
  const words = query?.toLowerCase().trim().split(/\s+/) ?? []
  return recordings.filter((t) => {
    const [name, , , style, a, b] = atlas[t.recording - 1]
    const type = atlas[t.recording - 1][2] === null ? "Nature" : "Music"
    if (
      (kind && type !== kind) ||
      (genre && style !== genre) ||
      (mood && mood !== a && mood !== b) ||
      (activity && t.activity !== activity)
    )
      return false
    const text = [name, type, style, a, b, t.mode, t.activity].join(" ").toLowerCase()
    return words.every((w) => text.includes(w))
  })
}
export function title(t: Track) {
  if (t.recording) return atlas[t.recording - 1][0]
  const id = hash(t.seed + genreIndex(t.genre) * 73)
  return `${first[id % 16]} ${last[(id >>> 8) % 16]}`
}
