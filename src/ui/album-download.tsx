import type { State } from "../shared/state"
import { dispatch } from "./controls"
export function AlbumDownload({ transfer }: { transfer: NonNullable<State["download"]> }) {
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
