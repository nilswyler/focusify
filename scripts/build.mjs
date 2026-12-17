import { build } from "esbuild"
await build({
  entryPoints: ["src/main/index.ts", "src/main/preload.ts"],
  outdir: "dist/main",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  outExtension: { ".js": ".cjs" },
  external: ["electron"],
})
await build({
  entryPoints: ["src/audio/processor.ts"],
  outfile: "dist/web/stream.js",
  bundle: true,
  format: "esm",
  target: "es2022",
})
