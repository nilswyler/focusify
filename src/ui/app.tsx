import { Player, timecode } from "./player"
import { Duration } from "./duration"
import { AlbumDownload } from "./album-download"
import { useState, useEffect } from "react"
import { createRoot } from "react-dom/client"
import {
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Compass,
  Flame,
  Layers,
  Library,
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
  Play,
  Settings2,
  Sparkles,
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
  modes,
  title,
  type Mode,
  type Track,
} from "../shared/catalog"
import { same, streak, type State } from "../shared/state"
import { Choice, dispatch, Icon, Sheet } from "./controls"
import { Artwork } from "./artwork"
import { Brand } from "./brand"
import { Collection, Discover } from "./library"
import { Settings } from "./settings"
const compact = location.hash === "#popup"
const pages = ["Start", "Library", "Explore", "Settings"] as const
type Page = (typeof pages)[number]
const symbols = [Play, Library, Compass, Settings2]
const icons = {
  Focus: [Focus, Zap, Sparkles, BookOpen, Layers],
  Relax: [Waves, Coffee, BookOpen, Cloud],
  Sleep: [MoonStar, Sunset, Moon],
  Meditate: [Leaf, Wind, Feather],
}
function App({ s }: { s: State }) {
  const [page, setPage] = useState<Page>(s.atlas ? "Library" : "Start")
  const [filter, setFilter] = useState<Filter>({})
  const [saved, showSaved] = useState(false)
  const [expanded, expand] = useState(compact)
  const [mode, select] = useState<Mode>(s.track.mode)
  const [query, search] = useState("")
  const [sheet, show] = useState("")
  const { track: t, prefs: p } = s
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
  const [savedVolume, remember] = useState(0.52)
  const player = (
    <Player
      savedVolume={savedVolume}
      remember={remember}
      s={s}
      compact={compact}
      expanded={expanded}
      expand={expand}
      select={select}
      show={show}
    />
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
      {compact && !expanded && player}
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
