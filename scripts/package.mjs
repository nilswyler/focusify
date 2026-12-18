import {
  flipFuses,
  FuseState,
  FuseVersion,
  FuseV1Options as Fuse,
  getCurrentFuseWire,
} from "@electron/fuses"
import { packager } from "@electron/packager"
import { cpSync, readFileSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { basename, join, resolve } from "node:path"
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
// Always ship the offline engine so first launch works without a network.
const notices = resolve("build/Notices")
rmSync(notices, { recursive: true, force: true })
mkdirSync(notices, { recursive: true })
for (const path of [
  "LICENSE",
  "ASSETS.md",
  "music/CREDITS.md",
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
  extendInfo: {
    LSMinimumSystemVersion: "14.2.0",
    NSAudioCaptureUsageDescription:
      "Focusify checks whether other apps are audible so music can resume after a pause. No audio is saved or shared.",
  },
  extraResource: [resolve("dist/bin/activity"), notices],
  asar: true,
  prune: false,
  osxSign: false,
})
const bundle = join(result, `${productName}.app`)
// Keep a single Launch Services identity across installs and upgrades.
const menu = join(bundle, "Contents/Helpers/Focusify Menu.app/Contents")
mkdirSync(join(menu, "MacOS"), { recursive: true })
mkdirSync(join(menu, "Resources"), { recursive: true })
cpSync("native/MenuInfo.plist", join(menu, "Info.plist"))
cpSync("dist/bin/focusify-menu", join(menu, "MacOS/FocusifyMenu"))
cpSync("dist/bin/markTemplate@2x.png", join(menu, "Resources/markTemplate@2x.png"))
cpSync(icon, join(menu, "Resources/AppIcon.icns"))
// Packager unpacks the matching Electron archive even before the first dev launch.
cpSync(
  join(result, "LICENSES.chromium.html"),
  join(bundle, "Contents/Resources/Notices/LICENSES.chromium.html"),
)
// Keep these changes before signing. Release binaries must only start the
// packaged application and verify the archive recorded by Electron Packager.
const policy = {
  [Fuse.RunAsNode]: false,
  [Fuse.EnableNodeOptionsEnvironmentVariable]: false,
  [Fuse.EnableNodeCliInspectArguments]: false,
  [Fuse.OnlyLoadAppFromAsar]: true,
  [Fuse.EnableEmbeddedAsarIntegrityValidation]: true,
  [Fuse.GrantFileProtocolExtraPrivileges]: false,
}
await flipFuses(bundle, { version: FuseVersion.V1, ...policy })
const actual = await getCurrentFuseWire(bundle)
for (const [key, enabled] of Object.entries(policy)) {
  if (actual[key] !== (enabled ? FuseState.ENABLE : FuseState.DISABLE))
    throw new Error(`Unexpected Electron security setting: ${Fuse[key]}`)
}
run("codesign", "--force", "--deep", "--sign", "-", bundle)
run("codesign", "--verify", "--strict", "--deep", bundle)
const path = resolve(`release/focusify-${version}-arm64.dmg`)
try {
  run("ditto", bundle, join(dmg, `${productName}.app`))
  symlinkSync("/Applications", join(dmg, "Applications"))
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
  const hash = createHash("sha256").update(readFileSync(path)).digest("hex")
  writeFileSync(`${path}.sha256`, `${hash}  ${basename(path)}\n`)
} finally {
  rmSync(dmg, { recursive: true, force: true })
}
