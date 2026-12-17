# Inside the music

## From seed to notes

Each composition combines a seed, listening mode, activity and style. A counter-based hash selects a tonal center, a progression family and a short melodic contour. A local stream of variations controls timing, velocity, omissions and placement. The score is indexed by bar so a renderer can resume without generating the entire past. A restart begins at the nearest preceding bar, without recreating previous room tails.

Chords change every two bars. Six-note contours map to changing chord tones. Phrases answer each other with rests and register changes. Sixteen-bar sections vary the instrumentation and progression, and eight 64-bar movements change register, key and density over a longer arc. At 84 BPM, 512 bars take about 24 minutes. Slow modes take longer. Later arcs use new choices. The generative grammar reuses material deliberately. Repeat sends the score back to the first bar at the end of a 512-bar arc. Notes and room tails continue through the transition, and the session clock is independent.

| Style | Main voices |
| --- | --- |
| Ambient electronic | Detuned additive chords, soft tine and occasional percussion |
| Deep atmospheric | Low, slow five-voice clouds and sparse upper notes |
| Cinematic | Bowed strings, harp, piano and bass swells |
| Minimal electronic | Short FM bells, a regular kick and filtered noise percussion |
| Piano | Sampled upright with rolled lower chords and a right-hand melody |
| Lo-fi | Tine chords, swung hats and a softened top end |
| Classical | Chamber strings, broken harp figures and a sampled piano foundation |
| Nature | Independent filtered surf swells across the stereo field, harp and pad |

## Signal path

The hidden renderer loads a local PCM bank into an AudioWorklet. Voices start on integer sample frames. Individual envelopes soften the edges. A tone filter feeds four damped feedback lines with an orthogonal mixing matrix and two cross-channel delays.

Headphone space feeds two differently timed diffusion paths through mirrored [KEMAR ear responses](../ASSETS.md). The direct sound remains present. A pair of high-pass stages keeps sub-bass out of the reflections, and the original bass image narrows slightly. The 128-tap filters model lateral reflections at ±85° at 44.1 kHz. The switch fades the effect in or out without restarting the score. These are generic ear measurements. The perceived direction and distance will vary by listener and hardware.

A continuously running sinusoidal oscillator applies a gain change to a broad band in each channel of the room mix. We use a second-order bandpass, with a single peak at the geometric mean of the band edges. The wet increment is added to the dry signal. Off adds zero and the filter remains warm. Both sides share a phase to keep the stereo image stable. A one-pole smoother handles changes to rate and depth. Style trims and a bounded soft clipper finish the signal path.

| Preset | Rate | Approximate band | Low | Medium | High |
| --- | --- | --- | --- | --- | --- |
| Focus | 16 Hz | 200–1,000 Hz | 12% | 24% | 36% |
| Relax | 3 Hz | 120–850 Hz | 6% | 12% | 18% |
| Sleep | 0.5 Hz | 70–500 Hz | 8% | 16% | 24% |
| Meditate | 1.5 Hz | 120–850 Hz | 5% | 10% | 15% |

The levels specify peak amplitude deviation at band center before limiting. A 24% setting ranges from 0.76 to 1.24 on a steady tone at the center. Actual envelope spectra depend on instrumentation and mix. The rate and maximum depth can be adjusted per mode. There is no brainwave timeline, musical onset tracking or listener sensing.

Track changes are instant by default, with a 4 ms raised-cosine splice to suppress clicks. An optional crossfade extends the overlap of the two engines to 0.5–8 seconds. Changes to the setting take effect on the next switch. Volume and ducking use sample ramps. Pause stops the worklet transport and suspends its context after fading. The playback clock uses rendered frames, so a suspended audio context does not consume a timed session.

## Listen and measure

The following generates 32 two-minute WAV files and a local comparison page. The optional analysis uses Python 3, NumPy, SciPy and FFmpeg. WAV files are stereo 44.1 kHz signed PCM16. Allow about 680 MB for this set.

```sh
npm run render -- samples 120
node scripts/gallery.mjs samples
open samples/index.html
npm run render -- samples 2400 "Ambient electronic" High 777
python3 -m venv /tmp/focusify-analysis
/tmp/focusify-analysis/bin/pip install numpy scipy
/tmp/focusify-analysis/bin/python scripts/analyze.py samples/*.wav
```

Arguments are output directory, seconds, exact style or all, exact level or all, seed and optional listening mode. For example, use `npm run render -- sleep 90 all all 704 Sleep` and `python scripts/analyze.py --hz 0.5 sleep/*.wav` for the Sleep preset. Rendering replaces files of the same style and level. Default seed 704 keeps the musical arrangement fixed during comparisons. The analyzer uses EBU R128 loudness, loudness range and true peak over the whole file. It limits its additional spectrum, sample clipping, stereo correlation and envelope diagnostics to the first 180 seconds. It estimates modulation power on 10 ms RMS windows across the full mono sum and two filtered copies. The frequency readout (default 16 Hz) measures spectral power relative to the mean envelope. It varies with the musical content.

## Evidence and limits

Temporal modulation and attention have been studied under specific experimental conditions. Findings vary with listener and task. [Woods et al., Communications Biology (2024)](https://doi.org/10.1038/s42003-024-07026-3) measured responses to controlled stimuli. [Jones, Madden and Miles (1992)](https://pubmed.ncbi.nlm.nih.gov/1615168/) examined how changes in competing sound affect serial recall. Neither paper tests this app. Our tuning is a musical design choice. Read the [Web Audio specification](https://www.w3.org/TR/webaudio/) for the processing model.
