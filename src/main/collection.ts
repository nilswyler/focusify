import { createReadStream, lstatSync } from "node:fs"
import { join } from "node:path"
import { Readable } from "node:stream"
import { recordings } from "../shared/catalog"

// The renderer can only address a numbered member of this local collection.
export function collection(folder: string) {
  const files = new Map<string, { path: string; size: number }>()
  try {
    if (lstatSync(folder).isDirectory())
      for (const track of recordings) {
        const name = `${String(track.recording).padStart(2, "0")}.opus`
        const path = join(folder, name)
        const stat = lstatSync(path)
        if (stat.isFile() && stat.size > 0) files.set(`/atlas/${name}`, { path, size: stat.size })
      }
  } catch {
    /* Optional offline collection absent. */
  }
  const available = files.size === recordings.length
  function serve(name: string, request: Request) {
    const item = files.get(name)
    if (!available || !item || !["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 404 })
    const { path, size } = item
    const range = request.headers.get("range")
    const headers = new Headers({
      "Content-Type": "audio/ogg",
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    })
    let start = 0,
      end = size - 1
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range)
      const invalid = () =>
        new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } })
      if (!m || (!m[1] && !m[2])) return invalid()
      if (!m[1]) start = Math.max(0, size - Number(m[2]))
      else {
        start = Number(m[1])
        if (m[2]) end = Math.min(size - 1, Number(m[2]))
      }
      if (start > end || !Number.isSafeInteger(start)) return invalid()
      headers.set("Content-Range", `bytes ${start}-${end}/${size}`)
    }
    headers.set("Content-Length", String(end - start + 1))
    return new Response(
      request.method === "HEAD"
        ? null
        : (Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream),
      { status: range ? 206 : 200, headers },
    )
  }
  return { available, serve }
}
