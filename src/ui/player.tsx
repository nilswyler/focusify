import { useState, type CSSProperties } from "react"
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Heart,
  Infinity as Endless,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react"

import { atlas, levels, title, type Mode } from "../shared/catalog"
import { phase, clock, same, type State } from "../shared/state"
import { change, dispatch, Icon } from "./controls"
import { Artwork } from "./artwork"
import { Brand, Headphones } from "./brand"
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
export const timecode = (seconds: number) =>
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

type PlayerProps = {
  savedVolume: number
  remember: (value: number) => void
  s: State
  compact: boolean
  expanded: boolean
  expand: (value: boolean) => void
  select: (mode: Mode) => void
  show: (sheet: string) => void
}
export function Player({
  savedVolume,
  remember,
  s,
  compact,
  expanded,
  expand,
  select,
  show,
}: PlayerProps) {
  const t = s.track,
    p = s.prefs,
    sound = p.sound[t.mode],
    time = p.minutes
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
  if (compact && !expanded)
    return (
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
    )
  return (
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
}
