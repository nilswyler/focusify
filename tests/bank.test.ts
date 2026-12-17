import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { loadBank } from "../src/audio/bank"
export const bytes = () => new Uint8Array(readFileSync("public/chamber.pcm")).buffer
test("all acoustic voices resolve and fail closed on truncation", () => {
  const bank = loadBank(bytes())
  for (const name of ["piano", "strings", "harp"] as const)
    for (let i = 46; i <= 82; i++) {
      const { root, samples } = bank(name, i)
      assert.ok(Math.abs(i - root) <= 2)
      assert.ok(samples.some((x) => x > 0.08))
    }
  assert.throws(() => loadBank(new ArrayBuffer(2)))
})
