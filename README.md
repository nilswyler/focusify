# Focusify

An open-source music player for Apple Silicon Macs. Choose an activity and a style, then let a new instrumental score unfold for a timer, a set of work intervals or as long as you like. Focusify plays 100 offline tracks across 20 genres and 23 moods. The built-in generator is available while the album downloads. There are no accounts, subscriptions, ads or analytics.

Focusify is an independent project inspired by [Brain.fm](https://www.brain.fm/).

![The activity browser and player in Focusify](docs/desktop.png)

## Get started

Requires macOS 14.2 or later and an Apple Silicon Mac. See [Releases](https://github.com/nilswyler/focusify/releases) for builds. Open the disk image, drag **Focusify** to Applications and launch it. Early builds are ad-hoc signed and lack Apple notarization. macOS can block a downloaded copy. You can also [build locally](docs/Development.md).

### First launch

Focusify automatically downloads [Atlas, Volume 1](https://github.com/nilswyler/focusify/releases/download/v0.2.0/focusify-atlas-1.zip) from GitHub Releases on first launch (2.04 GB, about 32 hours of stereo Opus audio). **Pause** stops the transfer and **Resume** keeps completed tracks. If you are offline, use generated music and choose **Retry** when connected. Once the album is ready, it opens automatically unless you are playing music. In that case, choose **Open library** when ready to switch. After setup, playback works offline.

To reinstall or move to a new Mac, see [Recovery](docs/Recovery.md). A Git clone includes the player, catalogue, audio engine, checksums and build scripts. The finished album and installer are release assets.

### Listening

- **Settings → Playback → Wider stereo** gently spreads instruments left and right. Turn it off for the original stereo placement at the same master level.
- **Start** offers Focus, Relax, Sleep and Meditate. Choose an activity to start its matching tracks. Browse music and nature in Explore or search the Library by title, genre or mood. Without Atlas the app uses eight generated styles.
- **Menu bar** opens the compact player from the headphones with three bars. Navigation stays along the bottom. Use the downward chevron to browse, the miniature player to return, and the diagonal arrows to open the full window. Use **Window → Mini player** if space is tight in the menu bar. Right-click the status icon for transport and Quit. Closing the windows keeps the session running.
- **Repeat** replays the current track, or the opening 512 bars in generated mode. Enable it with the arrows to the left of Previous. The session timer keeps running, and a timed session still stops on schedule. Turn repeat off to keep the music evolving.
- **Track changes** are instant by default. Choose **Settings → Playback → Crossfade** to blend compositions for 0.5–8 seconds.
- **Timer** shows elapsed time with ∞ or time left in a timed session. Choose a preset, enter 1–720 minutes or try four 25-minute intervals separated by three 5-minute breaks. A soft chime marks the transitions and the music continues during breaks. Selecting a new duration or starting an activity resets the timer. Skipping compositions keeps it running.
- **Library** remembers the last 100 distinct compositions and up to 100 favorites. A heart saves the current selection. Reopening the app restores the session paused.
- **Modulation** adds an adjustable pulse to a range of frequencies in the mix. Focus starts at 16 Hz. Sleep uses a slow 0.5 Hz pulse when enabled. Compare Off, Low, Medium and High. Each listening mode remembers its own level, rate and maximum depth. These controls change the sound. No cognitive or medical outcome has been established for Focusify.

### When another app plays sound

Focusify ignores known macOS notification processes. Recognized media players and detected videos trigger ducking as soon as playback is detected. Other sounds must persist for 500 ms by default. Change **Other sounds delay** in Settings to adjust this threshold. A browser tab without a playback signal uses this delay. Alerts sent directly by apps can still trigger ducking if they last long enough.

By default the music fades to 10% of your chosen volume over 300 ms. After two quiet seconds it returns over 800 ms. Settings lets you change every value, pause instead, disable detection or exclude comma-separated fragments of process or bundle names. For example, enter `chrome, zoom` to ignore matching processes.

By default, Focusify checks which apps have active output streams. A paused player can leave a silent stream open. Exclusions apply to the process sending sound, which can be a browser helper.

**Settings → Other audio → Detect silent streams** is optional and off by default. With this enabled, macOS may ask for **System Audio Recording** access when another app plays sound. Focusify checks samples of other apps’ output in memory. It never uses the microphone, saves a recording or sends audio anywhere. The player receives only detection status and playback flags. Turn the setting off to return to stream activity alone.

When the player keeps the display awake, Focusify can stay lowered through silent scenes and respond when the video pauses. Apps without this signal get a short grace period for quiet passages. Long silences in those apps can still sound like a pause. If access is denied or levels cannot be verified, Focusify uses stream activity. If even that is unavailable, Settings shows a warning and you can still use manual volume and pause.

### Keys

| Action | Default |
| --- | --- |
| Play or pause globally | ⌘ ⌥ Space |
| Previous or next globally | ⌘ ⌥ ← or → |
| Play or pause in the window | ⌘ P |
| Previous or next in the window | ⌘ ← or → |
| Mini player in the window | ⇧ ⌘ M |
| Settings | ⌘ , |
| Quit | ⌘ Q |

Use **Settings → Global shortcuts** to reassign or clear a shortcut. Keyboard Delete clears the focused field. macOS or another app can reserve a combination. The app also offers system media commands through Media Session.

## Local data and credits

Preferences and listening history live in `~/Library/Application Support/focusify/session.json`. To reset, quit the app and move this file aside. The download contacts GitHub and its release CDN, which receive normal network request information including your IP address. Focusify does not send your session, favorites or audio. There is no online playback service.

[Development and testing](docs/Development.md) · [Listening room and music discovery](tools/listening/README.md) · [Audio design](docs/Audio.md) · [Sound credits](ASSETS.md) · [MIT license](LICENSE)

The artwork is original. The offline generator uses VSCO Community Edition. The finished [Atlas soundtrack has separate credits and terms](music/CREDITS.md). The interface uses Nunito and Lucide icons. Bundled third-party license texts are in the app’s Contents/Resources/Notices directory.
