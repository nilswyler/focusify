export type Recording = {
  id: string
  excerptSeconds?: number
  title: string
  description: string
  style: string
  bpm?: number
  artist?: string
  moods?: string[]
  activities?: string[]
  kind?: "Music" | "Nature"
  file: string
  stereo?: { file: string }
  variant?: "width" | "motion" | "voices" | "arrangement"
  seconds: number
  wave: number[]
  credits: { link: string; who: string }[]
}
export type Reaction = { stars: number; note: string }
export type Ratings = Record<string, Reaction>
export const empty: Reaction = { stars: 0, note: "" }
export function ratingsStore(tracks: Recording[], storageKey: string) {
  const ids = new Set(tracks.map((t) => t.id))
  function clean(raw: unknown) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Invalid ratings")
    const saved: Ratings = {}
    for (const [id, r] of Object.entries(raw)) {
      if (
        !ids.has(id) ||
        !r ||
        !Number.isInteger(r.stars) ||
        r.stars < 0 ||
        r.stars > 5 ||
        typeof r.note !== "string" ||
        r.note.length > 700
      )
        throw Error("Invalid track rating")
      saved[id] = { stars: r.stars, note: r.note }
    }
    return saved
  }
  function restore() {
    try {
      return { data: clean(JSON.parse(localStorage.getItem(storageKey) || "{}")), writable: true }
    } catch {
      return { data: {} as Ratings, writable: false }
    }
  }
  return { clean, restore }
}
