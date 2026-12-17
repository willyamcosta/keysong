# keysong

Play MIDI arrangements on a laptop, a standard keyboard or a Ferris Sweep. On first launch, choose a song, search for a song or artist on BitMidi and XIVMIDI, open a MIDI file, or start in Free play. The **Songs** button stays in the header. Refresh reopens your piece paused at the saved position.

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

The default chromatic map runs from A2 to D5. Moving up one row raises a note one semitone. Moving right one column raises it three. Out-of-range notes fold by octaves. The app covers notes that cannot fit a chord without reusing a finger, and shortens overlapping visual holds. The staff is a scrolling practice aid with simplified rhythm and accidentals. It does not reproduce a fully engraved score.

## Choose and edit a keyboard

Open **Keyboard** in the top right. The **Layout** menu starts on Notebook unless you’ve saved another layout. Choose **Notebook**, **100% Full size**, **80% Tenkeyless**, **75% Compact**, **60% Mini** or **Ferris Sweep**. The standard shapes use common US ANSI positions. The default 30 notes stay on the same letters and punctuation across presets. On small screens the player shows the playable keys and any thumb controls. The editor keeps the full layout so you can move a note to a spare key.

- **Move notes** changes what you play. Drag a gold key onto another key, or select a key and click or press its destination. Occupied positions swap notes. Select a key to choose a pitch directly or turn it **Off**.
- **Rebind keys** changes what keysong expects at a position. Select the position and press the key it sends. Existing assignments swap so each input stays unique. The finger belongs to the physical position.
- **Undo** reverses a key edit, including a reset or an imported layer. The last 12 edits stay available for each layout across reloads. **Reset** restores the selected preset's notes and input keys.
- **New copy** creates an independent named layout from the current keys. Choose a saved copy to rename or delete it.
- **Export** downloads a keysong JSON file. Use **Import** to open it as a new copy in another browser. It contains the preset, note positions, input keys and any selected layer and exit assignments. Undo history, original firmware files, other layers and macros stay out of the download.

Edits apply immediately across songs. **Done** closes the editor. Layouts and undo history stay in browser storage on this site. A warning appears if a change could only be kept in the current tab. Use **Export** before closing that tab.

The [keyboard catalog](config/keyboards.json) sets the preset order and undo limit. The [standard shapes](config/standard-keyboards.json) and [key labels, reserved keys and finger rules](config/standard-keys.json) define the staggered presets. Modifier, system and function keys are reserved. Ferris thumbs stay free for firmware controls.

## Optional Ferris Sweep setup

The default [geometry](config/keyboard.json) comes from [QMK’s public Ferris Sweep definition](https://github.com/qmk/qmk_firmware/blob/master/keyboards/ferris/sweep/keyboard.json). [Instrument rules](config/instrument.json) choose the QMK layout name and each hand’s thumb slots. A slot is matrix row × matrix width + column. The remaining keys form equal-height columns by QMK x coordinate, ordered top to bottom by y. List each hand’s fingers from left to right across those columns. The [default keys](config/keys.json) follow physical rows across both hands. To change a single finger, map its slot number as a JSON string to a finger name in [finger overrides](config/finger-overrides.json).

Keysong only receives events the keyboard sends. Home-row modifiers may delay a tap or turn a held key into a modifier. A separate layer with plain keys makes these positions usable for sustained notes. The app cannot read or change the active layer on your device.

Keep private keyboard exports outside the project. Under **Keyboard → Import**, choose a current VIA JSON or Vial .vil export for the configured matrix. You can also open **VIA / Vial layers** from the Ferris Sweep layout. Check the preview against your physical board before loading a layer. A matching matrix size alone cannot identify the wiring. If the layer already exists, select it and review the key differences. Transparent keys are previewed against layer 0.

To make a plain layer, open **Create a music layer**. Choose the typing layer under **From layer**, an empty destination, and a free entry key on a reachable layer. For example, copying layer 1 to layer 5 with an entry on layer 2 adds `TO(5)` to the chosen position on layer 2 and `TO(1)` on the marked exit thumb. Other thumbs stay blank. Download the new file, review it and load it with VIA or Vial.

**Load layer in editor** applies and saves the previewed inputs to the selected matrix layout, or to the matrix preset if you started on a standard keyboard. It keeps any notes you moved. **Undo** restores the previous bindings. Downloading a file alone leaves keysong unchanged.

For keycode overrides, pass the input and a new destination outside the repository, then the entry layer, physical entry slot, destination layer, optional source and overrides.

```sh
nix develop path:. -c npm run vial -- "$INPUT" "$OUTPUT" "$ENTRY_LAYER" "$ENTRY_SLOT" "$MUSIC_LAYER" --from=1 0=KC_1
```

Omit `--from=1` to copy layer 0. Omit the example override to keep the tap from the source key. The generator rejects occupied destinations, reused entry keys, duplicate keycodes and existing output files.

## License

Copyright © 2026 keysong contributors. The original keysong code is licensed under the [GNU General Public License, version 3](LICENSE) (`GPL-3.0-only`). You may use, modify and share it under those terms. It comes without warranty.

Third-party materials retain their own terms. The Ferris Sweep coordinates and matrix data are extracted from [QMK](https://github.com/qmk/qmk_firmware/blob/master/keyboards/ferris/sweep/keyboard.json), © QMK contributors, [GPL version 2](public/licenses/QMK-GPL-2.0.txt) or later. The build generates notices for the bundled libraries and fonts in `licenses/dependencies.txt`. The [smplr MIT grant](public/licenses/smplr.txt) and [Apache 2.0 terms for idb-keyval](public/licenses/Apache-2.0.txt) accompany those notices.

## Sources

The [ten public-domain MIDI editions](public/songs/LICENSE.txt) and the [piano and percussion samples](public/audio/SOURCES.md) ship locally. [Discover](src/discover.json) lists BitMidi and XIVMIDI arrangements, their durations and links to song video thumbnails. Featured thumbnails load directly from YouTube and NicoNico without a referrer. When artwork is unavailable, the entry shows the MIDI duration. Imported file names and search text are never sent to the thumbnail hosts. Submitting a search sends the query to BitMidi and XIVMIDI. Opening an uncached arrangement contacts its source. The browser contacts BitMidi directly. The local Vite server reads the [XIVMIDI library](https://xivmidi.com/files) and fetches selected MIDI files because the service does not accept cross-origin browser requests. Online files depend on the providers’ availability and catalog formats. Keysong stores opened files in your browser and ships no copies of these online arrangements. Additional General MIDI sounds load from the FluidR3 soundfont host when selected. If a bank cannot load, the grand piano covers the pitched track. The sampled drum kit approximates percussion outside its range.
