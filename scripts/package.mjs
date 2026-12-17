import { packager } from "@electron/packager"
import { cpSync, readFileSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { join, resolve } from "node:path"
const run = (file, ...args) => execFileSync(file, args, { stdio: "inherit" })
const read = (p) => JSON.parse(readFileSync(p, "utf8"))
const { name, version, productName, description, main, author, license } = read("package.json")
const electronVersion = read("node_modules/electron/package.json").version
const stage = resolve("build/stage"),
  iconset = resolve("build/AppIcon.iconset"),
  icon = resolve("build/AppIcon.icns")
const dmg = resolve("build/image")
for (const path of [stage, iconset, dmg]) {
  rmSync(path, { recursive: true, force: true })
  mkdirSync(path, { recursive: true })
}
for (const size of [16, 32, 128, 256, 512])
  for (const scale of [1, 2]) {
    const dimension = String(size * scale)
    run(
      "sips",
      "-z",
      dimension,
      dimension,
      "art/Icon.png",
      "--out",
      join(iconset, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`),
    )
  }
run("iconutil", "--convert", "icns", iconset, "-o", icon)
writeFileSync(
  join(stage, "package.json"),
  JSON.stringify({ name, productName, description, main, version, author, license }),
)
for (const dir of ["dist/main", "dist/web"]) cpSync(dir, join(stage, dir), { recursive: true })
const notices = resolve("build/Notices")
rmSync(notices, { recursive: true, force: true })
mkdirSync(notices, { recursive: true })
for (const path of [
  "LICENSE",
  "ASSETS.md",
  "licenses/CC0.txt",
  "node_modules/vite/LICENSE.md",
  ...[
    "electron",
    "react",
    "react-dom",
    "scheduler",
    "lucide-react",
    "@fontsource-variable/nunito",
    "zod",
  ].map((n) => `node_modules/${n}/LICENSE`),
]) {
  cpSync(path, join(notices, path.replaceAll("/", "-")))
}
const [result] = await packager({
  dir: stage,
  platform: "darwin",
  arch: "arm64",
  icon,
  overwrite: true,
  out: resolve("release"),
  name: productName,
  electronVersion,
  appBundleId: "org.focusify.desktop",
  appCategoryType: "public.app-category.music",
  extendInfo: { LSMinimumSystemVersion: "14.2.0" },
  extraResource: [
    resolve("dist/bin/activity"),
    resolve("dist/bin/focusify-menu"),
    resolve("dist/bin/markTemplate@2x.png"),
    notices,
  ],
  asar: true,
  prune: false,
  osxSign: false,
})
const bundle = join(result, `${productName}.app`)
// Packager unpacks the matching Electron archive even before the first dev launch.
cpSync(
  join(result, "LICENSES.chromium.html"),
  join(bundle, "Contents/Resources/Notices/LICENSES.chromium.html"),
)
run("codesign", "--force", "--deep", "--sign", "-", bundle)
run("codesign", "--verify", "--strict", "--deep", bundle)
run("ditto", bundle, join(dmg, `${productName}.app`))
symlinkSync("/Applications", join(dmg, "Applications"))
const path = resolve(`release/focusify-${version}-arm64.dmg`)
run(
  "hdiutil",
  "create",
  "-ov",
  "-format",
  "UDZO",
  "-fs",
  "HFS+",
  "-volname",
  productName,
  "-srcfolder",
  dmg,
  path,
)
run("hdiutil", "verify", path)
