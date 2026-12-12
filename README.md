# Chordfinder

> [!NOTE]
> This is a vibe-coded app I made for my own use. I'm sharing it in case anyone else finds it useful, but there's no guarantee it will be maintained.

**Maps out chord progressions from music theory and drops them into your DAW as MIDI.**

![Chordfinder showing Cinematic-style progressions in C Aeolian, with guitar chord diagrams in the play panel](docs/screenshot.png)

Pick a key, a mode and a style (Theory, 15 genres or 5 video game styles), and Chordfinder shows a branching map of progressions from the root chord. Click to listen, drag a progression or a single chord into your DAW as MIDI.

## Views

Next to the Chords page, each instrument has its own view. These are visualizers for playing in the key you picked: they show where the scale and each chord of the progression sit on your instrument, how to finger them, and how they look on a staff, with a play-along to practise over.

- **Keys**: piano, vibraphone, marimba, accordion, kalimba
- **Strings**: guitar (6- and 7-string, baritone), bass (4- and 5-string), ukulele (high or low G), mandolin, banjo, violin, viola, cello, double bass
- **Woodwind**: flute, clarinet, saxophone, recorder, tin whistle, ocarina, diatonic harmonica
- **Brass**: trumpet and valve brass, trombone
- **Voice**

## Download

Get it from [Releases](../../releases): Windows (`setup.exe` or portable `.zip`), macOS (`.dmg`), Linux (`.AppImage` or `.deb`).

The builds aren't signed:

- **Windows**: **More info** → **Run anyway**
- **macOS**: right-click → **Open**, or `xattr -dr com.apple.quarantine /Applications/Chordfinder.app`

Tested on Windows. MIDI drag-out and the themed title bar are Windows-only.

## Building from source

A [Tauri 2](https://tauri.app) app: a Rust shell around plain HTML/JS, with no front-end build step and no npm dependencies. Needs [Rust](https://rustup.rs) 1.77+, and [Node.js](https://nodejs.org) 22+ for the tests.

```bash
cargo build --release   # target/release/chordfinder.exe
npm test
```

## License

[MIT](LICENSE) © 2026 Sidar Talei
