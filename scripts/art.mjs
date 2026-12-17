import { createCanvas } from "@napi-rs/canvas"
import { mkdirSync, writeFileSync } from "node:fs"
const colors = [
  ["100d36", "5651cb", "fb92be", "ffd6ba", "332269"],
  ["060d23", "19405e", "41b5bd", "c0f6ef", "1c4265"],
  ["231432", "b84c57", "ffb667", "fff2ac", "803058"],
  ["151541", "3a3ec0", "a07cff", "f9aefc", "433280"],
  ["29234c", "856697", "f6b49d", "ffeacc", "613e6b"],
  ["131c48", "344091", "f27189", "ffc791", "562759"],
  ["180e34", "674696", "d989d1", "ffdfb6", "543776"],
  ["091932", "246066", "89be8d", "fceba8", "175251"],
]
let seed = 4401
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
function shade(g, ...c) {
  for (const [i, v] of c.entries()) g.addColorStop(i / (c.length - 1), "#" + v)
  return g
}
const { PI, sin, cos } = Math
for (const [id, [night, dawn, haze, sun, rock]] of colors.entries()) {
  const w = 1536,
    h = 960,
    canvas = createCanvas(w, h),
    c = canvas.getContext("2d")
  function disk(x, y, r, fill) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(x, y, r, 0, PI * 2)
    c.fill()
  }
  const x = w * (0.57 + 0.22 * random()),
    y = h * (0.28 + 0.14 * random()),
    r = 48 + random() * 56
  c.fillStyle = shade(c.createLinearGradient(0, 0, 0, h * 0.78), night, dawn, haze)
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 650; i++)
    disk(
      random() * w,
      random() * h * 0.52,
      0.28 + random() * 1.3,
      "#fffbfe" + (40 + Math.floor(random() * 160)).toString(16),
    )
  disk(
    x,
    y,
    790,
    shade(c.createRadialGradient(x, y, 0, x, y, 790), sun + "cc", haze + "55", dawn + "00"),
  )
  disk(x, y, r, shade(c.createLinearGradient(x, y - r, x, y + r), sun, sun + "68"))
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = "#fff3e851"
    c.lineWidth = 0.85
    c.beginPath()
    c.arc(x, y, r * (1.34 + 1.52 * i), 0, PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 68; i++) {
    const a = random() * w,
      b = 240 + random() * 280
    c.fillStyle = shade(
      c.createLinearGradient(a - 200, 0, a + 200, 0),
      sun + "00",
      sun + "1c",
      sun + "00",
    )
    c.fillRect(a - 200, b, 400, 1 + random() * 4)
  }
  for (let j = 0; j < 8; j++) {
    const phase = random() * 8
    const ridge = (u, q = 0) =>
      h * (0.51 + j * 0.063) +
      sin(u * 0.004 + phase + q * 0.0008) * 94 +
      cos(u * 0.009 + phase + q * 0.002) * 43 +
      sin(u * 0.017 + phase) * 13 +
      cos(u * 0.041 + phase) * 6 +
      cos(u * 0.105) * 2 +
      q
    c.fillStyle = shade(
      c.createLinearGradient(0, 350 + j * 55, 0, 850 + j * 50),
      j === 0 ? haze : rock,
      night,
    )
    c.beginPath()
    c.moveTo(0, h)
    for (let u = 0; u <= w; u += 2) c.lineTo(u, ridge(u))
    c.lineTo(w, h)
    c.fill()
    c.fillStyle = "#" + night + Math.round(23 + j * 24).toString(16)
    c.fill()
    for (let k = 0; k < 55; k++) {
      c.beginPath()
      c.strokeStyle = "#" + sun + Math.round((j % 2 ? 98 : 48) * Math.exp(-k / 22) + 16).toString(16)
      c.lineWidth = k === 0 ? 1.6 : 0.8
      for (let u = 0; u <= w; u += 4) c.lineTo(u, ridge(u, k * (2.4 + j * 0.5)))
      c.stroke()
    }
  }
  const img = c.getImageData(0, 0, w, h)
  for (let k = 0; k < img.data.length; k += 4) {
    const grain = (random() + random() - 1) * 19
    for (let z = 0; z < 3; z++) img.data[k + z] += grain
  }
  c.putImageData(img, 0, 0)
  writeFileSync(`public/scene${id}.webp`, canvas.toBuffer("image/webp", 91))
}
for (const size of [36, 1024]) {
  const canvas = createCanvas(size, size),
    c = canvas.getContext("2d")
  c.scale(size / 1024, size / 1024)
  const tray = size === 36
  if (!tray) {
    c.fillStyle = shade(c.createLinearGradient(100, 100, 870, 900), "373568", "161532", "0d0c25")
    c.shadowBlur = 28
    c.shadowOffsetY = 14
    c.shadowColor = "#00000066"
    c.beginPath()
    c.roundRect(87, 87, 850, 850, 196)
    c.fill()
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    c.lineWidth = 6
    c.strokeStyle = "#ffffff33"
    c.stroke()
  }
  c.strokeStyle = tray
    ? "black"
    : shade(c.createLinearGradient(220, 240, 820, 740), "a4ffff", "a89aff", "ff9bc4")
  c.lineWidth = tray ? 96 : 64
  c.lineCap = "round"
  if (tray) {
    c.translate(-230, -230)
    c.scale(1.45, 1.45)
  }
  for (let i = 0; i < 5; i++) {
    const x = 260 + 126 * i,
      y = [110, 300, 468, 270, 128][i]
    c.beginPath()
    c.moveTo(x, 512 - y / 2 + 40)
    c.lineTo(x + 58, 512 + y / 2 - 40)
    c.stroke()
  }
  mkdirSync("art", { recursive: true })
  writeFileSync(tray ? "public/markTemplate@2x.png" : "art/Icon.png", canvas.toBuffer("image/png"))
}
