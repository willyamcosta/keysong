# keysong

Play MIDI arrangements on a laptop, a standard keyboard or a Ferris Sweep. On first launch, choose a song, search for an artist on BitMidi, open a MIDI file, or start in Free play. The **Songs** button stays in the header. Your last piece and practice hand reopen in this browser.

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

The default chromatic map runs from A2 to D5. Moving up one row raises a note one semitone. Moving right one column raises it three. Out-of-range notes fold by octaves. The app covers notes that cannot fit a chord without reusing a finger, and shortens overlapping visual holds. The staff is a scrolling practice aid with simplified rhythm and accidentals. It does not reproduce a fully engraved score.

## Choose and edit a keyboard

Open **Keyboard** in the top right. Choose **Notebook**, **100% Full size**, **80% Tenkeyless**, **75% Compact**, **60% Mini** or **Ferris Sweep**. The standard shapes use common US ANSI positions. The default 30 notes stay on the same letters and punctuation across presets.

- **Move notes** changes what you play. Drag a gold key onto another key, or select a key and click or press its destination. Occupied positions swap notes. Select a key to choose a pitch directly or turn it **Off**.
- **Rebind keys** changes what keysong expects at a position. Select the position and press the key it sends. For example, select the semicolon position and press apostrophe. Existing assignments swap so each input stays unique. The finger belongs to the physical position.
- **Undo** reverses an edit. **Reset** restores the preset, including its original key bindings. **Apply keyboard** uses the displayed board for every song. Close the editor to discard unapplied changes.

Applied changes last for this tab. Check **Remember this keyboard in this browser** before applying to save this preset's bindings, note changes and any layer and exit information. Uncheck and apply to forget that preset. Each board has its own settings. The browser never saves an imported keyboard file or its other layers.

The [standard shapes](config/standard-keyboards.json) and [key labels, reserved keys and finger rules](config/standard-keys.json) define the staggered presets. Modifier, system and function keys are reserved. Ferris thumbs stay free for firmware controls.

## Optional Ferris Sweep setup

The default [geometry](config/keyboard.json) comes from [QMK’s public Ferris Sweep definition](https://github.com/qmk/qmk_firmware/blob/master/keyboards/ferris/sweep/keyboard.json). [Instrument rules](config/instrument.json) choose the QMK layout name and each hand’s thumb slots. A slot is matrix row × matrix width + column. The remaining keys form equal-height columns by QMK x coordinate, ordered top to bottom by y. List each hand’s fingers from left to right across those columns. The [default keys](config/keys.json) follow physical rows across both hands. To change a single finger, map its slot number as a JSON string to a finger name in [finger overrides](config/finger-overrides.json).

Keysong only receives events the keyboard sends. Home-row modifiers may delay a tap or turn a held key into a modifier. A separate layer with plain keys makes these positions usable for sustained notes. The app cannot read or change the active layer on your device.

Keep private keyboard exports outside the project. Under **Keyboard → Ferris Sweep → VIA / Vial layers**, choose a current VIA JSON or Vial .vil export. If the layer already exists, select it and review the key differences. Transparent keys are previewed against layer 0.

To make a plain layer, open **Create a music layer**. Choose the typing layer under **From layer**, an empty destination, and a free entry key on a reachable layer. For example, copying layer 1 to layer 5 with an entry on layer 2 adds `TO(5)` to the chosen position on layer 2 and `TO(1)` on the marked exit thumb. Other thumbs stay blank. Download the new file, review it and load it with VIA or Vial.

**Load layer in editor** copies the previewed inputs into the current Ferris draft and keeps any notes you moved. Review the result and click **Apply keyboard**. Downloading a file alone leaves keysong unchanged.

For keycode overrides, pass the input and a new destination outside the repository, then the entry layer, physical entry slot, destination layer, optional source and overrides.

```sh
nix develop path:. -c npm run vial -- "$INPUT" "$OUTPUT" "$ENTRY_LAYER" "$ENTRY_SLOT" "$MUSIC_LAYER" --from=1 0=KC_1
```

Omit `--from=1` to copy layer 0. Omit the example override to keep the tap from the source key. The generator rejects occupied destinations, reused entry keys, duplicate keycodes and existing output files.

## Sources

The [ten public-domain MIDI editions](public/songs/LICENSE.txt) and the [piano and percussion samples](public/audio/SOURCES.md) ship locally. [Discover](src/discover.json) lists BitMidi references and durations. Searches and opening an uncached pick contact BitMidi. The online files depend on availability there. Additional General MIDI sounds load from the FluidR3 soundfont host when selected. If a bank cannot load, the grand piano covers the pitched track. The sampled drum kit approximates percussion outside its range.
