import { focusPreset, modulation } from "./modulation"
import { z } from "zod"
import { activities, atlas, genres, libraryGenres, modes, recordings, type Track } from "./catalog"
const mode = z.enum(modes)
const track = z
  .object({
    mode,
    genre: z.enum([...genres, ...libraryGenres]),
    activity: z.string().max(48),
    recording: z.int().min(1).max(atlas.length).optional(),
    seed: z.int().min(1).max(2147483647),
  })
  .refine((t) => activities[t.mode].includes(t.activity))
  .refine((t) =>
    t.recording
      ? Boolean(recordings[t.recording - 1]) && same(t, recordings[t.recording - 1])
      : genres.some((g) => g === t.genre),
  )
const pulse = z.object({
  hz: z.number().min(0.25).max(24),
  amount: z.int().min(0).max(3),
  depth: z.number().min(0.01).max(0.6),
})
const sec = z.int().min(0).max(30000)
const gain = z.number().min(0).max(1)
const chord = z
  .string()
  .regex(
    /^(?:(?:CommandOrControl|Alt|Shift|Control|Command)\+){1,4}(?:[A-Z0-9]|Space|Left|Right|Up|Down|F(?:[1-9]|1[0-9]))$|^$/,
  )
export const crossfades = [0, 0.5, 1, 2, 2.8, 4, 6, 8] as const
const crossfade = z.literal(crossfades)
const preferences = z
  .object({
    volume: gain,
    crossfadeSeconds: crossfade,
    wideStereo: z.boolean(),
    repeat: z.boolean().optional(),
    intervals: z.boolean().optional(),
    minutes: z.int().min(0).max(720),
    login: z.boolean(),
    dock: z.boolean(),
    timer: z.boolean(),
    streak: z.boolean(),
    duck: z
      .object({
        enabled: z.boolean(),
        detectSilence: z.boolean().default(false),
        volume: gain,
        out: sec,
        in: sec,
        delay: sec,
        min: sec,
        pause: z.boolean(),
        exclude: z.string().max(1200),
      })
      .strict(),
    keys: z.object({ toggle: chord, next: chord, previous: chord, show: chord }).strict(),
    sound: z.object({ Focus: pulse, Relax: pulse, Sleep: pulse, Meditate: pulse }),
  })
  .strict()
export type Prefs = z.infer<typeof preferences>
// Earlier sessions tagged the first ten recordings as Ambient electronic.
const savedTrack = z.preprocess((value) => {
  if (
    typeof value === "object" &&
    value &&
    "recording" in value &&
    typeof value.recording === "number" &&
    value.recording <= 10 &&
    "genre" in value &&
    value.genre === "Ambient electronic" &&
    "seed" in value &&
    recordings[value.recording - 1]?.seed === value.seed
  )
    return recordings[value.recording - 1]
  return value
}, track)
const history = z.array(savedTrack).max(100)
const queue = z
  .array(z.int().min(1).max(atlas.length))
  .nonempty()
  .max(atlas.length)
  .refine((q) => new Set(q).size === q.length)
export const disk = z.object({
  tuning: z.literal(2).optional(),
  prefs: preferences
    .extend({
      crossfadeSeconds: crossfade.default(0),
      wideStereo: z.boolean().optional(),
      // Read 0.1.4 sessions without carrying the retired processor into live preferences.
      headphones: z.boolean().optional(),
    })
    .transform(({ headphones, ...prefs }) => ({
      ...prefs,
      wideStereo: prefs.wideStereo ?? headphones ?? true,
    })),
  track: savedTrack,
  queue: queue.optional(),
  downloadPaused: z.boolean().optional(),
  recents: history,
  favorites: history,
  elapsed: z.int().nonnegative(),
  position: z.int().nonnegative(),
  days: z.array(z.string().max(10)).max(370),
})
export type Saved = z.infer<typeof disk>
export type Runtime = {
  atlas: boolean
  download?: { status: "loading" | "paused" | "error" | "ready"; percent: number; message?: string }
  serial: number
  playing: boolean
  ducked: boolean
  detector: "off" | "active" | "ready" | "waiting" | "levels" | "fallback" | "unavailable"
  warning: string
  completed: boolean
}
export type State = Saved & Runtime
export const initial = (): Saved => ({
  tuning: 2,
  track: { mode: "Focus", activity: "Deep Work", genre: "Ambient electronic", seed: 704 },
  elapsed: 0,
  position: 0,
  days: [],
  recents: [],
  favorites: [],
  prefs: {
    volume: 0.52,
    wideStereo: true,
    crossfadeSeconds: 0,
    repeat: false,
    minutes: 0,
    intervals: false,
    login: false,
    dock: true,
    timer: false,
    streak: true,
    duck: {
      enabled: true,
      detectSilence: false,
      volume: 0.1,
      out: 300,
      in: 800,
      delay: 2000,
      min: 500,
      pause: false,
      exclude: "",
    },
    keys: {
      toggle: "CommandOrControl+Alt+Space",
      next: "CommandOrControl+Alt+Right",
      previous: "CommandOrControl+Alt+Left",
      show: "",
    },
    sound: {
      Focus: { ...focusPreset },
      Relax: { hz: 3, amount: 1, depth: 0.18 },
      Sleep: { hz: 0.5, amount: 0, depth: 0.24 },
      Meditate: { hz: 1.5, amount: 1, depth: 0.15 },
    },
  },
})
export function restore(json: string): State {
  let saved = initial()
  try {
    saved = disk.parse(JSON.parse(json))
    if (!saved.tuning) {
      // Upgrade factory presets once. Keep custom rate/depth pairs and every level selection.
      const defaults = initial().prefs.sound
      for (const [mode, hz, depth] of [
        ["Focus", 9, 0.2],
        ["Relax", 3, 0.14],
        ["Sleep", 0.75, 0.09],
        ["Meditate", 1.5, 0.12],
      ] as const) {
        const current = saved.prefs.sound[mode]
        if (current.hz === hz && current.depth === depth)
          saved.prefs.sound[mode] = { ...defaults[mode], amount: current.amount }
      }
      saved.tuning = 2
    }
  } catch {
    /* first launch or malformed file */
  }
  return {
    ...saved,
    atlas: false,
    serial: 0,
    playing: false,
    ducked: false,
    detector: "off",
    warning: "",
    completed: Boolean(saved.prefs.minutes && saved.elapsed >= saved.prefs.minutes * 60),
  }
}
export const command = z.union([
  z.enum([
    "toggle",
    "play",
    "pause",
    "previous",
    "next",
    "show",
    "settings",
    "quit",
    "favorite",
    "reset",
    "popup",
    "dismiss",
    "download",
    "pauseDownload",
    "openAlbum",
  ]),
  z
    .object({ track, queue: queue.optional() })
    .strict()
    .refine(({ track, queue }) => !queue || (!!track.recording && queue.includes(track.recording))),
  z.object({ seek: z.int().min(0).max(1800) }).strict(),
  z.object({ prefs: preferences.partial() }),
])
export type Command = z.infer<typeof command>
export const same = (a: Track, b: Track) =>
  a.recording === b.recording &&
  a.seed === b.seed &&
  a.mode === b.mode &&
  a.genre === b.genre &&
  a.activity === b.activity
function remember(list: Track[], t: Track) {
  return [t, ...list.filter((x) => !same(x, t))].slice(0, 100)
}
const all = recordings.map((t) => t.recording)
export function activateLibrary(s: State) {
  s.atlas = true
  if (!s.track.recording) {
    s.track = recordings[0]
    s.position = 0
    s.elapsed = 0
    s.completed = false
  }
  if (!s.queue?.includes(s.track.recording ?? 1)) s.queue = all
  s.favorites = s.favorites.filter((t) => t.recording)
  s.recents = s.recents.filter((t) => t.recording)
}
export function apply(s: State, c: Command) {
  if (typeof c === "object" && "seek" in c) {
    if (s.track.recording && s.atlas) {
      s.position = Math.min(c.seek, atlas[s.track.recording - 1][1] - 1)
      s.serial++
    }
    return
  }
  if (typeof c === "object" && "prefs" in c) {
    if (c.prefs.minutes !== undefined && c.prefs.minutes !== s.prefs.minutes) {
      s.elapsed = 0
      s.completed = false
    }
    s.prefs = { ...s.prefs, ...c.prefs }
  } else if (typeof c === "object" || c === "previous" || c === "next") {
    const fresh = typeof c === "object"
    if (fresh && Boolean(c.track.recording) !== s.atlas) return
    s.serial++
    if (fresh) {
      s.track = c.track
      if (s.atlas) s.queue = c.queue ?? all
    } else if (s.atlas) {
      const ids = s.queue ?? all
      const current = ids.indexOf(s.track.recording ?? 1)
      const next = (current + (c === "next" ? 1 : -1) + ids.length) % ids.length
      s.track = recordings[ids[next] - 1]
    } else {
      s.track = {
        ...s.track,
        seed: ((s.track.seed - 1 + (c === "next" ? 1 : 2147483646)) % 2147483647) + 1,
      }
    }
    s.position = 0
    if (fresh) {
      s.elapsed = 0
      s.playing = true
    }
  } else if (c === "favorite") {
    s.favorites = s.favorites.some((t) => same(t, s.track))
      ? s.favorites.filter((t) => !same(t, s.track))
      : remember(s.favorites, s.track)
  } else if (c === "toggle" || c === "play" || c === "pause") {
    s.playing = c === "toggle" ? !s.playing : c === "play"
  } else if (c === "reset") {
    s.elapsed = 0
    s.completed = false
  }
  if (s.playing) {
    if (s.completed) {
      s.elapsed = 0
      s.completed = false
    }
    s.recents = remember(s.recents, s.track)
  }
}
export function day(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join("-")
}
export function streak(days: string[]) {
  const date = new Date()
  if (!days.includes(day(date))) date.setDate(date.getDate() - 1)
  let n = 0
  while (days.includes(day(date))) {
    n++
    date.setDate(date.getDate() - 1)
  }
  return n
}
export function tick(s: State) {
  if (!s.playing || (s.ducked && s.prefs.duck.pause)) return
  s.position++
  s.elapsed++
  if (!s.days.includes(day())) s.days = [day(), ...s.days.slice(0, 369)]
  if (s.prefs.minutes && s.elapsed >= s.prefs.minutes * 60) {
    s.playing = false
    s.completed = true
  }
}
export function phase(s: State) {
  if (!s.prefs.intervals || s.completed) return ""
  const round = Math.floor(s.elapsed / 1800) + 1
  return `${s.elapsed % 1800 < 1500 ? "Work" : "Break"} · ${round} of 4`
}
export function clock(s: State) {
  const seconds =
    s.prefs.intervals && !s.completed
      ? (s.elapsed % 1800 < 1500 ? 1500 : 1800) - (s.elapsed % 1800)
      : s.prefs.minutes
        ? Math.max(0, s.prefs.minutes * 60 - s.elapsed)
        : s.elapsed
  return [Math.floor(seconds / 60), String(seconds % 60).padStart(2, "0")].join(":")
}
export { modulation }
export function sound(s: State) {
  return modulation(s.prefs.sound[s.track.mode])
}
