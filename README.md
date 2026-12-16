# keysong

Play real MIDI arrangements on a split 3×5 keyboard. On first launch, choose a song, search for an artist on BitMidi, open a MIDI file, or start in Free play. The **Songs** button stays in the header. Your last piece and practice hand reopen in this browser.

## Run locally

Use Node 22 from the development shell.

```sh
nix develop path:. -c npm ci
nix develop path:. -c npm run dev
```

Open the local URL from Vite. Run `npm test` for the behavior suite and `npm run build` for strict TypeScript checks and a production build inside the shell.

## Practice

- **Learn** waits for the highlighted keys. An outline means the key is coming up. A triangle means play now. Blue is left, coral is right. A dot marks a key you are holding. Dashed bars show the other hand.
- Play the indicated notes in order. Wrong notes and presses before the timing window stay silent. A slightly early strike within the window sounds immediately while the backing keeps its beat. Release a repeated key before striking it again. For chords, keep each key down until all the keys overlap. The line on a pressed key shows the remaining written duration. Learn checks the attack and chord overlap without grading the release time.
- **Play** or the first requested key starts the clock from the current position. If the song starts with an intro, play the key again when it lands. **Skip rest** jumps to the next playable group during long breaks.
- **Real time** starts with three sampled clicks at the practice tempo. A hit within 65 ms scores full credit. Within 180 ms it earns partial credit. Wrong and missed notes count toward the average. Seeking resets the score.
- **Tap to advance** plays the next group with any note key. **Free play** lets you explore without a clock.
- **Instrument → Sustain piano keys** is on by default. The grand piano plays a single attack and blends a short section of the recorded tone into a continuous sustain until you release the key. Switch it off for natural decay. Accompaniment and other instruments keep their original sounds.
- **Hands** lets the app cover a part. **Tracks** changes individual parts and instruments. A single melodic track defaults to a pitch split. For multiple melodic tracks the two busiest are assigned by average pitch. Adjust these guesses for the piece.
- **Songs** starts with right-hand practice. Choose a different part before opening a song or change it under **Hands**. **Discover** has two collections, **Vocaloid** and **Pop & games**. Try **Cantarella** or **Just Be Friends** for a single-note right-hand part. Search also matches featured artists and Japanese titles. **Included** holds ten offline pieces. **My library** stores opened online arrangements and imported MIDI files in this browser’s IndexedDB. Removing one leaves the original file alone.

The chromatic map runs from A2 to D5. Moving up one row raises a note one semitone. Moving right one column raises it three. Out-of-range notes fold by octaves. The app covers notes that cannot fit a chord without reusing a finger, and shortens overlapping visual holds. The staff is a scrolling practice aid with simplified rhythm and accidentals. It does not reproduce a fully engraved score.

## Keyboard and privacy

The default [geometry](config/keyboard.json) comes from [QMK’s public Ferris Sweep definition](https://github.com/qmk/qmk_firmware/blob/master/keyboards/ferris/sweep/keyboard.json). [Instrument rules](config/instrument.json) choose the QMK layout name and each hand’s thumb slots. A slot is matrix row × matrix width + column. The remaining keys form equal-height columns by QMK x coordinate, ordered top to bottom by y. List each hand’s fingers from left to right across those columns. The [default keys](config/keys.json) follow physical rows across both hands. To change a single finger, map its slot number as a JSON string to a finger name in [finger overrides](config/finger-overrides.json).

Keep private keyboard exports outside the project. The keyboard button shows the mapping active in keysong. The app cannot read which layer is active on the device. If you see **QWERTY**, the app is using its default keys.

Open that button and choose a VIA JSON or native Vial .vil file. If you already have a generated layout, select that file and click **Use layer** with the correct number. Check the preview for changed punctuation. Transparent keys are previewed against layer 0.

To make a plain layer, open **Create a music layer**, choose an empty destination and a free entry key on a reachable layer, then download the copy. Review and load the copy in VIA or Vial. On the keyboard, activate the entry layer as usual and press the chosen key. The marked thumb exits to layer 0. The other three thumbs are blank.

Click **Use generated layer** to match keysong to the preview without importing the copy again. Downloading alone leaves keysong unchanged. The app never writes to the device.

By default, reloading forgets the imported mapping. **Remember keys in this browser** saves the selected layer number, playable key bindings and exit positions in browser storage. The export and other layers stay out of storage. Open the keyboard button to turn off remembering or choose **Reset to QWERTY**.

For keycode overrides, pass an input and a new destination outside the repository, followed by the entry layer, physical entry slot, destination layer, and optional overrides.

```sh
nix develop path:. -c npm run vial -- "$INPUT" "$OUTPUT" "$ENTRY_LAYER" "$ENTRY_SLOT" "$MUSIC_LAYER" 0=KC_1
```

Omit the example override to keep the tap from the source key. The generator rejects occupied destinations, reused entry keys, duplicate keycodes and existing output files.

## Sources

The [ten public-domain MIDI editions](public/songs/LICENSE.txt) and the [piano and percussion samples](public/audio/SOURCES.md) ship locally. [Discover](src/discover.json) lists BitMidi references and durations. Searches and opening an uncached pick contact BitMidi. The online files depend on availability there. Additional General MIDI sounds load from the FluidR3 soundfont host when selected. If a bank cannot load, the grand piano covers the pitched track. The sampled drum kit approximates percussion outside its range.
