# TI CYCLES – RIDE YOUR WAY

*Choose Your Ride. Own Your Journey.*

TI CYCLES – RIDE YOUR WAY is an endless 3D cycling game for the browser. It is built with Next.js, React Three Fiber, Drei and Tailwind, in JavaScript with no `src` folder.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
# production
npm run build && npm start
```

Needs Node 18.18+ (Node 20 or 22 recommended).

## How it plays

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → (or A / D) | ◀ ▶ buttons |
| Pedal (the bike only moves while you pedal) / brake | hold ↑ / ↓ (or W / S) | Pedal / Brake buttons |
| Camera (Wide / Zoom) | C | camera button |
| BMX tricks (in the air) | ←/→ spin, ↓ backflip | arrows / brake |
| Jump | Space | Jump |
| Pause | P / Esc | ❚❚ button |

- Score: +1 per metre, +25 per energy token, +50 for big air off a ramp. You have 3 lives.
- Jump over cones, logs and potholes. Steer around barriers, cars, rocks, fences and barrels. Mud slows you down, and ramps (Adventure Track) launch you into the air.
- The game speeds up every 500 m. The best score is saved in the browser.

## Game modes

- **Play Levels (career):** four levels, one per bicycle category. Each has its own world, lighting, obstacles, surfaces, ambience and music. All levels are open from the start. Progress, best scores, stars and best completion % are saved in the browser, and any unlocked level can be replayed.

  | # | Level | Bike type | Highlights |
  |---|---|---|---|
  | 1 | Mountain Adventure | MTB | Golden-hour forest, muddy winding single-track, hills that can float you off crests, rocks, log fences, hazard barriers, crates, dirt kickers |
  | 2 | City Speed | Road | Sunset city, sharp turns with chevron boards, buses, cars and jersey barriers, high speed |
  | 3 | Nature Explorer | Hybrid | Parks and countryside, mixed asphalt / gravel / plank surfaces, two river bridges |
  | 4 | Extreme Stunts | BMX | Floodlit skatepark, kickers, fun boxes and rails. In the air, ←/→ spins and ↓ backflips; land straight or bail |

  Every level has a finish line, a time limit and glowing blue and purple checkpoints, each worth bonus time. Corners push the rider wide, so steer through them. The HUD shows completion %, checkpoints, time left, distance, speed, score and tokens. Finishing shows the Level Complete screen with stars and a time bonus.
- **Endless Ride:** the original infinite ride through City, Nature and Adventure tracks.

**Bike → level matching:** each bike in `lib/bikes.js` has a `type`. MTB: Roadeo Draugr, Roadeo Beast and Montra Reggae. Road: Mach City Vienna. Hybrid: BSA Ladybird Breeze. BMX: BSA Basher. The catalogue has no dedicated road bike or BMX yet, so the closest products stand in. Add real ones by giving them `type: 'road'` or `'bmx'`. Choosing a bike preselects its level; picking another level offers to switch to a matching bike.

**Cameras:** **Wide** (the chase view behind the rider) is the default in every mode. **Zoom** is the close first-person view over the bars. **C** (or the camera button, labelled WIDE / ZOOM) switches between them, and the choice is remembered (`localStorage` key `ti-ride-camera`). The countdown intro always shows the whole rider; zoom view starts at GO. Zoom shows the gloved hands on the grips, the bar, stem, brake levers, cables, shifter, a live-speed bike computer and the front fork and wheel. The bars turn with steering, the view bobs with pedalling, rises when sprinting, pitches with the terrain and chatters on dirt.

**Level files:** `lib/levels.js` holds the course shape, visuals, obstacles, audio and timing. `lib/course.js` is the curve and hill engine, `components/three/game/CourseTrack.js` the bending road and terrain, `LevelScenery.js` the per-level worlds and `Checkpoints.js` the portals and finish gate.

## Riders (character select)

After **Play Levels** or **Endless Ride** you pick a rider (step 1 of 3), then a bike, then a level or track. The live rider turns on the showroom turntable, on the bike you have selected. Your choice is saved in the browser (`localStorage` key `ti-ride-rider`) and used in both camera views.

| Rider | Body | Look |
|---|---|---|
| Arjun · Trail Boss (default) | male | bearded; black and red TI CYCLES kit, black helmet, white shoes |
| Priya · Mountain Sprinter | female | ponytail; black and teal kit, white helmet |
| Kabir · City Racer | male | light stubble; navy and blue kit, white helmet, blue shoes |
| Ananya · Stunt Queen | female | ponytail; black and orange kit, orange helmet |
| Vikram · Road Veteran | male | grey hair and beard; black and yellow kit, yellow shoes |

Riders change looks only: every rider handles the same. Each one is configured in `lib/riders.js` (skin, hair, beard, kit base and accent colours, helmet, shoes, ponytail, body), so you can add a rider by adding an entry there. The kit accent colour also sets the glove panels and cuffs.

## The rider model

There are two rigged, skinned bodies: `public/models/rider.glb` (male, 1.74 m) and `public/models/rider-female.glb` (female, 1.61 m). Both have the same 163-bone rig and are about 1.7 MB each. `tools/build-rider.py` bakes them from the **MakeHuman base mesh, skeleton and body-shape targets, all released CC0** (free for commercial use; see `CREDITS.md`). Kit regions (jersey, bib shorts, full-finger knit gloves, socks, hair, beard) are baked into the mesh as smooth distance fields, so the colours can change per rider while the edges stay crisp. Shoes, helmet and ponytail are separate meshes.

The animation is procedural full-body IK (`components/three/bike/RealRider.js`), so it fits every bike and both bodies:
- The feet stay locked on the pedals, with natural ankling. Cadence follows speed, and the cranks only turn while you pedal.
- The hands stay on the grips with the fingers wrapped round. Flat and swept-back bars are both handled. The fingers reach for the levers when you brake, and the brake levers move with them.
- Layered motion: the shoulders rock with each pedal stroke, the arms pull and the body drops when you accelerate, the elbows absorb bumps and landings, there is a fine high-speed buzz, and braking shifts the weight back.
- Posture follows speed. At normal speed the rider is seated. At medium speed they lean lower with more elbow bend. Hold ↑ from low speed or on climbs to pedal **out of the saddle**: the hips and torso move over the bars, and the bike rocks side to side.
- The ponytail streams back with speed and swings on turns.

**Zoom (first-person) view:** the lens sits at shoulder height, a few centimetres ahead of the rider's shoulders, so both gloves, the full forearms, the bars, the levers, the stem and the bike computer are in frame. The rider's arms run in from the lower corners. On wide screens the knees come up into the bottom edge at the top of each pedal stroke; on tall phone screens the knees, shorts and shoes are in view the whole time. The head and the torso right under the lens are not drawn. The lens follows the rider's seated shoulder position (it adapts to each rider and bike, including the kids BMX and upright city bikes), and the live posture only nudges it, so the framing stays steady when standing or hitting bumps. The horizontal field of view is fixed, so the framing is the same on any screen shape. Defaults are in `FP_CAM` in `components/three/game/GameScene.js` and `FP_NEAR` / `FP_UPRIGHT` in `RealRider.js`. For live tuning you can set `window.__fpCfg = { dy, dz, pitch, hfov }` in the browser console.

**Swapping in a photoreal character:** put a rigged GLB at `public/models/rider.glb` (or point `RIDER_MODELS` in `lib/riders.js` at it). MakeHuman and Mixamo bone names are recognised automatically, and models facing +Z are turned round automatically. A custom model keeps its own materials. To rebuild the default bodies: `python3 tools/build-rider.py <makehuman>/makehuman/data` and `RIDER_BODY=female python3 tools/build-rider.py <makehuman>/makehuman/data` (clone `github.com/makehumancommunity/makehuman` first). If the GLB fails to load, the game falls back to the simple built-in rider.

## Sound

The music and all sound effects are synthesised live in `lib/audio.js` with the Web Audio API. They are original, with no audio files or licences needed.
- Background music: a calm menu track and an energetic race track (124 BPM).
- Ride sounds: wind that rises with speed, road and dirt rumble, pedal strokes and chain ticks synced to the crank, and freewheel ticking when coasting or in the air.
- Effects: sprint boost, coin, collision, jump and land, ramp, mud and water splash, checkpoint chime, low-time warning, crowd cheer for tricks, countdown, start, finish fanfare.
- Terrain sounds: dirt grit, gravel crunch, bridge-plank knocks and concrete joints.
- Ambience per world: forest birdsong, city traffic and horns, park birds and breeze, skatepark crowd. Each level also has its own tempo and key for the race music.
- Audio starts after the first tap or key press (browser autoplay rules). There's a mute button, plus separate **Music** and **Sound effects** volume sliders on the menus and in the pause screen. Settings are saved in the browser.

## Riding

You only move while you pedal: hold ↑ / W, or the PEDAL button on touch screens. Let go and the bike freewheels and slowly rolls to a stop, faster uphill and slower downhill. ↓ / BRAKE stops you. The rider stands to power up to speed and on climbs, and sits and tucks when cruising fast. The cranks stop turning when you coast.

## Screens

Loading → Main menu (Play / How to Play) → Rider selection (3D turntable) → Bike selection (product photos + 3D turntable) → Track selection → Gameplay HUD (score, lives, tokens, distance, timer, speed) → Game over (Play Again / Change Bike / Menu).

## Project structure

```
app/                  layout, page, global styles (Tailwind v4)
components/
  GameApp.js          canvas, screen routing, keyboard input
  three/Showroom.js   studio turntable for the menu screens
  three/bike/         Bicycle (GLB or placeholder), ProceduralBike, RealRider (full-body IK),
                      riderMaterials (kit/skin/helmet), Rider (simple fallback)
  three/game/         GameScene (game loop, spawning, collisions, camera),
                      Track, Scenery, Obstacles, Tokens, Particles
  ui/                 all 2D screens + HUD + touch controls
lib/
  bikes.js            ← bicycle catalogue (photos, GLB paths, colours, copy)
  riders.js           ← playable riders (looks, body model)
  environments.js     ← the three tracks (lighting, fog, obstacle mix)
  brand.js            ← brand colours, title, tagline, logo path
  audio.js            ← synthesised music + sound effects
  gameState.js, store.js, textures.js
tools/build-rider.py  bakes the rider GLBs (male / female) from MakeHuman (CC0)
public/bikes/         product photos (supplied by TI Cycles)
public/models/        put official GLB models here (see README inside)
public/brand/         put the official logo here
```

## Replacing placeholders with official assets

1. **3D models:** add `public/models/<bike>.glb` and set `model` for that bike in `lib/bikes.js`. Until then each bike uses a stand-in built in code. The stand-in matches the photo's frame type, colours and visible features (step-through, basket, battery, suspension fork, disc brakes, mudguards), but it is not the real model. See `public/models/README.md`.
2. **Logo:** add the file to `public/brand/` and set `logo` in `lib/brand.js` (e.g. `'/brand/ti-cycles-logo.png'`). Until then the text wordmark is used.
3. **Product copy:** `category`, `highlights` and `colourway` in `lib/bikes.js` only describe what can be seen in the photos. Replace them with official copy.
4. **Hide the setup hints:** set `showAssetHints: false` in `lib/brand.js`.
5. **More bikes** (e.g. Montra Reverb / Downtown, Track & Trail models): copy an entry in `lib/bikes.js` and add its photo.

`stats` (speed / control / jump) only tune gameplay. They are not product specifications.

## Performance notes

- No textures are downloaded: road, ground, facades and particles are generated on canvas at startup. The product photos total about 0.7 MB.
- Scenery uses instancing and is recycled. A typical frame is about 150–190 draw calls (including shadows) and about 70–100k triangles.
- One 1024 px shadow map. Adaptive pixel ratio (`PerformanceMonitor`) drops resolution on slower devices.
- Debug: `window.__tiGame` exposes live game state in the browser console.
