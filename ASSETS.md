# Sound library

[VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) by Versilian Studios, recorded by Sam Gossner and Simon Dalzell, editing by Elan Hickler / Soundemote. Upright piano by Simon Dalzell of Ivy Audio. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Thanks to all performers and contributors.

The compact bank contains individual notes from Keys/Upright Piano, Strings/Harp, Strings/Cello Section/susvib and Strings/Violin Section/susVib. We trimmed, mixed down to mono, resampled to 24 kHz, adjusted levels, and tapered the edges. The index records instrument, MIDI root, offset and length in signed little-endian 16-bit samples and original filename. The code license does not replace the asset licenses.

## Headphone rendering

Bill Gardner and Keith Martin, MIT Media Lab, [HRTF Measurements of a KEMAR Dummy-Head Microphone](https://sound.media.mit.edu/resources/KEMAR.html), 1994. Copyright 1994 MIT Media Laboratory. The authors permit unrestricted use with attribution in research or commercial applications. This notice travels with the application.

`src/audio/kemar.json` contains the 128 samples per ear from `elev0/H0e085a.wav` in the [diffuse-field equalized archive](https://sound.media.mit.edu/resources/KEMAR/diffuse.zip) (SHA-256 `a48e73137390626ef1e45d1de6a4d98530c6aa570e71b40f7c4442241ed5fa22`). The right ear is the near response. The left ear is the far response. Both are signed 16-bit samples at 44.1 kHz.
