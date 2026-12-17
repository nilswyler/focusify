# Focusify Listening Room

Compare 30 instrumental previews across 15 styles in a separate offline player. Each style has two arrangements with different harmony, instrumentation or rhythm. The room has its own browser storage and leaves the installed app, its library and its settings alone.

## Listen and rate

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
3. `score.py` defines the pieces, chord cycles, motifs, drum patterns and mix choices. `sound.py` combines original synthesis with acoustic instruments and selected recordings. Filtered delays, stereo room responses and gentle tremolo on selected layers shape the mix. These are listening choices. There are no claims about cognitive effects.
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
