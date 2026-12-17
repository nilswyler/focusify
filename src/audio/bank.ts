import index from "./bank.json"
export type Instrument = "harp" | "piano" | "strings"
export function loadBank(bytes: ArrayBuffer) {
  const pcm = new Int16Array(bytes)
  const entries = index.map((row) => {
    const [instrument, root, start, length] = row as [Instrument, number, number, number, string]
    if (start + length > pcm.length) throw new Error("Incomplete instrument bank")
    return {
      instrument,
      root,
      samples: Float32Array.from(pcm.subarray(start, start + length), (s) => s / 32768),
    }
  })
  return (name: Instrument, note: number) =>
    entries
      .filter((x) => x.instrument === name)
      .reduce((a, b) => (Math.abs(a.root - note) <= Math.abs(b.root - note) ? a : b))
}
export type Bank = ReturnType<typeof loadBank>
