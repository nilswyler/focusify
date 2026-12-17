// Build a plain offline HTML file beside the rendered media. Do not copy
// private research indexes, working files or ratings into the player.
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { build } from "esbuild"
import assert from "node:assert/strict"
const folder = resolve(process.argv[2] || ".listening")
const read = (name) => readFileSync(join(folder, name), "utf8")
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
  return { file, title, id: key, style, description, bpm, seconds, wave, credits: [...sources.values()] }
})
assert.equal(new Set(playlist.map((p) => p.title)).size, 30)
assert.equal(new Set(playlist.map((p) => p.style)).size, 15)
for (const [i, p] of playlist.entries()) assert.equal(playlist[i ^ 1].style, p.style)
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
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src 'self' file:; font-src data:; img-src data:; base-uri 'none'; object-src 'none'; form-action 'none'">
<title>Listening room · Focusify</title>
<style>@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:200 1000;font-display:swap}${css}</style>
</head><body><div id="root"></div><script>${script}</script></body></html>`
writeFileSync(join(folder, "index.html"), html)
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
  playlist
    .map((t) =>
      [
        `${t.title} · ${t.style}`,
        "Original arrangement for Focusify.",
        ...t.credits.map((a) => `CC0 1.0 · ${a.who} · ${a.link}`),
      ].join("\n"),
    )
    .join("\n\n"),
)
console.log("Listening room ready at", join(folder, "index.html"))
