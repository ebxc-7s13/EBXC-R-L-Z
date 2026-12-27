# INDIA • East Passage

Spoilers for the uncharted coast. I designed a fictional, compressed Andhra-inspired peninsula. I used [Krishnalanka flower market](https://timesofindia.indiatimes.com/city/vijayawada/dasara-demand-sends-flower-prices-soaring/articleshow/135051726.cms) and [the coastal paddy landscape](https://commons.wikimedia.org/wiki/File:Paddy_agricultural_field.jpg) as references. All models are procedural. No photographs or third-party assets are bundled here.

## Controls and itinerary

1. On foot, use the Codes panel or type JESUS to run on water. JETPACK works too. Travel east from the middle of the city beach, around the pier. The bar tracks horizontal distance across about 1.18 km of open sea. If you miss the tip, steer toward the centre or continue east toward the wider shore.
2. Follow the trunk road from Kadalapuram through Revu and two farming villages. At marked stands use E or the action button to borrow a cycle or drive an auto, then use it again to dismount. Use ordinary walking controls and sprint for speed.
3. Return west across the sea. Use BOARD or SCOOT on foot in the original city for the skateboard and two-wheel kick scooter. Toggle the active code again to stop.
4. The region has no atlas markers, teleport listings or minimap. Reset on foot is an emergency return to the original city.

## Implemented details

- Widening coastline, tiled roofs, multi-floor pastel shops, balconies, rooftop tanks, Telugu and English signs, posters, utility lines, coconut palms, rice plots and irrigation channels.
- Four street markets, striped awnings, vegetables, flower garlands, shoppers and sellers. Temple gateways, a domed mosque and a church with bell tower are exterior landmarks.
- Mixed clothing including saris, kurtas, skullcaps, full-length veils, shirts and bare-chested adults in wraps. Running children leave at night. One clothed adult occasionally faces a wall to relieve himself.
- Left-side traffic with auto-rickshaws, motorbikes, cycles and occasional cars. Cows, stray dogs, rats and snakes follow different road paths.
- Asphalt gives way to muddy tracks, standing water, scattered plastic and rubbish piles at selected corners.
- Static geometry grouped in 75 m cells, shared sign texture, instanced moving crowds, lower population and draw radius on phones. One lazy module and a single cached set of colliders per session.

## Scope

This is a stylized exploration region. Buildings and counters block movement. Street actors and traffic are ambient, outside the original combat and vehicle physics systems. Local rides use the character controller. The original city retains its jobs, police and garage. Travel distance drives the bar independently of network speed. A failed load keeps the crossing bounded and permits a westward retreat. Check tests/ibis.html for regression coverage.
