# Focusify

An open-source music player for Apple Silicon Macs. Choose an activity and a style, then let a new instrumental score unfold for a timer, a set of work intervals or as long as you like. The music is generated locally. There are no accounts, subscriptions, ads or analytics.

Focusify is an independent project inspired by [Brain.fm](https://www.brain.fm/).

![The activity browser and player in Focusify](docs/desktop.png)

## Get started

Requires macOS 14.2 or later and an Apple Silicon Mac. See [Releases](https://github.com/nilswyler/focusify/releases) for builds. Open the disk image, drag **Focusify** to Applications and launch it. Early builds are ad-hoc signed and lack Apple notarization. macOS can block a downloaded copy. You can also [build locally](docs/Development.md).

- **Settings → Playback → Wider stereo** gently spreads instruments left and right. Turn it off for the original stereo placement at the same master level.
- **Start** offers Focus, Relax, Sleep and Meditate. Choose an activity to start its suggested instrument mix. Each track has its own generated artwork that stays with it in your library. The note button in the player changes style. Explore lets you filter all eight.
- **Menu bar** opens the compact player from the headphones with three bars. Navigation stays along the bottom. Use the downward chevron to browse, the miniature player to return, and the diagonal arrows to open the full window. Use **Window → Mini player** if space is tight in the menu bar. Right-click the status icon for transport and Quit. Closing the windows keeps the session running.
- **Repeat** loops the opening 512 bars of the composition. Enable it with the arrows to the left of Previous. The session timer keeps running, and a timed session still stops on schedule. Turn repeat off to keep the music evolving.
- **Track changes** are instant by default. Choose **Settings → Playback → Crossfade** to blend compositions for 0.5–8 seconds.
- **Timer** shows elapsed time with ∞ or time left in a timed session. Choose a preset, enter 1–720 minutes or try four 25-minute intervals separated by three 5-minute breaks. A soft chime marks the transitions and the music continues during breaks. Selecting a new duration or starting an activity resets the timer. Skipping compositions keeps it running.
- **Library** remembers the last 100 distinct compositions and up to 100 favorites. A heart saves the musical seed, activity and style. Reopening the app restores the session paused, near the last bar.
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

Preferences and listening history live in `~/Library/Application Support/focusify/session.json`. To reset, quit the app and move this file aside. The program uses no server or online music service.

[Development and testing](docs/Development.md) · [Listening room and music discovery](tools/listening/README.md) · [Audio design](docs/Audio.md) · [Sound credits](ASSETS.md) · [MIT license](LICENSE)

The artwork is original. The studio instrument recordings are from VSCO Community Edition. The interface uses Nunito and Lucide icons. Bundled third-party license texts are in the app’s Contents/Resources/Notices directory.
