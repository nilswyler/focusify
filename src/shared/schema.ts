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

export const mediaCommand = z.enum(["play", "pause", "previous", "next"])
export const audioReport = z.union([
  z.enum(["tick", "loop", "error", "ready"]),
  z.strictObject({ kind: z.enum(["tick", "ended", "failed"]), serial: z.int().nonnegative() }),
])
export type AudioReport = z.infer<typeof audioReport>
