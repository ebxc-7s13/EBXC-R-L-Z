# R L Z

![EBXC 7513](icons/logo.webp)

**Vision by V. Entirely built by Claude.**

An open-world 3D driving game that runs in the browser, on a computer or a phone. No install.

**Play: https://ebxc-7s13.github.io/blackpine-roadkill/**

![The title screen](docs/title.jpg)

> For adults. People and animals can be hit, and there is blood, which can be switched off in Settings. Children in the game stay inside fenced playgrounds and cannot be hurt.

## What is in it

- **Halcyon Bay**, a coastal city with traffic, crowds and police. Besides the beach, pier and market there is a film studio, a stunt yard, a garden, container docks and a garage.
- **Blackpine National Park**, a mountain road with herds of deer, elk, bulls, bison and elephants. The barrier opens for people with the $1,000 park pass, which you buy once.
- **The Narrows**, 1.5 km of valley road between the two, with a stream, a waterfall and a railway trestle.
- **The Meridian**, a cinema you can walk into. Look round, take a seat, and for $100 show a video from your own device on the big screen. The file is never uploaded.
- Ways to earn: give people rides, take contracts, hit and run (and get away), jumps, drifts, near misses, speed cameras, new places, hidden lanterns, and a two-minute rampage in the park. The map lists all of them, and everything you can spend money on.
- Ten invented film characters who need a lift or a favor.
- 14 kinds of vehicle. Get out, walk up to any of them and drive it away.
- Day and night, with mist, rain and thunderstorms that come and go.

| | |
|---|---|
| ![The park gate](docs/gate.jpg) | ![Inside the cinema](docs/hall.jpg) |
| ![A contract at the docks](docs/contract.jpg) | ![The map](docs/map.jpg) |
| ![Bison beside the park road](docs/park-morning.jpg) | ![The city at night](docs/city-night.jpg) |

## Controls

| | Computer | Phone or tablet |
|---|---|---|
| Drive or walk | W A S D or arrow keys | Buttons or stick at the bottom of the screen |
| Handbrake | Space | Drift |
| Nitro, or run | Shift | Nitro, or push the stick fully |
| Do what the prompt says | E | The amber button |
| Get in or out | F | Get in, Get out |
| Map, jobs and route | G or Tab | Tap the small map |
| Camera, horn, radio | C, H, N | Camera, Horn, Radio |
| Weather, skip time, reset | K, T, R | Pause screen |
| Pause, sound | P, M | Pause |
| In the cinema | Space: pause. Arrows: skip and volume. F: fill the view | Tap the screen for the film controls |

The phone version works upright and sideways. For full screen on an iPhone, open the page in Safari, tap Share, then Add to Home Screen.

## Run it on your own computer

The game is plain JavaScript with no build step. It needs a local web server, because browsers do not load modules straight from a folder.

```
node build/serve.mjs
```

Then open http://localhost:8080.

## How it stays light

- The world is drawn at a reduced size and rebuilt to full sharpness from earlier frames, using the motion of the camera and of each moving car, person and animal (`js/post.js`).
- The game aims for 60 frames a second. If a thin laptop or phone cannot hold that, it settles on a steady 30 at full sharpness and remembers it (`js/pace.js`). **Low** quality is the choice for 60 on integrated graphics.
- Shadows of trees and buildings are kept and reused; only moving things are redrawn (`js/shadows.js`).
- A bare depth pass finds the front leaves, so each forest pixel is lit about once (`js/flora.js`).
- All animals share one pose texture and are drawn in batches (`js/herd.js`).
- Textures are compressed on the graphics card while loading (`js/texgpu.js`).
- A crash only recalculates the panels that moved (`js/carmodel.js`), and inside the cinema the whole city stops being drawn (`js/main.js`).
- Small car parts are joined into one piece, so a car takes about 10 drawing steps instead of 33 (`js/carmodel.js`).
- Shaders are prepared in the background and anything not ready yet is left out for a moment, so new things do not freeze the picture (`js/warm.js`).
- The picture size follows the measured load of the graphics chip (`js/pace.js`).

## Folders

| Folder | Contents |
|---|---|
| `js/` | The game |
| `assets/` | Models and textures |
| `css/`, `fonts/` | The look of the menus and the typefaces |
| `lib/` | three.js 0.187.0 and Rapier 0.21.0, minified |
| `build/` | Scripts that made the assets. The downloaded source files are not included; `credits.txt` says where they come from |
| `tests/` | Browser tests with playwright-core and Chrome: `npm install`, then `npm test` |

Before each push, run `node build/release.mjs`. It stamps the code and the offline copy with a new version, so returning players get the new files.

## Credits

People and animations: Microsoft Rocketbox (MIT). Trees: ez-tree by Daniel Greenheck (MIT). Ground and rock textures: Poly Haven (CC0). three.js (MIT), Rapier by Dimforge (Apache-2.0). Typefaces: League Gothic, National Park, Orbitron, Monoton, Pacifico, Audiowide (SIL Open Font License). Full notices are in `credits.txt`, `fonts/` and `lib/`. Vehicles, animals, city, signs, music and sounds were made for this game; all brands, places, films and characters are invented.
