# Z Legends 3: browser, PC and Chromebook build

**Made and ported by ndx · Mods made by ndx.**

This build extracts the Construct 2 web export from the supplied `base.apk`, replaces Cordova startup, adds keyboard-to-touch controls, and uses reduced-size spritesheets for lower memory use, with selected fusion and roster art kept sharper. It is not Android emulation. The game files are downloaded during the build and are not included in this source package. APK SHA-256: `7d1314da7799718361ee245352a23c2884f630106ad8e349627daca504d3fa4a`.

## Run

Requires Python **3.11 or newer** and Pillow **13.0.0**. On a Chromebook, the local build commands require the Linux development environment; the finished site itself runs in Chrome, including on ChromeOS. A hosted preview does not require the user to install Python.

```sh
python3 -m pip install -r requirements.txt
python3 build.py
python3 serve.py --port 8000
```

Open `http://localhost:8000/`. For a local APK, use `python3 build.py --apk /path/to/base.apk`. Serve via HTTP or HTTPS, not by opening `index.html` directly. `serve.py` sends precompressed scripts and caches images/media for an hour; a generic static server works but may not serve the `.gz` files. It does not convert Chrome into a 128-bit browser; browser architecture is determined by the installed ChromeOS and browser. To retain original sprite quality instead, build with `python3 build.py --full-quality`; this needs substantially more RAM and the full-quality version crashed in our 1.9 GiB headless test. Generated `build/` is replaced on each build and may need rebuilding after a session ends.

## Play

Use the mouse or touchpad to navigate menus; the original touch controls also remain. A keyboard guide and fullscreen button are displayed beside the game on wider screens; on narrow screens the guide is below the game.

- **A / D** or **left / right arrows**: move left and right. **W / up** jumps; **S / down** crouches.
- Use the **Reverse left / right** and **Reverse up / down** checkboxes if the directions feel inverted. Your choice is saved in this browser.
- **J / K / L**: light, medium and heavy attacks.
- **I**: guard. **Q**: dash. **Space**: charge ki.
- **P / O**: special and ultimate. **U**: Dragon Rush. These depend on character and game state.
- **Z / C**: diagonal jumps.

These keys emulate simultaneous touches on live in-game button hitboxes. Movement, guarding, dash and ki charge support holds; jump and attack keys generate a short tap on key-down because those game actions are tap-activated. Keyboard aliases share the same touch. Exact moves depend on the character and battle state. Inputs are released on key-up, window blur, and loss of page visibility. The mouse still handles menus. If browser audio does not start immediately, click the game.

## English and unlocks

On the first launch, the build backs up and sets the game's `Idioma_Selecionado` to 1 (English) and sets 46 measured `*_Desbloqueado` character save keys to 1. The backup is stored in the game's LocalForage database under `ZLegendsBrowserBackupV1`; the one-time marker is `ZLegendsBrowserSetupV1`. The game uses browser-local storage, separate from the Android app. Later language changes in the game are retained. The two main-menu tiles labeled “UNAVAILABLE” remain unavailable: changing character save flags does not add missing game modes. Not every character and mode has been individually tested.

## What was actually tested

- The optimized build reached the English main menu, character selection, and a Quick Match in headless Chromium. All 46 seeded save flags read back as 1; the selection screen's measured unlock array contained 45 enabled character fields.
- In a controlled match with the opponent AI paused for testing only, normal A moved left, D moved right, W jumped even when held, and the direction-reversal switches reversed the tested horizontal and vertical controls. Light, medium, heavy, and special animations were observed. Earlier tests checked 19 mapped hitboxes, simultaneous holds, key release, resizing, and sidebar focus. Not every character, combo, condition, or device was tested.
- The current optimized game images total approximately 500 MiB decoded as RGBA (not peak memory); additional fan textures are loaded on demand. Smaller sprites may look softer or more pixelated. Rendering, effects, collision behavior, performance, and every layout have not been exhaustively verified.
- A Chromium run reported `Unable to decode audio data` during one match; audio is not fully verified. The supplied short video has no audio track. Real Chromebook and mobile devices have not been tested.

See `WALKTHROUGH.md` and `deliverables/controls-walkthrough.webm` for the silent, captioned, step-by-step control demonstration. The opponent AI was paused only during the recording. The older `pc-playtest.webm` shows the previous interface.

## Loading changes and fan-fusion status

The build prepares gzip copies of the three main scripts. `serve.py` negotiates gzip with the browser and sends cache headers for assets. In a local curl transfer throttled to 5 MiB/s, `data.js` transferred as 62,171,578 bytes in 11.84 seconds from the old server, versus 13,930,940 bytes in 2.64 seconds from the new server. These are single-file simulated tests, not whole-game load times or real Chromebook measurements. Asset decoding, CPU, network and device RAM still matter.

Ultra Ego Vegito and Ultra Ego Gogeta are fan concepts, not canonical fighters with an official, definitive moveset. Research for possible fan-inspired moves: [fan Vegito concept](https://infinity-dragon-ball.fandom.com/wiki/ULTRA_Vegito) and [fan Gogeta concept](https://www.reddit.com/r/dbz/comments/17nomcr/i_drew_ultra_ego_gogeta_concept_art_what_would/). The game export contains existing named Vegito animations including Final Kamehameha and Spirit Excalibur and Gogeta animations including Stardust Breaker and Big Bang Kamehameha. Their existence in game data is not verification of move inputs or gameplay. Optional Lol and Ndx recolors are now available as described below; separate new roster characters and move events have not been added. The exported event logic is coupled to the existing roster and requires further reverse engineering or an editable Construct project and suitable artwork.

Character-specific browser test observations and limits: `CHARACTER_TEST_RESULTS.md`. The Ultra Ego fighters remain unimplemented.

## Fan costumes and quality update

Choose **Lol — Vegito fan costume** or **Ndx — Gogeta fan costume** in the side panel, then select the corresponding **Vegito Blue** or **Gogeta Blue** as the player in the normal game roster. These are purple recolors of the existing fighters’ sprite sheets, inspired by Ultra Ego; they are not separately selectable in the in-game roster and use the original moves and character names inside the fight. The opponent is not recolored. Choose **Original fighters** to remove the costume. Click back inside the game after using the dropdown.

`fan_sprites.py` generates ten recolored sprite sheets at build time; unmodified assets remain available. The render hook only targets the matching player type and original texture prefixes. The roster portrait atlas and four smaller Gogeta sheets retain their original resolution; the three largest fusion sheets remain half-size but use nearest-neighbor downsampling for crisper pixel edges. Other large sprites remain reduced. This improves selected art, not every texture, and is not a promise of faster performance. Original game PNGs estimate 500.20 MiB decoded RGBA, plus up to 16.38 MiB if every optional costume sheet were decoded. These estimates exclude GPU duplication, browser overhead and peak usage. Full-resolution fusion atlases caused a crash in the constrained test environment and were not retained.

Tests: both costumes were rendered in actual Chromium matches against the original opponent, with AI paused for action checks. A/D movement and W jump were observed for both; Vegito costume showed J/K/L and special animations, while Gogeta costume showed K/L animations in the sampled state. Lol toggled back to original and on again without leaving cached fan textures. These are smoke tests, not exhaustive animation, damage, move or device tests. Some runs reported audio decode errors. Chromebook hardware and Canvas 2D gameplay were not tested. The Ultra Ego characters are not independent playable roster entries and have no new moves.

## 1080p display option

The side panel's **Display quality** menu offers **1080p display** and **Chromebook performance**. Changing the setting reloads the game, so the current match is lost; the setting is saved in browser storage. The safer Chromebook performance mode is the default because full-resolution gameplay was extremely slow in the 1.9 GiB headless software-rendering test environment.

In 1080p mode, the Construct game render buffer is 1920 × approximately 1027 pixels, maintaining the source game's 1084:580 aspect ratio. On a 1920 × 1080 display, the remaining area is black letterboxing. Smaller windows downscale this render buffer to their visible size; on lower-resolution screens or with the sidebar visible, you do not get a physically 1920-pixel-wide game picture. The original artwork is upscaled, not recreated as native-HD art. Higher-resolution rendering uses more CPU/GPU and memory, and may stutter or crash. Switch back to Chromebook performance if it does.

Measured in headless Chromium at 1200 × 720: balanced menu canvas and draw buffer 936 × 501; 1080p menu canvas and draw buffer 1920 × 1027; switching and persistent preference checked. In a 1080p match with original fighters, the match loaded but responsiveness was very poor and movement did not register in the short sampling window. A 1080p match with the Ndx costume stalled before the action tests. In a subsequent balanced-mode Ndx match, movement, jump and several attacks were observed. These are tests in a constrained software-rendered sandbox, not a real Chromebook benchmark. 1080p gameplay is therefore **not verified as reliably playable**.

## GitHub Pages

See `GITHUB_SETUP.md` for uploading this source and manually building/deploying the site with GitHub Actions. The source archive does **not** contain the full generated game or APK; the workflow downloads the same upstream APK and checks its SHA-256. Upload and publication may require rights from the copyright holders. The provided workflow has not been run on GitHub in this session.

The Chromebook-oriented default retains the original 512 × 512 resolution for five small combat HUD/button sheets instead of 256 × 256, while leaving large sheets memory-reduced. That is four times as many pixels per restored HUD sheet, about 3.75 MiB extra estimated decoded RGBA in total; it does not make all game art HD.
