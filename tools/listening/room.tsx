import { useState, useEffect, useRef } from "react"
import { createRoot } from "react-dom/client"
import {
  Download,
  Star,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat1,
  Volume2,
  VolumeX,
  Info,
  Check,
  ArrowRightLeft,
  ChevronDown,
  Upload,
  Keyboard,
  Search,
  ListMusic,
  Music2,
  ArrowLeft,
  ChevronRight,
} from "lucide-react"
import { Brand } from "../../src/ui/brand"
import { Artwork } from "../../src/ui/artwork"
import { levels, type Track } from "../../src/shared/catalog"
import { connectPulse, focusPulse } from "./pulse"
import { localAudio } from "./local-audio"
type Recording = {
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
declare const PLAYLIST: Recording[]
const tracks = PLAYLIST
const recordings = Boolean(tracks[0]?.artist)
const comparison = Boolean(tracks[0]?.stereo)
const variant = tracks[0]?.variant
const widthTest = variant === "width"
const voices = variant === "voices"
const arrangements = variant === "arrangement"
const tourName = arrangements ? "Play excerpts" : "Style tour"
const livePulse = arrangements || voices || variant === "motion"
const initialSource = localAudio(tracks[0].file)
const reference = voices ? "Centered" : "Stereo"
const labels = {
  arrangement: ["", "Deep work sessions"],
  voices: ["Stereo synth", "Stereo voices"],
  motion: ["Motion", "Stereo motion"],
  width: ["Wider", "Stereo sessions"],
  headphones: ["Headphones", "Headphone sessions"],
}
const [alternate, sessionTitle] = labels[variant ?? "headphones"]
const noun = recordings ? "track" : "preview"
const storageKey =
  comparison || arrangements
    ? `focusify.${variant ?? "headphones"}.1`
    : recordings
      ? "focusify.recordings.1"
      : "focusify.listening.1"
const styles = [...new Set(tracks.map((t) => t.style))]
const moods = [...new Set(tracks.flatMap((t) => t.moods ?? []))].sort()
function matchesActivity(t: Recording, mode: string) {
  return !mode || t.activities?.includes(mode)
}
type Reaction = { stars: number; note: string }
type Ratings = Record<string, Reaction>
const empty: Reaction = { stars: 0, note: "" }
const filters =
  recordings && !comparison && !arrangements
    ? ["All", "Unrated", "Rated", "Top rated", "30+ min"]
    : ["All", "Unrated", "Rated", "Top rated"]
// Sample a developed section, leaving shorter field recordings intact.
const clipStart = (t: Recording) =>
  Math.max(0, Math.min(t.excerptSeconds ?? t.seconds * 0.42, t.seconds - 30))
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`
function clean(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Invalid ratings")
  const saved: Ratings = {}
  for (const [id, r] of Object.entries(raw)) {
    if (
      !tracks.some((t) => id === t.id) ||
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
const initial = restore()
const demo: Track[] = tracks.map((t, index) => ({
  mode: "Focus",
  genre: "Minimal electronic",
  activity: t.style,
  seed: 110 + index * 1021,
}))
const colors = [
  0, 8, 29, 21, -22, -34, 48, 56, -29, -39, 28, 44, 152, 144, 144, 163, 173, 182, 182, 167, 63, 76, 23,
  55, -54, -72, -72, -48, 31, 47,
]
function Cover({ i, big = false }: { i: number; big?: boolean }) {
  return (
    <div
      className={big ? "cover big" : "cover"}
      style={{ filter: `hue-rotate(${colors[i % colors.length]}deg)` }}
    >
      <Artwork size={big ? "hero" : "thumb"} track={demo[i]} />
    </div>
  )
}
function Room() {
  const [ratings, setRatings] = useState<Ratings>(initial.data)
  const [persist, setPersist] = useState(initial.writable)
  const [alternateMix, setAlternateMix] = useState(true)
  const [amount, setAmount] = useState(voices || arrangements ? 0 : 3)
  const pulse = focusPulse(amount)
  const graph = useRef<{ ctx: AudioContext; level: (n: number) => void } | null>(null)
  function changeLevel(level: number) {
    graph.current?.level(level)
    setAmount(level)
  }
  const [selected, select] = useState(0)
  const [tour, setTour] = useState<number[]>([])
  const touring = tour.length > 0
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [repeat, setRepeat] = useState(false)
  const [volume, setVolume] = useState(0.65)
  const [style, setStyle] = useState("")
  const [mood, setMood] = useState("")
  const [activity, setActivity] = useState("")
  const [tab, setTab] = useState(0)
  const [search, find] = useState("")
  const [hover, preview] = useState(0)
  const [modal, setModal] = useState<"sources" | "feedback" | "help" | null>(null)
  const [issue, warn] = useState("")
  const [library, setLibrary] = useState(false)
  const player = useRef<HTMLAudioElement>(null)
  const queue = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<{ time: number; id: number } | null>(null)
  const last = useRef(0.65)
  const track = tracks[selected]
  const rating = ratings[track.id] ?? empty
  const total = Object.values(ratings).filter((x) => x.stars > 0).length
  const matchesSearch = (t: Recording) =>
    `${t.style} ${t.title} ${t.artist ?? ""} ${t.moods?.join(" ") ?? ""}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  const inScope = (t: Recording) =>
    (!style || t.style === style || t.kind === style) &&
    (!mood || t.moods?.includes(mood)) &&
    matchesActivity(t, activity) &&
    matchesSearch(t) &&
    (tab !== 4 || t.seconds >= 1800)
  const filtered = tracks
    .map((_, i) => i)
    .filter((i) => {
      const t = tracks[i],
        v = ratings[t.id]?.stars || 0
      return inScope(t) && [true, !v, v > 0, v >= 4, true][tab]
    })
  // Freeze the route so a rating in the Unrated view cannot skip a style.
  const choices = touring ? tour : filtered
  const remaining = tracks.flatMap((t, i) => {
    if (touring && !tour.includes(i)) return []
    if (i === selected || ratings[t.id]?.stars || (recordings && !inScope(t))) return []
    return [i]
  })
  const store = (value: Ratings) => {
    setRatings(value)
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
      setPersist(true)
    } catch {
      setPersist(false)
    }
  }
  const rate = (patch: Partial<Reaction>) => store({ ...ratings, [track.id]: { ...rating, ...patch } })
  useEffect(() => {
    const receive = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        try {
          setRatings(clean(JSON.parse(e.newValue)))
        } catch {}
      }
    }
    window.addEventListener("storage", receive)
    return () => window.removeEventListener("storage", receive)
  }, [])
  useEffect(() => {
    if (modal) dialog.current?.showModal()
    else dialog.current?.close()
  }, [modal])
  useEffect(() => {
    if (player.current) player.current.volume = volume
  }, [volume])
  const play = () => {
    warn("")
    const a = player.current
    if (!a) return
    if (livePulse) {
      try {
        if (!graph.current) {
          const ctx = new AudioContext({ sampleRate: 44100, latencyHint: "playback" })
          const input = ctx.createGain()
          // Keep the same 1 dB of peak headroom for every level and both mixes.
          input.gain.value = 10 ** (-1 / 20)
          const level = connectPulse(input, amount)
          ctx.createMediaElementSource(a).connect(input)
          graph.current = { ctx, level }
        }
        const { ctx } = graph.current
        ctx.resume().catch(() => {
          a.pause()
          warn("Audio is suspended. Press Play to retry.")
        })
      } catch {
        warn("Live modulation needs Web Audio. Open this file in a recent version of Chrome.")
        return
      }
    }
    a.play().catch((e) => {
      if (e.name !== "AbortError")
        warn("Playback failed. Check that the media folder is beside the player.")
    })
  }
  function compare(enabled: boolean) {
    const a = player.current
    if (!a || !track.stereo || alternateMix === enabled) return
    const resume = !a.paused
    pending.current = { time: pending.current?.time ?? a.currentTime, id: selected }
    a.pause()
    a.src = localAudio(enabled ? track.file : track.stereo.file)
    setAlternateMix(enabled)
    if (resume) play()
  }
  const toggle = () => (player.current?.paused ? play() : player.current?.pause())
  const go = (i: number, keep = false, auto = true, sample = touring) => {
    const a = player.current
    if (!a) return
    setLibrary(false)
    const time = sample
      ? clipStart(tracks[i])
      : keep
        ? Math.min(a.currentTime, tracks[i].seconds - 0.3)
        : 0
    if (i === selected) {
      if (sample && !touring) {
        a.currentTime = time
        if (pending.current) pending.current = { time, id: i }
        play()
        return
      }
      if (auto && keep && a.paused) play()
      else if (auto && !keep) toggle()
      return
    }
    pending.current = { time, id: i }
    a.pause()
    a.src = localAudio((!alternateMix && tracks[i].stereo?.file) || tracks[i].file)
    select(i)
    setPosition(time)
    preview(0)
    warn("")
    if (auto) play()
  }
  function toggleTour() {
    if (touring) {
      setTour([])
      return
    }
    const seen = new Set<string>()
    const route = filtered.filter((i) => {
      if (arrangements) return true
      const style = tracks[i].style
      if (seen.has(style)) return false
      seen.add(style)
      return true
    })
    if (!route.length) return
    setRepeat(false)
    setTour(route)
    go(route[0], false, true, true)
  }
  function toggleRepeat() {
    setTour([])
    setRepeat(!repeat)
  }
  function advance() {
    if (choices.some((i) => i > selected)) step(1)
    else {
      player.current?.pause()
      setPlaying(false)
      setTour([])
    }
  }
  const step = (dir: number, autoplay = true) => {
    let id: number | undefined
    if (dir > 0) id = choices.find((i) => i > selected)
    else
      id = choices
        .slice()
        .reverse()
        .find((i) => i < selected)
    if (id === undefined) id = dir > 0 ? choices[0] : choices.at(-1)
    if (id === undefined) return
    if (id === selected) {
      if (player.current) player.current.currentTime = touring ? clipStart(track) : 0
      if (autoplay) play()
      return
    }
    go(id, false, autoplay)
  }
  useEffect(() => {
    if (library || matchMedia("(min-width: 801px)").matches) {
      const node = queue.current?.querySelector<HTMLElement>(`[data-index="${selected}"]`)
      node?.scrollIntoView({ block: "nearest" })
    }
  }, [selected, library])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (modal || e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.code === "Space") toggle()
      else if (/^[0-5]$/.test(e.key)) rate({ stars: Number(e.key) })
      else if (e.key === "ArrowRight") step(1)
      else if (e.key === "ArrowLeft") step(-1)
      else if (e.key === "Tab") return
      else if (comparison && ["a", "b"].includes(e.key.toLowerCase()))
        compare(e.key.toLowerCase() === "b")
      else if (!recordings && (e.key.toLowerCase() === "a" || e.key.toLowerCase() === "b"))
        go(selected - (selected % 2) + Number(e.key.toLowerCase() === "b"), true, true)
      else if (livePulse && e.key.toLowerCase() === "m") changeLevel((amount + 1) % levels.length)
      else if (e.key.toLowerCase() === "r") toggleRepeat()
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  })
  function exportFile() {
    const data = {
      collection: storageKey,
      savedAt: new Date().toISOString(),
      tracks: tracks.map((t) => ({
        id: t.id,
        title: t.title,
        style: t.style,
        bpm: t.bpm,
        artist: t.artist,
        moods: t.moods,
        activities: t.activities,
        kind: t.kind,
        ...(ratings[t.id] || empty),
      })),
    }
    const download = document.createElement("a")
    download.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    )
    const group = comparison || arrangements ? (variant ?? "headphone") : recordings ? "recording" : ""
    download.download = group ? `focusify-${group}-ratings.json` : "focusify-ratings.json"
    download.click()
    setTimeout(() => URL.revokeObjectURL(download.href), 5000)
  }
  const [incoming, askImport] = useState<Ratings | null>(null)
  const [invalid, setInvalid] = useState("")
  async function readFile(file: File) {
    try {
      if (file.size > 200000) throw Error()
      const src = JSON.parse(await file.text())
      if (src.collection !== storageKey || src.tracks.length !== tracks.length) throw Error()
      const v = clean(Object.fromEntries(src.tracks.map((t: Recording) => [t.id, t])))
      if (Object.keys(v).length !== tracks.length) throw Error()
      askImport(v)
      setInvalid("")
    } catch {
      askImport(null)
      setInvalid("Choose a ratings JSON file exported from this collection.")
    }
  }
  function close() {
    setModal(null)
    askImport(null)
    setInvalid("")
  }
  const scale = Math.min(1, position / track.seconds)
  return (
    <>
      {/* biome-ignore lint/a11y/useMediaCaption: These instrumental works have no speech or lyrics. */}
      <audio
        ref={player}
        src={initialSource}
        data-file={(!alternateMix && track.stereo?.file) || track.file}
        preload="metadata"
        loop={repeat}
        onLoadedMetadata={(e) => {
          if (pending.current?.id === selected) {
            e.currentTarget.currentTime = pending.current.time
            pending.current = null
          }
        }}
        onPlay={() => setPlaying(true)}
        onPause={(event) => {
          setPlaying(false)
          // A/B switches can enqueue a pause immediately followed by play.
          if (event.currentTarget.paused) void graph.current?.ctx.suspend()
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget
          setPosition(a.currentTime)
          if (
            touring &&
            !pending.current &&
            !a.paused &&
            !a.ended &&
            a.currentTime >= clipStart(track) + 30
          )
            advance()
        }}
        onError={() => warn("Could not load this track. Keep the media folder beside index.html.")}
        onEnded={advance}
      />
      <header>
        <div className="logo">
          <Brand />
          <span>
            {comparison || arrangements ? sessionTitle : recordings ? "Recordings" : "Listening room"}
          </span>
        </div>
        <div className="tools">
          <div className="progress">
            <div>
              <i style={{ width: `${(total / tracks.length) * 100}%` }} />
            </div>
            <span>
              {total} / {tracks.length} rated
            </span>
          </div>
          <button
            type="button"
            className="round shortcuts"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts"
            onClick={() => setModal("help")}
          >
            <Keyboard size={20} />
          </button>
          <button type="button" className="export" onClick={() => setModal("feedback")}>
            <Download size={16} />
            Ratings
            <ChevronDown size={14} />
          </button>
        </div>
      </header>
      <main className={library ? "browse" : ""}>
        <section className="player panel">
          <div className="stage">
            <Cover i={selected} big />
            <div className="stagebar">
              <span>
                {touring
                  ? `${arrangements ? "Excerpts" : "Style tour"} · ${tour.indexOf(selected) + 1} / ${tour.length} · ${Math.max(0, Math.ceil(Math.min(30 + clipStart(track), track.seconds) - position))}s`
                  : `${String(selected + 1).padStart(2, "0")} / ${tracks.length}`}
              </span>
              {comparison && !touring && (
                <div className="ab">
                  <button type="button" aria-pressed={!alternateMix} onClick={() => compare(false)}>
                    {reference}
                  </button>
                  <button type="button" aria-pressed={alternateMix} onClick={() => compare(true)}>
                    {alternate}
                  </button>
                </div>
              )}
              <button
                type="button"
                title="Track credits"
                aria-label="Track credits"
                onClick={() => setModal("sources")}
              >
                <Info size={19} />
              </button>
            </div>
          </div>
          <div className="details">
            <div className="title">
              <div>
                <div className="genre">
                  {track.style} ·{" "}
                  {arrangements ? `${track.bpm} BPM` : (track.artist ?? `${track.bpm} BPM`)}
                </div>
                <h1 className={track.title.length > 19 ? "longtitle" : ""} title={track.title}>
                  {track.title}
                </h1>
              </div>
              {touring ? (
                <button
                  type="button"
                  className="swap"
                  onClick={toggleTour}
                  title="Keep playing this track"
                >
                  End tour
                </button>
              ) : recordings ? (
                <button
                  type="button"
                  className="swap"
                  title="Jump to the middle"
                  onClick={() => {
                    if (player.current) {
                      player.current.currentTime = track.seconds / 2
                      play()
                    }
                  }}
                >
                  Midpoint
                </button>
              ) : (
                <button
                  type="button"
                  className="swap"
                  title="Switch arrangement at the same position"
                  onClick={() => go(selected ^ 1, true, true)}
                >
                  <ArrowRightLeft size={16} />
                  Try {selected % 2 ? "A" : "B"}
                </button>
              )}
            </div>
            <div className="wave">
              {track.wave.map((v, i) => (
                <i
                  // biome-ignore lint/suspicious/noArrayIndexKey: Each bar is a fixed time bin across all recordings.
                  key={i}
                  className={i / track.wave.length < scale ? "passed" : ""}
                  style={{ height: `${Math.max(v, 9)}%` }}
                />
              ))}
              <input
                type="range"
                min={0}
                max={track.seconds}
                step=".05"
                value={position}
                aria-label="Seek"
                onChange={(e) => {
                  if (touring) setTour([])
                  if (player.current) player.current.currentTime = +e.target.value
                  setPosition(+e.target.value)
                }}
              />
            </div>
            <div className="clock">
              <span>{clock(position)}</span>
              <span>{clock(track.seconds)}</span>
            </div>
            <div className="transport">
              <button
                type="button"
                className="soft"
                aria-pressed={repeat}
                aria-label={`Repeat ${noun}`}
                title={`Repeat ${noun}`}
                onClick={toggleRepeat}
              >
                <Repeat1 size={21} />
              </button>
              <button
                type="button"
                aria-label={`Previous ${noun}`}
                disabled={!choices.length}
                onClick={() => step(-1)}
              >
                <SkipBack fill="currentColor" size={24} />
              </button>
              <button
                type="button"
                className="play"
                aria-label={playing ? "Pause" : "Play"}
                onClick={toggle}
              >
                {playing ? (
                  <Pause fill="currentColor" size={26} />
                ) : (
                  <Play fill="currentColor" size={26} />
                )}
              </button>
              <button
                type="button"
                aria-label={`Next ${noun}`}
                disabled={!choices.length}
                onClick={() => step(1)}
              >
                <SkipForward fill="currentColor" size={24} />
              </button>
              <div className="volume">
                <button
                  type="button"
                  className="soft"
                  title={volume ? "Mute" : "Unmute"}
                  aria-label={volume ? "Mute" : "Unmute"}
                  onClick={() => {
                    if (volume) last.current = volume
                    setVolume(volume ? 0 : last.current)
                  }}
                >
                  {volume ? <Volume2 size={20} /> : <VolumeX size={20} />}
                </button>
                <div>
                  <input
                    type="range"
                    aria-label="Volume"
                    min={0}
                    max={1}
                    step=".01"
                    value={volume}
                    onChange={(e) => setVolume(+e.target.value)}
                  />
                </div>
              </div>
            </div>
            {livePulse && (
              <div className="pulse-row">
                <div>
                  <b>Modulation</b>
                  <small>
                    {pulse.hz} Hz · {Math.round(100 * pulse.depth)}%
                  </small>
                </div>
                <fieldset aria-label="Modulation">
                  {levels.map((label, i) => (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={amount === i}
                      title={`${Math.round(100 * focusPulse(i).depth)}% depth`}
                      onClick={() => changeLevel(i)}
                    >
                      {label}
                    </button>
                  ))}
                </fieldset>
              </div>
            )}
            {issue && <p role="alert">{issue}</p>}
            <section className="feedback">
              <div>
                <div>
                  <b>Your rating</b>
                  <small>
                    {!persist ? (
                      "Export to save"
                    ) : rating.stars || rating.note ? (
                      <>
                        <Check size={12} /> Saved locally
                      </>
                    ) : (
                      "1 to 5 stars"
                    )}
                  </small>
                </div>
                <div className="stars">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      type="button"
                      key={v}
                      onMouseEnter={() => preview(v)}
                      onMouseLeave={() => preview(0)}
                      aria-label={`Rate ${v} ${v === 1 ? "star" : "stars"}`}
                      aria-pressed={rating.stars === v}
                      onClick={() => rate({ stars: v })}
                    >
                      <Star
                        strokeWidth={1.65}
                        size={28}
                        className={v <= (hover || rating.stars) ? "lit" : ""}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                maxLength={700}
                value={rating.note}
                aria-label="Listening notes"
                onChange={(e) => rate({ note: e.target.value })}
                placeholder={
                  arrangements
                    ? "How do the chords, pace and stereo sound feel?"
                    : voices
                      ? "Does the synth sound wider while staying centered?"
                      : livePulse
                        ? "How do the movement and pulse feel?"
                        : widthTest
                          ? "Which mix has the right amount of separation?"
                          : comparison
                            ? "How do the depth, volume and pace feel?"
                            : "What would you keep or change?"
                }
              />
              <div className="under">
                <button type="button" disabled={!rating.stars} onClick={() => rate({ stars: 0 })}>
                  Clear rating
                </button>
                <button
                  type="button"
                  disabled={!remaining.length}
                  onClick={() => {
                    const next = remaining.find((i) => i > selected) ?? remaining[0]
                    if (next !== undefined) go(next)
                  }}
                >
                  {total === tracks.length ? "All rated" : "Next unrated"} <ChevronRight size={15} />
                </button>
              </div>
            </section>
          </div>
          <button type="button" className="library" onClick={() => setLibrary(true)}>
            <ListMusic size={18} />
            Browse all {noun}s
          </button>
        </section>
        <section className={recordings ? "list panel recordings" : "list panel"}>
          <div className="listhead">
            <div>
              <button
                type="button"
                aria-label="Back to player"
                className="back"
                onClick={() => setLibrary(false)}
              >
                <ArrowLeft />
              </button>
              <h2>
                {arrangements
                  ? "Sessions"
                  : comparison
                    ? "Deep work"
                    : recordings
                      ? "Library"
                      : "Previews"}
              </h2>
              <span>
                {recordings
                  ? `${choices.length} ${choices.length === 1 ? "track" : "tracks"}`
                  : `${styles.length} styles`}
              </span>
            </div>
            {recordings && !comparison && (
              <button
                type="button"
                className="swap tour"
                onClick={toggleTour}
                title={
                  touring
                    ? "Keep playing this track"
                    : arrangements
                      ? "Play 30 seconds from each visible track"
                      : "Play 30 seconds from one track in each visible style"
                }
                disabled={!choices.length}
              >
                {!touring && <Play size={12} fill="currentColor" />}
                {touring ? "End tour" : tourName}
              </button>
            )}
            <div className="search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search"
                placeholder="Search"
                value={search}
                onChange={(e) => {
                  setTour([])
                  find(e.target.value)
                  queue.current?.scrollTo(0, 0)
                }}
              />
            </div>
          </div>
          {arrangements && (
            <p className="listen-tip">
              Hear <b>30 seconds</b> from each session with <b>Play excerpts</b>, or select a track for
              the full arrangement. Press <b>M</b> to change modulation.
            </p>
          )}
          {comparison && (
            <p className="listen-tip">
              {voices ? (
                <>
                  Compare the same synth part in <b>A · Centered</b> and <b>B · Stereo synth</b>. The
                  backing stays the same. Press <b>M</b> to change modulation.
                </>
              ) : livePulse ? (
                <>
                  Press <b>A</b> for the original stereo or <b>B</b> for moving parts. Use <b>M</b> to
                  cycle through the four modulation levels as you listen.
                </>
              ) : (
                <>
                  Switch between <b>Stereo</b> and <b>{alternate}</b> at the same point in each track.
                  Both mixes are matched for loudness.
                </>
              )}
            </p>
          )}
          {recordings && !comparison && !arrangements && (
            <div className="facets">
              <select
                aria-label="Activity"
                value={activity}
                onChange={(e) => {
                  setTour([])
                  setActivity(e.target.value)
                  setStyle("")
                  queue.current?.scrollTo(0, 0)
                }}
              >
                <option value="">All activities</option>
                {["Focus", "Relax", "Sleep", "Meditate"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Style"
                value={style}
                onChange={(e) => {
                  setTour([])
                  setStyle(e.target.value)
                  queue.current?.scrollTo(0, 0)
                }}
              >
                <option value="">All styles</option>
                {["Music", "Nature"].map((kind) => (
                  <optgroup key={kind} label={kind}>
                    <option value={kind}>All {kind.toLowerCase()}</option>
                    {styles
                      .filter((x) =>
                        tracks.some(
                          (t) => t.kind === kind && t.style === x && matchesActivity(t, activity),
                        ),
                      )
                      .map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <select
                aria-label="Mood"
                value={mood}
                onChange={(e) => {
                  setTour([])
                  setMood(e.target.value)
                  queue.current?.scrollTo(0, 0)
                }}
              >
                <option value="">All moods</option>
                {moods.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          )}
          <nav>
            {filters.map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={tab === i}
                onClick={() => {
                  setTour([])
                  setTab(i)
                  queue.current?.scrollTo(0, 0)
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="queue" ref={queue}>
            {choices.map((i, n) => {
              const t = tracks[i],
                r = ratings[t.id],
                current = selected === i
              return (
                <div key={t.id}>
                  {t.style !== tracks[choices[n - 1]]?.style && <h3>{t.style}</h3>}
                  <button
                    type="button"
                    className="track"
                    data-index={i}
                    aria-label={t.title}
                    aria-current={current}
                    onClick={() => {
                      if (current && library) {
                        setLibrary(false)
                        return
                      }
                      go(i)
                    }}
                  >
                    <Cover i={i} />
                    <div className="text">
                      <strong>{t.title}</strong>
                      <small>
                        {arrangements ? `${t.bpm} BPM · ${t.moods?.[0]}` : (t.artist ?? `${t.bpm} BPM`)}{" "}
                        · {clock(t.seconds)}
                      </small>
                    </div>
                    {current && (
                      <i className={playing ? "eq active" : "eq"}>
                        <i />
                        <i />
                        <i />
                        <i />
                      </i>
                    )}
                    {r?.stars > 0 ? (
                      <span className="score">
                        <Star size={14} fill="currentColor" />
                        {r.stars}
                      </span>
                    ) : recordings ? null : (
                      <span className="letter">{i % 2 ? "B" : "A"}</span>
                    )}
                  </button>
                </div>
              )
            })}
            {!choices.length && (
              <div className="empty">
                <Music2 />
                <b>
                  {search || mood || style || activity || tab === 4
                    ? "No matches"
                    : tab === 1
                      ? `All ${noun}s rated`
                      : tab === 3
                        ? "Your 4 and 5 star picks will appear here"
                        : "Rate a track to see it here"}
                </b>
                <button
                  type="button"
                  onClick={() => {
                    setTab(0)
                    setStyle("")
                    setMood("")
                    setActivity("")
                    find("")
                  }}
                >
                  Show all
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
      <dialog
        ref={dialog}
        onCancel={close}
        onKeyDown={(e) => {
          if (e.key === "Escape") close()
        }}
        aria-label={
          modal === "sources"
            ? "Track details"
            : modal === "help"
              ? "Keyboard shortcuts"
              : "Your ratings"
        }
        onClick={(e) => {
          if (e.target === dialog.current) close()
        }}
      >
        <div>
          <button type="button" className="close round" onClick={close} aria-label="Close">
            <X size={19} />
          </button>
          {modal === "sources" ? (
            <>
              <div className="genre">
                {track.style} ·{" "}
                {arrangements ? `${track.bpm} BPM` : (track.artist ?? `${track.bpm} BPM`)}
              </div>
              <h2>{track.title}</h2>
              <p>{track.description}</p>
              <h3>Music credits</h3>
              <p>
                {arrangements
                  ? "Original Focusify arrangement with a stereo source recording, sampled instruments and separately scored synth parts. Stereo MP3 · 128 kbps."
                  : voices
                    ? "Focusify arrangement of a CC0 recording · 128 kbps MP3. The added synth has separate left and right voices with a shared pitch and envelope."
                    : livePulse
                      ? "Focusify edit of a CC0 recording · 128 kbps MP3. Motion uses independent synth parts and pans groups of sounds from the stereo mix."
                      : widthTest
                        ? "Focusify stereo edit of a CC0 recording · 128 kbps MP3."
                        : comparison
                          ? "Focusify edit of a CC0 recording · 128 kbps MP3. KEMAR measurements by Bill Gardner and Keith Martin, MIT Media Lab (1994)."
                          : recordings
                            ? "Full recording · 128 kbps MP3 · CC0 1.0. Volume adjusted for playback."
                            : "Original arrangement for Focusify."}
                {!recordings &&
                  (track.credits.length
                    ? " Includes material shared under CC0."
                    : " All sounds synthesized for this piece.")}
              </p>
              {track.credits.map((a) => (
                <a key={a.link} target="_blank" rel="noreferrer" href={a.link}>
                  {a.who} ↗
                </a>
              ))}
            </>
          ) : modal === "help" ? (
            <>
              <h2>Keyboard shortcuts</h2>
              {[
                ["Space", "Play or pause"],
                ["← →", `Previous or next ${noun}`],
                ...(comparison
                  ? [["A / B", `${reference} / ${alternate}`]]
                  : recordings
                    ? []
                    : [["A / B", "Compare at the same time"]]),
                ...(livePulse ? [["M", "Cycle modulation"]] : []),
                ["1 – 5", "Rate this track"],
                ["0", "Clear rating"],
                ["R", `Repeat ${noun}`],
              ].map(([key, label]) => (
                <div className="hint" key={key}>
                  <b>{label}</b>
                  <kbd>{key}</kbd>
                </div>
              ))}
            </>
          ) : (
            <>
              <h2>Your ratings</h2>
              <p>
                {total} of {tracks.length} rated.{" "}
                {persist
                  ? "Ratings and notes are saved in this browser on this Mac."
                  : "Browser storage is unavailable. Export your ratings before closing."}{" "}
                Export a copy to keep your feedback or share it later.
              </p>
              <button type="button" className="export" onClick={exportFile}>
                <Download size={17} />
                Export ratings
              </button>
              <label className="import">
                <Upload size={17} />
                Import ratings
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void readFile(f)
                    e.target.value = ""
                  }}
                />
              </label>
              {invalid && <p role="alert">{invalid}</p>}
              {incoming && (
                <>
                  <p>Replace your current feedback with this file’s ratings and notes?</p>
                  <button
                    type="button"
                    className="export"
                    onClick={() => {
                      store(incoming)
                      close()
                    }}
                  >
                    Replace feedback
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  )
}
const root = document.getElementById("root")
if (root) createRoot(root).render(<Room />)
