import { hash, type Track } from "../shared/catalog"

export function artworkSeed(track: Track) {
  let seed = track.seed
  for (const letter of [track.mode, track.activity, track.genre].join("/"))
    seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619)
  return hash(seed)
}
const { sin, cos, PI, sqrt } = Math
const tau = 2 * PI
const colors = [
  [169, 118, 255],
  [106, 255, 247],
  [255, 200, 231],
  [103, 163, 255],
  [201, 255, 220],
  [255, 222, 175],
]

// Sweep a varying elliptical cross-section along a closed three-dimensional
// curve. The same mesh is used at every thumbnail and player resolution.
function surface(seed: number, rings: number, sides: number) {
  let sequence = seed
  const pick = () => hash(++sequence) / 4294967296
  const family = seed % 7
  const phase = tau * pick(),
    phase2 = tau * pick()
  const turn = (pick() - 0.5) * 1.4,
    tilt = pick() * 0.6 - 0.3
  const lobes = 3 + Math.floor(2 * pick())
  const thickness = 0.26 + pick() * 0.105
  const twist = 1 + Math.floor(pick() * 4) * 0.5
  const flute = 3 + Math.floor(pick() * 4)
  const points = new Float32Array(rings * sides * 3)
  function center(t: number) {
    const a = t + phase
    let x = cos(t),
      y = sin(t),
      z = 0.43 * sin(3 * t + phase)
    let radius = thickness
    if (family === 0) {
      const r = 0.88 + 0.13 * cos(lobes * t + phase)
      x *= r
      y *= r
      z = 0.3 * sin(lobes * t + phase)
    } else if (family === 1) {
      x = 1.22 * cos(t)
      y = 0.62 * sin(2 * t)
      z = 0.61 * sin(t)
    } else if (family === 2) {
      x = 0.83 * cos(2 * t) + 0.43 * cos(a)
      y = 0.83 * sin(2 * t) - 0.43 * sin(a)
      z = 0.46 * sin(3 * t + phase)
      radius *= 0.82
    } else if (family === 3) {
      x = cos(t) + 0.22 * cos(2 * t + phase)
      y = 0.81 * sin(t) + 0.2 * sin(2 * t + phase)
      z = 0.56 * cos(2 * t + phase2)
      radius *= 1.11
    } else if (family === 5) {
      x = 1.18 * cos(t)
      y = 0.57 * sin(3 * t)
      z = 0.42 * sin(2 * t)
      radius *= 0.7
    } else if (family === 6) {
      const r = 0.93 + 0.09 * cos(7 * t + phase)
      x *= r
      y *= r
      z = 0.25 * sin(7 * t + phase)
      radius *= 0.82
    } else {
      x = cos(t) + 0.095 * cos(4 * t + phase)
      y = sin(t) + 0.095 * sin(4 * t + phase)
      z = 0.32 * cos(3 * t + phase)
    }
    return { x, y, z, radius }
  }
  for (let i = 0; i < rings; i++) {
    const t = (tau * i) / rings
    const { x, y, z, radius } = center(t)
    const prev = center(t - 0.001),
      next = center(t + 0.001)
    const dx = next.x - prev.x,
      dy = next.y - prev.y,
      dz = next.z - prev.z
    const length = Math.hypot(dx, dy, dz)
    const planar = Math.hypot(dx, dy)
    const flat = family !== 1 && family !== 5
    const angle = family === 2 ? 2 * t : t
    const rx = flat ? cos(angle) : dy / planar,
      ry = flat ? sin(angle) : -dx / planar
    const slope = flat ? 0 : dz / length
    const roll = twist * t + phase2
    for (let j = 0; j < sides; j++) {
      const v = (tau * j) / sides
      const r = radius * (1 + 0.21 * sin(2 * t + phase)) * (1 + 0.018 * cos(2 * flute * v))
      const w = r * cos(v) * 1.32,
        h = r * sin(v) * 0.7
      const radial = w * cos(roll) - h * sin(roll)
      const binormal = w * sin(roll) + h * cos(roll)
      const u = x + rx * radial + ry * binormal * slope
      const f = z + binormal * sqrt(1 - slope * slope)
      const b = y + ry * radial - rx * binormal * slope
      const v1 = b * cos(tilt) - f * sin(tilt)
      const idx = 3 * (i * sides + j)
      points[idx] = 1.16 * (u * cos(turn) - v1 * sin(turn))
      points[idx + 1] = 0.86 * (u * sin(turn) + v1 * cos(turn))
      points[idx + 2] = b * sin(tilt) + f * cos(tilt)
    }
  }
  return { points, seam: Number.isInteger(twist) ? 0 : sides / 2 }
}

// Draw once on selection. Software depth buffering avoids persistent WebGL
// contexts in the menu, gallery and hidden desktop player.
export function paintForm(pixels: Uint8ClampedArray, width: number, height: number, seed: number) {
  const small = width < 200
  const rings = small ? 72 : 268,
    sides = small ? 28 : 108
  const { points: p, seam } = surface(seed, rings, sides)
  const z = new Float32Array(width * height).fill(-Infinity)
  const rgb = new Float32Array(p.length)
  const tint = colors[hash(seed + 17) % colors.length]
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity
  // A half turn joins the far end to the opposite point on the section.
  const at = (i: number, j: number) =>
    3 * (((i + rings) % rings) * sides + ((j + sides + (i < 0 || i >= rings ? seam : 0)) % sides))
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const k = at(i, j),
        l = at(i - 1, j),
        r = at(i + 1, j),
        a = at(i, j - 1),
        b = at(i, j + 1)
      minX = Math.min(minX, p[k])
      maxX = Math.max(maxX, p[k])
      minY = Math.min(minY, p[k + 1])
      maxY = Math.max(maxY, p[k + 1])
      const ux = p[r] - p[l],
        uy = p[r + 1] - p[l + 1],
        uz = p[r + 2] - p[l + 2]
      const vx = p[b] - p[a],
        vy = p[b + 1] - p[a + 1],
        vz = p[b + 2] - p[a + 2]
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx
      const inv = (nz < 0 ? -1 : 1) / Math.max(1e-8, sqrt(nx * nx + ny * ny + nz * nz))
      nx *= inv
      ny *= inv
      nz *= inv
      const shine = Math.max(0, 0.22 * nx - 0.58 * ny + 0.785 * nz) ** 12
      const edge = (1 - nz) ** 3
      const light = 0.55 - 0.35 * ny - 0.18 * nx + 0.12 * p[k + 2]
      const streak = sin(6.7 * (ny + 0.35 * nx) + nz * 2.2)
      const iridescence = (0.5 + 0.5 * cos(4 * nx + 2 * ny + nz + (seed % 17))) * 0.81
      const white = Math.min(0.98, 0.1 + 0.78 * shine + 0.9 * edge + 0.49 * Math.max(0, streak) ** 5)
      for (let m = 0; m < 3; m++) {
        const base = m === 0 ? 31 : m === 1 ? 175 : 255
        const hue = base + (tint[m] - base) * iridescence
        const shaded = hue * (0.38 + 0.74 * light) + (m === 2 ? 48 : 0)
        rgb[k + m] = shaded * (1 - white) + 255 * white
      }
    }
  const s = 0.964 * Math.min(width / (maxX - minX), height / (maxY - minY))
  for (let k = 0; k < p.length; k += 3) {
    p[k] = (p[k] - (maxX + minX) * 0.5) * s + width * 0.5
    p[k + 1] = (p[k + 1] - (maxY + minY) * 0.5) * s + height * 0.5
  }
  function triangle(a: number, b: number, c: number) {
    const ax = p[a],
      ay = p[a + 1],
      bx = p[b],
      by = p[b + 1],
      cx = p[c],
      cy = p[c + 1]
    const x0 = Math.ceil(Math.min(ax, bx, cx)),
      x1 = Math.max(ax, bx, cx)
    const y0 = Math.ceil(Math.min(ay, by, cy)),
      y1 = Math.max(ay, by, cy)
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (Math.abs(det) < 1e-7) return
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det
        const w = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / det
        const u = 1 - v - w
        if (Math.min(u, v, w) < -1e-5) continue
        const id = y * width + x
        const depth = u * p[a + 2] + v * p[b + 2] + w * p[c + 2]
        if (depth < z[id]) continue
        z[id] = depth
        for (let m = 0; m < 3; m++) pixels[id * 4 + m] = u * rgb[a + m] + v * rgb[b + m] + w * rgb[c + m]
        pixels[id * 4 + 3] = 255
      }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const a = at(i, j),
        b = at(i + 1, j),
        c = at(i + 1, j + 1),
        d = at(i, j + 1)
      triangle(a, b, c)
      triangle(a, c, d)
    }
}
