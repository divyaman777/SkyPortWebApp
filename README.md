```
 ███████╗██╗  ██╗██╗   ██╗██████╗  ██████╗ ██████╗ ████████╗
 ██╔════╝██║ ██╔╝╚██╗ ██╔╝██╔══██╗██╔═══██╗██╔══██╗╚══██╔══╝
 ███████╗█████╔╝  ╚████╔╝ ██████╔╝██║   ██║██████╔╝   ██║
 ╚════██║██╔═██╗   ╚██╔╝  ██╔═══╝ ██║   ██║██╔══██╗   ██║
 ███████║██║  ██╗   ██║   ██║     ╚██████╔╝██║  ██║   ██║
 ╚══════╝╚═╝  ╚═╝   ╚═╝   ╚═╝      ╚═════╝ ╚═╝  ╚═╝   ╚═╝

           >  EVERY SATELLITE ABOVE YOU  <
```

<p align="center">
  <a href="https://skyport.space"><b>skyport.space</b></a> &middot;
  A real-time 3D satellite tracker that shows every broadcasting satellite orbiting Earth,<br/>
  with live NASA data feeds, weather imagery, and the Artemis II lunar mission.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=next.js">
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-r175-000?style=flat-square&logo=three.js">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript">
  <img alt="TailwindCSS" src="https://img.shields.io/badge/Tailwind-4-06b6d4?style=flat-square&logo=tailwindcss">
  <img alt="GitHub Pages" src="https://img.shields.io/badge/hosted%20on-GitHub%20Pages-181717?style=flat-square&logo=github">
</p>

---

## `>` what is this

**Skyport** is a browser-based 3D satellite tracker. Point your camera at the planet, spin it around, and watch every broadcasting satellite move in real time — the ISS circling every 90 minutes, Hubble streaming imagery, GOES weather sats sitting still over the equator, and the crew of Artemis II cruising toward the Moon.

It runs entirely in the browser. No backend, no login, no ads. Just orbital mechanics and a lot of Three.js.

## `>` features

- **Take me to space** — a 100-second ride from your own city, past the space station's window, over the edge of the Moon and behind Saturn into a nebula, on real land and at a moment when the station really passes
- **My sky tonight** — a picture or video of what stands over you this evening, made for a story or a post: the space station over the real lights of your city, Saturn or the Moon close up, a constellation over the edge of the Earth, every satellite at once, or the star whose light is as old as you
- **Point your phone at the sky** — hold up your phone and read the name of the star, planet or satellite in front of you, over a computed sky or your camera's picture; an arrow leads to the space station, and lining it up with the Moon or a bright star corrects the compass
- **The space station over your city** — a light page for each of 129 cities ([skyport.space/iss](https://skyport.space/iss)): every pass you can see in the next ten days, with a chart of the sky, clouds, reminders and a calendar to follow
- **Starship Flight 16** — SpaceX's flight of 21 December 2026 as a five-minute film to look around in: launch, hot staging, both catches by the tower, satellites and re-entry, at the published times and on a computed path, with all flight data on screen and four cameras. On phones and tablets also in VR, with a Google Cardboard viewer or without one
- **Live satellite positions** — SGP4 propagation from real TLE data (updated hourly from CelesTrak)
- **10 hand-modelled 3D spacecraft** — ISS, Hubble, GOES, NOAA, Landsat 9, JWST, Tiangong, AO-91 CubeSat, Orion MPCV, and Starlink v2 Mini — built from primitives in React Three Fiber
- **Live Artemis II tracking** — Real trajectory data straight from NASA's JPL Horizons system
- **Starlink constellation simulation** — 1,584 satellites (Shell 1, Walker Delta 53:1584/72/45) with Keplerian propagation, inter-satellite laser links, clickable detail panels with real specs from FCC filings
- **Solar system** — planets, 20+ moons, dwarf planets, real asteroids and comets, on any day from 1950 to 2080
- **Every kind of spacecraft beyond Earth** — 125 in space, from Voyager to the orbiters of the Moon and Mars, at their JPL positions wherever those are known, and 150 landers, rovers and probes where they came down
- **Stand on the Moon and Mars** — 24 landing places on real ground, from photos and heights measured from orbit
- **Nebulae in 3D** — 28 nebulae, clusters and galaxies to fly around, at their true place in the sky
- **Space sites** — launch pads, rockets, observatories, radio telescopes and deep-space antennas on real terrain and aerial photos, built to their published sizes
- **Meteor showers** — what is active above you and when the next good one comes, with simulated meteors from the right direction
- **Data feeds** — GOES weather imagery, ISS audio streams, amateur radio transponder frequencies, live DSN status
- **User presence** — See other visitors as tiny dots on the globe (Firebase Realtime Database)
- **Terminal aesthetic** — Green-on-black, scanlines, VT323 readouts, because everything is better with CRT vibes
- **Runs anywhere** — Static export, no server. Deploys to GitHub Pages in under 30 seconds

## `>` satellites we track

| ID | Name | NORAD | Category | Orbit |
|----|------|-------|----------|-------|
| `iss` | International Space Station | 25544 | SPACE_STATION | LEO 408 km |
| `hubble` | Hubble Space Telescope | 20580 | EARTH_OBS | LEO 547 km |
| `goes-16` | GOES-16 (East) | 41866 | WEATHER_SAT | GEO 35,786 km |
| `goes-18` | GOES-18 (West) | 43226 | WEATHER_SAT | GEO 35,786 km |
| `noaa-19` | NOAA-19 | 33591 | WEATHER_SAT | LEO 870 km |
| `landsat-9` | Landsat 9 | 49260 | EARTH_OBS | LEO 705 km |
| `jwst` | James Webb Space Telescope | — | EARTH_OBS | L2, 1.5M km |
| `ao-91` | AO-91 (RadFxSat) | 43017 | AMATEUR_RADIO | LEO 450 km |
| `tiangong` | Tiangong Space Station | 48274 | SPACE_STATION | LEO 390 km |
| `artemis-ii` | Orion MPCV (Integrity) | 68538 | MISSION | Cislunar trajectory |

| `starlink` | Starlink Shell 1 | — | SIMULATION | LEO 550 km (×1,584) |

Plus the Moon (NASA LROC color map) and 1,584 Starlink satellites with inter-satellite laser links.

## `>` tech stack

| Layer | Tool |
|-------|------|
| Framework | [Next.js 16](https://nextjs.org) (static export, no API routes) |
| 3D | [Three.js](https://threejs.org) via [React Three Fiber](https://r3f.docs.pmnd.rs/) + [drei](https://github.com/pmndrs/drei) |
| Orbital math | [satellite.js](https://github.com/shashwatak/satellite-js) — SGP4 propagator, ECI↔geodetic |
| Astronomy | [astronomy-engine](https://github.com/cosinekitty/astronomy) — Moon/Sun equatorial positions |
| Styling | [Tailwind CSS 4](https://tailwindcss.com) + custom terminal theme |
| Presence | [Firebase Realtime Database](https://firebase.google.com/docs/database) |
| Analytics | Google Analytics 4 via `@next/third-parties/google` |
| Hosting | [GitHub Pages](https://pages.github.com/) |

## `>` how it works

<details>
<summary><b>Orbital mechanics (click to expand)</b></summary>

1. **TLE data** is fetched from CelesTrak and cached in `localStorage` for 1 hour
2. **Simulation time** runs at 30× real-time (`TIME_SCALE = 30`) so the ISS completes an orbit every ~3 minutes
3. Each frame, `satellite.propagate(satrec, simDate)` returns an **ECI position** in km
4. That position is mapped to Three.js coordinates: `ECI.x → Three.x`, `ECI.z → Three.y` (north pole = up), `ECI.y → -Three.z`
5. Orbit radius is **compressed non-linearly** so LEO/MEO/GEO are all visible in the same viewport (LEO at ~2.3 units, GEO at ~4.5, Moon at 20)
6. **Satellites live in the inertial frame** and never rotate — the Earth rotates under them via `getGMST()`

</details>

<details>
<summary><b>Artemis II live tracking (click to expand)</b></summary>

At build time, `scripts/fetch-artemis-trajectory.mjs` queries the JPL Horizons API for:
- Orion MPCV state vectors (`COMMAND='-1024'`)
- Moon state vectors (`COMMAND='301'`)

...at 15-minute intervals across the mission window. The ECI J2000 coordinates are projected onto a **fixed Earth-Moon reference frame** (ê_x = Earth→Moon at flyby, ê_z = orbit normal), scaled so the Moon sits at scene position (20, 0, 0). Pre-TLI elliptical orbits are trimmed, and points near the Moon are clamped to keep the visible trajectory outside the (visually oversized) Moon sphere.

The result is saved as `public/artemis-live-trajectory.json` and loaded at runtime. Orion's current position is interpolated from real mission elapsed time.

</details>

<details>
<summary><b>Starlink constellation simulation (click to expand)</b></summary>

1. **Walker Delta 53:1584/72/45** — 72 orbital planes, 22 sats each, phasing parameter F=45 (from observational data, arxiv 2603.25835)
2. All 1,584 satellites use **Keplerian circular orbit propagation** — mean anomaly + RAAN rotation + inclination tilt, converted from ECI to Three.js coordinates
3. The inter-plane phase offset `(planeIdx × F / totalSats) × 2pi` prevents satellites from colliding at orbital crossing points
4. **InstancedMesh** renders all 1,584 satellites in a single draw call, with custom distance-based raycasting for click/hover
5. **3,168 laser links** (1,584 intra-plane + 1,584 cross-plane) are drawn as `LineDashedMaterial` with positions updated per frame via shared `Float32Array`
6. Satellite specs in the detail panel come from FCC filings (SAT-MOD-20190830-00087) and SpaceX public data

</details>

<details>
<summary><b>Instant border rendering (click to expand)</b></summary>

Country/state borders from [world.geo.json](https://github.com/johan/world.geo.json) + [india-official-geojson](https://github.com/AbhinavSwami28/india-official-geojson) are **pre-baked at build time** by `scripts/build-earth-borders.mjs` into `lib/earth-borders.json`. The file is imported directly — zero runtime fetch, borders render on the same frame as the Earth sphere.

</details>

## `>` local development

```bash
# clone and install
git clone https://github.com/yourusername/skyport.git
cd skyport
npm install

# run dev server
npm run dev
# → http://localhost:3000

# build static export to ./out
npm run build
```

### Data generation scripts

```bash
# Re-fetch Artemis II trajectory from JPL Horizons
npm run fetch-artemis

# Re-bake Earth country/state borders from GeoJSON sources
npm run build-borders
```

## `>` project structure

```
app/
├── layout.tsx              # Root layout — fonts, GA4
├── page.tsx                # State orchestrator (satellites, selection, filters)
└── globals.css             # Terminal theme, glass panels, scanlines

components/
├── earth-scene.tsx         # THE CORE — 3D scene with Earth, Moon, satellites, orbits
├── earth-globe.tsx         # Dynamic (ssr:false) wrapper for earth-scene
├── navigation-bar.tsx      # Top bar — logo, search, simulate dropdown, filters
├── filter-panel.tsx        # Category toggles
├── satellite-detail.tsx    # Right panel — orbital data + feeds
├── artemis-detail.tsx      # Right panel — Artemis II mission telemetry
├── starlink-detail.tsx     # Right panel — Starlink satellite specs (FCC data)
├── status-bar.tsx          # Bottom bar — data sources, overhead count, fuel button
└── simulations/
    ├── artemis-ii-simulation.tsx   # Orion + ghost moon + trajectory rendering
    └── starlink-simulation.tsx     # 1,584 sats + laser links + orbit rings

lib/
├── satellite-engine.ts     # TLE fetching, SGP4, ECI↔Three.js conversion
├── satellite-registry.ts   # 10 satellites with metadata, signals, data feeds
├── artemis-data.ts         # Mission constants, phases, crew, trajectory helpers
├── starlink-data.ts        # Walker Delta constellation config, Keplerian propagation, laser links
├── earth-borders.json      # Pre-baked GeoJSON borders (do not edit)
└── presence.ts             # Firebase Realtime DB user presence

scripts/
├── fetch-artemis-trajectory.mjs  # JPL Horizons → public/artemis-live-trajectory.json
└── build-earth-borders.mjs       # GeoJSON → lib/earth-borders.json

public/
├── moon-texture.jpg              # NASA LROC 2K color map
└── artemis-live-trajectory.json  # Pre-fetched Orion trajectory
```

## `>` deploy

Static export to `./out/`, published via GitHub Actions on every push to `main`:

```yaml
# .github/workflows/deploy.yml
- run: npm install && npm run build
- uses: peaceiris/actions-gh-pages@v3
  with:
    publish_dir: ./out
    cname: skyport.space
```

Because `next.config.mjs` has `output: 'export'`, there are no API routes — everything is static HTML + JS. Perfect for GitHub Pages.

## `>` roadmap

- [x] Live Artemis II tracking with JPL Horizons data
- [x] 10 hand-built 3D spacecraft models
- [x] User presence dots on the globe
- [x] Mobile-responsive layout
- [x] Starlink constellation simulation (1,584 sats, laser links, Walker Delta phasing)
- [ ] Pass prediction for your location
- [ ] Launch countdown integration
- [ ] More missions: Europa Clipper, Psyche, JUICE

## `>` spacecraft models

Most models come from NASA; the ones NASA has none of are **built here in code** (`scripts/models/`), from published sizes and photos. All are baked into `public/models/`.

- **ISS** — truss backbone + pressurized modules + 8 solar arrays
- **Hubble** — cylindrical body + aperture door + twin solar wings
- **GOES-16 / 18** — imager bus + magnetometer boom + sun-tracking panel
- **NOAA-19** — drum body + single deployable solar array
- **Landsat 9** — OLI-2 + TIRS-2 instruments + articulating array
- **JWST** — 18 hexagonal gold mirrors + 5-layer sunshield
- **Tiangong** — Tianhe core + Wentian + Mengtian modules
- **AO-91 CubeSat** — 1U chassis + deployable antennas
- **Orion MPCV** — crew module + ESM + 4 X-config solar wings + AJ10-190 nozzle
- **Starlink v2 Mini** — thin flat bus (4.1m x 2.7m) + two deployable solar wings (~30m span) + phased array antenna

## `>` data sources

- **TLE ephemeris** — [CelesTrak](https://celestrak.org) (updated hourly)
- **Artemis II trajectory** — [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)
- **Moon position** — [astronomy-engine](https://github.com/cosinekitty/astronomy) (Equator(Body.Moon))
- **Moon texture** — NASA LROC 2K color map
- **Country borders** — [world.geo.json](https://github.com/johan/world.geo.json)
- **India state boundaries** — [india-official-geojson](https://github.com/AbhinavSwami28/india-official-geojson)
- **Starlink constellation** — [FCC SAT-MOD-20190830-00087](https://fcc.report/IBFS/SAT-MOD-20190830-00087/1877764.pdf), Walker phasing from [arxiv 2603.25835](https://arxiv.org/abs/2603.25835)
- **Weather imagery** — NOAA GOES-16/18 public feeds
- **Deep Space Network** — [eyes.nasa.gov/dsn](https://eyes.nasa.gov/dsn/dsn.html)
- **Solar system** — positions and facts from [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), JPL's Small-Body Database and [NAIF](https://naif.jpl.nasa.gov/); maps from USGS Astrogeology, NASA and the Hubble OPAL programme; spacecraft models from [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), and simplified ones by [Space Curiosity](https://github.com/JaswanthKS/spacecraft-models) (CC BY 4.0)
- **Spacecraft facts** — space agencies' own pages and [GCAT](https://planet4589.org/space/gcat/) by Jonathan McDowell (CC BY 4.0); each craft lists its sources in the app
- **Landing places** — photos and heights by NASA/GSFC/Arizona State University (LROC), NASA/JPL-Caltech/University of Arizona (HiRISE, through [USGS Astrogeology](https://stac.astrogeology.usgs.gov/)), and the LOLA and MOLA instrument teams; Apollo rover by [Alex Maietta](https://github.com/alexmaietta/apollo-lrv-asset) (CC0), Pragyan by [sohamr.sr](https://sketchfab.com/3d-models/pragyan-rover-2a84cfca3dc54359a3bd834fb279e9fd) (CC BY 4.0)
- **Nebulae and galaxies** — photos by ESO and NSF NOIRLab (CC BY 4.0, cropped, background darkened), credited one by one in the app; placed with ESA's [Gaia](https://www.cosmos.esa.int/gaia) catalogue, whose star distances (with those of Bailer-Jones and others, 2021) also give clusters their depth. Gaia data is free for non-commercial use (CC BY-NC 3.0 IGO)
- **Space site photos** — contains modified Copernicus Sentinel data; USGS The National Map; PNOA, © Instituto Geográfico Nacional de España (CC BY 4.0); Beeldmateriaal Nederland (CC BY 4.0); © State of New South Wales (Spatial Services, CC BY); Geospatial Information Authority of Japan; Toitū Te Whenua LINZ and Hawke's Bay councils (CC BY 4.0). Colours are matched, and dishes shown as models are painted out
- **Space site terrain** — [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) and the Geospatial Information Authority of Japan
- **Space site positions** — facilities' own pages, © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), the FAA's obstacle file and [Launch Library 2](https://thespacedevs.com/llapi); each site lists its sources in the app
- **Land below the ride** — [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017, CC BY 4.0); heights from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/); clouds from NASA GIBS
- **Starship Flight 16** — times, engines and propellant from [SpaceX](https://www.spacex.com/launches/starship-flight-16); the path, speeds and heights are computed, and weights, arms and flaps partly assumed. Land from USDA NAIP aerial photos and EOxCloudless; clouds of the two days from NOAA-20 and NOAA-21 (VIIRS) and city lights from NASA Black Marble, both through NASA GIBS. Launch pad from [starship-blender](https://github.com/CBL17/starship-blender), © 2026 CBL17 and contributors (MIT). Not connected with SpaceX
- **City lights on the posters** — NASA Black Marble (Suomi NPP VIIRS), through NASA GIBS
- **Milky Way** — [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851), NASA/Goddard Space Flight Center Scientific Visualization Studio, Gaia DR2: ESA/Gaia/DPAC
- **The Moon on the posters** — [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), NASA's Scientific Visualization Studio, from LRO's camera and laser altimeter
- **The Moon below the ride** — heights from SLDEM2015 (NASA LRO's LOLA and JAXA's Kaguya), colours from NASA's LROC
- **Saturn's radio sound** — Cassini RPWS, [University of Iowa](https://space.physics.uiowa.edu/space-audio/) (CC BY 3.0), as part of the ride's music
- **Star distances** — ESA's Hipparcos catalogue in its new reduction (van Leeuwen, 2007), with the star names of the [IAU](https://www.iau.org/public/themes/naming_stars/)
- **Cities and time zones** — [GeoNames](https://www.geonames.org/) (CC BY 4.0)
- **Constellation lines** — [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn (BSD 3-Clause)
- **Compass correction** — World Magnetic Model 2025, [NOAA NCEI and the British Geological Survey](https://www.ncei.noaa.gov/products/world-magnetic-model)
- **Daylight in the sky finder** — computed after Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique" (2020)
- **Clouds over cities** — [Weather data by Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0)
- **Videos** — packed with [mediabunny](https://mediabunny.dev) (MPL 2.0)
- **Meteor showers** — [International Meteor Organization](https://www.imo.net/resources/calendar/) and the [IAU Meteor Data Center](https://www.ta3.sk/IAUC22DB/)

## `>` support the mission

Skyport is a hobby project built by one person in India. Server costs, API calls, and late-night debugging sessions run on chai.

<p align="center">
  <a href="https://buymeachai.ezee.li/divyaman"><b>☕  Buy me a chai  →</b></a>
</p>

## `>` license

MIT — do whatever you want with it. If you build something cool on top of Skyport, I'd love to hear about it.

---

<p align="center">
  <sub>Built with chai, Three.js, and an unhealthy amount of respect for SGP4.</sub><br/>
  <sub><code>$ exit 0</code></sub>
</p>
