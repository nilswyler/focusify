import type { Rectangle } from "electron"
export function placement(anchor: Rectangle, area: Rectangle) {
  const width = Math.min(392, area.width - 12),
    height = Math.min(690, area.height - 12)
  const x = Math.round(anchor.x + (anchor.width - width) / 2)
  return {
    x: Math.max(area.x + 6, Math.min(x, area.x + area.width - width - 6)),
    y: area.y + 6,
    width,
    height,
  }
}
