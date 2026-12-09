# 余烬守望-绍宋

单页三维等距塔防游戏。打开 [游戏](index.html) 即可离线游玩，支持自动指挥和玩家接管。

在六张宋金战场上部署弩楼、抛石阵地、拒马和宋军哨所，对抗金军步骑与旗将。第一张战场开局发放 300 金币，建造地基留空，由玩家自行布防。

## What is in it

- **四种防御建筑，各有三级。** 敌军包括披甲步卒、轻装骑兵和铁浮屠，每张地图的第五波由金军将领压阵。击败获鹿决战的完颜娄室后，下一轮八公山·下蔡会遇到完颜活女。
- **Battlefields that rebuild themselves.** After each boss the slab crumbles away and a new one, with a different road, assembles out of the dark.
- **七张地图。** 主战役仍按八公山·下蔡 → 长社龙纛 → 尧山雨战 → 获鹿决战推进，战败重试当前章节。八公山·下蔡为 72 × 72 游戏单位，两路敌军分别经东西两座浮桥进攻下蔡城，各自抵达不同入口，共用城防耐久。尧山决战为 66 × 96 的长方形（不下雨），其余地图保持 54 × 54。河滩守关、霜原守寨和尧山决战可在地图菜单中单独选择。
- **尧山决战（独立对攻）。** 宋军对阵金军 AI，双方元帅坐镇大营，为军队提供伤害加成，并可决定下一批援兵走东路、西路或分兵。双方都能在己方地基建弩楼、哨所，也能用金币招募武将；宋军可招募岳飞和韩世忠。先攻破对方大营的一方获胜。
- **Light as the main character.** A flickering beacon, a brazier on every tower, flaming arrows, cannon flashes and chain lightning, with moving shadows.
- **A miniature look.** The scene is drawn at about half resolution, then given an ordered dither, a vignette and film grain. Tilt-shift blur is optional.
- **No asset files.** Every model, texture and sound is generated in code.
- **Small comforts.** The first time each monster appears, a line says what it does. Tower menus show what the next level brings. The wave plate shows the gold for calling a wave early. Your best wave and your mute setting are remembered.

## Controls

You start in command. The AI only spends gold after you hand it command with `C` or the commander plate.

| Input | Action |
| --- | --- |
| Hover a pad or tower | Highlight it and show its range |
| Click or tap an empty pad | Open the build menu |
| Click or tap a tower | Upgrade or sell |
| Click or tap a recruited hero | Select the hero (or use their 调防 button / `8`, `9`, `J`) |
| Click or tap open ground with a hero selected | Move the hero there; click again to change destination |
| `1` to `4` | Pick a tower kind |
| `U` | Upgrade the hovered or selected tower |
| `X` | Sell the selected tower (press twice, or click Sell twice, to confirm) |
| `Space` | Call the next wave early |
| `C`, or click the commander plate | Hand command back to the AI, or take it |
| `M` | Mute (remembered for next time) |
| `P` | Pause; you can still look around and build |
| `Tab` | Game speed: 1x, 2x, 3x |
| Mouse wheel or trackpad pinch | Zoom toward the pointer |
| `+` and `-`, or the buttons in the corner | Zoom in and out |
| Drag the ground, arrow keys or `W` `A` `S` `D` | Move the view |
| Double-click the ground | Zoom in there; again to zoom back out |
| `F`, `0`, or the Follow the fight button | Hand the view back to the camera |
| `Esc` | Close the menu |
| Gamepad | Stick or D-pad selects a pad, A opens and confirms, B closes, X upgrades, Y calls the next wave |

Browsers keep audio off until a gesture, so the first click, tap or key press turns the sound on.

### On a phone or tablet

The game plays in portrait and in landscape, and follows the screen when it turns.

| Touch | Action |
| --- | --- |
| Tap an empty pad | Open the build menu |
| Tap a tower in the menu | Show what it does and its range; tap it again to build |
| Tap a built tower | Upgrade, or sell (sell asks for a second tap) |
| Tap the wave plate | Call the next wave early |
| Tap the commander plate | Hand command back to the AI, or take it |
| Drag | Move the view |
| Pinch, or the + and - buttons | Zoom, out to the whole battlefield |
| Double-tap the ground | Zoom in there; again to zoom back out |
| Follow the fight | Hand the view back to the camera |
| The buttons along the bottom | Pause, game speed, sound, zoom and, where the browser allows it, full screen |

The layout keeps clear of notches and home indicators, buttons are sized for fingers, the screen is asked to stay awake while the game is open, and sound stops when the page is in the background. Added to the home screen, it opens full screen.

The browser's own double-tap and pinch zoom are turned off on the page, so the view can never get stuck zoomed in; zooming is done by the game, and every way in has a way back out.

Touch was tested with Chrome's phone emulation, not on real phones. Gamepad input has not been tested on real hardware.

## Run it

Open `index.html`. It works from `file://` with no server, no build step and no network.

## Build it

```bash
python3 tools/build.py
```

This joins `src/*.js` into `index.html` and inlines three.js and the Simplified Chinese font subset from `vendor/`. The game UI is in Simplified Chinese and remains playable offline. After adding Chinese characters to the UI, run `python3 tools/subset-font.py` (requires network access) before rebuilding.

## Layout

| Path | Contents |
| --- | --- |
| `index.html` | The built game |
| `src/00-util.js` | Math, random numbers, noise |
| `src/10-gfx.js` | Procedural textures, the lit material, the geometry builder |
| `src/20-post.js` | Renderer and post-processing |
| `src/29-biome.js` | The five lands: palettes, light, weather and water settings |
| `src/30-layout.js`, `31-terrain.js`, `32-props.js`, `33-flora.js` | Road, stream and pad layout, terrain, scenery, plants and props of each land |
| `src/40-fx.js`, `41-weather.js` | Lights, particles, lightning, decals, snow, ash, dust and fireflies |
| `src/50-rig.js`, `src/52-song-rigs.js` | Characters built from instanced parts, debris and Song–Jin unit models |
| `src/60-towers.js`, `61-monsters.js`, `62-game.js` | Towers, monsters and the crowd, waves and the AI commander |
| `src/59-structure-construction.js` | Shared scaffolds, model parts, motion, landing effects and geometry cleanup |
| `src/70-pixelfont.js` | Pixel font and icons |
| `src/72-ui.js` | Shared UI state, initialization and per-frame updates |
| `src/72-battle-input.js` | Keyboard, pointer, touch and gamepad input; gameplay commands |
| `src/72-battle-hud.js` | Battle overlay, toolbar and layout |
| `src/72-build-menu.js` | World-anchored construction and upgrade menus |
| `src/71-battle-widgets.js`, `src/71-hero-card.js` | Shared structure detail panels, meters and hero cards |
| `src/80-audio.js` | Synthesized sound |
| `src/90-main.js` | Camera and main loop |
| `tools/` | Build script and test tools |

## Development tools

Both tools drive headless Chrome and need Node 22 or newer. Set `CHROME` if Chrome is not in the default macOS location, and `FFMPEG` if `ffmpeg` is not on your path.

```bash
node tools/cdp.js "seed=4&ff=30" wait:2000 shot:battle eval:"__cw.G.lives"
```

`cdp.js` runs the game in real time and accepts `wait`, `shot`, `eval`, `click`, `move` and `key` steps. Screenshots go to `tools/shots/`. With `MOBILE=1` (and `DPR=3` for a phone's pixel density) it emulates a touch screen of the given size and also accepts `tap`, `drag`, `pinch`, `rotate` and `safe` steps:

```bash
MOBILE=1 DPR=3 node tools/cdp.js "seed=4" 390,844 wait:2000 tap:195,500 shot:phone rotate:844,390 shot:phone-wide
```

```bash
node tools/record.js scan 4 200
node tools/record.js capture 4 5130-5490,9870-10230 out.mp4
```

`record.js` steps the game at a fixed 1/60 s, so a seed always replays the same way. `scan` logs what happens when, `stills` saves frames, and `capture` writes a video of the given frame ranges with the game's own audio.

URL flags, for example `index.html#seed=4&fps=1`:

| Flag | Effect |
| --- | --- |
| `seed=N` | Fix the battlefield and the run (starts in 河滩守关) |
| `biome=NAME` | Start in `ashen`, `frost`, `fen`, `ember` or `dunes` |
| `level=N`, `k=N` | Start at a later battlefield or wave |
| `ff=S` | Fast-forward S seconds before the first frame |
| `fps=1` | Show frame rate and draw calls |
| `dof=1` | Enable the optional tilt-shift blur (off by default; `nodof=1` overrides it) |
| `noscale=1` | Turn off automatic resolution scaling |
| `noopt=1` | Refresh every shadow map every frame and blur every pixel, for comparing speed |
| `manual=1` | Do not start the loop (used by `record.js`) |

## License

[MIT](LICENSE). The build includes [three.js](https://threejs.org) r170, also MIT ([notice](vendor/LICENSE-three.txt)).
