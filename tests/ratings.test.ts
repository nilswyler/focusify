import assert from "node:assert/strict"
import { test } from "node:test"
import { ratingsStore, type Recording } from "../tools/listening/ratings"
test("ratings stay scoped to the current playlist and only keep stars and notes", () => {
  const { clean } = ratingsStore([{ id: "a" } as Recording], "test")
  const value = { stars: 3, note: "clear" }
  assert.deepEqual(clean({ a: { ...value, title: "ignored" } }), { a: value })
  for (const invalid of [
    null,
    [],
    { other: value },
    { a: { ...value, stars: 6 } },
    { a: { ...value, note: "x".repeat(701) } },
  ]) {
    assert.throws(() => clean(invalid))
  }
})
