# Development guide

How Skyport is built, and what to know before changing it.

## What this is

Skyport (skyport.space) — a browser-based real-time 3D satellite tracker. Static Next.js export (no server code in this repo; a few features call a separate AWS backend, see below), Three.js via React Three Fiber, deployed to GitHub Pages on every push to `main`.

## Commands

Uses npm (a stale `pnpm-lock.yaml` exists; ignore it).

```bash
npm run dev            # dev server at localhost:3000
npm run build          # static export to ./out — this is the deploy artifact
npx tsc --noEmit       # typecheck (the build does not do this)
npm test               # vitest; one file: npx vitest run tests/orbits.test.ts, one test: add -t "name"

# Data baked into the repo; each script documents its source and output
npm run fetch-catalog  # all active satellites, CelesTrak → public/data/catalog.json
npm run fetch-artemis  # Artemis II trajectory, JPL Horizons → public/artemis-live-trajectory.json
npm run fetch-jwst     # JWST path, JPL Horizons → public/data/jwst-ephemeris.json
npm run build-borders  # country/state borders → lib/earth-borders.json
npm run build-textures # NASA GIBS → public/textures/earth-*.jpg
npm run build-sky      # star catalogue and Milky Way → public/data/stars.bin, public/textures/milkyway-2k.jpg, cinema/milkyway-6k.webp
npm run build-models   # spacecraft, mostly NASA's → public/models/*.glb; one: -- hubble (the ISS alone takes minutes)
npm run build-cities   # places to choose from in My Sky, with their time zones, GeoNames → public/data/cities.json

# Solar system view
npm run build-tracks      # paths of spacecraft, comets and asteroids, JPL Horizons → public/data/solar/tracks.json; one: -- juno
npm run build-orbiters    # orbits around the Moon and Mars, Horizons → public/data/solar/orbiters.json
npm run refresh-paths -- <file>   # the paths of working craft, as far as Horizons predicts them now; what update-paths.yml runs weekly
npm run build-spacecraft  # everything else about spacecraft, from scripts/solar/*-facts.json; run it after the two above
npm run build-moons       # orbits of the major moons, fitted to Horizons → public/data/solar/moons.json
npm run build-asteroids   # the asteroid belt, JPL → public/data/solar/asteroids.*
npm run build-body-facts  # sizes, masses, spin axes, JPL and NAIF → lib/solar/facts.json
npm run build-solar-maps -- <download-dir>   # maps of the worlds, 900 MB of sources → public/textures/solar/
npm run measure-deep-sky -- <download-dir>   # where a nebula photo lies, from its stars → scripts/deep-sky/measured.json
npm run build-deep-sky -- <download-dir>     # nebulae and galaxies → public/textures/deep-sky/, lib/solar/deep-sky.json
npm run build-deep-sky-3d -- <download-dir> <gaia-dir> [ids]   # their shapes and stars → public/textures/deep-sky/, public/data/deep-sky/, lib/solar/clouds.json

# Landing places on the Moon and Mars
npm run build-landing-ground -- <download-dir> [ids]   # photos and heights from orbit; up to 1 GB of sources per place

# Space sites
npm run build-site-ground -- <download-dir> [ids]   # ground photos and heights → public/textures/sites/, public/data/sites/*.heights
npm run build-sites       # everything else about the sites, from scripts/sites/ → public/data/sites/, lib/sites/places.json
npm run build-antennas    # NASA's 34 m and 70 m antennas → public/models/dsn-*.glb
npm run build-rocket-models   # NASA's SLS → public/models/sls-block-1.glb
npm run build-ground-detail -- <folder>   # what grass, soil, paving and rock look like close up → public/textures/sites/ground-*.webp
# Sharp photos, laser scans and the land out to the horizon: Python, see scripts/sites/closeups/README.md

# The ride to space and the picture of tonight's sky
npm run build-ride-moon -- <download-dir> [east|west]   # the edges of the Moon, 0.6 GB of sources for each → public/textures/ride/, public/data/ride/
npm run build-ride-music -- <dir> [--only=starship-short]   # composes the music; macOS only → public/audio/*.m4a
npm run build-near-side             # relief of the Moon for the posters → public/textures/cinema/moon-*.webp
npm run build-sky-figures           # constellation lines → public/data/sky-figures.json
npm run build-star-distances -- [saved-answer.csv]   # named stars by distance, ESA Hipparcos → public/data/star-distances.json

# Starship Flight 16
npm run build-starship-flight       # solves the flight for its published times, 4 s → public/data/starship-flight-16.json
npm run build-starbase-pad -- <w3_pad.glb>   # Pad 2 with moving arms, from starship-blender → public/models/starbase-pad-2.glb
npm run build-starship-clouds -- <work-dir> [launch|booster|ship] [--light-only]   # the steam at the pad as a flow, and the light in it; needs clang++, 4 GB and many minutes → public/data/starship-clouds/*.webp
python scripts/starship/land.py <download-dir> [land] [near] [close] [water]   # photos of the land around the pads; needs numpy, scipy, Pillow, rasterio → public/textures/starship/land*.webp
```

`npm run lint` does not work: eslint is neither a dependency nor configured. `next.config.mjs` sets `typescript.ignoreBuildErrors: true`, so **a passing build does not mean the types are clean**.

The tests cover positions, eclipses, clock, scale, the Artemis trajectory (all checked against JPL Horizons values in `tests/fixtures/`), the catalogue and its conversion, what is overhead, city search, shared links, the start page (who sees it, framing, day and night), the clouds at the date line, the solar system (against Horizons), nebula positions, spacecraft and landing places (orbits against Horizons, the Sun against the labels of photos), meteor showers, the ride to space (that it never jumps, spins, or flies through the ground, however its film is cut), its land when photos come late or never, tonight's sky (against an almanac), Starship's flight (published times, stages that do not touch, a landing in the arms), its film (cameras outside the hull and above the ground) and the same flight in VR (lenses, head, seats that never turn), local times, the music in videos and the space sites (sizes against published ones, level pads, flame pits, that nothing mapped stands inside a rocket). Nothing tests the UI or rendering; check those in a browser.

Never hand-edit the baked files; rerun the scripts. None of them runs as part of `npm run build`. The JWST file ends on 2029-01-01; after that the app falls back to the L2 point until it is refetched.

`README.md` and `SUMMARY.md` are partly out of date (e.g. they list GOES-16, which is not in the registry). Trust the code.

## Architecture

### State and rendering split

All app state lives in `components/skyport-app.tsx` via `useState` (no state library): satellite list, selection, search, filters, active simulations, support modal. Props are drilled down. `components/earth-globe.tsx` is a thin `next/dynamic` wrapper with `ssr: false` — Three.js cannot be server-rendered; never import `earth-scene.tsx` directly from a server-rendered path.

`components/earth-scene.tsx` wires up the R3F `<Canvas>`; the parts are in `components/scene/`. Spacecraft are GLB files; see Spacecraft models below.

`lib/view-store.ts` holds how the user looks at the scene (camera mode, real/holo Earth, true scale, graphics quality), because both the panels and the canvas, which is a separate React root, need it. `scene/camera-rig.tsx` is the only thing that moves the camera: add a view by giving it a `CameraMode`, a default aim and limits there, and a button in `components/view-controls.tsx`.

`useFrame` priorities matter: Artemis playback (−200) sets the date, `FrameClock` (−100) latches it and updates `frameState` (Sun, Moon, scale), `CameraRig` (−50) moves the camera, then everything else (0), then `PostEffects` (1), which takes over rendering in high quality only.

### Start page (`components/start/`, `lib/start/`)

`app/(app)/page.tsx` holds the start page and, loaded separately, the app. The words are in the HTML, so they show before any script runs.

- `lib/start/arrival.ts` decides who sees it: first visits do; returning visitors and shared links go straight on. It runs as a script in the head, before the first paint, so that nothing flashes. **`/#start` always shows the start page**, which is how to look at it again.
- `start-earth.ts` draws the Earth in plain WebGL 2 long before Three.js has loaded. The 3D globe then takes its place without a visible change. That only works while both use the same shaders (`components/scene/earth-glsl.ts`) and the same framing (`lib/start/framing.ts`): change those, never one side alone.
- The progress bar counts three real steps (picture, globe, satellites), reported with `reportLoaded()`. Do not add steps that nothing stands behind.
- `load-guard.tsx` shows a message when the app cannot start: no WebGL 2, or code that failed to load.
- Borders, orbit rings and site markers are hidden there and fade in when the visitor enters.
- **Share picture** (`public/share-earth.jpg`, 1200×630): a photo of `/#start` with the satellites loaded, the buttons hidden and the location lookup blocked, so that no "YOU" marker is in it. Give a new picture a new file name, because other sites keep the old one for its address.

### On a phone (`components/phone/`, `lib/phone/`, `app/phone.css`)

Up to 767 px wide, or held sideways, the bars and panels give way to a search button, five tabs and one sheet at a time. `usePhone()` and the `phone:` variant in `app/globals.css` use the same query: change both. Tablets and computers keep the bars, and nothing here may change how they look.

- `phone-chrome.tsx` puts it together. The 3D views themselves are the same ones and are never mounted twice.
- **The room** (`lib/phone/room.ts`): the canvas fills the screen, and whatever lies over it says so with `useCover`. The cameras take the uncovered part as their picture (`aimAtRoom`), so the subject stays in the middle of it while a sheet moves. A new bar or sheet has to report what it covers, and a new camera has to ask for the room.
- **Sheets** (`sheet.tsx`) rest at three heights; `detents.ts` decides where one goes when it is let go. The head holds what matters most, because it is all that shows at first. Call `revealView()` when a choice is answered in the view, so that a full sheet makes way.
- Panels are written once. Their contents are shared, and inside `.phone-ui` the same class names get larger letters, the phone's typeface and plain surfaces. Write headings as "Next passes" with the class `caps`: they are capitals on computers only. Use `text-pico` to `text-tiny` instead of sizes in pixels.
- Component classes in `phone.css` are in `@layer components`; otherwise they would beat Tailwind's utilities.
- **Pictures on the Explore cards** (`public/phone/`): photos of the views themselves, with everything but the canvas hidden, 540×459 (Starship and the sky finder 1062×531).

### Coordinate system (the part that's easy to get wrong)

- `lib/frames.ts` defines the one inertial frame, "ECI": the true equator **of date**, in km. SGP4 already outputs it. Anything in J2000 (astronomy-engine vectors, star catalogues, Horizons data) must go through `j2000ToEci()`.
- Satellites never rotate with the Earth: the Earth group turns under them each frame via `getGMST()`. Anything pinned to the ground (borders, grid, aurora, observer marker, presence dots) must be a child of the rotating group (`GroundFixed`); anything orbiting must not be.
- ECI → Three.js axes: x → x, z → y (north pole = up), y → −z. Use `toScene()` (`scene/frame-state.ts`) for positions and `eciToSceneAxes()` for directions.
- Distances come in two scales, defined once in `lib/space-scale.ts` for both CPU and shaders: **compressed** (Earth radius 2 units, LEO 2.3–3.5, GEO 4.5, Moon 20) and **true** (1 unit = 3,185.5 km). Overviews use the compressed scale unless the user picks true distances; every close-up, Cupola and My Sky view uses the true one. Never hardcode an orbit radius; call `sceneRadius()`.
- Spacecraft models use body axes: +X forward, −Y toward Earth, +Z starboard. `lib/attitude.ts` turns them; nodes tagged `userData.sunHinge` (`'x'` or `'z'`, the joint's axis) rotate so that their +Y faces the Sun.

### Simulation clock

`lib/sim-clock.ts` is the single source of time for the scene **and** the panels, for every object including the Moon and Starlink. It runs at real speed; the time bar can pause, speed up (to 1000×) or scrub it by up to 7 days, beyond which TLEs are useless.

- In `useFrame`, read `getFrameDate()`: at 1000× two reads within one frame would be kilometres apart. Everywhere else use `getSimDate()`. Never use `new Date()` for anything tied to the sky.
- `setSimTimeOverride()` replaces the clock during Artemis playback, and must be cleared on stop/unmount.

### Satellite data flow

1. `lib/satellite-registry.ts` defines the tracked satellites (NORAD IDs, category, signals, data feeds). **To add a satellite**: add a registry entry, its model in `REGISTRY_FILES` (`lib/spacecraft-models.ts`; the model needs `onGlobe: true` in `scripts/models/`), and a feed case in `ConnectButton`'s `renderDataFeed()` (`satellite-detail.tsx`). Both dispatch on the registry `id`; without them it gets a typical model, visible only once selected, and a feed that only shows the orbital elements. The `special` flag marks `MOON`, `L2_POINT` and `GEOSTATIONARY`.
2. `lib/satellite-engine.ts` fetches their TLEs from CelesTrak once at startup (own localStorage cache, 1 h TTL) and runs SGP4 via satellite.js. CelesTrak sometimes does not answer a whole network at all, so nothing waits for it alone: `lib/first-orbits.ts` starts the catalogue download at once and, after three seconds, goes on with the orbits in there. It also predicts passes and eclipses. Positions are computed per frame for rendering and every second in `skyport-app.tsx` for the panels. JWST comes from its baked ephemeris (`lib/jwst.ts`).
3. `lib/catalog.ts` loads every other active satellite (~17,000). `lib/catalog.worker.ts` propagates them in a web worker at keyframes, and `scene/catalog-layer.tsx` interpolates between those on the GPU and draws them in one call. **Performance-sensitive: no React state or objects per satellite.** `.github/workflows/update-catalog.yml` republishes the file twice a day to the `catalog-data` branch, which the deployed site reads through `NEXT_PUBLIC_CATALOG_URL`; the copy in the repo is the fallback. The layer hides itself when the clock is over 14 days from the data.
   - Catalogue numbers have passed 99999, which a TLE line has no room for, and CelesTrak leaves those satellites out of its TLE files. So `fetch-catalog` downloads CSV and `scripts/omm-to-tle.mjs` writes the lines, with large numbers in "Alpha-5" (100057 → `A0057`, good up to 339999). Always read a number with `noradIdOf()` (`lib/norad-id.mjs`), never with `parseInt`. The registry satellites are still fetched as TLE, so one with a six-digit number would get its orbit only from the catalogue.
   - `lib/catalog-positions.ts` shares the layer's keyframes with code outside the canvas. `surveySky()` (`lib/sky-watch.ts`) uses them to check every satellite against the user's horizon once a second, which costs far less than running SGP4 for each.
4. External feeds are fetched client-side, mostly through `cachedFetch()` in `lib/api-cache.ts` (localStorage TTL cache, optional corsproxy.io fallback, returns `null` on failure). Feed modules in `lib/` (`space-events`, `conjunctions`, `space-weather`, `dsn`, `aprs-feed`) return empty/`null` instead of throwing, and the UI shows `[SIGNAL_LOST]` or similar. New sources must allow CORS or go through the proxy. Watch upstream limits: Launch Library 2 allows 15 requests/hour per IP, and the SOCRATES CSV is ~17 MB, so only its head is streamed.

### My Sky and shared links

- `components/my-sky-panel.tsx` shows what is above the user, from `lib/sky-watch.ts`. Only the ISS, Tiangong and Hubble are ever announced as visible: the others are not reliably bright enough. "Visible" means sunlit, over 10° up, with the Sun well down for the observer; the time and direction given are where it first appears, not where it rises.
- `lib/share-link.ts` turns a view into a query string and back (`?sat=iss&view=cupola`, `?sat=101512`, `?sim=artemis-ii`, `?t=20261226T143000Z`), and `hooks/use-shareable-view.ts` opens links and keeps the address bar in step. Links come from strangers: anything unknown in one is ignored, and a user's location is never put in one. The hook writes the address with `History.prototype.replaceState` because GA4 counts a page view for each call to the patched `history.replaceState`.

### The ride to space (`components/ride/`, `lib/ride/`)

"Take me to space" is a film of 100 seconds that is worked out while it plays. **Everything follows from one number, the film time**, so it can be paused, searched through and drawn again frame by frame.

- `film.ts` has the running order. `plan.ts` picks a departure in the next days at which the station really passes the visitor's city in daylight, and the clock of the ride starts there. `director.ts` turns a film time into a camera, in km from the middle of the Earth. Never add anything that moves by itself.
- The picture is painted in layers (`ride-scene.tsx`), each with a scene and a camera of its own, because metres inside the Cupola and light-years to the nebula do not fit into one depth buffer. `useFrame` priorities below 0 move things, 1 paints.
- The land is photographed: `ground-tiles.ts` picks map squares, `ground-loader.ts` downloads them, `ground-painter.ts` builds and drops them. Use only the 2016 mosaic of EOxCloudless (CC BY 4.0): the later ones forbid commercial use. Its credit must stay on the boarding page and on every shared picture that shows land.
- Map photos come late or get lost, and **a square without a photo is a hole in the land**. So every square first shows its part of a much wider photo (`WIDE_ZOOMS_OUT`), and these few files are downloaded for the whole film before the sharp ones. What got lost is asked for again after a pause that doubles each time. After a jump the globe stands alone until the land there is whole. The film waits for a view without holes that is nearly all sharp (`prepareNearly`); pictures and videos to share wait for all of it (`prepare`).
- EOX publishes no limit but blocks an address for a while when it asks for too much at once, and the browser only sees that the download failed. `download-line.ts` therefore keeps few downloads for later at once, stops asking when several fail in a row, and tries again with a few. Meanwhile the film goes on with the wider photos. **Do not test against the real service over and over**: that gets your own address blocked.
- The Moon's horizon is measured ground, one strip for each edge of its disc (`moon-ground.tsx`). Its light follows from slopes and horizons that were worked out beforehand, which is enough because the Sun always stands over the Moon's equator.
- With reduced motion, the ride is a series of still views, one for each caption.
- Sound starts only after a tap (`allowSound()`), as browsers demand. The music is played once, and the picture follows its clock (`ride-sound.ts`): never correct the music while it plays, that is heard as stutter.
- Two people from one city should not post the same thing. `Dice` (`lib/dice.ts`), chance that can be repeated from one number, deals the moment (`moments.ts`), the words (`souvenir.ts`) and the takes of the short film (`SCENES` in `film.ts`). All takes of a scene last equally long, because the music is written for these lengths. Every line of words must be true at every moment it can appear on.
- `ride-finish.ts` turns what the ride draws into a poster or a frame of the film. The giant word is drawn between the layers of the scene (`Lettering` in `ride-scene.tsx`), so that Saturn stands before it and the horizon uncovers it. A view that a visitor has picked may have a world in front of the word, so there it comes to the front.

### Tonight's sky (`components/tonight/`, `lib/tonight/`)

Each post is a film poster: one real scene, one giant word that stands inside it, and two or three small lines. Its film is a single camera move that ends on exactly that poster, so both come from the same few lines of code.

- `cards.ts` deals the subjects of an evening: passes, planets, the Moon, constellations, all satellites at once, and the star whose light is as old as the visitor. `evening.ts` works out where everything stands, and `words.ts` says it. Whatever a picture says must have been worked out for that evening; only the ISS has a brightness that anyone has measured.
- `takes.ts` has one shot for each kind of evening: what stands in front of the camera, how it moves and where it comes to rest. `Dice` deals each person another side, distance and tilt. `post-maker.ts` puts a post together.
- The stations hang over the real lights of the city, where they really are at that moment; the Moon has its real phase and tilt as seen from the place; constellations and the birthday star stand over the edge of the Earth in their real direction and height. The planets are seen from space, from the side that shows them best, and nothing in the words may claim otherwise.
- Times are always those of the city in the picture (`lib/clock-words.ts`), and days are named as people there would name them.
- City lights (NASA Black Marble, through GIBS) are asked for the nearest listed city, **never for the visitor's own place**, and not at all when the visitor hides the city. If they do not arrive, the coarse map in the repo is used. A year of birth and the visitor's own words stay on the device.

### The sky finder (`components/point/`, `lib/point/`)

"Point your phone at the sky" (`/point`) names whatever a phone is held up to. Everything is worked out on the device; neither the camera's picture nor the sensors' readings leave it.

- `phone-pose.ts` turns the sensors' angles into a turn on ground axes (x east, y up, z south). Safari and Android differ in where north comes from, and both give the **magnetic** one: `magnetic-field.ts` corrects it, tested against NOAA's own values. The model ends with 2029.
- Phone compasses are often off by 10 degrees or more, and nothing in the browser can better that. So the visitor can line the ring up with the Moon or a bright star, never the Sun, and `PhoneSensors.correction` keeps the difference. A compass is only believed while the phone is not held steeply (`northFromCompass`).
- `finder.ts` is the engine and draws outside React: `sky-stage.ts` (three.js) paints the sky, stars and satellites, `sky-ink.ts` a 2D canvas of names, lines, ring and arrow over it. React only hears of what is in the ring, the goal and the state of the compass (`FinderNews`).
- `overhead.ts` has the catalogue worker of its own, because the globe's one belongs to the globe's clock.
- `daylight.ts` works out the colour of the sky for the height of the Sun, and `eye.ts` what one can see at that brightness. Never call something visible without asking it.
- Constellations are named by their official borders (`constellations.ts`), not by the nearest figure.
- Sensors and the camera need https. To try it on a phone, serve `out/` with a certificate; `localhost` is not enough there.

### Pages for cities (`app/iss/`, `components/city-sky/`, `lib/city-sky/`)

`/iss/pune` tells when and where to see the space station from Pune. These pages are for people who search the web, so they are plain HTML that is complete without scripts, and **they must never load the app**: `app/layout.tsx` only holds what every page needs, and what belongs to the app is in `app/(app)/layout.tsx`.

- `big-cities.ts` lists the cities; their places and time zones come from `public/data/cities.json`. To add one, add its name there. A name that is not in the data stops the build.
- `forecast.ts` works out passes, planets, Moon and darkness, first in the build and again in the browser from the moment the page is opened. `words.ts`, `shapes.ts` and `sky-words.ts` stay free of the astronomy library, which only loads once the page stands.
- Times are those of the city, written as people there write them. The build does not know when a page will be read, so it writes dates; "tonight" only appears in the browser.
- When nothing can be seen for ten days, the page says so. That is common away from the equator and not a fault.
- `/calendar/pune.ics` can be followed by any calendar. It only stays true because the site is built anew every day (`schedule` in `deploy.yml`), with the newest orbits. If that ever stops, the pages ask for `stations.json` on the `catalog-data` branch, and say how old the orbits are if they get none.
- Clouds come from Open-Meteo in the visitor's browser, for the city's coordinates. The credit in the footer has to stay.

### The film studio (`components/cinema/`)

- `darkroom.ts` develops every poster and film frame: the scene is drawn with its full range of brightness, then come glow, exposure, a film's curve, colours, vignette and grain. Scenes for it must give out linear light, without tone mapping. The ride is already tone-mapped, so `picture-light.ts` turns it back into light first, and calms white clouds where words will stand.
- `night-earth.ts`, `station-shot.ts`, `planet-shot.ts`, `moon-shot.ts`, `orbit-shot.ts` and `swarm-shot.ts` are the sets. The Moon's shadows follow from measured heights (`scripts/build-near-side.mjs`).
- `lettering.ts` sets the words in Jost. It spaces letters one by one, because Safari cannot space those of a canvas. Load the typeface with `loadPosterFont()` first: a canvas falls back to another one without a word. A name on two lines moves down, clear of the small line above it.
- A texture lookup that wraps around the sky must choose its longitude in the same way in neighbouring pixels (`stars.ts`), or the graphics chip picks its blurriest copy there.
- Each stage is a WebGL context of its own beside the globe's. Browsers allow only a few, so always `close()` it.

### Pictures and videos to share (`components/share/`, `lib/share/`)

- The ride, tonight's sky and Starship hand `ShareStudio` a `paint` and a `film` function. `movie.ts` packs the video on the visitor's own device (H.264, through mediabunny, which is loaded only then). Nothing is uploaded.
- Many Android phones cannot make H.264 in its High profile, so `findEncoding` also asks for Main and Baseline.
- Posts are painted by the processor (`lib/tonight/paper.ts`): on an Android test phone the graphics chip lost the stars when one canvas was drawn onto another.
- The globe rests while the studio covers it (`frameloop` in `components/earth-scene.tsx`). Otherwise it slows the making of a video down many times over.
- The music goes into the video as it is, packet by packet (`copyMusic`). Many phones, such as iPhones with iOS 18, cannot encode sound, so never go back to encoding it. A film must therefore be exactly as long as its music.
- Posts use only the app's own views and music. The licences of the land, the nebula photo and Saturn's radio sound ask for a credit on them (`creditAt` in `lib/ride/souvenir.ts`).
- Phones get their own share sheet with **only the file** and an empty title: with words beside it, Instagram offers no stories or drops out of the list. No web page can hand Instagram a file in any other way.
- The Instagram button is always there. Without a share sheet (computers, old browsers, plain http) it saves the file and shows the steps by hand (`instagram.ts`). On iPhones, downloads land in Files, where Instagram does not look, so the steps lead to Photos.
- `/ride`, `/tonight` and `/starship` are pages for the sake of their link pictures (`public/share-*.jpg`). A script in the head turns them into `/?open=ride` and so on before anything is drawn.
- `navigator.share`, video encoding and the clipboard need https (or localhost). On a phone in the home network, test with the deployed site.

### Clouds on the globe

Today's clouds come from a daily NASA mosaic that begins and ends at the date line, so its two edges are a day apart. `closeDateLine()` (`lib/cloud-mask.mjs`) blends in a strip of the day before; without it a straight cut runs down the Pacific.

### Four worlds

`lib/world-store.ts` says which one is open: `earth`, `solar`, `site` or `landing`. The other three cover the Earth view and are loaded on first use, through `components/worlds.ts` so that they share one copy of Three.js. The Earth view stays mounted for a quick return, with its frame loop stopped and `inert`. Each world has its own `<Canvas>`, store and address (`?world=saturn`, `?site=ksc-lc-39b`, `?landing=curiosity`).

### Solar system (`components/solar/`, `lib/solar/`)

- The camera is always at the origin and one unit is its distance to what is in focus; positions stay in km as doubles until `toScene()` in `solar-frame.ts`. Never put a body at its absolute position: 32-bit floats would make it jump.
- Its clock (`lib/solar/solar-clock.ts`) is separate from the Earth view's and reaches from 1950 to 2080. `positionOf()` in `ephemeris.ts` returns `null` outside the time a track covers; handle that.
- Planets come from astronomy-engine, moons from fitted orbits, everything else from recorded tracks. Close flybys are stored relative to the planet.
- Bodies without a free official model or a measured size are only named dots. Say in `picture` what is simplified about the others.
- How worlds are turned: `orientation.ts`. For the Sun, planets, Pluto and the Moon use only its `axesOf()`, never `poleRaDec` from `facts.json`: those numbers lack the periodic terms (Mars would be 1.6° off, and the Moon rocks by up to 8°).
- Spacecraft: `craft-facts.json` and `landed-facts.json` hold every fact with its source. Orbits around the Moon and Mars are slowly changing ellipses, good to about 2°. `untracked` says why a craft has no place on the map; never give it one. A mission that is over is shown on its `seenOn` day (`hooks/use-past-mission.ts`).
- **Recorded paths end.** Horizons only predicts working craft a few weeks to months ahead. `.github/workflows/update-paths.yml` records those again every Monday and publishes them to the `spacecraft-paths` branch, which the deployed site reads through `NEXT_PUBLIC_PATHS_URL` and lays over the paths in the repo (`lib/solar/path-updates.ts`). Without them the site still works, but a craft past the end of its path is not shown, or only at the world it orbits.
   - The job checks each new path against the one in the repo and keeps last week's for a craft that fails. It fails as a whole, and publishes nothing, when that happens to more than half of them. Its warnings name craft that failed or whose path ends within two weeks.
   - A craft that goes into orbit needs a hand: the job stops its path there and says so. Add it to `scripts/solar/orbiters.mjs`, mark it `hasArrived` in `tracked-objects.mjs`, add the day to `ARRIVALS` in `craft.mjs`, then run `build-orbiters` and `build-spacecraft`. Next are MMX and the two ESCAPADE craft at Mars in 2027.
- Nebulae and galaxies sit where `measure-deep-sky` found them by matching their stars with ESA's Gaia catalogue. Do not use the positions printed on the photo pages; about a third are off by several arcminutes or more.

### Nebulae and galaxies in 3D (`components/solar/deep-sky-3d/`)

- The photo is split into stars and gas. The gas is laid out in depth by `scripts/deep-sky/clouds.mjs`, which names a paper for every shape and says what is measured, modelled or estimated; the panel shows that. Seen from Earth the result must equal the photo.
- Stars stand at their Gaia distances where those are good enough, otherwise by the shape of the cluster.

### Landing places (`components/landing/`, `lib/landing/`)

- Same axes as the space sites. Three nested squares of real photos and heights: LROC and LOLA on the Moon, HiRISE and MOLA on Mars. The photos already contain sunlight, so the Sun stands where it stood when they were taken, and the ground is not lit again.
- `seenAt` in `scripts/landing/sites.mjs` moves a craft by some metres to where the photo shows it with its shadow.
- Mars photos are grey; `air.ts` colours ground and sky with values measured by the camera of Mars Pathfinder.
- `lib/landing/landed-models.ts`: a craft without a true or published model is only marked. Our own models carry a `note` that says so.

### Space sites (`components/sites/`, `lib/sites/`)

- `scripts/sites/facts/*.json` holds every fact with its source. Hardware gets a 3D model only if its size is published or can be measured in a USGS laser scan (say which); otherwise it is a name on the photo. Keep it that way.
- `scripts/sites/models.mjs` picks a design for each dish and telescope building; the designs are in `components/sites/models/antennas/` and `observatories/`, each drawn after photos of the real one. NASA's own 34 m and 70 m antennas come from `scripts/build-antennas.mjs`. `tests/telescopes.test.ts` checks sizes, pointing and that an open dome does not stand in its telescope's view.
- Scene axes at a site: x = east, y = up, z = south, metres. Angles called azimuth run clockwise from north.
- A rocket on a pad is there for size and is labelled "not live".
- Worldwide heights come from radar, which also recorded launch towers and big dishes as hills (`STRUCTURES_IN_RADAR` removes them). Japan has its own bare-ground survey. Dishes that stand as models are painted out of the aerial photos (`clean-ground.mjs`, `closeups/retouch.py`).
- **Ground** comes in four layers, each cut out where the next finer one lies: the horizon (120 km square, Earth's curvature built in), the wide square (20 km, 10 m photos), the near squares (1.4 km, aerial photos) and around each site a close square (512 m). Where a laser scan exists, its buildings, tanks and trees are measured in it; elsewhere they are from the map (Overture Maps) and tree heights from a satellite map, and `mapped` in its notes says so. `ground-material.ts` shades them all and adds grain from photographed materials where the photos end.
- **Photos hold reflectances, not looks.** All are matched to what Sentinel-2 measured and stored the same way (`PHOTO_EXPOSURE`), so that the light can be computed: `lib/sites/atmosphere.ts` gives sky and Sun for the height of the site, `light.ts` meters them like an eye, `tone-curve.ts` maps the result to the screen. Do not brighten a photo or a lamp to taste; find what is physically wrong.
- **Shadows and shade.** All ground casts shadows, so hills shade a site when the Sun is low. How much skylight reaches each spot past walls, trees and dishes is computed beforehand (`<site>-shade.webp`).
- **Ground under hardware** is levelled, because the radar heights are too coarse for a pad. Flame pits are cut to their published depth (`closeups/pits.py`), counted from the deck.
- Launch pads get their towers, tables and masts from `scripts/sites/structures.mjs` (designs in `components/sites/models/structures/`). A table whose size nobody published is called "(typical)". LOFAR and SKA-Low stand at their surveyed antenna positions.
- **The origin of a place is the position of its first site.** Changing that means building its ground, horizon, near and close squares again.
- What the credits say about typical walls and trees, and about clear weather, must stay true.
- These facts age: launch counts, next launches of a pad's rockets, what has been demolished. Status texts carry their date where it matters.

### Meteors (`lib/meteor-showers.ts`, `components/scene/meteors.tsx`)

`lib/meteor-showers.json` is Tables 5 and 6 of the International Meteor Organization's calendar for 2027, with parent bodies from the IAU Meteor Data Center. Peaks are found from the Sun's longitude, so the table works for other years too. The meteors drawn in My Sky are random, with true directions and speeds, and far too many: the caption that says so must stay.

### Spacecraft models

- `lib/spacecraft-models.ts` picks a model for every satellite, by registry id, then name, then category. Most have no public model and get a typical one; `match` says so and the panel shows it (`components/model-source.tsx`). Never present a typical model as the real one.
- `scripts/build-models.mjs` converts NASA's files (`scripts/models/nasa-models.mjs`: orientation, solar-array joints, materials) and the ones built here (`handmade-models.mjs`: Tiangong, Starlink, Orion, GPS and others NASA has no model of). Units are metres. NASA's files disagree on axes, and some are mirrored or have solar cells on the wrong side, so look at a new model from all sides before trusting it.
- Models only name their surfaces (`foil`, `cells`, `paint`, `metal`, `mirror`, `plain`, or `textured:*` for NASA's own textures); `scene/spacecraft-surfaces.ts` turns the names into materials and cuts direct sunlight in Earth's shadow.
- `scene/spacecraft-loader.ts` shows the `-lite` version on the globe and loads the full one on selection. Geometry is shared between copies; materials are not.
- `castSunShadowOn()` (`scene/lights.tsx`) gives the one spacecraft in close-up its own shadow (high quality only).

### Simulations (opt-in via nav dropdown)

- **Artemis II** (`components/simulations/artemis-ii-simulation.tsx` + `lib/artemis-data.ts`): replays the flown mission on its JPL Horizons trajectory (J2000 km), driving the whole scene's date. The first ~3.4 h are reconstructed, because Horizons starts later. Distances quoted to the user are from Earth's surface.
- **Starlink**: highlights the real Starlinks in the catalogue and draws *estimated* laser links between neighbours (`lib/starlink-links.ts`); SpaceX does not publish the real ones.
- **Starship Flight 16** (`components/starship/`, `lib/starship/`): the first card in the menu, `?open=starship`, `/starship`. A film like the ride, so it is a world of its own (`lib/world-store.ts`) and not one of `SIMULATION_IDS`.

### Starship Flight 16 (`components/starship/`, `lib/starship/`)

Five minutes out of 22.5 hours. Like the ride, everything follows from the film time (`RidePlayer`, `Controls` and the globe's land are the ride's).

- **What is real:** SpaceX published times, engines, propellant and the orbit, but no path and no weights. `scripts/starship/` looks for the flight that obeys the laws of motion and meets every published time; `facts.mjs` keeps what is known apart from what is assumed. Speeds and heights on screen are labelled as computed. Do not take numbers from live telemetry sites: the ones that have them forbid it.
- `film.ts` has the running order, `director.ts` the cameras (the film's own, chase, on board, tower), in metres on **pad axes**: x east, y up, z south, from the launch mount. `flight.ts` gives the state of both stages at any moment.
- There are two pictures, never both at once: near the ground the site itself (`site.tsx`, the Space Sites' ground, light and tone curve), above it the ride's globe with the rocket in front (`starship-scene.tsx`). `stage-frame.ts` moves the origin of the drawing close to what is looked at, because a graphics card cannot place a flap from a thousand km away.
- The rocket is the Space Sites' model (`sites/models/rocket/starship.ts`), taken apart by `vehicles.ts`. The flames (`exhaust.ts`) and the glowing air (`plasma.ts`) are marched through in the shader. The steam at the pad was computed beforehand, moment by moment (`lib/starship/cloud-times.json`), so that it can be searched through as well: `cloud-volume.ts` lays the files out on the graphics card, `cloud-shader.ts` looks through them. Cold air and vented gas (`vents.ts`, `vapour.ts`) are drawn like the flames.
- `film-camera.ts` takes the pictures. On the site: the scene in its full range of light, then the clouds at half the size, haze and the clouds' shadows, fire (everything on `FIRE_LAYER`), the clouds in front of it, glow, and the tone curve. In space `finishDrawing` only adds glow, contrast and grain. Pictures to keep get none of the last steps, because the darkroom adds its own.
- Tiles and plasma glow by Planck's law at the temperature that the heat of re-entry gives them (`skin.ts`, `lib/starship/atmosphere.ts`).
- The clouds seen from space are those of the two days of the flight. Between two orbits of a satellite a straight cut goes through them, so each scene has the satellite that has none in view (`cloudsOf`); the scene with the satellites flies over one of each, and there the photos of one fade into those of the other (`lib/ride/cloud-photos.ts`). After a change to a camera or a time, look at every second of the scene again. At night the cities come from NASA's Black Marble (`lights` in `ground-loader.ts`). Along coasts the land's mosaic is glued together from many days, so `uEvenSea` takes the colour of the water from the photo of the day. The ride uses none of this.
- **Flight data** (`telemetry.tsx`, `flight-data.tsx`, `flight-curve.tsx`, `flight-map.tsx`): `readouts.ts` works the numbers out of the computed path and the US Standard Atmosphere, `readout-words.ts` writes them. Whatever rests on an assumed weight or on a rule of thumb carries a "≈".
- Around the site, `land-beyond.webp` (40 km, from the same satellite pass as the 12 km photo of the place) lies on both the place's wide ground and the coarse land beyond it (`components/sites/land-beyond.ts`): two different photos would show a line where the two meet. Only this film has it; `scripts/starship/land.py` makes it.
- The land is made ready 4 seconds ahead and downloaded 25 seconds ahead. "around" circles the Earth in 14 seconds: there the land is six times softer (`landSoftnessOf`), or it would need thousands of files. Pictures to share are always sharp, and nothing is loaded for the night side.
- With reduced motion, each take is one still view (`stillAt`), so draw at `player.shownTime`, never at `player.time`.
- Every part is drawn once behind the curtain before the start (`REHEARSAL`), because its first time takes long. The picture starts with at most `MOST_PIXELS` (`lib/sharpest-picture.ts`), and `PaceKeeper` draws fewer on a device that cannot keep up.
- A film covers the tracker, and `ride.css` hides everything under it. Otherwise the browser blurs the tracker's glass panels again for every picture, although nobody sees them: that cost 5 to 7 ms each on an Apple M4.
- The sound is made on the spot from noise (`flight-sound.ts`): loops play by themselves, and the picture only turns the volumes, so a slow picture cannot make it stutter. There is almost none where there is no air.
- `souvenir.ts` has the moments, words and cuts to share, `flight-studio.ts` draws them. The pictures of the site have the Space Sites' tone curve, which `picture-light.ts` needs to know. "Caught" may only stand on a picture taken after the catch; a test watches over it.
- The start pictures (`public/textures/starship/launch-*.webp`) and the link picture (`public/share-starship.jpg`) are drawn by the app's own scene.
- `satellite.ts` draws the satellites. Their looks and size are not public.

### The flight in VR (`lib/vr/`, `components/vr/`, `vr-*` and `use-vr.ts` in `components/starship/`)

For phones and tablets, either behind the lenses of a cheap viewer (Google Cardboard and the like) or without one, with the phone as a window that is turned around. Safari on the iPhone has neither WebXR nor full screen for web pages, so nothing here uses WebXR: the page draws both eyes itself and follows the gyroscope.

- **`lib/starship/vr-cut.ts`** is a film of its own: nine places, four minutes, its own `RidePlayer`. `filmTimeAt` leads from its clock to the film's. No scene may leave out time; a test watches over it.
- **`lib/starship/vr-seats.ts`:** the film's cameras zoom, swing and cut, and done to somebody's eyes that makes them ill. A seat never turns, its horizon stays level, and beside something that flies it flies along. Between two seats the picture is black for a moment. At 300 metres real eyes see no depth, so in seats with nothing near them the eyes stand farther apart (`apart`, at most 1/200 of the distance).
- **The lenses** (`lib/vr/optics.ts`): Google's own numbers for its viewers. Each eye gets a picture with its own off-centre lens, and `components/vr/eyes.ts` bends both the way the lens bends them back. Each picture is drawn on a corner of the canvas and copied from there, because phones are slow at antialiasing anywhere else. An eye picture carries Three.js's mark `isXRRenderTarget`, or it would get neither exposure nor the colours of a screen.
- **What differs between the eyes** has to be read from the camera while it draws (`onBeforeRender`), not once for each picture: `uEye` of flames and vapour, the glare of the Sun. Grain and dark corners are left out, since they would float in front of the picture. Shadows are drawn once for both.
- **The size of the screen** (`lib/vr/fit.ts`): the halves have to stand as far apart as the lenses, and no page is told how large a screen is. iPhones: published by Apple. Other phones: a likely value, which a bank card corrects.
- **The head** (`lib/vr/head-tracker.ts`) comes from the gyroscope alone, 30 ms ahead of the last reading. The compass jumps near the magnets of a viewer. "Face this way" puts the front where the visitor looks.
- **Words and choices** (`vr-guide.ts`, `components/vr/sign.ts`, `gaze.ts`): behind a viewer nobody sees the page or their fingers, so signs stand in the space, sized in degrees. Looking at one for a second and a half chooses it, and so does a touch or the viewer's button. A touch elsewhere opens the menu.
- **Speed:** the pixels of the two eyes decide it, hardly anything else. It starts at `EYE_PIXELS`, about 1.5 times the work of the film, and `PaceKeeper` goes down to a third of that.

### Lighting

`scene/realistic-earth.tsx` and `scene/atmosphere-glsl.ts` do single-scattering in shaders. `scene/lights.tsx` lights the spacecraft (Sun, earthshine) and adapts the exposure like an eye. `scene/holo-earth.tsx` is the original neon look, which must keep working. `THREE.MathUtils.smoothstep` does not support reversed limits.

### Other integrations

- **SkyPortService backend** (AWS Lambda, source not in this repo): one Function URL serves ISS APRS packets and ARISS contacts (`lib/aprs-feed.ts`) and stores Web Push subscriptions for ISS pass alerts (`lib/push-alerts.ts`, offered by `components/pass-alerts.tsx`, received by `public/sw.js`). The URL is hardcoded in both `lib` files. iPhones and iPads allow push only for sites added to the Home Screen, so there the app explains that instead.
- **Observer location** (`lib/observer-location.ts`): approximate and IP-based (cached for a day), until the user sets one with GPS or by typing a city or coordinates. A location the user sets must stay on the device; only the approximate one goes to presence and pass alerts. It can be `null`; handle "unknown" rather than assuming a default city.
- **Firebase Realtime DB** (`lib/presence.ts`): live visitor dots on the globe and the online count (`components/online-count.tsx`). Only visitors with a known location have an entry. Presence at `/presence/{sessionId}`, cleanup via `onDisconnect` + heartbeat. `database.rules.json` validates the exact entry shape (`lat`, `lon`, `t`) and rejects extra fields; the deploy workflow does not deploy it.
- **GA4** (`lib/analytics.ts`): typed event helpers (e.g. `trackSatelliteClick`). Use these rather than calling `gtag` directly.
- **UI**: full shadcn/ui set in `components/ui/` (scaffolded; much of it unused). Terminal aesthetic — green-on-black (#00FF41 / #00D4FF / #FFB300 accents), glass panels, scanlines — defined in `app/globals.css`. New UI should match this look, and anything simulated must be labelled as such.

### Deploy

Push to `main`, and every morning by itself → GitHub Actions (`.github/workflows/deploy.yml`) → newest orbits → `npm run build` → publish `./out` to GitHub Pages with CNAME skyport.space. Because of `output: 'export'`, nothing server-side will ever run here — don't add API routes, server actions, or middleware.
