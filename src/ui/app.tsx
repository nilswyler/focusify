import { useState, useEffect, type CSSProperties } from "react"
import { createRoot } from "react-dom/client"
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Heart,
  Infinity as Endless,
  Layers,
  Library,
  Maximize2,
  Minimize2,
  Moon,
  MoonStar,
  Sunset,
  Wind,
  Feather,
  Coffee,
  Focus,
  Cloud,
  Waves,
  Leaf,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Settings2,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react"
import "@fontsource-variable/nunito"
import "./style.css"
import {
  activities,
  atlas,
  matching,
  libraryGenres,
  type Filter,
  genres,
  levels,
  modes,
  title,
  type Mode,
  type Track,
} from "../shared/catalog"
import { phase, clock, same, streak, type State } from "../shared/state"
import { change, Choice, dispatch, Icon, Sheet } from "./controls"
import { Artwork } from "./artwork"
import { Brand, Headphones } from "./brand"
import { Collection, Discover } from "./library"
import { Settings } from "./settings"
const compact = location.hash === "#popup"
const pages = ["Start", "Library", "Explore", "Settings"] as const
type Page = (typeof pages)[number]
const symbols = [Play, Library, Compass, Settings2]
function Transport({ s, mini = false }: { s: State; mini?: boolean }) {
  const playing = s.playing
  const favorite = s.favorites.some((x) => same(s.track, x))
  return (
    <div className="transport">
      {!mini && (
        <button
          className="icon repeat"
          type="button"
          aria-label="Repeat track"
          aria-pressed={Boolean(s.prefs.repeat)}
          title={s.prefs.repeat ? "Repeat on · Turn off" : "Repeat this composition"}
          onClick={() => change({ repeat: !s.prefs.repeat })}
        >
          {s.prefs.repeat ? <Repeat1 /> : <Repeat />}
        </button>
      )}
      {!mini && (
        <Icon label="Previous" click={() => dispatch("previous")}>
          <SkipBack fill="currentColor" />
        </Icon>
      )}
      <button
        type="button"
        className="go"
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => dispatch("toggle")}
      >
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      {!mini && (
        <Icon label="Next" click={() => dispatch("next")}>
          <SkipForward fill="currentColor" />
        </Icon>
      )}
      {!mini && (
        <Icon
          label={favorite ? "Remove favorite" : "Add favorite"}
          active={favorite}
          click={() => dispatch("favorite")}
        >
          <Heart fill={favorite ? "currentColor" : "none"} />
        </Icon>
      )}
    </div>
  )
}
function Duration({ s, close }: { s: State; close: () => void }) {
  const [custom, set] = useState("")
  function save(minutes: number) {
    change({ minutes, intervals: false })
    dispatch("reset")
    close()
  }
  return (
    <>
      <div className="times">
        {[0, 10, 15, 20, 25, 30, 45, 60, 90].map((m) => (
          <button
            type="button"
            className={s.prefs.minutes === m ? "active" : ""}
            key={m}
            onClick={() => save(m)}
          >
            {m ? `${m} min` : "∞ Infinite"}
          </button>
        ))}
      </div>
      <Choice
        on={Boolean(s.prefs.intervals)}
        click={() => {
          change({ minutes: 115, intervals: true })
          dispatch("reset")
          close()
        }}
      >
        Pomodoro · 4 × 25 min with 5 min breaks
      </Choice>
      <form
        className="row custom"
        onSubmit={(e) => {
          e.preventDefault()
          save(+custom)
        }}
      >
        <input
          type="number"
          min={1}
          max={720}
          required
          placeholder="Custom minutes"
          value={custom}
          onChange={(e) => set(e.target.value)}
        />
        <button type="submit">Set timer</button>
      </form>
    </>
  )
}
const icons = {
  Focus: [Focus, Zap, Sparkles, BookOpen, Layers],
  Relax: [Waves, Coffee, BookOpen, Cloud],
  Sleep: [MoonStar, Sunset, Moon],
  Meditate: [Leaf, Wind, Feather],
}
const timecode = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
function RecordingProgress({
  position,
  length,
  label,
}: {
  position: number
  length: number
  label: string
}) {
  const [drag, preview] = useState<number>()
  const value = drag ?? Math.min(position, length - 1)
  function commit(n: number) {
    preview(undefined)
    dispatch({ seek: n })
  }
  return (
    <div className="modulation recorded">
      <div className="row">
        <span>{timecode(value)}</span>
        <span>{label}</span>
        <span>{timecode(length)}</span>
      </div>
      <input
        type="range"
        aria-label="Track position"
        min={0}
        max={length - 1}
        value={value}
        style={{ "--level": `${(100 * value) / length}%` } as CSSProperties}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          preview(value)
        }}
        onChange={(e) => {
          if (drag === undefined) commit(+e.target.value)
          else preview(+e.target.value)
        }}
        onPointerUp={(e) => commit(+e.currentTarget.value)}
        onPointerCancel={() => preview(undefined)}
      />
    </div>
  )
}
function AlbumDownload({ transfer }: { transfer: NonNullable<State["download"]> }) {
  const { status, percent, message } = transfer
  const loading = status === "loading"
  const ready = status === "ready"
  return (
    <div className="album-download">
      <div>
        <strong>
          {ready ? "Atlas is ready" : (message ?? (loading ? "Downloading Atlas" : "Atlas paused"))}
        </strong>
        <small>
          {loading
            ? `GitHub · 2.04 GB · ${percent}%`
            : ready
              ? "100 tracks available offline"
              : "Generated music is available offline"}
        </small>
        {loading && <progress value={percent} max={100} aria-label="Atlas download" />}
      </div>
      <button
        type="button"
        onClick={() => dispatch(loading ? "pauseDownload" : ready ? "openAlbum" : "download")}
      >
        {loading ? "Pause" : ready ? "Open library" : status === "paused" ? "Resume" : "Retry"}
      </button>
    </div>
  )
}
function App({ s }: { s: State }) {
  const [page, setPage] = useState<Page>(s.atlas ? "Library" : "Start")
  const [filter, setFilter] = useState<Filter>({})
  const [saved, showSaved] = useState(false)
  const [expanded, expand] = useState(compact)
  const [mode, select] = useState<Mode>(s.track.mode)
  const [query, search] = useState("")
  const [sheet, show] = useState("")
  const [savedVolume, remember] = useState(0.52)
  const t = s.track,
    p = s.prefs,
    sound = p.sound[t.mode],
    time = p.minutes
  function go(where: Page) {
    search("")
    setPage(where)
    expand(false)
    show("")
  }
  function play(track: Track, items?: Track[]) {
    select(track.mode)
    dispatch({ track, queue: items?.flatMap((x) => (x.recording ? [x.recording] : [])) })
    show("")
    if (compact) expand(true)
  }
  function playSelection(f: Filter) {
    const choices = matching(f)
    if (!choices.length) return
    const current = choices.findIndex((x) => same(x, t))
    play(choices[(current + 1) % choices.length], choices)
  }
  function start(m: Mode, i: number) {
    const presets = {
      Focus: [0, 3, 5, 4, 6],
      Sleep: [1, 7, 4],
      Relax: [7, 0, 4, 2],
      Meditate: [1, 7, 0],
    }
    const activity = activities[m][i]
    if (s.atlas) return playSelection({ activity })
    play({ mode: m, activity, genre: genres[presets[m][i]], seed: Math.floor(Math.random() * 2e9) + 1 })
  }
  function list(items: Track[]) {
    return items
      .filter((x) => s.atlas === Boolean(x.recording))
      .map((x) => (
        <button
          type="button"
          key={JSON.stringify(x)}
          className="track"
          aria-current={same(x, t) ? "true" : undefined}
          onClick={() => play(x, s.atlas ? items : undefined)}
        >
          <Artwork size="thumb" track={x} />
          <span>
            {title(x)}
            <small>
              {x.recording
                ? [x.genre, ...atlas[x.recording - 1].slice(4, 6)].join(" · ")
                : `${x.activity} · ${x.genre}`}
            </small>
          </span>
          {x.recording && <small className="duration">{timecode(atlas[x.recording - 1][1])}</small>}
          {same(x, t) && s.playing ? <AudioLines size={18} /> : <Play size={16} />}
        </button>
      ))
  }
  useEffect(() => {
    window.focusify.wake(() => {
      setPage("Settings")
      expand(false)
      show("")
    })
  }, [])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key === "Escape") show("")
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        dispatch("toggle")
      }
    }
    window.addEventListener("keydown", keys)
    return () => window.removeEventListener("keydown", keys)
  }, [])
  useEffect(() => {
    select(t.mode)
  }, [t.mode])
  const timer = (
    <button
      type="button"
      className="timer"
      onClick={() => show("Session duration")}
      title="Session duration"
    >
      {time ? <Timer /> : <Endless />}
      {clock(s)}
      <ChevronDown />
    </button>
  )
  const player = (
    <section className="player" data-playing={s.playing}>
      <div className="row top">
        {compact ? (
          <Icon label="Browse" click={() => expand(false)}>
            <ChevronDown />
          </Icon>
        ) : (
          <span className="eyebrow">
            <Headphones size={18} />{" "}
            {s.playing
              ? "Now playing"
              : s.completed
                ? "Session complete"
                : s.elapsed
                  ? "Paused"
                  : "Ready to play"}
          </span>
        )}
        {compact && <Brand />}
        <div className="row">
          {compact ? (
            <Icon label="Full window" click={() => dispatch("show")}>
              <Maximize2 size={17} />
            </Icon>
          ) : (
            <Icon label="Mini player" click={() => dispatch("popup")}>
              <Minimize2 size={18} />
            </Icon>
          )}
        </div>
      </div>
      <div className="spacer">
        <Artwork size="hero" track={t} />
      </div>
      <div className="info">
        <div className="row">
          <div>
            <button
              type="button"
              className="activity"
              onClick={() => {
                select(t.mode)
                show("Activity")
              }}
            >
              {t.mode} · {t.activity}
              <ChevronDown size={15} />
            </button>
            <h1 className={t.recording ? "record-title" : undefined}>{title(t)}</h1>
          </div>
        </div>
        <div className="row details">
          <button type="button" onClick={() => show("Musical style")}>
            <Music2 />
            {t.genre}
            <ChevronDown />
          </button>
          {timer}
        </div>
        {time > 0 && (
          <div className="progress">
            <i style={{ width: `${(100 * s.elapsed) / (time * 60)}%` }} />
          </div>
        )}
        <div className="status">
          {s.completed
            ? "Session complete"
            : s.ducked && s.playing
              ? p.duck.pause
                ? "Paused for other audio"
                : "Lowered for other audio"
              : phase(s)}
        </div>
        <Transport s={s} />
        <div className="row volume">
          <Icon
            label={p.volume ? "Mute" : "Unmute"}
            click={() => {
              if (p.volume) remember(p.volume)
              change({ volume: p.volume ? 0 : savedVolume })
            }}
          >
            {p.volume ? <Volume2 /> : <VolumeX />}
          </Icon>
          <input
            aria-label="Volume"
            type="range"
            value={Math.round(p.volume * 100)}
            style={{ "--level": `${100 * p.volume}%` } as CSSProperties}
            onChange={(e) => change({ volume: +e.target.value / 100 })}
          />
          <small>{Math.round(p.volume * 100)}%</small>
        </div>
        {t.recording ? (
          <RecordingProgress
            key={t.recording}
            position={s.position}
            label={atlas[t.recording - 1].slice(4, 6).join(" · ")}
            length={atlas[t.recording - 1][1]}
          />
        ) : (
          <div className="row modulation">
            <span>
              <Activity size={17} /> Modulation
            </span>
            <div className="segments">
              {levels.map((label, i) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={i === sound.amount}
                  onClick={() => change({ sound: { ...p.sound, [t.mode]: { ...sound, amount: i } } })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
  const nav = (
    <nav>
      {pages.map((label, i) => {
        const Glyph = symbols[i]
        return (
          <button
            type="button"
            aria-current={!expanded && page === label ? "page" : undefined}
            key={label}
            onClick={() => go(label)}
          >
            <Glyph size={20} />
            {label}
          </button>
        )
      })}
    </nav>
  )
  return (
    <div className={compact ? "shell compact" : "shell wide"}>
      <main>
        {(!expanded || !compact) && (
          <section className="browse" data-page={page}>
            {!compact && (
              <header>
                <Brand />
                <div className="counter">
                  {p.streak && (
                    <>
                      <Flame size={16} />
                      {streak(s.days)} {streak(s.days) === 1 ? "day" : "days"}
                    </>
                  )}
                </div>
              </header>
            )}
            <div className="row heading">
              <h2>{page === "Start" ? "Start a session" : page}</h2>
              {compact && (
                <Icon label="Open window" click={() => dispatch("show")}>
                  <ArrowUpRight />
                </Icon>
              )}
            </div>
            {s.download && <AlbumDownload transfer={s.download} />}
            <div className="scroll" key={page}>
              {page === "Start" && (
                <>
                  <div className="tabs">
                    {modes.map((m) => (
                      <button type="button" key={m} aria-pressed={mode === m} onClick={() => select(m)}>
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="activities" key={mode}>
                    {activities[mode].map((name, i) => {
                      const Glyph = icons[mode][i]
                      const current = mode === t.mode && name === t.activity
                      return (
                        <button
                          type="button"
                          className="option"
                          key={name}
                          aria-pressed={current}
                          onClick={() => start(mode, i)}
                        >
                          <Glyph className="symbol" />
                          <strong>{name}</strong>
                          {current ? (
                            <AudioLines className="on-air" size={22} />
                          ) : (
                            <Play className="hint" size={18} fill="currentColor" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
              {page === "Library" && (
                <>
                  {s.atlas && (
                    <div className="tabs atlas-tabs">
                      <button type="button" aria-pressed={!saved} onClick={() => showSaved(false)}>
                        Tracks
                      </button>
                      <button type="button" aria-pressed={saved} onClick={() => showSaved(true)}>
                        Saved &amp; recent
                      </button>
                    </div>
                  )}
                  {s.atlas && !saved ? (
                    <Collection filter={filter} setFilter={setFilter} play={play} list={list} />
                  ) : (
                    <>
                      <h3>Favorites</h3>
                      {list(s.favorites)}
                      {!s.favorites.length && (
                        <p>Click the heart in the player to save a composition here.</p>
                      )}
                      <h3>Recently played</h3>
                      {list(s.recents)}
                      {!s.recents.length && <p>Your sessions will appear here.</p>}
                    </>
                  )}
                </>
              )}
              {page === "Explore" && s.atlas && (
                <Discover
                  open={(f) => {
                    setFilter(f)
                    showSaved(false)
                    go("Library")
                  }}
                />
              )}
              {page === "Explore" && !s.atlas && (
                <>
                  <input
                    type="search"
                    aria-label="Filter genres"
                    placeholder="Filter genres"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  {!genres.some((genre) => genre.toLowerCase().includes(query.trim().toLowerCase())) && (
                    <p>No matching styles.</p>
                  )}
                  <div className="cards genres">
                    {genres.map(
                      (genre) =>
                        genre.toLowerCase().includes(query.trim().toLowerCase()) && (
                          <button
                            type="button"
                            key={genre}
                            className="card"
                            onClick={() =>
                              play({
                                ...t,
                                recording: undefined,
                                genre,
                                seed: (t.seed % 2000000000) + 1,
                              })
                            }
                          >
                            <Artwork
                              size="preview"
                              track={{
                                ...t,
                                recording: undefined,
                                genre,
                                seed: (t.seed % 2000000000) + 1,
                              }}
                            />
                            <strong>{genre}</strong>
                            {!t.recording && genre === t.genre && <AudioLines size={17} />}
                          </button>
                        ),
                    )}
                  </div>
                </>
              )}
              {page === "Settings" && <Settings s={s} />}
            </div>
            {!compact && nav}
          </section>
        )}
        {(!compact || expanded) && player}
      </main>
      {compact && !expanded && (
        <div className="mini">
          <button type="button" className="track" onClick={() => expand(true)}>
            <Artwork size="thumb" track={t} />
            <span>
              {title(t)}
              <small>{t.genre}</small>
            </span>
            <ChevronUp size={14} />
          </button>
          {timer}
          <Transport s={s} mini />
        </div>
      )}
      {compact && nav}
      {sheet && (
        <Sheet title={sheet} close={() => show("")}>
          {sheet === "Activity" ? (
            <>
              <div className="tabs">
                {modes.map((m) => (
                  <button type="button" key={m} aria-pressed={mode === m} onClick={() => select(m)}>
                    {m}
                  </button>
                ))}
              </div>
              {activities[mode].map((a, i) => (
                <Choice key={a} on={t.activity === a} click={() => start(mode, i)}>
                  {a}
                </Choice>
              ))}
            </>
          ) : sheet === "Musical style" ? (
            (s.atlas ? libraryGenres : genres).map((g) => (
              <Choice
                key={g}
                on={t.genre === g}
                click={() =>
                  s.atlas ? playSelection({ genre: g }) : play({ ...t, recording: undefined, genre: g })
                }
              >
                {g}
              </Choice>
            ))
          ) : (
            <Duration s={s} close={() => show("")} />
          )}
        </Sheet>
      )}
      {s.warning && (
        <aside>
          {s.warning}
          <Icon label="Dismiss warning" click={() => dispatch("dismiss")}>
            <X size={15} />
          </Icon>
        </aside>
      )}
    </div>
  )
}
const root = createRoot(document.getElementById("root") as HTMLElement)
window.focusify.watch((s) => root.render(<App key={String(s.atlas)} s={s} />))
