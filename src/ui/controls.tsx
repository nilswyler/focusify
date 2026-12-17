import type { ReactNode } from "react"
import { Check, X } from "lucide-react"
import type { Prefs } from "../shared/state"
export const dispatch = window.focusify.command
export const change = (prefs: Partial<Prefs>) => dispatch({ prefs })
export function Icon({
  label,
  children,
  click,
  active = false,
}: {
  label: string
  children: ReactNode
  click: () => void
  active?: boolean
}) {
  return (
    <button
      type="button"
      className={`icon ${active ? "selected" : ""}`}
      title={label}
      aria-label={label}
      onClick={click}
    >
      {children}
    </button>
  )
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  return (
    <div className="veil">
      <button className="shade" type="button" aria-label="Dismiss" onClick={close} />
      <section className="sheet" aria-label={title}>
        <div className="row">
          <h2>{title}</h2>
          <Icon label="Close" click={close}>
            <X />
          </Icon>
        </div>
        {children}
      </section>
    </div>
  )
}
export function Choice({
  children,
  on,
  click,
}: {
  children: ReactNode
  on: boolean
  click: () => void
}) {
  return (
    <button type="button" className="choice row" aria-pressed={on} onClick={click}>
      {children}
      {on && <Check size={17} />}
    </button>
  )
}
