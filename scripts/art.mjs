import { createCanvas } from "@napi-rs/canvas"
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
for (const size of [36, 1024]) {
  const canvas = createCanvas(size, size),
    c = canvas.getContext("2d")
  c.scale(size / 1024, size / 1024)
  const tray = size === 36
  if (!tray) {
    c.fillStyle = gradient(c.createLinearGradient(390, 87, 558, 937), [
      [0, "#87daff"],
      [0.28, "#25b9ff"],
      [0.7, "#1463ff"],
      [1, "#052dec"],
    ])
    c.shadowBlur = 28
    c.shadowOffsetY = 14
    c.shadowColor = "#00276548"
    c.beginPath()
    c.roundRect(87, 87, 850, 850, 196)
    c.fill()
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    c.lineWidth = 6
    c.strokeStyle = "#ffffff57"
    c.stroke()
  }
  c.strokeStyle = tray ? "black" : "white"
  c.lineWidth = tray ? 84 : 74
  c.lineCap = "round"
  if (tray) {
    c.translate(-260, -260)
    c.scale(1.51, 1.51)
  }
  for (let i = 0; i < 5; i++) {
    const x = 260 + 126 * i,
      y = [112, 280, 472, 320, 126][i]
    c.beginPath()
    c.moveTo(x, 512 - y / 2 + 35)
    c.lineTo(x, 512 + y / 2 - 35)
    c.stroke()
  }
  mkdirSync("art", { recursive: true })
  writeFileSync(tray ? "public/markTemplate@2x.png" : "art/Icon.png", canvas.toBuffer("image/png"))
}
