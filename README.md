# Blackpine: Roadkill

An open-world 3D driving game that runs in the browser, on a computer or a phone. No install.

**Play: https://ebxc-7s13.github.io/blackpine-roadkill/**

![The city at night](docs/city-night.jpg)

> For adults. Animals can be hit and there is blood, which can be switched off in the menu. Children in the game stay inside fenced playgrounds and cannot be hurt.

## What is in it

- **Halcyon Bay**, a coastal city with traffic, crowds, shops, a pier, a monorail and police.
- **Blackpine National Park**, a mountain road with herds of deer, elk, bulls, bison and elephants, camps, a petrol stop and lookout towers. A road joins the two.
- 14 kinds of vehicle. Get out, walk up to any of them and drive it away.
- Day and night, with mist, rain and thunderstorms that come and go.
- 23 places to find, 41 hidden lanterns, 23 jump ramps, speed cameras, drifts and near misses.

| | |
|---|---|
| ![Bison beside the park road](docs/park-morning.jpg) | ![Fireworks over the bay](docs/fireworks.jpg) |

## Controls

| | Computer | Phone or tablet |
|---|---|---|
| Drive or walk | W A S D or arrow keys | Buttons or stick at the bottom of the screen |
| Handbrake | Space | Drift |
| Nitro, or run | Shift | Nitro, or push the stick fully |
| Get in or out | F | Get in, Get out |
| Map and route | G or Tab | Tap the small map |
| Camera, horn, radio | C, H, N | Camera, Horn, Radio |
| Weather, skip time, reset | K, T, R | Pause screen |
| Pause, sound | P, M | Pause |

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
- The picture size follows the measured load of the graphics chip (`js/pace.js`).

## Folders

| Folder | Contents |
|---|---|
| `js/` | The game |
| `assets/` | Models and textures |
| `lib/` | three.js 0.187.0 and Rapier 0.21.0, minified |
| `build/` | Scripts that made the assets. The downloaded source files are not included; `credits.txt` says where they come from |
| `tests/` | Browser tests with playwright-core and Chrome: `npm install`, then `npm test` |

Before each push, run `node build/release.mjs`. It stamps the code and the offline copy with a new version, so returning players get the new files.

## Credits

People and animations: Microsoft Rocketbox (MIT). Trees: ez-tree by Daniel Greenheck (MIT). Ground and rock textures: Poly Haven (CC0). three.js (MIT), Rapier by Dimforge (Apache-2.0). Full notices are in `credits.txt` and `lib/`. Vehicles, animals, city, signs, music and sounds were made for this game; all brands and places are invented.
