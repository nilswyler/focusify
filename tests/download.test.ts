import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdtemp, writeFile, readdir, readFile, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"
import { downloadAlbum } from "../src/main/download"
import manifest from "../music/atlas.json"
import { atlas } from "../src/shared/collection"

const data = "00abc.1234.xyz!"
const index = {
  ...manifest,
  bytes: data.length,
  tracks: [
    [2, 3],
    [6, 4],
    [11, 3],
  ].map(([offset, size]) => ({
    offset,
    size,
    sha256: createHash("sha256")
      .update(data.slice(offset, offset + size))
      .digest("hex"),
  })),
}
async function fixture(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), "atlas-check-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const run = (get: typeof fetch, progress: (n: number) => void = () => {}) =>
    downloadAlbum(dir, progress, new AbortController().signal, get, index)
  return { dir, run }
}
test("pinned ZIP ranges cover one distinct digest per title", () => {
  assert.equal(manifest.tracks.length, atlas.length)
  assert.equal(new Set(manifest.tracks.map((t) => t.sha256)).size, atlas.length)
  let end = 0
  for (const t of manifest.tracks) {
    assert(t.offset > end && t.size > 0 && t.size < 64 * 1024 * 1024)
    assert.match(t.sha256, /^[a-f0-9]{64}$/)
    end = t.offset + t.size
  }
  assert(end < manifest.bytes)
})
test("interruption keeps verified tracks and resumes at the next exact ZIP offset", async (t) => {
  const { dir, run } = await fixture(t)
  await assert.rejects(
    run(async () => new Response(data.slice(0, 8))),
    /interrupted/,
  )
  assert.deepEqual(await readdir(dir), ["01.opus"])
  const percents: number[] = []
  await run(
    async (_, opts) => {
      assert.equal(new Headers(opts?.headers).get("range"), "bytes=6-")
      return new Response(
        new ReadableStream({
          start(c) {
            for (const char of data.slice(6)) c.enqueue(Buffer.from(char))
            c.close()
          },
        }),
        { status: 206, headers: { "content-range": "bytes 6-14/15" } },
      )
    },
    (p) => percents.push(p),
  )
  assert.deepEqual(percents, [30, 70, 100])
  assert.equal(await readFile(join(dir, "03.opus"), "utf8"), "xyz")
  await run(async () => assert.fail("complete library should work offline"))
})
test("reject corrupt data, incorrect byte ranges and non-GitHub redirects", async (t) => {
  const { dir, run } = await fixture(t)
  await assert.rejects(
    run(async () => new Response(data.replace("abc", "bad"))),
    /verification/,
  )
  await assert.rejects(
    run(async () => new Response(data, { status: 206 })),
    /range/,
  )
  await assert.rejects(
    run(async () => Response.redirect("https://example.com")),
    /unavailable/,
  )
  assert.deepEqual(await readdir(dir), [])
})
test("leave existing files and symbolic links untouched", async (t) => {
  const { dir, run } = await fixture(t)
  const original = join(dir, "02.opus")
  await writeFile(original, "mine")
  await assert.rejects(
    run(async () => new Response(data)),
    /conflicting/,
  )
  await symlink(original, join(dir, "01.opus"))
  await assert.rejects(
    run(async () => new Response(data)),
    /01.opus/,
  )
  assert.equal(await readFile(original, "utf8"), "mine")
})
test("full responses work with holes and GitHub redirects", async (t) => {
  const { dir, run } = await fixture(t)
  await writeFile(join(dir, "02.opus"), "1234")
  await run(async (url) =>
    new URL(String(url)).hostname === "github.com"
      ? Response.redirect("https://release-assets.githubusercontent.com/asset")
      : new Response(data),
  )
  assert.equal(await readFile(join(dir, "01.opus"), "utf8"), "abc")
  assert.equal(await readFile(join(dir, "03.opus"), "utf8"), "xyz")
})
