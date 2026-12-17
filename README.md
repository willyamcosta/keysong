# keysong

Play MIDI arrangements on a laptop, a standard keyboard or an imported board. On first launch, choose a song, search for a song or artist on BitMidi and XIVMIDI, open a MIDI file, or start in Free play. The **Songs** button stays in the header. Refresh reopens your piece paused at the saved position.

## Run locally

Use Node 22 from the development shell.

```sh
nix develop path:. -c npm ci
nix develop path:. -c npm run dev
```

Open the local URL from Vite. Run `npm test` for the behavior suite and `npm run build` for strict TypeScript checks and a production build inside the shell. Use `npm exec vite preview` to try the build locally. Both Vite servers provide the XIVMIDI search and download routes.

## GitHub Pages

Use the website link in the repository’s About section. On the hosted site, BitMidi and the included songs play directly. For **Boku no Sensou**, choose **Songs → Discover → Anime** and download the MIDI. Drop the file into keysong or choose **Open MIDI**. The hosted search also links to XIVMIDI for other arrangements. Browser storage is separate for the local and hosted sites.

Pages serves static files. The [deployment workflow](.github/workflows/pages.yml) runs the tests and publishes `dist` after a push to `main`. To reproduce the site, run `npm ci` and `npm run build:pages` in a clean Git checkout with Node 22. The build includes a source archive of the checked-out commit. The keysong logo opens the licenses and download link.

## Practice

Drop one or more saved `.mid` or `.midi` files onto the player or the Songs dialog. **Open MIDI** also accepts multiple files. A single file opens for practice. For a batch, **My library** shows how many were added, how many were already saved and which files couldn’t be read. Identical files keep the name from their first import. If dragging from a browser only sends a link, download the file first and drag it from your Downloads folder.

Keysong automatically saves the active song, mode, view, hands, speed, sound, sustain and volume in this browser. Each song keeps its position and track settings. Real time also keeps the score when you reload. Use **Restart** to return to the beginning. The speaker button opens the volume slider and mute control.

- **Learn** waits for the highlighted keys. Chord prompts list the keys from left to right on your board. Press them together. An outline means the key is coming up. A triangle means play now. Blue is left, coral is right. A dot marks a key you are holding. Dashed bars show the other hand.
- Play the indicated notes in order. Wrong notes and presses before the timing window stay silent. A slightly early strike within the window sounds immediately while the backing keeps its beat. Release a repeated key before striking it again. For chords, keep each key down until all the keys overlap. The line on a pressed key shows the remaining written duration. Learn checks the attack and chord overlap without grading the release time.
- **Play** or the first requested key starts the clock from the current position. If the song starts with an intro, play the key again when it lands. **Skip rest** jumps to the next playable group during long breaks.
- **Real time** starts with three sampled clicks at the practice tempo. A hit within 65 ms scores full credit. Within 180 ms it earns partial credit. Wrong and missed notes count toward the average. Seeking resets the score.
- **Tap to advance** plays the next group with any note key. **Free play** lets you explore without a clock.
- **Instrument → Sustain piano keys** is on by default. The grand piano plays a single attack and blends a short section of the recorded tone into a continuous sustain until you release the key. Switch it off for natural decay. Accompaniment and other instruments keep their original sounds.
- **Hands** lets the app cover a part. Choose **Listen** in Learn or Real time and press Play to hear every unmuted track without a count-in or score. **Tracks** changes individual parts and instruments. A single melodic track defaults to a pitch split. For multiple melodic tracks the two busiest are assigned by average pitch. Adjust these guesses for the piece.
- **Songs** starts with right-hand practice. Choose a different part before opening a song or change it under **Hands**. **Discover** has three collections, **Vocaloid**, **Pop & games** and **Anime**. For *Boku no Sensou*, choose **Anime** and open the first song, or search for *My War*, *僕の戦争* or *Shinsei Kamattechan*. The featured piano arrangement is by Nozomi Tenma. Try **Cantarella** or **Just Be Friends** for a single-note right-hand part. Use **More Vocaloid** or the artist and series shortcuts to find additional arrangements. **Load more results** fetches another page. Search also checks featured artists and Japanese titles. Expand **partial matches** to see entries matching only some words. The section opens automatically if a new page adds only partial matches. If a source is unavailable, search still shows results from the other source and matching saved arrangements. The picker remembers its tab, collection, part, search and scroll position. **Included** holds ten offline pieces. **My library** stores opened online arrangements and imported MIDI files in this browser’s IndexedDB. Removing one leaves the original file alone.

The default chromatic map runs from A2 to D5. Moving up one row raises a note one semitone. Moving right one column raises it three. Out-of-range notes fold by octaves. The app covers notes that cannot fit a chord without reusing a finger, and shortens overlapping visual holds. The staff scrolls at a steady speed for the selected tempo. It groups chord labels and separates nearby labels into rows. Rhythm and accidentals are simplified. It does not reproduce a fully engraved score.

## Choose and edit a keyboard

Open **Keyboard** in the top right. **Layout** starts on Notebook and remembers the last layout you used. The presets are Notebook, 100% Full size, 80% Tenkeyless, 75% Compact, 60% Mini and Ferris Sweep. The standard shapes use common US ANSI positions. The same 30 notes start on the same letters and punctuation. On small screens, the player shows the playable keys, thumbs and exits. The editor keeps the whole board available.

- **Key editor → Move notes** changes what a position plays. Drag a gold key to another position or choose two keys to swap notes. Select a key to choose a pitch directly or turn it **Off**.
- **Rebind keys** changes the input for a position. Select the position and press the key it sends. Existing inputs swap to keep each assignment unique. The finger stays with the physical position.
- **Manage layers → New layer** creates a named copy of the active keys. Select a layer to switch, then choose **Edit active layer** to change it. Each layout has its own layers. Named layers are independent of numbered firmware layers. Switching here affects only keysong.
- **Undo** reverses a key edit, reset or layer change. The last 12 changes stay available per layout across reloads. **Reset** restores the default layout's original notes and inputs. On other layers, **Reset notes** preserves the inputs and exit keys.
- **New copy** creates an independent named layout. You can rename or delete saved copies. **Export** downloads a keysong JSON file with the layout, any imported geometry, the active layer and all other saved layers. This omits undo history, the original firmware file and macros.

Edits apply immediately across songs. **Done** closes the editor. Layouts and undo history stay in this browser on this site. If the app warns that it could only keep a change in this tab, use **Export** before closing it.

## Import a keyboard or a matrix

Choose **Keyboard → Import layout or matrix** on any preset. You can also drop a keyboard file into the editor. Previewing a file leaves the active layout alone.

1. For a physical board, open a QMK keyboard definition or a VIA keyboard definition with a keymap. Select a physical layout if offered, check the preview, name the board and choose **Save layout**. A keysong JSON export opens here as a new copy too.
2. To use a firmware layer, open **Manage layers → Import VIA / Vial** and choose a current VIA layout JSON or Vial `.vil` export. Select the matching keyboard matrix. Equal sizes can have different wiring, so check the key positions in the preview. A matrix slot is its row times the column count plus the column, starting from zero.
3. Without a definition, choose **New grid from this file** to use matrix order. For a flat VIA export, enter the number of columns. Vial files supply rows, columns and missing switches.
4. Choose the layer, review any tap-hold or duplicate warnings, then select **Load layer in editor**. This saves the selected input bindings locally. Repeat to add another numbered layer. Transparent positions use layer 0 for the preview.

Imported shapes use axis-aligned keys and the default VIA physical variant. Rotation is ignored. The app estimates finger columns and treats a sparse bottom row as thumbs. For a QMK layout, optional per-key `hand`, `finger` and `thumb` fields override inference. Check the preview before using a board with unusual wiring.

The [catalog](config/keyboards.json) sets preset order, matrix definitions and the undo limit. The [standard shapes](config/standard-keyboards.json) and [key labels and finger rules](config/standard-keys.json) define the staggered presets. The public [QMK definition](config/keyboard.json) supplies the optional split preset. [Instrument rules](config/instrument.json) and [note keys](config/keys.json) set the fixed note map. [Finger overrides](config/finger-overrides.json) are keyed by matrix preset ID and then by slot number.

## Optional firmware layer

Keysong receives the events your keyboard sends. Home-row modifiers can delay a tap or turn a held key into a modifier. A plain firmware layer lets you hold these notes. Keep private exports outside the project. Keysong cannot read or change your device's active layer.

After opening a firmware export and choosing the matching matrix, expand **Create a music layer**. Choose the source typing layer, an empty destination, a free entry key on a reachable layer and an exit key. On boards with thumbs, only a thumb may be the exit and all remaining thumbs stay blank. Use **Keycode overrides** to replace duplicates or unsupported keys.

For example, copying layer 1 to layer 5 with an entry on layer 2 adds `TO(5)` at the chosen position on layer 2. Press that key on layer 2 to enter. Press the indicated `TO(1)` key on layer 5 to return. **Download a new layout** saves a file for review and import in VIA or Vial. **Load layer in editor** applies the matching inputs in keysong. These are independent actions.

The command-line generator requires a matrix definition or an explicit matrix preset. Supply a new destination path outside the project.

```sh
nix develop path:. -c npm run vial -- "$INPUT" "$OUTPUT" "$ENTRY_LAYER" "$ENTRY_SLOT" "$MUSIC_LAYER" --matrix="$DEFINITION" --exit="$EXIT_SLOT" --from=1 0=KC_1
```

Use a QMK or VIA keyboard definition or a keysong export with an embedded custom board for `--matrix`. For raw definitions, use `--layout=NAME` to select among variants and `--thumbs=8,9` to mark thumb slots if needed. The CLI uses explicit thumb assignments. Alternatively, use `--preset=ferris` for the public split preset. If thumbs are marked, the first is the default exit. Otherwise `--exit` is required. Omit `--from=1` to copy layer 0. Omit the example override to keep the tap from the source key. The generator rejects occupied destinations, reused entry keys, duplicate keycodes and existing output files.

## License

Copyright © 2026 keysong contributors. The original keysong code is licensed under the [GNU General Public License, version 3](LICENSE) (`GPL-3.0-only`). You may use, modify and share it under those terms. It comes without warranty.

Third-party materials retain their own terms. The Ferris Sweep coordinates and matrix data are extracted from [QMK](https://github.com/qmk/qmk_firmware/blob/master/keyboards/ferris/sweep/keyboard.json), © QMK contributors, [GPL version 2](public/licenses/QMK-GPL-2.0.txt) or later. The build generates notices for the bundled libraries and fonts in `licenses/dependencies.txt`. The [smplr MIT grant](public/licenses/smplr.txt) and [Apache 2.0 terms for idb-keyval](public/licenses/Apache-2.0.txt) accompany those notices.

## Sources

The [ten public-domain MIDI editions](public/songs/LICENSE.txt) and the [piano and percussion samples](public/audio/SOURCES.md) ship locally. [Discover](src/discover.json) lists BitMidi and XIVMIDI arrangements, their durations and links to song video thumbnails. Featured thumbnails load directly from YouTube and NicoNico without a referrer. When artwork is unavailable, the entry shows the MIDI duration. Imported file names and search text are never sent to the thumbnail hosts. Submitting a search sends the query to BitMidi and XIVMIDI. Opening an uncached arrangement contacts its source. The browser contacts BitMidi directly. The local Vite server reads the [XIVMIDI library](https://xivmidi.com/files) and fetches selected MIDI files because the service does not accept cross-origin browser requests. Online files depend on the providers’ availability and catalog formats. Keysong stores opened files in your browser and ships no copies of these online arrangements. Additional General MIDI sounds load from the FluidR3 soundfont host when selected. If a bank cannot load, the grand piano covers the pitched track. The sampled drum kit approximates percussion outside its range.
