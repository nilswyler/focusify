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
// the tile catches the same upper-left light as the folded letterform.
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

const stem = new Path2D(markPaths.stem)
const cross = new Path2D(markPaths.cross)
const mark = new Path2D()
mark.addPath(stem)
mark.addPath(cross)
c.translate(512, 502)
c.scale(5.25, 5.25)
c.translate(-64, -64)
c.fillStyle = "#0d47d3"
shadow(7, 26, 36, "#000867ae", () => c.fill(mark))
shadow(1, 7, 12, "#021e988e", () => c.fill(mark))
// The hooked ends turn away from the light. Give the ribbon a curved lip
// and a soft contact shadow where the stroke crosses the stem.
for (let i = 8; i > 0; i--) {
  c.save()
  c.translate(0, i / 2)
  c.fillStyle = linear(6, 60, 122, 80, [
    [0, "#4e81f4"],
    [0.28, "#b6eaff"],
    [0.62, "#6085ea"],
    [1, "#81d7ff"],
  ])
  c.fill(mark)
  c.restore()
}
c.fillStyle = linear(70, 6, 54, 122, [
  [0, "white"],
  [0.23, "#e4fcff"],
  [0.49, "#88b4f9"],
  [0.55, "#5085e7"],
  [0.77, "#f1faff"],
  [1, "#c6edff"],
])
c.fill(stem)
c.save()
c.clip(stem)
const top = new Path2D("M54 42 Q72 -4 101 39 L133 34 L121 -2 L54 -3Z")
c.fillStyle = linear(95, 8, 85, 37, [
  [0, "#ffffff"],
  [0.43, "#f5fbff"],
  [1, "#7fbbfa"],
])
c.fill(top)
const base = new Path2D("M 68 80 C 58 114 34 116 13 97 L 0 91 L 0 128 L 64 128 Z")
c.fillStyle = linear(35, 97, 28, 122, [
  [0, "#94cfff"],
  [0.65, "#e5ffff"],
  [1, "#ffffff"],
])
c.fill(base)
c.fillStyle = "#153397"
shadow(2, 13, 24, "#133689ac", () => c.fill(cross))
c.restore()
c.strokeStyle = "#ffffffad"
c.lineWidth = 0.65
c.stroke(stem)
c.fillStyle = linear(30, 43, 95, 80, [
  [0, "#bcfaff"],
  [0.28, "#ffffff"],
  [0.68, "#e3f9ff"],
  [1, "#a9dbff"],
])
c.fill(cross)
c.strokeStyle = "#ffffff"
c.stroke(cross)
mkdirSync("art", { recursive: true })
writeFileSync("art/Icon.png", icon.toBuffer("image/png"))

// Match the exact outline in the AppKit template and renderer wordmark.
const template = createCanvas(36, 36),
  pen = template.getContext("2d")
pen.scale(36 / 128, 36 / 128)
pen.fillStyle = "black"
pen.fill(stem)
pen.fill(cross)
writeFileSync("public/markTemplate@2x.png", template.toBuffer("image/png"))
