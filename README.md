# Focusify — offline focus music for Mac

Focusify is a **free, open-source Brain.fm alternative for macOS**. Start a session from your Mac menu bar and listen to instrumental music or nature sounds while you code, study or read. Set a Pomodoro timer or listen continuously. Focusify automatically lowers the music when a video or call starts.

The offline library includes **100 tracks across 20 genres and 23 moods**, with over 32 hours of audio. No account, subscription, ads or analytics.

**[Download Focusify for Apple Silicon](https://github.com/nilswyler/focusify/releases/latest)** · [Find music for your task](#focus-music-for-deep-work-and-studying) · [ADHD focus routines](#how-can-i-use-focusify-for-an-adhd-focus-routine) · [Build from source](docs/Development.md)

![Focusify on macOS with Deep Work selected, the ambient electronic player and session timer](docs/desktop.png)

## Focus music for deep work and studying

Choose **Start → Focus → Deep Work** for a mix of styles. For a more consistent sound, open **Library → Tracks**, clear any filters, type one of these searches and choose **Play all**. The next and previous buttons stay within your selection.

| Listening preference | Library search | First track | Tracks | Total time |
| --- | --- | --- | ---: | ---: |
| Steady electronic beats for coding | `deep work electronic` | Copper Meridian | 11 | 3:24:47 |
| Atmospheric music for writing | `deep work atmospheric` | Lantern Maps | 5 | 1:35:42 |
| Piano for studying | `learning piano` | Sunlit Landing | 2 | 0:37:14 |
| Lo-fi background music | `lofi` | Washed Denim | 5 | 1:35:32 |
| Rain and forest sounds for reading | `reading nature` | Coffee on the Porch | 2 | 0:43:00 |

Times are the combined lengths of the [Atlas recordings](src/shared/collection.ts) before crossfades. Search for `deep work` alone to play all 20 Deep Work tracks.

### How can I use Focusify for an ADHD focus routine?

If choosing a playlist makes it harder to get started, try one familiar track and a short timer. For example, search for **Drift Geometry**, click the heart to save it, then choose **10 min** in the player. Next time, start from **Library → Saved & recent**.

For a longer session, choose **Pomodoro** for four 25-minute work periods with five-minute breaks. A chime marks each change while the music continues. You can close the window and check the remaining time from the menu bar.

Focusify is a music player. Its effects on ADHD symptoms or attention have not been clinically established.

### How does Focusify compare with Brain.fm?

Focusify takes inspiration from [Brain.fm’s activity modes](https://www.brain.fm/blog/how-to-choose-brain-fm-mode). You can choose Focus, Relax, Sleep or Meditate, then pick an activity such as Deep Work or Reading. Focusify runs locally on Apple Silicon Macs with its own music library and [generative audio engine](docs/Audio.md). It is independent of Brain.fm and uses none of its recordings or services.

The [MIT license](LICENSE) covers the app code. The finished Atlas tracks are free to listen to in Focusify and have [separate terms](music/CREDITS.md).

## Get started

Requires **macOS 14.2 or later on Apple Silicon**. Download the DMG and checksum from the [latest release](https://github.com/nilswyler/focusify/releases/latest). [Verify the download](docs/Recovery.md), open the disk image, drag **Focusify** to Applications and launch it. Early builds are ad-hoc signed and lack Apple notarization. macOS can block a downloaded copy. You can also [build locally](docs/Development.md).

### Does Focusify work offline?

Yes. The built-in music generator works offline immediately. On first launch, Focusify also downloads [Atlas, Volume 1](https://github.com/nilswyler/focusify/releases/download/v0.2.0/focusify-atlas-1.zip) from GitHub Releases (a one-time 2.04 GB download of stereo Opus audio). After the download, all 100 tracks play offline.

**Pause** stops the transfer and **Resume** keeps completed tracks. If you are offline, use generated music and choose **Retry** when connected. Once the album is ready, it opens automatically unless you are playing music. In that case, choose **Open library** when ready to switch.

To reinstall or move to a new Mac, see [Recovery](docs/Recovery.md). A Git clone includes the player, catalogue, audio engine, checksums and build scripts. The finished album and installer are release assets.

## Playback controls

- **Settings → Playback → Wider stereo** gently spreads instruments left and right in generated music. Turn it off for the original stereo placement at the same master level.
- **Start** offers Focus, Relax, Sleep and Meditate. Choose an activity to start its matching tracks. Browse music and nature in Explore or search the Library by title, genre or mood. Without Atlas the app uses eight generated styles.
- **Menu bar** opens the compact player from the headphones with three bars. Navigation stays along the bottom. Use the downward chevron to browse, the miniature player to return, and the diagonal arrows to open the full window. Use **Window → Mini player** if space is tight in the menu bar. Right-click the status icon for transport and Quit. Closing the windows keeps the session running.
- **Repeat** replays the current track, or the opening 512 bars in generated mode. Enable it with the arrows to the left of Previous. The session timer keeps running, and a timed session still stops on schedule. Turn repeat off to keep the music evolving.
- **Track changes** are instant by default. Choose **Settings → Playback → Crossfade** to blend compositions for 0.5–8 seconds.
- **Timer** shows elapsed time with ∞ or time left in a timed session. Choose a preset, enter 1–720 minutes or try four 25-minute intervals separated by three 5-minute breaks. A soft chime marks the transitions and the music continues during breaks. Selecting a new duration or starting an activity resets the timer. Skipping compositions keeps it running.
- **Library** remembers the last 100 distinct compositions and up to 100 favorites. A heart saves the current selection. Reopening the app restores the session paused.
- **Modulation** adds an adjustable pulse to generated music. Focus starts at 16 Hz. Sleep uses a slow 0.5 Hz pulse when enabled. Compare Off, Low, Medium and High. Each listening mode remembers its own level, rate and maximum depth. The stereo mix and modulation in Atlas recordings are fixed.

### Automatic audio ducking for videos and calls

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
