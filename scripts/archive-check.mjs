// Serve the local release over loopback to exercise cancellation and HTTP resume.
import { createServer } from "node:http"
import { createReadStream, mkdtempSync, rmSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import assert from "node:assert/strict"
import { downloadAlbum } from "../src/main/download"
import { collection } from "../src/main/collection"
const index = JSON.parse(readFileSync("music/atlas.json"))
const dir = mkdtempSync(join(tmpdir(), "atlas-local-"))
const offsets = []
const server = createServer((req, res) => {
  const start = Number(req.headers.range.match(/bytes=(\d+)-/)[1])
  offsets.push(start)
  res.writeHead(206, {
    "Content-Range": `bytes ${start}-${index.bytes - 1}/${index.bytes}`,
    "Content-Length": index.bytes - start,
  })
  const file = createReadStream(join("release", index.asset), { start })
  res.on("close", () => file.destroy())
  file.pipe(res)
})
try {
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const get = (_, options) => fetch(`http://127.0.0.1:${server.address().port}/`, options)
  const stop = new AbortController()
  await assert.rejects(
    downloadAlbum(
      dir,
      (n) => {
        if (n >= 3) stop.abort()
      },
      stop.signal,
      get,
    ),
    { name: "AbortError" },
  )
  assert(!collection(dir).available)
  await downloadAlbum(dir, () => {}, new AbortController().signal, get)
  assert(collection(dir).available)
  assert(offsets.length === 2 && offsets[1] > offsets[0])
  console.log("Local archive pause/resume and 100 hashes OK", offsets)
} finally {
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
