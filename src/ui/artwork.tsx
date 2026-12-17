import { useLayoutEffect, useRef, type CSSProperties } from "react"
import type { Track } from "../shared/catalog"
import { artworkSeed, paintForm } from "./form"

type Size = "hero" | "preview" | "thumb"
const sky = [
  ["#0755eb", "#32c5ff"],
  ["#3547d8", "#72baff"],
  ["#005bd8", "#12cbdc"],
  ["#2d58ff", "#77c4ff"],
  ["#184ada", "#60d9ff"],
  ["#3a41ce", "#98acff"],
]
const widths = { hero: 760, preview: 320, thumb: 126 }
export function Artwork({ track, size }: { track: Track; size: Size }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const seed = artworkSeed(track)
  const width = widths[size]
  const [top, glow] = sky[(seed >>> 12) % sky.length]
  useLayoutEffect(() => {
    const node = canvas.current
    if (!node) return
    const draw = () => {
      const c = node.getContext("2d")
      if (!c) return
      // Supersample the silhouette so the metallic edge stays smooth on Retina displays.
      const scale = size === "thumb" ? 1 : 2
      const buffer = new OffscreenCanvas(node.width * scale, node.height * scale)
      const layer = buffer.getContext("2d")
      if (!layer) return
      const image = layer.createImageData(buffer.width, buffer.height)
      paintForm(image.data, buffer.width, buffer.height, seed)
      layer.putImageData(image, 0, 0)
      c.clearRect(0, 0, node.width, node.height)
      c.drawImage(buffer, 0, 0, node.width, node.height)
    }
    if (size === "hero") return draw()
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect()
        draw()
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [seed, size])
  return (
    <span
      className={`art ${size}`}
      style={{ "--sky": top, "--glow": glow } as CSSProperties}
      aria-hidden="true"
    >
      <canvas width={width} height={Math.round(width * 0.67)} ref={canvas} />
    </span>
  )
}
