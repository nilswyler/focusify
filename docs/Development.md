# Building Focusify

Use an arm64 Mac with macOS 14.2+, a current Xcode command line toolchain, Git and Node 24 LTS with npm. The first install and packaging need network access to npm and Electron release archives. The first launch also downloads Atlas from GitHub Releases. Playback is local. This procedure reproduces the build from locked dependencies, but timestamps, image layout and local signatures can change binary hashes.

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
hdiutil verify release/focusify-0.2.1-arm64.dmg
node scripts/verify-app.mjs
```

The packaging script stages compiled content only. It builds a conventional ICNS from the original PNG, bundles the native executables beside app.asar, collects notices, applies an ad-hoc signature and creates a drag-to-Applications DMG. It does not use a developer account. A public notarized build needs a separate release-signing process. The signed app disables the Node inspector. Run the Playwright scripts against the development build. Use `node scripts/verify-app.mjs` on macOS to verify the packaged app’s signature, launch, graceful quit and isolated session save. The temporary profile skips the menu item and global shortcuts to avoid leaving test registrations on the Mac.

After testing, run `npm run install:mac` to replace and launch the build in /Applications. This maintainer command checks signatures, bundle IDs and versions, backs up the current session during the swap and refuses downgrades. On launch failure it can restore the previous app without opening it against an incompatible profile. After success it removes the staging copy and older versioned Focusify DMGs with matching SHA-256 files in this checkout. It never resets Control Center or scans unrelated installations.

## Code map

- `src/main` manages the menu-bar helper, window lifetime, application menu, IPC, persistence, ducking and shortcuts. Both user windows hide on close. A third window hosts only the audio graph. The main process persists allowlisted fields with a temporary file and rename.
- `src/shared` contains the catalog, state transitions, runtime validators and preload contract. IPC checks the sender and main frame. The sandboxed pages use an allowlisted local protocol and a restrictive content security policy. Permission requests, navigation and window creation are denied.
- `native/MenuBar.swift` hosts the AppKit status item. Packaged builds use a nested app with the stable identifier `org.focusify.desktop.menu`. It receives just the optional timer and playback flag, sends a fixed set of actions and exits when the application closes its pipe. Set `FOCUSIFY_MENU_DIAGNOSTICS=1` to log the status item’s frame and visibility at startup.
- `native/Activity.swift` polls Core Audio process objects every 150 ms, or every 50 ms while metering an output. It filters the host process tree and user exclusions before constructing any tap. The supervisor retries on failure, resets on wake and releases attenuation if the helper disappears.
- `native/LevelMeter.swift` uses an opt-in [Core Audio process tap](https://developer.apple.com/documentation/coreaudio/capturing-system-audio-with-core-audio-taps) and private aggregate device for eligible outputs only. The callback checks Float32 samples against an amplitude threshold of 0.000032 and retains timestamps for callback health and a 100 ms sound hold. It never copies the buffers. A process or default route change rebuilds the meter. Disabled detection starts no tap.
- `native/Detection.swift` matches the output process tree to IOKit display sleep assertions. A matching assertion can continue through silence without a time limit. This is a heuristic. Playback in a background tab may not keep the display awake, and an unrelated display assertion in the same app may last after pause. Without a matching signal, the detector bridges up to 1.8 seconds of quiet before the configured resume delay. The helper sends only status, busy, sounding and media flags. A matching display owner or dedicated player qualifies for immediate ducking. With level detection, a separate media tap distinguishes simultaneous sources so silent players cannot promote unrelated alerts. If this tap is unavailable with mixed sources, the regular delay applies. A hold without fresh sound cannot initiate ducking. Run `npm run test:native` for the timing cases.
- `src/ui` shares the React controls across both surfaces. The player draws a seeded three-dimensional mesh for each track, then reuses its raster while the music plays. Run `node scripts/art.mjs` to rebuild the Dock icon and macOS menu template from the same headphone paths used by the UI. Keep the sample license and bank index with the PCM.
- `src/audio` and `scripts/render.ts` share the same deterministic score and DSP. [Audio notes](Audio.md) cover analysis and render options.

## Restoring the album

See [Recovery](Recovery.md) for the independent app, music and session recovery paths. The app reads a stored ZIP as a byte stream. The main process requests the range starting at the first missing track, checks content ranges and SHA-256 against the embedded manifest and saves only numbered audio files. It never uses archive filenames to construct paths. On interruption, completed files stay in place and the unfinished track restarts. Normal launches with a complete collection skip the download.

For a clean install test use `node scripts/recovery.mjs` after building. This downloads the live album to a disposable profile, verifies every hash and tests playback before and after restarting. For a local archive use `npx tsx scripts/archive-check.mjs` to exercise cancellation, HTTP range resume and all 100 track hashes without contacting GitHub.

## Release checks

CI runs linting, TypeScript, automated tests, Vite, Swift, signing and DMG verification on macOS. Before tagging, run the desktop smoke test and listen to several seeds. Check the actual status item on multiple displays, shortcut conflicts, system media ownership, login, sleep and wake, and routes including Bluetooth. Test the optional detector with a local video containing sound followed by at least six seconds of silence. Verify that it stays lowered throughout the silence, releases after pause, and lowers again upon resuming mid-silence. Also check access denial, disabled detection, excluded applications and another audible player during a pause. Compare active and idle energy over equal intervals on battery. Do not infer battery life from CPU alone.
