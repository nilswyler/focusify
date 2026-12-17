# Building Focusify

Use an arm64 Mac with macOS 14.2+, a current Xcode command line toolchain, Git and Node 24 LTS with npm. The first install and packaging need network access to npm and Electron release archives. Runtime is offline. This procedure reproduces the build from locked dependencies, but timestamps, image layout and local signatures can change binary hashes.

```sh
git clone https://github.com/nilswyler/focusify.git
cd focusify
npm ci
npm run check
npm start
```

Use `npm run smoke` on a logged-in macOS desktop. It opens a temporary profile, briefly plays at 1%, tests the compact and full interfaces, hides the windows, checks the clock, then restarts. It expects no competing audio. Set `FOCUSIFY_TEST_NO_DUCK=1` for a UI-only run with ducking disabled in the temporary profile if other audio is playing. Set `SHOTS` to an existing directory to save screenshots. Set `CHROME_TEST=1` for a separate Chrome profile playing a low-level local tone, or `DUCK_FILE` to an absolute WAV path for an afplay interruption. Tests never change the system volume.

```sh
npm run package
hdiutil verify release/focusify-0.1.2-arm64.dmg
codesign --verify --deep --strict release/Focusify-darwin-arm64/Focusify.app
```

The packaging script stages compiled content only. It builds a conventional ICNS from the original PNG, bundles the native executables beside app.asar, collects notices, applies an ad-hoc signature and creates a drag-to-Applications DMG. It does not use a developer account. A public notarized build needs a separate release-signing process. To test a built executable, pass its absolute path as `FOCUSIFY_BIN` to `node scripts/smoke.mjs`. Quit other instances first.

## Code map

- `src/main` manages the menu-bar helper, window lifetime, application menu, IPC, persistence, ducking and shortcuts. Both user windows hide on close. A third window hosts only the audio graph. The main process persists allowlisted fields with a temporary file and rename.
- `src/shared` contains the catalog, state transitions, runtime validators and preload contract. IPC checks the sender and main frame. The sandboxed pages use an allowlisted local protocol and a restrictive content security policy. Permission requests, navigation and window creation are denied.
- `native/MenuBar.swift` hosts the AppKit status item. It receives just the optional timer and playback flag, sends a fixed set of actions and exits when the application closes its pipe. Set `FOCUSIFY_MENU_DIAGNOSTICS=1` to log the status item’s frame and visibility at startup.
- `native/Activity.swift` polls Core Audio process objects at 5 Hz. It excludes children of the host by following parent PIDs and reads output state without a tap. Lists are transient. The supervisor retries on failure, resets on wake and releases attenuation if the helper disappears.
- `src/ui` shares the React controls across both surfaces. The player draws a seeded three-dimensional mesh for each track, then reuses its raster while the music plays. Run `node scripts/art.mjs` to rebuild the Dock icon and macOS menu template from the same headphone paths used by the UI. Keep the sample license and bank index with the PCM.
- `src/audio` and `scripts/render.ts` share the same deterministic score and DSP. [Audio notes](Audio.md) cover analysis and render options.

## Release checks

CI runs linting, TypeScript, automated tests, Vite, Swift, signing and DMG verification on macOS. Before tagging, run the desktop smoke test and listen to several seeds. Check the actual status item on multiple displays, shortcut conflicts, system media ownership, login, sleep and wake, and routes including Bluetooth. Compare active and idle energy over equal intervals on battery. Do not infer battery life from CPU alone.
