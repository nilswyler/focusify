import mark from "../../art/mark.json"

export function Brand() {
  return (
    <strong className="brand">
      <svg viewBox="0 0 128 128" width="26" height="26" fill="currentColor" aria-hidden="true">
        <path d={mark.stem} />
        <path d={mark.cross} />
      </svg>
      focusify
    </strong>
  )
}
