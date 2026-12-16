# keysong

Play real MIDI arrangements on a split 3×5 keyboard. The instrument opens in Learn mode with Brahms’ Lullaby. Press the highlighted key to begin. On a standard US keyboard that’s **J** for E4. The next note is another J. Release and press it again.

## Run locally

Use Node 22 from the development shell.

```sh
nix develop path:. -c npm ci
nix develop path:. -c npm run dev
```

Open the local URL from Vite. Run `npm test` for the behavior suite and `npm run build` for strict TypeScript checks and a production build inside the shell.

## Practice

- **Learn** waits for each group of highlighted keys. Chords can be played together or one note at a time. Blue is left, coral is right. Outlined bars show the other hand.
- **Real time** starts with three sampled clicks at the practice tempo. A hit within 65 ms scores full credit. Within 180 ms it earns partial credit. Wrong and missed notes count toward the average. Seeking resets the score.
- **Tap to advance** plays the next group with any note key. **Free play** lets you explore without a clock.
- **Hands** lets the app cover a part. **Tracks** changes individual parts and instruments. A single melodic track defaults to a pitch split. For multiple melodic tracks the two busiest are assigned by average pitch. Adjust these guesses for the piece.
- **Songs** opens the included music, searches BitMidi, and accepts MIDI files by drop or picker. Opened search results and local imports live in this browser’s IndexedDB. Removing one leaves the original file alone.

The chromatic map runs from A2 to D5. Moving up one row raises a note one semitone. Moving right one column raises it three. Out-of-range notes fold by octaves. The app covers notes that cannot fit a chord without reusing a finger, and shortens overlapping visual holds. The staff is a scrolling practice aid with simplified rhythm and accidentals. It does not reproduce a fully engraved score.

## Keyboard and privacy

The included [geometry](config/keyboard.json) is the split layout and matrix data from [QMK’s public Ferris Sweep definition](https://github.com/qmk/qmk_firmware/blob/master/keyboards/ferris/sweep/keyboard.json). [Standard QWERTY](config/keys.json) supplies the browser keys. [Instrument rules](config/instrument.json) assign pitches and fingers. A [finger override](config/finger-overrides.json) maps a numeric matrix slot, written as a JSON string, to a finger name. Slot numbers use row × matrix width + column.

Keep private keyboard exports outside the project. Keyboard settings accepts a fresh VIA JSON or native Vial .vil file. Preview a layer before using it. The app only retains the resulting bindings in memory. Reload to reset them. Transparent keys are previewed against layer 0. Check the active firmware layers if they differ.

To make a plain layer, expand **Create a music layer**, choose an empty destination and a free entry key on a reachable layer, then download the copy. The entry switches to the music layer. The outer left thumb exits to layer 0. The other three thumbs are blank. Review the copy in the keyboard configurator before applying it. The app never writes to the device.

For keycode overrides, pass an input and a new destination outside the repository, followed by the entry layer, physical entry slot, destination layer, and optional overrides.

```sh
nix develop path:. -c npm run vial -- "$INPUT" "$OUTPUT" "$ENTRY_LAYER" "$ENTRY_SLOT" "$MUSIC_LAYER" 0=KC_1
```

Omit the example override to keep the tap from the source key. The generator rejects occupied destinations, reused entry keys, duplicate keycodes and existing output files.

## Sources

The [five public-domain MIDI editions](public/songs/LICENSE.txt) and the [piano and percussion samples](public/audio/SOURCES.md) ship locally. Search requests go to BitMidi. Additional General MIDI sounds load from the FluidR3 soundfont host when selected. If a bank cannot load, the grand piano covers the pitched track. The sampled drum kit approximates percussion outside its range.
