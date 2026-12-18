import { createHash, randomUUID } from "node:crypto"
import { link, lstat, mkdir, readFile, statfs, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import manifest from "../../music/atlas.json"

export const albumURL = `https://github.com/nilswyler/focusify/releases/download/v0.2.0/${manifest.asset}`
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex")
const name = (i: number) => `${String(i + 1).padStart(2, "0")}.opus`
export class AlbumError extends Error {}

async function request(offset: number, signal: AbortSignal, get: typeof fetch) {
  let url = new URL(albumURL)
  for (let hop = 0; hop < 4; hop++) {
    const response = await get(url, {
      redirect: "manual",
      signal,
      credentials: "omit",
      headers: { Range: `bytes=${offset}-`, "Accept-Encoding": "identity" },
    })
    if (response.status === 206 || response.status === 200) return response
    await response.body?.cancel()
    const destination = response.headers.get("location")
    if (response.status < 300 || response.status >= 400 || !destination) break
    url = new URL(destination, url)
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !["github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"].includes(
        url.hostname,
      )
    )
      break
  }
  throw new AlbumError("GitHub download unavailable")
}

// Treat the ZIP as a byte stream. Only the built-in offsets, sizes and hashes are
// trusted. No filenames, paths or compressed data from the network are interpreted.
export async function downloadAlbum(
  directory: string,
  progress: (percent: number) => void,
  signal: AbortSignal,
  get: typeof fetch = fetch,
  index = manifest,
) {
  await mkdir(directory, { recursive: true, mode: 0o700 })
  if (!(await lstat(directory)).isDirectory()) throw new AlbumError("Check your Atlas folder")
  const { tracks } = index
  const missing = new Set<number>()
  let total = 0,
    remaining = 0
  for (const [i, row] of tracks.entries()) {
    signal.throwIfAborted()
    total += row.size
    const path = join(directory, name(i))
    try {
      const stat = await lstat(path)
      if (!stat.isFile() || stat.size !== row.size || digest(await readFile(path)) !== row.sha256)
        throw new AlbumError(`Move conflicting ${name(i)} out of Atlas`)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
      missing.add(i)
      remaining += row.size
    }
  }
  if (!missing.size) return
  const { bavail, bsize } = await statfs(directory)
  if (bavail * bsize < remaining + 32 * 1024 * 1024)
    throw new AlbumError("Free space for Atlas and retry")
  const report = () => progress(Math.floor((100 * (total - remaining)) / total))
  report()
  const timeout = new AbortController()
  const cancel = AbortSignal.any([signal, timeout.signal])
  const idle = setTimeout(() => timeout.abort(), 60_000)
  try {
    let i = Math.min(...missing)
    let position = tracks[i].offset
    const response = await request(position, cancel, get)
    const body = response.body
    if (!body) throw new Error("Empty response")
    if (response.status === 200) position = 0
    else if (
      response.headers.get("content-range") !== `bytes ${position}-${index.bytes - 1}/${index.bytes}`
    ) {
      await body.cancel()
      throw new AlbumError("Unexpected download range")
    }
    let buffer: Buffer | undefined
    for await (const chunk of body) {
      idle.refresh()
      signal.throwIfAborted()
      let start = 0
      while (start < chunk.length) {
        const row = tracks[i]
        if (position < row.offset) {
          const skip = Math.min(row.offset - position, chunk.length - start)
          start += skip
          position += skip
          continue
        }
        const written = position - row.offset
        const count = Math.min(row.size - written, chunk.length - start)
        if (missing.has(i)) {
          buffer ??= Buffer.alloc(row.size)
          buffer.set(chunk.subarray(start, start + count), written)
        }
        start += count
        position += count
        if (written + count !== row.size) continue
        if (buffer) {
          if (digest(buffer) !== row.sha256) throw new AlbumError(`Track ${i + 1} failed verification`)
          const temp = join(directory, `.atlas-${randomUUID()}.part`)
          try {
            await writeFile(temp, buffer, { mode: 0o600, flag: "wx", signal: cancel })
            // Exclusive link avoids replacing a user's file, even if created during transfer.
            await link(temp, join(directory, name(i)))
          } finally {
            await unlink(temp).catch(() => {})
          }
          buffer = undefined
          remaining -= row.size
          report()
          if (!remaining) return
        }
        i++
      }
    }
    throw new AlbumError("Download interrupted")
  } finally {
    clearTimeout(idle)
    timeout.abort()
  }
}
