import { createCanvas, Path2D } from "@napi-rs/canvas"
import markPaths from "../art/mark.json" with { type: "json" }
import { mkdirSync, writeFileSync } from "node:fs"

// Each style has its own shade of sky and a family of curves within it.
const skies = [
  ["#0345fa", "#14caff", "#68beff"],
  ["#072bbd", "#2a8eff", "#8aafff"],
  ["#153ee0", "#24b2ff", "#b0aaff"],
  ["#035bf5", "#09dbf5", "#85ccff"],
  ["#283af6", "#76b1ff", "#acccff"],
  ["#4534ef", "#439eff", "#bcb7ff"],
  ["#2741ce", "#69b9ff", "#98c1ff"],
  ["#0061dd", "#02d8de", "#80deef"],
]
function gradient(g, stops) {
  for (const [offset, color] of stops) g.addColorStop(offset, color)
  return g
}
for (const [id, [blue, cyan, sky]] of skies.entries()) {
  const w = 1600,
    h = 1200
  const canvas = createCanvas(w, h),
    c = canvas.getContext("2d")
  c.scale(w / 800, h / 600)
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 0, 600), [
    [0, blue],
    [0.34, cyan],
    [0.6, sky],
    [0.89, "#f0f7ff"],
    [1, "white"],
  ])
  c.fillRect(0, 0, 800, 600)
  function glow(x, y, r, color) {
    c.fillStyle = gradient(c.createRadialGradient(x, y, 0, x, y, r), [
      [0, color],
      [1, `${color.slice(0, 7)}00`],
    ])
    c.fillRect(0, 0, 800, 600)
  }
  glow(720, 75, 420, `${cyan}96`)
  glow(470, 12, 360, `${blue}92`)
  glow(210, 220, 390, `${sky}79`)
  glow(30, 5, 330, `${cyan}a2`)
  glow(685, 325, 240, `${cyan}a9`)
  glow(120, 415, 250, "#ffffff6b")
  // Fine translucent strands converge at the flanks of the wave.
  for (let i = 0; i <= 42; i++) {
    const v = i / 42
    const phase = id * 0.55
    c.beginPath()
    for (let x = 0; x <= 800; x += 2) {
      const u = x / 800,
        wave = Math.sin((u * 4.1 + v * 0.78) * Math.PI + phase)
      const swell = 105 * Math.exp(-((u - 0.49) ** 2) / 0.054)
      const y =
        267 +
        (16 + swell) * wave * (0.77 + 0.18 * v) +
        26 * Math.sin(6 * u + v * 3 + phase) +
        15 * Math.sin(11 * u + v * 0.9)
      if (!x) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    c.strokeStyle = `rgba(255,255,255,${0.12 + 0.27 * Math.abs(2 * v - 1) ** 3})`
    c.lineWidth = i === 0 || i === 42 ? 1.35 : 0.86
    c.stroke()
  }
  writeFileSync(`public/scene${id}.webp`, canvas.toBuffer("image/webp", 96))
}

// Draw the Dock icon at its largest native size. A continuous bevel around
// the tile catches the same upper-left light as the headphones.
const icon = createCanvas(1024, 1024)
const c = icon.getContext("2d")
function tile(inset) {
  const side = 850 - inset * 2
  c.beginPath()
  c.roundRect(87 + inset, 87 + inset, side, side, 198 - inset)
}
function shadow(x, y, radius, color, paint) {
  c.save()
  c.shadowOffsetX = x
  c.shadowOffsetY = y
  c.shadowBlur = radius
  c.shadowColor = color
  paint()
  c.restore()
}
const linear = (x, y, u, v, stops) => gradient(c.createLinearGradient(x, y, u, v), stops)
tile(0)
c.fillStyle = linear(374, 87, 650, 937, [
  [0, "#a6efff"],
  [0.35, "#308bff"],
  [0.75, "#162cd2"],
  [1, "#090a93"],
])
shadow(0, 14, 22, "#04153563", () => c.fill())
c.save()
c.clip()
const wash = (x, y, rgb, radius, alpha) => {
  c.fillStyle = gradient(c.createRadialGradient(x, y, 0, x, y, radius), [
    [0, rgb + alpha],
    [1, `${rgb}00`],
  ])
  c.fillRect(0, 0, 1024, 1024)
}
wash(228, 160, "#ecffff", 360, "fd")
wash(815, 873, "#489bff", 355, "ca")
tile(10)
c.fillStyle = linear(441, 90, 600, 923, [
  [0, "#72ccff"],
  [0.31, "#189dff"],
  [0.71, "#1548fd"],
  [1, "#1611d7"],
])
c.fill()
c.clip()
wash(310, 244, "#27f5ff", 460, "dc")
wash(792, 290, "#1645ff", 490, "ff")
wash(756, 860, "#548fff", 360, "b7")
wash(438, 800, "#020be1", 370, "dd")
wash(277, 112, "#efffff", 285, "90")
wash(230, 792, "#0284ff", 232, "cc")
// Reflected edge of the curved glass face.
c.beginPath()
c.moveTo(0, 0)
c.lineTo(1024, 0)
c.lineTo(1024, 250)
c.bezierCurveTo(780, 518, 354, 300, 0, 662)
c.closePath()
c.fillStyle = linear(440, 104, 560, 540, [
  [0, "#ffffff33"],
  [0.55, "#ffffff04"],
  [1, "#d8ffff51"],
])
c.fill()
for (let i = 0; i < 28; i++) {
  tile(10 + i)
  c.lineWidth = 2.4
  c.globalAlpha = (1 - i / 28) ** 2
  c.strokeStyle = linear(442, 90, 600, 942, [
    [0, "#ffffff26"],
    [0.25, "#d8faff0b"],
    [0.58, "#0127d309"],
    [1, "#0003862f"],
  ])
  c.stroke()
}
c.restore()
tile(10)
c.strokeStyle = linear(329, 134, 745, 871, [
  [0, "#ffffffd0"],
  [0.31, "#bcf8ff52"],
  [0.76, "#83dfff0f"],
  [1, "#77dbff8c"],
])
c.lineWidth = 4
c.stroke()

const parts = Object.values(markPaths).map((d) => new Path2D(d))
const band = parts[0]
const cup = parts[1]
const mark = new Path2D()
for (const part of parts) mark.addPath(part)
c.translate(512, 502)
c.scale(5, 5)
c.translate(-64, -64)
c.fillStyle = "#0a37bf"
shadow(5, 30, 35, "#02085a9e", () => c.fill(mark))
shadow(2, 12, 12, "#101e80a8", () => c.fill(mark))
const vertical = (top, bottom, colors) =>
  linear(
    0,
    top,
    0,
    bottom,
    colors.map((color, i) => [i / (colors.length - 1), color]),
  )
const enamel = (path, paint, glint = "#ffffffbe") => {
  c.fillStyle = paint
  c.fill(path)
  c.strokeStyle = glint
  c.lineWidth = 0.42
  c.stroke(path)
}
// Curved headband, interior padding, polished rails and over-ear cushions.
enamel(band, vertical(4, 78, ["#ffffff", "#e2faff", "#f9ffff", "#8caef3", "#3656b7"]))
const lining = new Path2D(
  "M 11 75 C 10 31 31 11 64 11 C 97 11 118 31 117 75 L108 77 Q115 18 64 19 Q13 18 20 77 Z",
)
c.save()
c.clip(band)
enamel(lining, vertical(11, 75, ["#cde6ff", "#95bcff", "#658ee9", "#2140ad"]), "#f5ffff82")
c.restore()
const rail = new Path2D("M 5 54 C 6 29 28 5 64 5 C 28 8 12 29 9 54 Z")
const metal = new Path2D("M 5 57 L 17 53 L 19 72 L 7 79 Z")
const seam = new Path2D("M 19 65 C 14 78 23 112 37 123 L 44 124 L 58 113 L 42 53 Z")
const pad = new Path2D("M 25 62 C 18 66 21 79 25 94 C 29 109 33 122 43 121 L 63 118 L 44 51 Z")
const gloss = new Path2D(
  "M 27 66 C 23 69 26 82 30 96 C 32 103 35 112 38 115 C 33 101 29 83 29 76 Q 29 65 38 64 Q 32 61 27 66 Z",
)
for (const mirror of [false, true]) {
  c.save()
  if (mirror) {
    c.translate(128, 0)
    c.scale(-1, 1)
  }
  c.fillStyle = "#ffffffab"
  c.fill(rail)
  enamel(
    metal,
    linear(4, 64, 17, 62, [
      [0, "#5684cf"],
      [0.29, "#fcffff"],
      [0.5, "#e6f5ff"],
      [1, "#6395fd"],
    ]),
  )
  shadow(0, 11, 11, "#0e1a6677", () => c.fill(cup))
  enamel(
    cup,
    linear(2, 99, 25, 92, [
      [0, "#6693ff"],
      [0.12, "#98ceff"],
      [0.32, "#f3fbff"],
      [0.65, "#c3e5ff"],
      [1, "#688cdd"],
    ]),
  )
  c.clip(cup)
  c.fillStyle = vertical(64, 122, ["#ffffffed", "#ffffff30", "#2642cc00", "#042ec64d", "#0411a5b3"])
  c.fill(cup)
  c.fillStyle = "#214baf"
  c.fill(seam)
  enamel(
    pad,
    linear(20, 96, 52, 88, [
      [0, "#a3c8ff"],
      [0.27, "#f2faff"],
      [0.57, "#ffffff"],
      [0.85, "#e2f4ff"],
      [1, "#74aaff"],
    ]),
  )
  c.fillStyle = vertical(60, 122, ["#fffffffa", "#ffffff24", "#e8fbff11", "#a0bbff22", "#417dedbc"])
  c.fill(pad)
  c.fillStyle = "#ffffffc7"
  c.fill(gloss)
  c.restore()
}
// Three capsule meters make the mark distinct from the system audio item.
for (const [i, bar] of parts.slice(3).entries()) {
  const x = 48 + 16 * i
  c.fillStyle = "#8eb7ff"
  c.save()
  c.translate(0, 1.8)
  c.fill(bar)
  c.restore()
  enamel(
    bar,
    linear(x - 5, 0, x + 5, 0, [
      [0, "#b9efff"],
      [0.36, "white"],
      [0.75, "#f8ffff"],
      [1, "#abd5ff"],
    ]),
  )
}
mkdirSync("art", { recursive: true })
writeFileSync("art/Icon.png", icon.toBuffer("image/png"))
const template = createCanvas(36, 36),
  pen = template.getContext("2d")
pen.scale(36 / 128, 36 / 128)
pen.fillStyle = "black"
for (const part of parts) pen.fill(part)
writeFileSync("public/markTemplate@2x.png", template.toBuffer("image/png"))
