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
  Headphones,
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
import { activities, genres, levels, modes, title, type Mode, type Track } from "../shared/catalog"
import { phase, clock, same, streak, type State } from "../shared/state"
import { change, Choice, dispatch, Icon, Sheet } from "./controls"
import { Settings } from "./settings"
const compact = location.hash === "#popup"
const pages = ["Start", "Library", "Explore", "Settings"] as const
type Page = (typeof pages)[number]
const symbols = [Play, Library, Compass, Settings2]
const art = (id: number) => ({ "--art": `url(/scene${id}.webp)` }) as CSSProperties
const scene = (t: Track) => genres.indexOf(t.genre)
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
function App({ s }: { s: State }) {
  const [page, setPage] = useState<Page>("Start")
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
  function play(track: Track) {
    select(track.mode)
    dispatch({ track })
    show("")
    if (compact) expand(true)
  }
  function start(m: Mode, i: number) {
    const presets = {
      Focus: [0, 3, 5, 4, 6],
      Sleep: [1, 7, 4],
      Relax: [7, 0, 4, 2],
      Meditate: [1, 7, 0],
    }
    const activity = activities[m][i]
    play({ mode: m, activity, genre: genres[presets[m][i]], seed: Math.floor(Math.random() * 2e9) + 1 })
  }
  function list(items: Track[]) {
    return items.map((x) => (
      <button type="button" key={JSON.stringify(x)} className="track" onClick={() => play(x)}>
        <i style={art(scene(x))} />
        <span>
          {title(x)}
          <small>
            {x.activity} · {x.genre}
          </small>
        </span>
        <Play size={16} />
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
      <div className="sky" key={t.genre} style={art(scene(t))} />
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
        {compact && <strong>focusify</strong>}
        <div className="row">
          {compact ? (
            <>
              <Icon label="Full window" click={() => dispatch("show")}>
                <Maximize2 size={17} />
              </Icon>
              <Icon label="Settings" click={() => go("Settings")}>
                <Settings2 size={19} />
              </Icon>
            </>
          ) : (
            <Icon label="Mini player" click={() => dispatch("popup")}>
              <Minimize2 size={18} />
            </Icon>
          )}
        </div>
      </div>
      <div className="spacer" />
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
            <h1>{title(t)}</h1>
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
            aria-current={page === label ? "page" : undefined}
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
                <strong>
                  <AudioLines /> focusify
                </strong>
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
              {page === "Explore" && (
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
                      (genre, i) =>
                        genre.toLowerCase().includes(query.trim().toLowerCase()) && (
                          <button
                            type="button"
                            key={genre}
                            style={art(i)}
                            className="card"
                            onClick={() => play({ ...t, genre, seed: (t.seed % 2000000000) + 1 })}
                          >
                            <strong>{genre}</strong>
                            {genre === t.genre && <AudioLines size={17} />}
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
        <>
          <div className="mini">
            <button type="button" className="track" onClick={() => expand(true)}>
              <i style={art(scene(t))} />
              <span>
                {title(t)}
                <small>{t.genre}</small>
              </span>
              <ChevronUp size={14} />
            </button>
            {timer}
            <Transport s={s} mini />
          </div>
          {nav}
        </>
      )}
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
            genres.map((g) => (
              <Choice key={g} on={t.genre === g} click={() => play({ ...t, genre: g })}>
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
window.focusify.watch((s) => root.render(<App s={s} />))
