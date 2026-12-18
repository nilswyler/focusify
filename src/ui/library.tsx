import { useState } from "react"
import {
  Activity,
  Bell,
  ChevronDown,
  CloudLightning,
  CloudRain,
  Drum,
  Film,
  Guitar,
  Headphones,
  KeyboardMusic,
  Moon,
  Piano,
  Play,
  Shell,
  Sparkles,
  Trees,
  TreePalm,
  Waves,
  Wind,
  Music,
  AudioLines,
  Droplets,
  X,
  Search,
} from "lucide-react"
import { matching, libraryGenres, moods, type Filter, type Track } from "../shared/catalog"
import type { ReactNode } from "react"

const symbols = {
  Acoustic: Guitar,
  Atmospheric: Sparkles,
  Beach: TreePalm,
  "Chimes & Bowls": Bell,
  Cinematic: Film,
  Classical: Music,
  Drone: Activity,
  Electronic: KeyboardMusic,
  Forest: Trees,
  Grooves: Drum,
  Lofi: Headphones,
  Nightsounds: Moon,
  Piano: Piano,
  "Post Rock": AudioLines,
  Rain: CloudRain,
  Rainforest: Droplets,
  River: Waves,
  Thunder: CloudLightning,
  Underwater: Shell,
  Wind: Wind,
}

export function Discover({ open }: { open: (f: Filter) => void }) {
  const [kind, setKind] = useState<Filter["kind"]>()
  const types = [undefined, "Music", "Nature"] as const
  return (
    <>
      <div className="tabs kinds">
        {types.map((k) => (
          <button type="button" key={k ?? "All"} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {k ?? "All"}
          </button>
        ))}
      </div>
      <h3>Genres</h3>
      <div className="facets">
        {libraryGenres.map((genre) => {
          const n = matching({ kind, genre }).length
          const Glyph = symbols[genre]
          return (
            n > 0 && (
              <button key={genre} type="button" onClick={() => open({ kind, genre })}>
                <Glyph size={17} />
                {genre}
                <small>{n}</small>
              </button>
            )
          )
        })}
      </div>
      <h3>Moods</h3>
      <div className="facets">
        {moods.map((mood) => {
          const n = matching({ kind, mood }).length
          return (
            n > 0 && (
              <button key={mood} type="button" onClick={() => open({ kind, mood })}>
                {mood}
                <small>{n}</small>
              </button>
            )
          )
        })}
      </div>
    </>
  )
}

export function Collection({
  filter,
  setFilter,
  list,
  play,
}: {
  filter: Filter
  setFilter: (f: Filter) => void
  list: (t: Track[]) => ReactNode
  play: (t: Track, items: Track[]) => void
}) {
  const tracks = matching(filter)
  const filtered = Object.values(filter).some(Boolean)
  const { kind, genre, mood, query } = filter
  return (
    <div className="album">
      <div className="find">
        <Search size={16} />
        <input
          type="search"
          aria-label="Search tracks"
          placeholder="Search tracks, moods or activities"
          value={query ?? ""}
          onChange={(e) => setFilter({ ...filter, query: e.target.value })}
        />
      </div>
      <div className="filters">
        <span className="filter-select">
          <select
            aria-label="Genre"
            value={genre || kind || ""}
            onChange={(e) => {
              const value = e.target.value
              if (value === "Music" || value === "Nature")
                setFilter({ ...filter, kind: value, genre: undefined })
              else setFilter({ ...filter, kind: undefined, genre: value })
            }}
          >
            <option value="">All genres</option>
            <option>Music</option>
            <option>Nature</option>
            <optgroup label="Genres">
              {libraryGenres.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </optgroup>
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
        <span className="filter-select">
          <select
            aria-label="Mood"
            value={mood ?? ""}
            onChange={(e) => setFilter({ ...filter, mood: e.target.value })}
          >
            <option value="">All moods</option>
            {moods.map((m) => (
              <option key={m} disabled={!matching({ kind, genre, mood: m }).length}>
                {m}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
        {filtered && (
          <button
            className="icon"
            type="button"
            aria-label="Clear filters"
            onClick={() => setFilter({})}
          >
            <X size={15} />
          </button>
        )}
      </div>
      <div className="row">
        <h3>
          {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
        </h3>
        {tracks.length > 0 && (
          <button className="play-album" type="button" onClick={() => play(tracks[0], tracks)}>
            <Play size={13} fill="currentColor" />
            {tracks.length === 1 ? "Play" : "Play all"}
          </button>
        )}
      </div>
      {tracks.length ? list(tracks) : <p>No tracks match these filters.</p>}
    </div>
  )
}
