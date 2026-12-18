# Focusify Listening Room

Audition an independent collection of recordings or compare 30 instrumental previews across 15 styles in a separate offline player. In the 30-preview collection, each style has two arrangements with different harmony, instrumentation or rhythm. The room has its own browser storage and leaves the installed app, its library and its settings alone.

## Audition a recording library

Open the collection’s `index.html` in Chrome. **Style tour** samples up to 30 seconds of the first visible recording in each style. **End tour** lets the current track play on. Filter by activity, style, mood or length before starting a tour. Click any title outside the tour for full playback or use **Midpoint** to skip the introduction.

Use keys **1–5** to rate a track and **0** to clear it. **Ratings → Export ratings** saves `focusify-recording-ratings.json`. Keep a backup before changing browsers or moving the player. The recording library and the original paired previews use separate feedback files. Neither changes desktop playback.

## Compare paired previews

Open `index.html` in a regular Chrome window. Keep the `media` folder beside it. Start with **Blue Orbit**, then press **B** to hear **Vector Field** at the same elapsed time. The tempos differ, so the beats may land at different times.

| Control | Action |
| --- | --- |
| Space | Play or pause |
| ← / → | Previous or next preview in the filtered list |
| A / B | Switch within the current pair at the current time |
| 1–5 / 0 | Rate or clear a rating |
| R | Repeat the current preview |
| Waveform | Seek within a preview |
| Info | Read the arrangement details and recording credits |

Try one pass with a consistent volume. After a minute of working, ask whether you would keep the track on for another half hour. A note such as “keep the bass, soften the rim hits” helps distinguish a mix problem from a style preference. **Unrated** shows the remaining tracks and **Top rated** shows four- and five-star picks. Previews advance automatically until the end of the filtered list.

Ratings and notes save as you edit them. Keep using the same browser profile and file path. Local file storage can vary by browser and may be cleared when you close a private window or move the player. **Ratings → Export ratings** saves `focusify-ratings.json`. Export before moving or deleting the folder. Import asks before replacing feedback. The player never uploads anything. Only opening a source credit takes you online.

## Build a collection

Use Node.js 24, Python 3.13, curl, FFmpeg with libmp3lame, and the repository's checked-in chamber samples. Run these commands from the repository root. The example stores downloaded audio, analysis and finished work outside the checkout.

```sh
npm ci
WORK="$HOME/Music/Focusify Listening Room"
python3.13 -m venv "$WORK/venv"
PY="$WORK/venv/bin/python"
"$PY" -m pip install -r tools/listening/requirements.txt
"$PY" tools/listening/discover.py "$WORK" --fetch
"$PY" tools/listening/features.py "$WORK"
"$PY" tools/listening/render.py "$WORK" --jobs 3
node tools/listening/build.mjs "$WORK"
open -a "Google Chrome" "$WORK/index.html"
```

Discovery needs network access for the first run. It caches the catalog snapshots and fetches the selected files only. Use a new workspace after changing source revisions. Rerun the render with `--only 1 2` to revise a pair and rebuild the HTML. Use `--jobs 1` on a machine with limited memory. The scores use deterministic seeds. Package and encoder versions can affect exact output bytes.

To make a portable ZIP, rebuild the HTML first, then run the following command with an unused output filename. Unzip it before playback. The archive contains the player, 30 MP3s, credits and licenses. It excludes research data, source samples, analysis results and ratings.

```sh
"$PY" tools/listening/pack.py "$WORK" "$HOME/Music/Focusify-Listening-Room.zip"
```

## How discovery works

1. `discover.py` indexes pinned catalogs in `catalog.jsonl`. Each entry carries a creator, source, declared terms and review status. A separate allowlist selects instruments, field recordings and two music tracks marked CC0. Downloads must match a pinned Git blob or SHA-256. `provenance.jsonl` records the selected sources and hashes. These checks establish file identity. Verify upstream rights, especially for newly proposed recordings, before releasing a collection.
2. `features.py` checks each selected file again, decodes to 44.1 kHz and prepares a local sample bank. `features.jsonl` includes level, spectrum and dynamics. Longer recordings get envelope peaks, onset periodicity and a rough key estimate. Tempo estimates can be off by a factor of two. The player displays the score tempo.
3. `pieces.py` defines the pieces and mix settings. `score.py` develops the chord cycles, motifs and drum patterns. `sound.py` combines original synthesis with acoustic instruments and selected recordings. Filtered delays, stereo room responses and gentle tremolo on selected layers shape the mix. These are listening choices. There are no claims about cognitive effects.
4. `render.py` measures each arrangement, matches loudness and analyzes the encoded 256 kbps stereo MP3. `media/NN.json` preserves its inputs, waveform, level measurements and checksum. The player build verifies the 15 pairs, files, source declarations, loudness within 0.35 LU of −19 LUFS and true peak below −0.9 dBTP.
5. `review.py` searches metadata and summarizes a ratings export. Unrated pieces do not count toward a style average. A style with only one rating has less evidence than a fully rated pair. The optional research lookup ranks leads by tag overlap, shows at most one result per creator and skips tagged vocals and many restrictive licenses. Matching tags do not guarantee an instrumental or musically suitable track. No search result is automatically imported.

```sh
"$PY" tools/listening/review.py "$WORK" --find "ambient"
"$PY" tools/listening/review.py "$WORK" --find "guitar nylon" --limit 5
"$PY" tools/listening/review.py "$WORK" --ratings "$HOME/Downloads/focusify-ratings.json"
```

## Source boundaries

- The instrument palette draws on [VCSL](https://github.com/sgossner/VCSL), [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums), the piano and guitars from [Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound), and the [app's chamber recordings](../../ASSETS.md). The field recordings come from CC0 entries in [Leminno's catalog](https://github.com/Leminno-org/ambient-sounds-library). Each preview credits the specific sources it uses.
- **Polar Drift** incorporates part of [Steller Dreams by Synth-thetic](https://opengameart.org/content/steller-dreams). **Tidal Pool** incorporates part of [Osmotic Memory by Tsorthan Grove](https://opengameart.org/content/osmotic-memory). Both source pages declare [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The other arrangements use synthesis, individual instrument samples or field recordings.
- [Open Lo-Fi](https://github.com/btahir/open-lofi) appears only as review leads. Its audio is excluded from the download selection.
- Optional **noncommercial research only**. [MTG-Jamendo](https://github.com/MTG/mtg-jamendo-dataset#license) by Bogdanov et al. provides metadata under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The research option filters and joins titles, tags and license records into a separate private index. No audio from that dataset is fetched. Keep the index and results out of product builds and published artifacts. Individual audio terms are separate. Consult the linked dataset terms before use.

For eligible research, the last command below suggests leads for up to three styles with averages of at least four stars.

```sh
"$PY" tools/listening/discover.py "$WORK" --research
"$PY" tools/listening/review.py "$WORK" --research --style "Deep pulse"
"$PY" tools/listening/review.py "$WORK" --research --ratings "$HOME/Downloads/focusify-ratings.json"
```

## Verify

The Python tests use synthetic signals and metadata. The browser test requires a built collection and Google Chrome. It uses a muted, temporary offline profile, checks all 30 files and tests comparison, seeking, persistence, ratings export and import, filtering and compact layouts. The real browser profile is untouched.

```sh
"$PY" -m unittest discover -s tools/listening
npm run lint && npm run typecheck
node tools/listening/smoke.mjs "$WORK"
```


## Build a recording library

Use the same Python environment and FFmpeg installation as above. Keep your selection, assets and output outside the checkout. Create a private `selection.json` array with one object per recording. Each object needs these fields.

- `id` uses 1–60 lowercase ASCII letters, digits or hyphens. Keep it stable across listening sessions.
- `original` names an audio file in the input directory. `sha256` is the hex digest of that file.
- `artist`, `title`, `style` and `kind` supply the display details. Use `Music` or `Nature` for `kind`.
- `activities` is a nonempty array drawn from Focus, Relax, Sleep and Meditate. `moods` is a nonempty array of editorial tags.
- `license` must be `CC0-1.0`. `source` is the public HTTPS rights or credit page. An optional `catalog` links to a separate directory listing.

Check the recording and composition rights at the source before selecting a file. A catalog tag or matching checksum cannot establish ownership. Exclude ambiguous claims and review conflicting file metadata. The encoder uses a single gain adjustment, then measures the 128 kbps stereo MP3 and checks its duration, level and peak. It preserves the performance without adding percussion, looping or time stretching.

```sh
ROOT="$HOME/Music/Recording Auditions"
OUT="$ROOT/room"
"$PY" tools/listening/recordings.py "$ROOT/selection.json" "$ROOT/originals" "$OUT"
node tools/listening/build.mjs "$OUT" --recordings
node tools/listening/smoke.mjs "$OUT" --recordings
"$PY" tools/listening/pack.py "$OUT" "$ROOT/recordings.zip" --recordings
# After exporting feedback from the room
"$PY" tools/listening/review.py "$OUT" --recordings --ratings "$HOME/Downloads/focusify-recording-ratings.json"
```

The archive contains the player, indexed media, credits, licenses, an M3U8 playlist and two searchable catalogs. The SQLite tables `tracks`, `activities` and `moods` join on `id`. The JSON catalog also contains waveform bins and measured levels. The packer verifies hashes and only includes listed files. Unpack the archive before opening the player.

## Review a full-length mix

Use **15 to 30 minutes per finished track**. Short audition clips serve as references for the sound. Listen to the complete arrangement for changes in rhythm, harmony and density. Keep a recognizable pulse or texture throughout, vary individual parts gradually and avoid sudden breaks, harsh clashes and obvious restarts. Keep one-star rejections out of the selection. Leave unrated recordings undecided.

```sh
"$PY" tools/listening/continuity.py --require-length "$ROOT/mix.mp3"
```

The command counts decoded frames and fails for mixes outside the inclusive duration range. Omit `--require-length` to compare a source and an edit. The analysis compares adjacent four-second windows at one-second intervals, skipping the first and last 16 seconds to allow for fades. It reports changes in level and in the share of energy across eight frequency bands. A value of 1 for band share means a complete redistribution. Use the timestamps to audition the largest shifts. Small changes alone cannot establish that a track develops musically or that its harmonies sound pleasant.

## Compare stereo width

The optional comparison player switches mixes at the current position. Press **A** for the original stereo and **B** for slightly wider instrument placement. Width tests keep their ratings separate from earlier headphone tests. Use the exported ratings file with the same collection when running `review.py`.

For a comparison, use a separate recording directory. Each catalog entry sets `variant` to `"width"`, references the wider MP3 as its main file and includes a `stereo` object with `file` set to `stereo/<id>.mp3`, plus `sha256`, `seconds`, and `measurements` containing `lufs` and `truePeak`. The player builder checks both hashes, a duration difference below 50 ms, and loudness within 0.25 LU. Use the same arrangement, start point and mastering chain in both versions. Check the decoded output of each encoder and include source credits. The normal build, smoke test and pack commands with `--recordings` handle comparisons.

## Audition full arrangements

Use a separate folder for a small set of 15–30 minute stereo mixes. In each recording entry set `variant` to `"arrangement"`, include `sourceTitle` and `bpm`, and omit the alternate `stereo` object. List sampled instruments under `instruments` with `who`, an HTTPS `link` and `license` set to `"CC0-1.0"`. Verify each source and retain its license before building. The builder embeds the MP3s in the offline HTML and writes the source credits alongside it.

Run the build and smoke commands above with `--recordings`. **Play excerpts** plays 30 seconds per selection starting at `excerptSeconds` or 42% of the way through each piece. Choose a title to hear the whole arrangement. The player starts paused with modulation off. Press **M** to cycle the four settings. Ratings use a separate `focusify-arrangement-ratings.json` export.

## Compare a centered synth with stereo voices

Use `variant` set to `"voices"` for a comparison with fixed instrument positions. Keep the backing and all time envelopes identical. A uses the mean of the added voice pair in both channels. B uses the two separately rendered channels. Put A under `stereo/` and B under `media/`. The player opens paused on B with modulation off. Press **A** or **B** to switch and **M** to cycle the four modulation settings.

`voices.voice` renders a pitched part from the phase of a single note. Both channels share the fundamental. Each has its own harmonic amplitudes and phases, with matched energy. Use one key per voice across render blocks and one envelope for the pair. The oscillator adds no pan automation, interchannel delays or room processing.

```python
import numpy as np
from voices import voice

rate, pitch = 44100, 220
t = np.arange(rate * 4) / rate
gate = np.minimum(1, t / 0.06) * np.minimum(1, (4 - t) / 0.45)
pair = 0.12 * gate[:, None] * voice(2 * np.pi * pitch * t, pitch, rate, key=27)
centered = np.repeat(pair.mean(axis=1, keepdims=True), 2, axis=1)
```

To check the mix before mastering, confirm that collapsing A and B to mono gives the same samples. Compare channel balance over time as well as width. A strong side signal can come from moving a mono instrument across the stereo field. A changing balance alone cannot establish stereo instrument design.

## Audition stereo movement and modulation

Use the comparison layout above with `variant` set to `"motion"`. Put the original stereo mix in `stereo/` and the moving mix in `media/`. Give upper voices separate pan curves and keep the low end stable. Leave modulation out of both renders. Compare placement with modulation off first.

The player embeds the verified MP3s so that Chrome can process them offline with Web Audio. Opening an ordinary local media URL through a Web Audio source can yield silence. Use small batches because embedding increases HTML size. Keep the credits and license files with the player. Ratings for motion tests use their own collection.

- **A** selects the original mix. **B** switches to Motion at the same time.
- **M** cycles Off, Low, Medium and High. Both mixes start with the same High preset. Switching the amount keeps the playhead and oscillator running.
- The app and the player share the 16 Hz Focus preset and 200–1000 Hz band. The depth control goes from 0 to 36% in steps of 12%. The preview uses the decoded master and 1 dB of gain reduction across all settings. Check peak headroom for new masters before auditioning them. The preview omits the app's final synthesizer saturation stage.
- The browser smoke test compares both channels against the desktop filter at 44.1 and 48 kHz, then verifies the local media signal, live controls, A/B position and rating export.

## Screen stereo sources before arranging

Run this on the reviewed source files before normalizing or converting channel counts.

```sh
"$PY" tools/listening/stereo.py "$ROOT/selection.json" "$ROOT/originals" > "$ROOT/stereo.json"
```

The report separates mono files, identical channels, silent channels and very narrow mixes. A side-to-mid energy ratio of −24 dB or less triggers the narrow flag. Negative correlation calls for a mono listening check. These are screening heuristics. The measurements cannot establish how a producer recorded or mixed the music.

For movement, `balanceSpanDb` measures the 10th to 90th percentile range of left/right level differences from 180 to 7500 Hz. It uses quarter-second windows within 30 dB of the strongest window. Low values can also occur in spacious mixes with steady channel balance. Audition before choosing or rejecting a recording.
