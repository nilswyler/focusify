// Build a plain offline HTML file beside the rendered media. Do not copy
// private research indexes, working files or ratings into the player.
import { createHash } from "node:crypto"
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { build } from "esbuild"
import assert from "node:assert/strict"
const folder = resolve(process.argv[2] || ".listening")
const read = (name) => readFileSync(join(folder, name), "utf8")
function studyPlaylist() {
  const records = new Map(
    read("provenance.jsonl")
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s))
      .map((a) => [a.file, a]),
  )
  const chamber = {
    creator: "Versilian Studios · VSCO 2 CE",
    source: "https://github.com/sgossner/VSCO-2-CE",
    license: "CC0-1.0",
  }
  const playlist = Array.from({ length: 30 }, (_, index) => {
    const id = String(index + 1).padStart(2, "0")
    const {
      file,
      title,
      id: key,
      style,
      description,
      bpm,
      seconds,
      wave,
      used,
      measurements,
    } = JSON.parse(read(`media/${id}.json`))
    assert.equal(file, `media/${id}.mp3`)
    assert.equal(key, `volume1-${id}`)
    assert.equal(
      createHash("sha256")
        .update(readFileSync(join(folder, file)))
        .digest("hex"),
      measurements.sha256,
    )
    assert.ok(seconds > 60 && Math.abs(measurements.lufs + 19) < 0.35 && measurements.truePeak < -0.9)
    const sources = new Map()
    for (const sample of used) {
      const a = sample.startsWith("chamber/") ? chamber : records.get(sample)
      assert.ok(a && a.license === "CC0-1.0" && a.source.startsWith("https://"))
      const who = ["music", "field"].includes(a.kind) ? `${a.title} · ${a.creator}` : a.creator
      sources.set(a.source, { who, link: a.source })
    }
    return {
      file,
      title,
      id: key,
      style,
      description,
      bpm,
      seconds,
      wave,
      credits: [...sources.values()],
    }
  })
  assert.equal(new Set(playlist.map((p) => p.title)).size, 30)
  assert.equal(new Set(playlist.map((p) => p.style)).size, 15)
  for (const [i, p] of playlist.entries()) assert.equal(playlist[i ^ 1].style, p.style)

  return playlist
}
function recordingPlaylist() {
  const rows = JSON.parse(read("catalog.json"))
  assert.ok(rows.length > 0)
  assert.equal(new Set(rows.map((t) => t.id)).size, rows.length)
  assert.equal(new Set(rows.map((t) => t.sha256)).size, rows.length)
  return rows.map((t) => {
    assert.match(t.id, /^[a-z0-9-]+$/)
    assert.equal(Boolean(t.stereo), Boolean(rows[0].stereo))
    assert.equal(t.variant, rows[0].variant)
    if (t.stereo) {
      assert.ok([undefined, "width", "motion", "voices"].includes(t.variant))
      assert.equal(t.stereo.file, `stereo/${t.id}.mp3`)
      assert.equal(
        createHash("sha256")
          .update(readFileSync(join(folder, t.stereo.file)))
          .digest("hex"),
        t.stereo.sha256,
      )
      assert.ok(t.seconds >= 900 && t.seconds <= 1800 && Math.abs(t.seconds - t.stereo.seconds) < 0.05)
      assert.ok(
        t.stereo.measurements.truePeak < -0.7 &&
          Math.abs(t.stereo.measurements.lufs - t.measurements.lufs) <= 0.25,
      )
    }
    if (!t.stereo) assert.ok(t.variant === undefined || t.variant === "arrangement")
    assert.equal(t.file, `media/${t.id}.mp3`)
    assert.equal(t.kbps, 128)
    assert.equal(t.license, "CC0-1.0")
    assert.equal(
      createHash("sha256")
        .update(readFileSync(join(folder, t.file)))
        .digest("hex"),
      t.sha256,
    )
    assert.ok(t.measurements.truePeak < -0.7 && t.seconds > 0 && t.wave.length === 180)
    const credits = [{ who: t.artist, link: t.source }]
    if (t.variant === "arrangement") {
      assert.ok(
        t.seconds >= 900 && t.seconds <= 1800 && t.sourceTitle && Number.isFinite(t.bpm) && t.bpm > 0,
      )
      if (t.excerptSeconds !== undefined) {
        assert.ok(
          Number.isFinite(t.excerptSeconds) &&
            t.excerptSeconds >= 0 &&
            t.excerptSeconds <= t.seconds - 30,
        )
      }
      credits[0].who = `${t.sourceTitle} · ${t.artist}`
      for (const { who, link, license } of t.instruments ?? []) {
        assert.equal(license, "CC0-1.0")
        assert.ok(typeof who === "string" && who.trim())
        credits.push({ who, link })
      }
    }
    if (t.catalog) credits.push({ who: "Catalog entry", link: t.catalog })
    for (const a of credits) assert.equal(new URL(a.link).protocol, "https:")
    return { ...t, credits, description: t.moods.join(" · ") }
  })
}
const recordings = process.argv.includes("--recordings")
const playlist = recordings ? recordingPlaylist() : studyPlaylist()
const comparison = Boolean(playlist[0].stereo)
const arrangements = playlist[0].variant === "arrangement"
const embedded = arrangements || (comparison && ["motion", "voices"].includes(playlist[0].variant))
const { outputFiles } = await build({
  entryPoints: ["tools/listening/room.tsx"],
  bundle: true,
  minify: true,
  write: false,
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: { PLAYLIST: JSON.stringify(playlist), "process.env.NODE_ENV": '"production"' },
  legalComments: "inline",
})
const script = outputFiles[0].text.replace(/<\/script/gi, "<\\/script")
const font = readFileSync(
  "node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2",
).toString("base64")
const licenses = ["react", "react-dom", "scheduler", "lucide-react", "@fontsource-variable/nunito"]
  .map((n) => `${n}\n${readFileSync(`node_modules/${n}/LICENSE`, "utf8")}`)
  .join("\n\n")
const css = readFileSync("tools/listening/room.css", "utf8")
const head = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src 'self' file:${embedded ? " blob:" : ""}; font-src data:; img-src data:; base-uri 'none'; object-src 'none'; form-action 'none'">
<title>Listening room · Focusify</title>
<style>@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:200 1000;font-display:swap}${css}</style>
</head><body><div id="root"></div>`
const index = join(folder, "index.html")
writeFileSync(index, head)
if (embedded) {
  // Limit this self-contained format to small comparison sets. Append one mix at a time.
  for (const t of playlist) {
    for (const { file, sha256 } of t.stereo ? [t, t.stereo] : [t]) {
      const bytes = readFileSync(join(folder, file))
      assert.equal(createHash("sha256").update(bytes).digest("hex"), sha256)
      appendFileSync(
        index,
        `<script type="audio/mpeg" id="${file}">${bytes.toString("base64")}</script>`,
      )
    }
  }
}
appendFileSync(index, `<script>${script}</script></body></html>`)
writeFileSync(
  join(folder, "LICENSES.txt"),
  readFileSync("LICENSE", "utf8") +
    "\n\n" +
    licenses +
    "\n\n" +
    readFileSync("licenses/CC0.txt", "utf8"),
)
writeFileSync(
  join(folder, "CREDITS.txt"),
  (arrangements
    ? "Focusify · Deep work sessions\nOriginal arrangements using the stereo recordings and instruments credited below.\n\n"
    : embedded || (comparison && playlist[0].variant === "width")
      ? "Independent Focusify stereo edits of the CC0 sources listed below.\n\n"
      : comparison
        ? "Independent Focusify edits of the CC0 sources listed below.\nBinaural responses by Bill Gardner and Keith Martin, MIT Media Lab (1994). https://sound.media.mit.edu/resources/KEMAR.html\n\n"
        : "") +
    playlist
      .map((t) =>
        [
          `${t.title} · ${t.style}`,
          arrangements
            ? `Focusify arrangement · ${t.bpm} BPM · Stereo MP3 128 kbps`
            : recordings
              ? `${t.artist} · Stereo MP3 128 kbps · Level adjusted`
              : "Original arrangement for Focusify.",
          ...t.credits.map((a) => `CC0 1.0 · ${a.who} · ${a.link}`),
        ].join("\n"),
      )
      .join("\n\n"),
)
console.log("Listening room ready at", join(folder, "index.html"))
