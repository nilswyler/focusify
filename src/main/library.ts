import { activateLibrary, restore, type State } from "../shared/state"
import { AlbumError, downloadAlbum } from "./download"
import { collection } from "./collection"

export function createLibrary(
  albumPath: string,
  state: State,
  publish: (persist?: boolean) => void,
  reloadAudio: () => void,
) {
  let transfer: AbortController | undefined
  let disposed = false
  let album = collection(albumPath)
  if (album.available) activateLibrary(state)
  else {
    if (state.track.recording) {
      state.track = restore("").track
      state.position = 0
    }
    if (state.downloadPaused) state.download = { status: "paused", percent: 0 }
  }
  function openAlbum() {
    if (!album.available || state.atlas) return
    state.playing = false
    state.download = undefined
    state.downloadPaused = undefined
    activateLibrary(state)
    // Recreate the audio context at the recording sample rate.
    reloadAudio()
    publish(true)
  }

  async function fetchAlbum() {
    if (transfer || album.available || disposed) return
    const controller = new AbortController()
    transfer = controller
    state.downloadPaused = undefined
    state.download = { status: "loading", percent: 0 }
    publish(true)
    try {
      await downloadAlbum(
        albumPath,
        (percent) => {
          if (!controller.signal.aborted && state.download) {
            state.download.percent = percent
            publish()
          }
        },
        controller.signal,
      )
      if (controller.signal.aborted) return
      album = collection(albumPath)
      if (!album.available) throw new AlbumError("Check your Atlas folder")
      if (state.playing) {
        state.download = { status: "ready", percent: 100 }
        publish()
      } else openAlbum()
    } catch (error) {
      if (disposed) return
      const percent = state.download?.percent ?? 0
      state.download = controller.signal.aborted
        ? { status: "paused", percent }
        : {
            status: "error",
            percent,
            message: error instanceof AlbumError ? error.message : "Couldn’t download Atlas",
          }
      publish(true)
    } finally {
      transfer = undefined
    }
  }

  return {
    get available() {
      return album.available
    },
    serve: (path: string, request: Request) => album.serve(path, request),
    control(c: "openAlbum" | "download" | "pauseDownload") {
      if (c === "download") return void fetchAlbum()
      if (c === "openAlbum") return openAlbum()
      if (c === "pauseDownload") {
        if (transfer) {
          state.downloadPaused = true
          transfer.abort()
          publish(true)
        }
        return
      }
    },
    dispose() {
      disposed = true
      transfer?.abort()
    },
  }
}
