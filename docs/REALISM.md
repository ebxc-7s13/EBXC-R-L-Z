# R L Z | City and wilderness update

## Visual direction

From the driver's seat you should read the road surface and see the structure behind the glass. From a helicopter you should see a skyline with occupied roofs and a gradual transition from streets to open country. On foot you should find useful destinations behind the architecture.

| Area | What you can see | How the browser handles it |
| --- | --- | --- |
| Sky | Sunlit cloud edges, height-dependent wind shear and low haze | Reuse the existing Poly Haven cloud maps and atmospheric lookup. Calculate rim brightness from coverage and viewing direction. |
| Light | More subdued direct sunlight under changing overcast | Share the same sunlight with foliage and the scene. Keep the existing day and night, shadows, reflections and rain. |
| Materials | Window frames, recessed edges, rain-darkened walls, asphalt repairs and variable gloss | Fade fine marks with distance. Reuse surface noise and the existing reflection pipeline. |
| Vehicles and foliage | Adjusted clearcoat highlights, varied fern colours and more light passing through leaves | Keep the existing models, deformation and batched vegetation. |
| Architecture | A bank and City Hall with columns, signs, trim and glass, plus roof vents and aerials | Fit new exteriors onto existing blocks and group roof fixtures by neighborhood. These buildings offer work outside. |
| Perimeter | Uneven grassy shoulders and ridges beyond the north and south streets | Draw a low-detail landscape mesh. Keep the rectangular road grid and existing playable bounds. The distant hills are scenery. |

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
| 4 | Two patrols and two black FBI vans | None |
| 5 | Two patrols and three FBI vans | One Kestrel |
| 6 | Patrols, two FBI vans and army transports | Two Kestrels |

Expect a short mobilization delay. Road units use the existing Rapier vehicles, steering, collision response and road network. At high alert you face rifle fire and mobile bursts. Helicopters follow a damped orbit with terrain sampling and line-of-sight checks. You can shoot them down. They use simplified flight and hit volumes. Six stars allow up to five, seven or nine road units on low, medium and high, respectively. Personnel share an animation rig. Army personnel have additional equipment. Use WARRANT in the city for a maximum-alert challenge.

## Verification

Open ../tests/ibis.html in a browser through your game server. The isolated low-quality test skips save writes. It checks cinema re-entry, wildlife, mission state, vehicle allocation and air support. For a full performance assessment, compare the same route and weather on each target device. Measure sustained frame times during a six-star chase and after multiple visits to the city, sanctuary and cinema. These checks do not establish a guaranteed frame rate.