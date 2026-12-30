# R L Z | City and wilderness update

## Visual direction

From the driver's seat you should read the road surface and see the structure behind the glass. From a helicopter you should see a skyline with occupied roofs and a gradual transition from streets to open country. On foot you should find useful destinations behind the architecture.

| Area | What you can see | How the browser handles it |
| --- | --- | --- |
| Sky | Sunlit cloud edges, height-dependent wind shear and low haze | Reuse the existing Poly Haven cloud maps and atmospheric lookup. Calculate rim brightness from coverage and viewing direction. |
| Light | More subdued direct sunlight under changing overcast | Share the same sunlight with foliage and the scene. Keep the existing day and night, shadows, reflections and rain. |
| Materials | Window frames, recessed edges, rain-darkened walls, asphalt repairs and variable gloss | Fade fine marks with distance. Reuse surface noise and the existing reflection pipeline. |
| Thick jungle | The same view with a third fewer triangles | Count the trees around the viewer. The closer they stand, the sooner detailed trees hand over to picture cards. |
| Vehicles and foliage | Adjusted clearcoat highlights, varied fern colours and more light passing through leaves | Keep the existing models, deformation and batched vegetation. |
| Architecture | A bank and City Hall in cut stone, bronze and glass, with lit halls behind the windows, flags and a running clock. Roofs with felt, gravel, stair houses and air plants | Clear the shops of two existing blocks while the city is laid out, then draw each front as one mesh. Roof fixtures are instanced and skipped when hidden. These buildings offer work outside. |

## How the light is worked out

| What you see | What happens |
| --- | --- |
| Walls, roads and leaves that light each other | Two boxes of 64 by 64 places travel with you, one with a place every 4 meters and one every 16. For every place the graphics chip follows rays through a map of houses, trees and ground, and keeps the light from six sides. One slice is renewed in each frame. |
| Rooms, trains and the temple hall | A finer box, 64 by 16 by 64, fitted to the room. The furniture is turned into small cubes that throw light back. Lamps, windows and the patch of sun on the floor are the sources. |
| Soft shadows | Several looks at the shadow map tell how far away the thing is that throws the shadow. The edge is made as wide as the real sun, half a degree across, would make it. |
| Lines of light under water | The surface is a sum of eight waves. For every spot on the sand the point is found where its ray came in, and how closely the rays are pressed together there is the brightness. |
| The sky from under water | Rays are bent as water bends them. Steeper than 49 degrees one sees the sky, beyond that the surface is a mirror. |
| Lamps in the rain | Seven looks along the line of sight through the cone under each lamp. The falling drops are what lights up. |
| The camera | A light meter follows brightness as an eye does, quickly into light and slowly into the dark. White balance looks only at what is nearly grey, and moves only between candle light and blue shade, so a turquoise sea does not turn the sand pink. |
| Clouds | Their shapes and their light are worked out in the background. From close by every curl gets a bright side towards the sun and a shaded one lit by blue sky, and no cloud is brighter than paper in the sun. |
| The path of the sun on the sea | Waves that can be seen bend the light one by one. Waves too small to be seen make the path wider and softer the further away it is. |

## Daily calendar

Open the map and look under Jobs. Check the City Hall entry for the date and public schedule. The calendar reads the HTTP Date header from the game's own host every 30 minutes, uses your time zone, and falls back to your device date if offline or if the response appears stale. The date selects a featured job with a 25% bonus. Repeat completions on that date pay 60% of the adjusted rate. The clock inside the game determines the hour. Every third calendar date you can see a transit demonstration from 16:00 to 18:00 near City Hall. Violence or a pursuit disperses the crowd. Events are fictional.

## Shift guide

Stop at a job marker and use E or the action prompt. Follow the route and hold still during each handoff. The timer runs while you play.

| Job | Starting point | Objective |
| --- | --- | --- |
| The missing ledger | Northstar Bank | Collect a seal and evidence, then report to City Hall without attracting police. |
| Open council | City Hall | Gather statements at two locations and submit a petition. |
| Cold chain | North clinic | Keep medical cargo intact through a north-to-south run. |
| Last train out | Freight office | Cross gates at the indicated minimum speeds. |
| Storm watch | Beach patrol | Conduct surveys on foot before reporting inland. |
| Grid failure | West substation | Get out and service three power and transit stations. |
| Midnight transfer | Transit control | Collect a case, change hands and break contact before delivery. |
| The last shift | South clinic | Complete a longer supply route on a limited collision budget. |

## Escalation

| Stars | Road response | Air |
| --- | --- | --- |
| 1 | One patrol | None |
| 2 | Two patrols | None |
| 3 | Three patrols | None |
| 4 | Two patrols and two armoured FBI trucks | None |
| 5 | Two patrols and three FBI trucks | One Kestrel |
| 6 | Patrols, two FBI trucks and six-wheeled army lorries | Two Kestrels |

Expect a short mobilization delay. Road units use the existing Rapier vehicles, steering, collision response and road network. At high alert you face rifle fire and mobile bursts. Helicopters follow a damped orbit with terrain sampling and line-of-sight checks. You can shoot them down. They use simplified flight and hit volumes. Six stars allow up to five, seven or nine road units on low, medium and high, respectively. Personnel share an animation rig. Soldiers and agents wear their own helmets, vests and packs, which follow the bones. At night helicopters follow you with a search light. Use WARRANT in the city for a maximum-alert challenge.

## Verification

Open ../tests/ibis.html in a browser through your game server. The isolated low-quality test skips save writes. It checks cinema re-entry, wildlife, mission state, vehicle allocation and air support. For a full performance assessment, compare the same route and weather on each target device. Measure sustained frame times during a six-star chase and after multiple visits to the city, sanctuary and cinema. These checks do not establish a guaranteed frame rate. `node tests/reserve.mjs` checks the snakes, the remains, the board and the scooter, both fronts and the heavy units in the running game.