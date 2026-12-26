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
npm run build-sky      # star catalogue and Milky Way → public/data/stars.bin, public/textures/milkyway-2k.jpg
npm run build-models   # spacecraft, mostly NASA's → public/models/*.glb; one: -- hubble (the ISS alone takes minutes)
npm run build-cities   # places to choose from in My Sky, GeoNames → public/data/cities.json
```

`npm run lint` does not work: eslint is neither a dependency nor configured. `next.config.mjs` sets `typescript.ignoreBuildErrors: true`, so **a passing build does not mean the types are clean**.

The tests cover positions, eclipses, clock, scale, the Artemis trajectory (all checked against JPL Horizons values in `tests/fixtures/`), the catalogue and its conversion, what is overhead, city search and shared links. Nothing tests the UI or rendering; check those in a browser.

Never hand-edit the baked files; rerun the scripts. None of them runs as part of `npm run build`. The JWST file ends on 2029-01-01; after that the app falls back to the L2 point until it is refetched.

`README.md` and `SUMMARY.md` are partly out of date (e.g. they list GOES-16, which is not in the registry). Trust the code.

## Architecture

### State and rendering split

All app state lives in `app/page.tsx` via `useState` (no state library): satellite list, selection, search, filters, active simulations, support modal. Props are drilled down. `components/earth-globe.tsx` is a thin `next/dynamic` wrapper with `ssr: false` — Three.js cannot be server-rendered; never import `earth-scene.tsx` directly from a server-rendered path.

`components/earth-scene.tsx` wires up the R3F `<Canvas>`; the parts are in `components/scene/`. Spacecraft are GLB files; see Spacecraft models below.

`lib/view-store.ts` holds how the user looks at the scene (camera mode, real/holo Earth, true scale, graphics quality), because both the panels and the canvas, which is a separate React root, need it. `scene/camera-rig.tsx` is the only thing that moves the camera: add a view by giving it a `CameraMode`, a default aim and limits there, and a button in `components/view-controls.tsx`.

`useFrame` priorities matter: Artemis playback (−200) sets the date, `FrameClock` (−100) latches it and updates `frameState` (Sun, Moon, scale), `CameraRig` (−50) moves the camera, then everything else (0), then `PostEffects` (1), which takes over rendering in high quality only.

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
2. `lib/satellite-engine.ts` fetches their TLEs from CelesTrak once at startup (own localStorage cache, 1 h TTL) and runs SGP4 via satellite.js. It also predicts passes and eclipses. Positions are computed per frame for rendering and every second in `page.tsx` for the panels. JWST comes from its baked ephemeris (`lib/jwst.ts`).
3. `lib/catalog.ts` loads every other active satellite (~17,000). `lib/catalog.worker.ts` propagates them in a web worker at keyframes, and `scene/catalog-layer.tsx` interpolates between those on the GPU and draws them in one call. **Performance-sensitive: no React state or objects per satellite.** `.github/workflows/update-catalog.yml` republishes the file twice a day to the `catalog-data` branch, which the deployed site reads through `NEXT_PUBLIC_CATALOG_URL`; the copy in the repo is the fallback. The layer hides itself when the clock is over 14 days from the data.
   - Catalogue numbers have passed 99999, which a TLE line has no room for, and CelesTrak leaves those satellites out of its TLE files. So `fetch-catalog` downloads CSV and `scripts/omm-to-tle.mjs` writes the lines, with large numbers in "Alpha-5" (100057 → `A0057`, good up to 339999). Always read a number with `noradIdOf()` (`lib/norad-id.mjs`), never with `parseInt`. The registry satellites are still fetched as TLE, so one with a six-digit number would get its orbit only from the catalogue.
   - `lib/catalog-positions.ts` shares the layer's keyframes with code outside the canvas. `surveySky()` (`lib/sky-watch.ts`) uses them to check every satellite against the user's horizon once a second, which costs far less than running SGP4 for each.
4. External feeds are fetched client-side, mostly through `cachedFetch()` in `lib/api-cache.ts` (localStorage TTL cache, optional corsproxy.io fallback, returns `null` on failure). Feed modules in `lib/` (`space-events`, `conjunctions`, `space-weather`, `dsn`, `aprs-feed`) return empty/`null` instead of throwing, and the UI shows `[SIGNAL_LOST]` or similar. New sources must allow CORS or go through the proxy. Watch upstream limits: Launch Library 2 allows 15 requests/hour per IP, and the SOCRATES CSV is ~17 MB, so only its head is streamed.

### My Sky and shared links

- `components/my-sky-panel.tsx` shows what is above the user, from `lib/sky-watch.ts`. Only the ISS, Tiangong and Hubble are ever announced as visible: the others are not reliably bright enough. "Visible" means sunlit, over 10° up, with the Sun well down for the observer; the time and direction given are where it first appears, not where it rises.
- `lib/share-link.ts` turns a view into a query string and back (`?sat=iss&view=cupola`, `?sat=101512`, `?sim=artemis-ii`, `?t=20261226T143000Z`), and `hooks/use-shareable-view.ts` opens links and keeps the address bar in step. Links come from strangers: anything unknown in one is ignored, and a user's location is never put in one. The hook writes the address with `History.prototype.replaceState` because GA4 counts a page view for each call to the patched `history.replaceState`.

### Spacecraft models

- `lib/spacecraft-models.ts` picks a model for every satellite, by registry id, then name, then category. Most have no public model and get a typical one; `match` says so and the panel shows it (`components/model-source.tsx`). Never present a typical model as the real one.
- `scripts/build-models.mjs` converts NASA's files (`scripts/models/nasa-models.mjs`: orientation, solar-array joints, materials) and the ones built here (`handmade-models.mjs`: Tiangong, Starlink, Orion, GPS and others NASA has no model of). Units are metres. NASA's files disagree on axes, and some are mirrored or have solar cells on the wrong side, so look at a new model from all sides before trusting it.
- Models only name their surfaces (`foil`, `cells`, `paint`, `metal`, `mirror`, `plain`, or `textured:*` for NASA's own textures); `scene/spacecraft-surfaces.ts` turns the names into materials and cuts direct sunlight in Earth's shadow.
- `scene/spacecraft-loader.ts` shows the `-lite` version on the globe and loads the full one on selection. Geometry is shared between copies; materials are not.
- `castSunShadowOn()` (`scene/lights.tsx`) gives the one spacecraft in close-up its own shadow (high quality only).

### Simulations (opt-in via nav dropdown)

- **Artemis II** (`components/simulations/artemis-ii-simulation.tsx` + `lib/artemis-data.ts`): replays the flown mission on its JPL Horizons trajectory (J2000 km), driving the whole scene's date. The first ~3.4 h are reconstructed, because Horizons starts later. Distances quoted to the user are from Earth's surface.
- **Starlink**: highlights the real Starlinks in the catalogue and draws *estimated* laser links between neighbours (`lib/starlink-links.ts`); SpaceX does not publish the real ones.

### Lighting

`scene/realistic-earth.tsx` and `scene/atmosphere-glsl.ts` do single-scattering in shaders. `scene/lights.tsx` lights the spacecraft (Sun, earthshine) and adapts the exposure like an eye. `scene/holo-earth.tsx` is the original neon look, which must keep working. `THREE.MathUtils.smoothstep` does not support reversed limits.

### Other integrations

- **SkyPortService backend** (AWS Lambda, source not in this repo): one Function URL serves ISS APRS packets and ARISS contacts (`lib/aprs-feed.ts`) and stores Web Push subscriptions for ISS pass alerts (`lib/push-alerts.ts`, offered by `components/pass-alerts.tsx`, received by `public/sw.js`). The URL is hardcoded in both `lib` files. iPhones and iPads allow push only for sites added to the Home Screen, so there the app explains that instead.
- **Observer location** (`lib/observer-location.ts`): approximate and IP-based (cached for a day), until the user sets one with GPS or by typing a city or coordinates. A location the user sets must stay on the device; only the approximate one goes to presence and pass alerts. It can be `null`; handle "unknown" rather than assuming a default city.
- **Firebase Realtime DB** (`lib/presence.ts`): live visitor dots on the globe and the online count (`components/online-count.tsx`). Only visitors with a known location have an entry. Presence at `/presence/{sessionId}`, cleanup via `onDisconnect` + heartbeat. `database.rules.json` validates the exact entry shape (`lat`, `lon`, `t`) and rejects extra fields; the deploy workflow does not deploy it.
- **GA4** (`lib/analytics.ts`): typed event helpers (e.g. `trackSatelliteClick`). Use these rather than calling `gtag` directly.
- **UI**: full shadcn/ui set in `components/ui/` (scaffolded; much of it unused). Terminal aesthetic — green-on-black (#00FF41 / #00D4FF / #FFB300 accents), glass panels, scanlines — defined in `app/globals.css`. New UI should match this look, and anything simulated must be labelled as such.

### Deploy

Push to `main` → GitHub Actions (`.github/workflows/deploy.yml`) → `npm run build` → publish `./out` to GitHub Pages with CNAME skyport.space. Because of `output: 'export'`, nothing server-side will ever run here — don't add API routes, server actions, or middleware.
