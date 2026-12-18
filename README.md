# SimEarth Touch

An unofficial reimplementation of **SimEarth: The Living Planet** (Maxis, 1990) for **Windows and Android tablets**, rebuilt in C and JavaScript from the
reverse-engineered Windows 3.x program. Made for fingers, works just as well with mouse and keyboard.

<!-- pictures -->
![Earth](assets/screenshots/earth.png)
<!-- /pictures -->

* **The same simulation.** The C code was checked step by step against the original program running in an emulator: same planet, same
  random numbers, same result, byte for byte.
* **A new surface.** One map you drag and zoom, from the globe down to a single tile, at your screen's resolution. Tools with a magnifier,
  all models and reports as panels, original graphics, texts and music.
* Opens saved games of the original (`*.PLA`).
* English and German.

<!-- pictures -->
| | |
|---|---|
| ![Globe](assets/screenshots/globe.png) | ![Atmosphere model](assets/screenshots/model.png) |
| ![Looking at a spot](assets/screenshots/examine.png) | ![Reports](assets/screenshots/report.png) |
<!-- /pictures -->

## You need the original game

No game files are included. You need your own copy of **SimEarth for Windows 3.x**: the folder with `WGAIA.EXE`, `HCEGAIA.DAT`,
`HCEGAIA.NDX`, `SHARED.DAT` and `SHARED.NDX`.

If you also have the **DOS version** (`SIMEARTH.EXE`, `LANGUAGE.DAT`, `LANGUAGE.NDX`), include it. Its AdLib instruments make the music sound
like the original; without them, simple instruments of our own are used. German help texts come from the German DOS edition.

**Windows:** unpack the ZIP into a folder of your own, start `SimEarthTouch.exe` and choose the folder or a ZIP with your game. The files are copied to
`Game` next to the program. You can also put them there yourself. Planets are saved in `Saves`.

Windows may warn at the first start, because the program is not signed (*More info*, *Run anyway*). Needs Windows 11, or Windows 10 with the free *Microsoft Edge WebView2 Runtime* (usually already installed).

**Android** (Android 8 or newer, made for tablets): install the APK, copy your game to the device as a folder or a ZIP, start
the app and choose it. The app asks for no permissions; it only sees what you choose. Android does not share the `Download` folder itself, but
a folder inside it works.

## Controls

| | Touch | Mouse / keyboard |
|---|---|---|
| move, zoom | drag, two fingers | drag, wheel, arrow keys, `+` `-` |
| globe | zoom all the way out | the same, or the Globe button |
| look at a spot | tap | click |
| use a tool | press, aim with the magnifier, let go | the same |
| explain a symbol or control | press and hold | right click, or press and hold |
| pause, speed | buttons at the bottom | space, `1` to `4` |
| close a panel | Close | Esc |
| full screen | menu | F11 |

## Building

1. `port/web/build.sh`: the simulation as WebAssembly (clang with the wasm32 target)
2. `python tools/build_frei.py`: the page
3. `FREI=1 port/android/build-apk.sh`: the Android app (Android SDK 35 and JDK 17, no Gradle; paths at the top of the script)
4. `port/windows/build.sh <version>`: the Windows program (MSYS2 UCRT64 gcc, `WebView2Loader.dll` from the NuGet package `Microsoft.Web.WebView2`)

## How it was made

Made by olivergrosche with **Claude (Anthropic) as an AI assistant**: the reverse engineering, the code and the documentation were written
largely by the AI, directed and play-tested by the owner.

## Legal

Not affiliated with or endorsed by Electronic Arts or Maxis. SimEarth is a trademark of its owner. This project contains no graphics, texts,
music or program files of the game; the screenshots above show it running with the author's own copy.

The notes in `REVERSE.md` and most comments in the tools are in German.
