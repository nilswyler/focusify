export const focusBand = [200, 1000] as const
export const focusPreset = { hz: 16, amount: 2, depth: 0.36 } as const

export function modulation({ hz, depth, amount }: { hz: number; depth: number; amount: number }) {
  return { hz, depth: depth * (amount / 3) }
}
