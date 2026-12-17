// Streaming, interleaved stereo float PCM at 44.1 kHz on stdin and stdout.
// Leave gain and final peak management to the mastering pass.
import { once } from "node:events"
import { Headphones } from "../src/audio/headphones"
const stage = new Headphones(44100)
async function run() {
  let rest = Buffer.alloc(0)
  for await (const input of process.stdin) {
    const buffer = rest.length ? Buffer.concat([rest, input]) : input
    const end = buffer.length - (buffer.length % 8)
    for (let i = 0; i < end; i += 8) {
      stage.push(buffer.readFloatLE(i), buffer.readFloatLE(i + 4))
      buffer.writeFloatLE(stage.left, i)
      buffer.writeFloatLE(stage.right, i + 4)
    }
    rest = buffer.subarray(end)
    if (!process.stdout.write(buffer.subarray(0, end))) await once(process.stdout, "drain")
  }
  if (rest.length) throw Error("Incomplete stereo frame")
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
