// Run on a blank offline page before opening the listening room.
import { build } from "esbuild"
import assert from "node:assert/strict"

export async function checkPulse(page) {
  const bundle = await build({
    stdin: {
      contents: `export { connectPulse, focusPulse } from "./tools/listening/pulse"
        export { PresenceBand, Tremolo } from "./src/audio/space"`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    globalName: "audioTest",
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const results = await page.evaluate(async () => {
    const { connectPulse, focusPulse, PresenceBand, Tremolo } = window.audioTest
    const measurements = []
    for (const rate of [44100, 48000]) {
      for (const level of [0, 1, 2, 3]) {
        const ctx = new OfflineAudioContext(2, rate, rate)
        const source = ctx.createBufferSource()
        const buf = ctx.createBuffer(2, rate, rate)
        for (const [channel, hz] of [447, 5500].entries()) {
          const x = buf.getChannelData(channel)
          for (let i = 0; i < rate; i++) x[i] = 0.5 * Math.cos((i * 2 * Math.PI * hz) / rate)
        }
        source.buffer = buf
        connectPulse(source, level)
        source.start()
        const output = await ctx.startRendering()
        const pulse = focusPulse(level)
        let error = 0
        for (const channel of [0, 1]) {
          const filter = new PresenceBand(rate, 200, 1000)
          const tremolo = new Tremolo(rate, pulse.hz, pulse.depth)
          const x = buf.getChannelData(channel)
          const y = output.getChannelData(channel)
          // Web Audio starts a sine at phase zero. Tremolo advances before returning.
          let delta = 0
          for (let i = 0; i < rate; i++) {
            error = Math.max(error, Math.abs(filter.process(x[i], delta) - y[i]))
            delta = tremolo.next(pulse)
          }
        }
        measurements.push({ level, depth: pulse.depth, error })
      }
    }
    return measurements
  })
  for (const result of results) {
    assert.equal(result.depth, result.level * 0.12)
    assert.ok(result.error <= (result.level === 0 ? 0 : 0.0001), JSON.stringify(result))
  }
}
