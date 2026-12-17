import mark from "../../art/mark.json"

export function Headphones({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 128 128" width={size} height={size} fill="currentColor" aria-hidden="true">
      {Object.values(mark).map((d) => (
        <path d={d} key={d} />
      ))}
    </svg>
  )
}
export function Brand() {
  return (
    <strong className="brand">
      <Headphones />
      focusify
    </strong>
  )
}
