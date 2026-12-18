# Recovering Focusify

## New Mac or empty disk

1. On an Apple Silicon Mac with macOS 14.2 or later, get the [disk image and checksum](https://github.com/nilswyler/focusify/releases/tag/v0.2.1). In the download directory run `shasum -a 256 -c focusify-0.2.1-arm64.dmg.sha256`. Install the verified app in Applications. This build is ad-hoc signed and is not notarized. You can also [build the source](Development.md) at tag `v0.2.1`.
2. Open Focusify. Allow about 2.1 GB of disk space for music and keep the app running. The window may be closed. The music downloads once from the v0.2.0 album release. In the library, check for 100 tracks starting with Copper Meridian.
3. If interrupted, launch again or choose **Retry**. A manually paused transfer stays paused until you choose **Resume**. If a numbered file conflicts, quit, move that file out of the Atlas folder and relaunch. Focusify never overwrites a conflicting track.

## Manual or offline installation

Save the DMG, album ZIP and both checksum files on another drive before going offline. [The album ZIP](https://github.com/nilswyler/focusify/releases/download/v0.2.0/focusify-atlas-1.zip) is a separate release asset. From its download directory run `shasum -a 256 -c focusify-atlas-1.zip.sha256` and compare the digest to the [manifest](../music/atlas.json). Extract the ZIP. With Focusify closed, place its Atlas folder in `~/Library/Application Support/focusify/`. Create the parent folder if needed. Keep any previous library elsewhere until you verify playback. The first track must be `Atlas/01.opus`, with no extra nested folder.

## Personal data

Before erasing a Mac, quit Focusify and privately back up `~/Library/Application Support/focusify/session.json` if you want your settings, favorites, listening history and current session. Copy this file back to the same location with Focusify closed. macOS permissions may need to be granted again. A public repository cannot restore personal data that was never uploaded.

## What the repository preserves

The Git tag preserves the app, native helpers, tests, artwork, generator, dependency lockfile, album metadata, release tooling and checksums. Releases preserve the downloadable app and finished recordings. Private research, raw studio sessions, lossless masters, third-party production libraries and personal settings are separate. You can restore the listening experience without these materials. The repository cannot regenerate the finished performances from source alone.

To rebuild the identical album ZIP from the original 100 Opus files, use Node 24, Python 3.11+ and ffprobe. Run `python3 scripts/album.py "$HOME/Library/Application Support/focusify/Atlas"` from the tagged checkout. It checks title, track number, duration, format and the pinned manifest. Preserve the exact credit text. For a different edition, use a new asset name, release tag and verified manifest. Never replace a pinned archive in place.
