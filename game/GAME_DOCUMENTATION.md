# NOVA//FALL — THE JUMPCHAIN
## Master Game Design, Architecture & Change Log Document

> **Purpose:** Single source of truth for the `NOVA//FALL — THE JUMPCHAIN` project in `d:\stellar\stellar\game`. Every structural, code, asset, and gameplay change made to the game should be recorded in the **Change Log** section of this file.

---

## 1. Project Overview & Tech Stack

| Property | Value |
|---|---|
| **Title** | NOVA//FALL — THE JUMPCHAIN |
| **Genre** | Browser-based 3D Sci-Fi Space Exploration & Narrative Adventure RPG |
| **Runtime** | Pure browser ES Modules (`<script type="module">`), no bundler or Node server required |
| **3D Engine** | Three.js `0.160.0` (loaded via `cdn.jsdelivr.net` importmap in `index.html`) |
| **Post-Processing** | `EffectComposer` → `RenderPass` → `UnrealBloomPass` → custom `ChromaticAberrationShader` |
| **3D Model Loader** | `GLTFLoader` (`.glb` binary glTF models) |
| **Audio** | Web Audio API (`AudioManager`, `MusicSystem` — 100% procedural synthesis, zero audio files) |
| **Voice** | Web Speech API (`window.speechSynthesis` via `FridayVoice` in `src/core/audio.js`) |
| **Persistence** | `localStorage` (`novafall-save-{slot}`, auto-saved every 60s to slot `0`) |
| **UI & Typography** | Holographic HUD (`Inter`, `Orbitron`, `JetBrains Mono`, `Share Tech Mono`), 2D Canvas minimap/starmap/warp |
| **Local Hosting** | `python -m http.server 8080 --directory "d:\stellar\stellar\game"` → `http://localhost:8080` |

---

## 2. Ordered Directory Structure

```text
game/
├── index.html                                  # Master HTML, CSS, HUD/modals, importmap, entry module script
├── GAME_DOCUMENTATION.md                       # This file: architecture, gameplay spec, asset manifest, & changelog
├── .vscode/
│   └── launch.json                             # Chrome VS Code debug configuration
├── src/
│   ├── main.js                                 # Bootstrap, NavigationSystem, NovaFallGame scene & mission orchestration
│   ├── core/                                   # Engine, audio, and persistence foundations
│   │   ├── engine.js                           # GameEngine, GameState, InputManager, UI helpers, ChromaticAberrationShader, MathUtils
│   │   ├── audio.js                            # AudioManager (SFX/engine/ambience), MusicSystem, FridayVoice (TTS)
│   │   └── systems.js                          # SaveSystem (localStorage), ConsequenceTracker (delayed narrative flags)
│   ├── gameplay/                               # Player ship, combat, science, and jumpchain mechanics
│   │   ├── ship.js                             # ShipSystems, ShipController (6DOF flight, cockpit, power routing, thrusters)
│   │   ├── shipRepair2D.js                     # ShipRepair2DMiniGame (2D inside-ship platformer repair & refueling)
│   │   ├── combat.js                           # CombatSystem (3-wave space combat, blasters, shields)
│   │   ├── science.js                          # ScanningSystem (3D scan + telemetry), CosmicAtlas, legacy TelescopeSystem
│   │   └── jumpchain.js                        # JumpchainGate, GateActivation, JumpSequence
│   ├── world/                                  # 3D space environment, celestial bodies, and interactive stations
│   │   ├── space.js                            # AureliaSystem, CelestialBody, starfield shader, NavGlideRings, POIs
│   │   └── world.js                            # AureliaSkyport, Observatory, RangerOutpostStation, CommunicationRelaySatellite, InteractionSystem, StationInterior
│   └── story/                                  # Prologue sequence, dialogue engine, and story progression
│       ├── narrative.js                        # DialogueSystem, Characters, StoryManager
│       └── chapter0.js                         # Chapter0Scene ("The Wrong Jump" prologue)
└── assets/
    ├── models/
    │   ├── ships/                              # Player ship exterior & interior cockpit models
    │   │   ├── yellow ship.glb                 # Player fighter ship (4.01 MB)
    │   │   ├── control dash board.glb          # Cockpit dashboard interior (39.89 MB)
    │   │   └── ship corridor.glb               # Cockpit rear corridor (16.46 MB)
    │   ├── stations/                           # Spaceports, outposts, & relays
    │   │   ├── port2.glb                       # Aurelia Skyport (13.27 MB)
    │   │   ├── observatory.glb                 # The Observatory (25.67 MB)
    │   │   ├── i.s.f_space_station.glb         # Abandoned Ranger Outpost (22.26 MB)
    │   │   └── satellite.glb                   # Communication Relay Satellite (3.52 MB)
    │   ├── celestial/                          # Star, planets, & deep-space nebula
    │   │   ├── sun_model.glb                   # Aurelia Primary Star (31.18 MB)
    │   │   ├── lava_planet.glb                 # Planet Vesper (11.04 MB)
    │   │   ├── kepler-186f.glb                 # Planet Moridia (17.60 MB)
    │   │   ├── planet_serendip__free_sample.glb# Planet Serendip (5.32 MB)
    │   │   ├── alien_planet.glb                # Planet Tempest (16.24 MB)
    │   │   ├── neptune_v2.glb                  # Planet Frost (21.30 MB)
    │   │   └── the_helix_nebula_-_eye_of_god.glb# Helix Nebula backdrop (0.05 MB)
    │   └── asteroids/                          # Asteroid belt models (350 instanced clones)
    │       ├── asteroid_with_minerals.glb      # Mineral asteroid (2.39 MB)
    │       ├── astroid_bennu.glb               # Bennu-type asteroid (7.02 MB)
    │       └── psyche_astroid_yur.glb          # Psyche-type asteroid (5.35 MB)
    └── video/
        └── space_jump.mp4                      # Jumpchain hyperdrive transit video (7.95 MB)
```

---

## 3. Gameplay Details & Systems Specification

### 3.1 Controls Reference

| Context | Input | Action |
|---|---|---|
| **Flight (6DOF)** | `W` / `S` | Forward thrust / Reverse thrust |
| | `A` / `D` | Left / Right lateral strafe |
| | `Q` / `E` | Roll left / Roll right |
| | `Mouse` (Pointer Lock) | Pitch & Yaw steering (click canvas in flight mode to lock pointer) |
| | `Shift` | Boost (`3.54×` thrust, up to `850` speed; locks at `heat >= 85%`, unlocks `< 60%`) |
| | `Space` | Airbrake / velocity damping |
| | `R` | Toggle 3rd-person exterior view ↔ 1st-person Cockpit Dashboard view |
| **Power Routing** | `1` / `2` / `3` / `4` | Cycle `engine` / `cooling` / `sensors` / `shields` allocation (`1`–`4` bars; unlocked in Mission `1.4`+) |
| **Exploration & UI** | `E` | Interact / Dock when within range of Skyport, Observatory, Outpost, Satellite, or Gate |
| | `F` | Scan nearest target in range (`3s` scan; `300` base / `2500` spectral range) or cancel scan |
| | `I` | Open / close Helix Nebula Lore Analysis panel (`#helix-lore-panel`) |
| | `M` | Open / close System Star Map (`#star-map-overlay`, unlocked after Skyport AI transfer) |
| | `J` | Open / close Cosmic Atlas (`#cosmic-atlas`) |
| | `U` | Toggle Telescope mode (`#telescope-overlay`) |
| | `X` | Close Scanned Telemetry Dossier (`#scanner-dossier-panel`) |
| | `Esc` | Close active overlay/panel or toggle Pause Menu (`#pause-menu`) |
| **Dialogue** | `T` / `Space` / `Enter` / Click | Complete typewriter text or advance to next dialogue line |
| **Prologue (Ch. 0)** | `E` (in cockpit) | Ignite ship engines |
| | `Space` (in cockpit) | Arm weapons & shields |
| | `Tab` | Depart through Solara Route Gate |
| | `Esc` / Skip Button | Skip Chapter 0 intro cinematics |
| **Satellite Pilot** | `W`/`S`/`A`/`D` + `Space`/`Shift`/`C` | Remote-pilot Relay Satellite into orbital bracket (`< 22m`) |
| | `Y` / `E` | Energize aligned Relay Satellite |
| **Combat** | `F` / `Space` / `E` | Fire dual blasters (`0.25s` cooldown, `25` base dmg + engine power bonus) |

---

### 3.2 Flight Physics, Ship Modules & Hazards
- **Ship Identity:** `VOID RUNNER` (interior callsign `MILANO`).
- **Flight Modes (`ShipController.controlMode`):**
  - `explorer` (default): gentle auto-leveling toward world up (`(0, 1, 0)`) and `0.982` per-frame-normalized linear damping.
  - `simulation`: no auto-leveling and low `0.998` linear damping.
- **9 Ship Modules (`GameState.ship.modules`):** `engines`, `reactor`, `scanner`, `navigation`, `jumpCore`, `shields`, `lifeSupport`, `communications`, `laboratory`. Modules go offline when `health <= 10`.
- **Fuel, Heat & Power:**
  - Real deuterium fuel consumption (`0.35/s` normal thrust, `1.15/s` boost) with an emergency `8%` solar trickle reserve (`1.4/s`) so players never soft-lock.
  - Heat dissipates at `5/s` base plus `powerRouting.cooling * 2/s`; thrust adds `1.5/s` and boost adds `8/s` (boost locks at `heat >= 85%`, unlocks `< 60%`).
  - Shields regenerate at `powerRouting.shields * 0.5/s`.
- **Environmental Hazards (`NovaFallGame._updateSpaceFlight`):**
  - **Aurelia Primary Star (`(0,0,0)`):** Core collision radius `450m`; heat/warning zone `< 2400m`; lethal melt zone `< 950m` (`_triggerSolarDeath()` → respawn at checkpoint).
  - **Vesper:** Proximity `< 180m` causes thermal shield/hull damage (`18/s`–`28/s`).
  - **Frost:** Proximity `< 280m` applies `frostSlowdown` (`0.4×` max speed) and activates the `#frost-hazard-vignette` overlay.

---

### 3.3 Aurelia Star System & Celestial Locations

| Body / Structure | Type | Orbit / Position | Model | Notes |
|---|---|---|---|---|
| **Aurelia** | G-class Star | `(0, 0, 0)` | `sun_model.glb` | Core radius `280` (collision `450`), multi-layer corona & flare sprites |
| **Vesper** | Lava Planet | Orbit `1200`, radius `21` | `lava_planet.glb` | Innermost scorched planet; thermal hazard `< 180m` |
| **Moridia** | Terrestrial | Orbit `2200`, radius `26` | `kepler-186f.glb` | Habitable-zone terrestrial planet |
| **Serendip** | Exotic World | Orbit `3200`, radius `30` | `planet_serendip__free_sample.glb` | Mid-system exotic planet |
| **Asteroid Belt** | Debris Ring | Radius `4700–5200` | `asteroid_with_minerals.glb`, `astroid_bennu.glb`, `psyche_astroid_yur.glb` | 350 cloned GLB rocks + 30 fallback meshes |
| **Tempest** | Ringed Gas Giant | Orbit `4968`, radius `80` | `alien_planet.glb` | 5 custom additive ring bands |
| **Frost** | Ice Giant | Orbit `5900`, radius `48` | `neptune_v2.glb` | Cryo slowdown hazard `< 280m` |
| **Helix Nebula** | Deep Skybox | `(-14000, 6000, -55000)` | `the_helix_nebula_-_eye_of_god.glb` | Background deep-space nebula & lore target |
| **Aurelia Skyport** | Spaceport | Near Tempest (`+120, +80, +260`) | `port2.glb` | Mission `1.1` hub, FRIDAY AI core transfer |
| **Ranger Outpost** | Abandoned Station | `(3810, 40, -2200)` | `i.s.f_space_station.glb` | Mission `1.2`, 2D inside-ship repair & refueling + power routing unlock |
| **Relay Satellite** | Comm Relay | `(1950, 110, 650)` | `satellite.glb` | Mission `1.3`, remote piloting into `22m` orbital slot to restore Observatory signal |
| **The Observatory** | Science Station | `(621, 30, -2318)` | `observatory.glb` | Mission `1.4`, telescope scan (`FOV 2.5–65°`) to unlock Star Map |
| **Gate AX-7** | Jumpchain Gate | `(-4915, 20, -3442)` | Procedural Torus + Particles | Mission `1.5`, requires cockpit view + Shields ≥ 3 + Engine ≥ 3 |

---

### 3.4 Story & Mission Progression

1. **Chapter 0 — *The Wrong Jump* (`src/story/chapter0.js`)**
   - 3-shot cinematic intro with Commander Vance & rookie Space Ranger **Eliron** (selected for pre-training in the Solar System) → Shot 4 flight handoff → Cockpit preflight (`[E]` ignite, `[Space]` arm) → `[Tab]` departure → `space_jump.mp4` + 3D slipstream canvas malfunction → arrival in damaged, fuel-depleted, abandoned Aurelia system (evacuated 30 years ago) → **FRIDAY AI** contacts Eliron from Skyport → transitions to Chapter 1.
2. **Chapter 1 — *First Light* (`src/main.js` & `src/story/narrative.js`)**
   - **Mission `1.1`:** Fly to **Aurelia Skyport**, dock (`[E]`), and integrate **FRIDAY AI** (`#ai-transfer-modal`). Star Map (`[M]`) & minimap stay locked.
   - **Mission `1.2`:** Fly to **Abandoned Ranger Outpost**, dock (`[E]`), and complete the **2D Inside-Ship Repair Platformer** (`#ship-repair-2d-modal`) — grab Plasma Torch & Patch, weld hull fracture, calibrate manifold (`320–360 kPa`), and refill deuterium fuel to `100%` (unlocks Power Routing `1–4`).
   - **Mission `1.3`:** Fly to **Drifting Relay Satellite**, remote-pilot it into the green `22m` orbital bracket, and energize (`[Y]` / `[E]`) to restore **Observatory** signals.
   - **Mission `1.4`:** Fly to **The Observatory**, dock (`[E]`), open Telescope (`[U]`), and scan Aurelia's star/planets (`[F]`) to **unlock the Star Map (`[M]`) & minimap** and activate **Gate AX-7**.
   - **Mission `1.5`:** Fly to **Gate AX-7**, switch to Cockpit view (`[R]`), route **Shields ≥ 3** and **Engine ≥ 3**, and initiate the Jump Sequence → emits `chapter1-complete`.
3. **Chapter 2 — *The Silent Orbits* & Chapter 4 — *The Choice***
   - `_startChapter2()` transitions state to Chapter 2 (`mission = '2.1'`) and clears Chapter 1 POIs.
   - `combat-victory` transitions to `_startChapter4()`, presenting the final Network Shutdown vs. Stabilize choice.

---

### 3.5 Science, Navigation & Combat Systems
- **Scanning & Telemetry (`ScanningSystem`):** 3-second scan computes surface gravity, escape velocity, and orbital burn Δv; records discoveries in `state.scannedDatabase` and unlocks entries in `CosmicAtlas` (`Established Science` & `Fictional Technology`).
- **Navigation (`NavigationSystem` & `NavGlideRings`):** Automatic mission tracking or manual Star Map target override, rendered via a 3D corridor of 16 `NavGlideRings` (giving `+18.0` velocity boost), 2D minimap (`#minimap-canvas`), 3D→2D screen waypoint brackets, and offscreen `#nav-arrow`.
- **Combat (`CombatSystem`):** 3 enemy waves (`4` standard → `7` standard → `1` elite `TetrahedronGeometry` hostile); player fires dual cyan blasters, shields absorb up to 80% of incoming projectile damage.

---

## 4. Change Log (All Project Modifications)

> **Rule for future work:** Every code edit, asset addition/removal, or gameplay tweak must append a dated entry below.

### [2026-12-24] — Cutscene Polish, Sun-Safe Nav Routing, Observatory [S] Scan, Star Map Zoom & Gate AX-7 Jump
- **Polished Solar Cutscene & Clean Return ([solar_forge_cutscene.mp4](file:///d:/stellar/stellar/game/assets/video/solar_forge_cutscene.mp4), [main.js](file:///d:/stellar/stellar/game/src/main.js)):** Removed front-washing sun tint so the authentic fiery `sun_model.glb` surface glows crisply, added helical animated flare ribbons along the triangle and mega beams, and removed persistent `_dysonBeamsGroup` triangle beams after the cutscene completes.
- **Observatory `[S]` Scan, Optional `[U]` Telescope & Exact AI Readouts ([main.js](file:///d:/stellar/stellar/game/src/main.js)):** Added `[S]` Full System Scan while docked at The Observatory to immediately unlock the Star Map and advance to **Mission 1.7 (`GATE AX-7`)**; made `[U]` Deep-Space Telescope optional; fixed `[F]`/`[I]` listener conflicts so AI readout speaks and displays the exact targeted planet/nebula (`activeTelescopeTarget`).
- **Interactive Star Map Zoom & Pan ([main.js](file:///d:/stellar/stellar/game/src/main.js)):** Added mouse-wheel zoom (`0.55x–4.5x`), click-drag pan, clickable destination routing, `[M]` toggle close, and full planet coverage including `RUBICON` and `CRYON`.
- **Sun-Safe Navigation & Outer-Sector Jump ([space.js](file:///d:/stellar/stellar/game/src/world/space.js), [main.js](file:///d:/stellar/stellar/game/src/main.js)):** Added automatic Sun-avoidance spline detours in `NavGlideRings` (`safeR = 2750`), pushed solar collectors (`4,200 m`) and planets (`5,400–12,400 m`) clear of the Sun, and replaced Gate AX-7's hexagonal tunnel with the opening `space_jump.mp4` warp transit departing Aurelia toward the Chapter 2 Binary Star sector.

### [2026-12-24] — 10s Avengers/Thor Solar Triangle Cutscene, Compact ≤40s System & New Planetary Hazards
- **10-Second Blender 3D Solar Cutscene ([solar_forge_cutscene.mp4](file:///d:/stellar/stellar/game/assets/video/solar_forge_cutscene.mp4), [index.html](file:///d:/stellar/stellar/game/index.html), [main.js](file:///d:/stellar/stellar/game/src/main.js)):** Rendered a 300-frame 30fps EEVEE 3D cutscene featuring a wide aerial triangle ignition around the Sun, a tight close-up plasma surge at the 3rd Solar Collector, and a tracking mega-plasma blast directly powering Gate RX-7. Completing all 3 Solar Power Plants plays this 10s cutscene, automatically energizes Gate RX-7, leaves persistent glowing 3D triangle + RX-7 conduit beams in space, and advances directly to **Mission 1.6 (The Observatory)** without requiring a separate trip to Gate RX-7.
- **Compact ≤40s Orbital Scale, New Planets & Meteor Fields ([space.js](file:///d:/stellar/stellar/game/src/world/space.js), [main.js](file:///d:/stellar/stellar/game/src/main.js)):** Reduced orbital radii to `[3400..11400]` and station distances (~`5.8–8.7 km`, ~24–38s boost transit) while keeping planet radii unchanged; added scattered mid-system meteor clusters (`midMeteors` + `asteroidBelt` using the 3 asteroid GLBs); and integrated `mars_future__ringed_red_planet.glb` (**Rubicon**, `1.85g` high-gravity pull `< 320m`) and `neptune.glb` (**Cryon**, `-18/s` cryo reactor cooling + thruster icing `< 300m`) plus **Moridia** magnetosphere shield stabilization (`+3.5/s` `< 240m`).

### [2026-12-24] — Volumetric Wing-Pod Boost Flames & Removal of Thruster Imbalance
- **Smooth Left/Right Wing-Pod Plasma Flames ([milano_unified.glb](file:///d:/stellar/stellar/game/assets/models/ships/milano_unified.glb), [ship.js](file:///d:/stellar/stellar/game/src/gameplay/ship.js)):** Removed all 6 center engine cones, pixelated `sparkPoints` dots, and `TorusGeometry` rings. Built contoured 3-layer parabolic plasma meshes (`Thruster_WingL_Core`/`Sheath`/`Aura` and `Thruster_WingR_Core`/`Sheath`/`Aura`) seated flush inside the left and right cyan wing-pod vents, driven by a continuous procedural FBM + Fresnel GLSL `ShaderMaterial` (`white -> cyan -> cobalt -> violet`) that activates smoothly **only during `[Shift]` Boost**.
- **Removed Thruster Imbalance ([ship.js](file:///d:/stellar/stellar/game/src/gameplay/ship.js), [main.js](file:///d:/stellar/stellar/game/src/main.js)):** Removed the asymmetrical steering drift/wobble (`thrusterImbalance = true`) and starboard thruster sputter warning so flight handles evenly right from Mission 1.1.

### [2026-12-24] — Restored Classic Cockpit Model with Expanded Panoramic Windshield (`milano_unified.glb`)
- **Restored Classic Detailed Cockpit:** Replaced the custom box/MFD `CockpitInterior` inside [milano_unified.glb](file:///d:/stellar/stellar/game/assets/models/ships/milano_unified.glb) with the original detailed Boeing-style cockpit from `control dash board.glb` (preserving all analog dials, radar screens, overhead switches, yokes, and seats untouched).
- **Widened & Raised Front Window Opening:** Removed the obstructing center windshield post/compass and smoothly lifted the upper brow/overhead console upward while widening the left/right A-pillar framing outward so the front and side space view windows match the expansive Starfield-style panoramic visibility, aligned cleanly at pilot eye (`dashPosOffset = (0, 0.08, 0)`, `dashLookOffset = (0, -0.45, -35)`).

### [2026-12-24] — Milano Orientation Fix, Starfield Panoramic Cockpit, Soft Thrusters & Chapter 0 Polish
- **Fixed Ship Orientation (`milano_unified.glb`):** Corrected the Blender Z rotation on `yellow ship.glb` from `+π/2` to `-π/2` so the pointed nose faces forward (`-Z` in Three.js) and the wide stern + 6 main bells + 2 wingtip vents face aft (`+Z`).
- **Starfield-Style Panoramic Cockpit (`milano_unified.glb`, `src/gameplay/ship.js`):** Replaced the heavy airliner cockpit interior with a custom wide-view Starfield-inspired sci-fi canopy (`CockpitInterior` with thin A-pillars, thin overhead frame bar, low-profile console deck, near-clear `CanopyGlassFront`, and 3 live `CanvasTexture` MFDs: `MFD_Left_Screen`, `MFD_Center_Screen`, `MFD_Right_Screen`).
- **Reduced Thruster Glare (`milano_unified.glb`, `src/gameplay/ship.js`):** Replaced blown-out thruster bloom/light with 8 flush `SoftIonPlume` cones and lowered `thrusterLight` / engine plume opacity for clean visual contrast.
- **Restored Original Space View (`src/world/space.js`):** Removed the large volumetric `ShaderMaterial` Milky Way skybox dome from `createStarfield()` and restored the crisp original `THREE.Points` starfield so 3D models remain distinct.
- **Chapter 0 Opening Scene Polish (`src/story/chapter0.js`):** Removed flat procedural floating debris (`createChapter0DebrisField`) around the ship and brightened the opening cosmic nebula atmosphere with a 3-band cyan/violet/amber cosmic dust gradient and balanced fill lighting.

### [2026-12-24] — Unified Ship+Cockpit Blender GLB, Starfield Skybox, 1km Glide Rings & Transit Balance
- **Merged Ship + Starfield Cockpit + Animated Thrusters (`assets/models/ships/milano_unified.glb`, `src/gameplay/ship.js`, `src/main.js`)**:
  - Merged `yellow ship.glb`, wide Starfield-proportioned `control dash board.glb`, and `8` keyframed stern thruster flames into `assets/models/ships/milano_unified.glb` inside Blender.
  - Fixed the post-Skyport missing thruster bug (`finishSkyportAndLaunch`, `undockOutpost`, `completeObservatoryAndLaunch` now call `ship.undock()`, and `ShipController.update()` guarantees `thrusterGroup.visible = true` during exterior flight).
  - Removed `KeyQ` / `KeyE` ship roll rotation so `[E]` interaction never tilts the ship.
- **Starfield Skybox, Stationary 1,000m Spider-Man 2 Glide Rings & 45s/1m/1.5m Transit (`src/world/space.js`, `src/main.js`)**:
  - Added deep-space volumetric GLSL neon Milky Way dome + varied starfield palette (`createStarfield`).
  - Anchored `NavGlideRings` stationary along route lanes every `1,000 m` (`radius = 38`, `glideBoostTimer = 2.8s` up to `330 m/s`) and tuned station spacing (~`14,000–15,000 m`) for `~45s` Boost+Rings / `~1 min` Boost / `~1.5 min` Cruise legs.
- **Solar Plant Retry & Simplified Circuit Mini-Game (`src/main.js`, `src/gameplay/solarPlantMiniGames.js`)**:
  - Removed `oneShot: true` on `solarPlants` & `gateRX7` so accidental `[ESC]` exits allow re-opening with `[E]`.
  - Simplified Plant Gamma's circuit into a Spider-Man 2-style 3-node directional conduit puzzle (`3x4` grid).

### [2026-12-26] — Unified Chapter 0/1/2 Outer Space Dome & Black-Cutout-Free Single Iris Nebula
- **Chapter 3 Outer Space Backdrop Across Chapters 0, 1 & 2 (`src/world/space.js`, `src/story/chapter0.js`, `src/main.js`):**
  - Extracted shared `createDeepSpaceDome(58000)` matching Chapter 3's deep cosmic sky gradient shell + pinpoint `createStarfield(3200)` across Chapter 0 (`Chapter0Scene` & `createDamagedSpaceScene`), Chapter 1 (`AureliaSystem`), and Chapter 2 (`_startChapter2`), keeping `our_milky_way_galaxy.glb` exclusively in Chapter 3.
- **Single Iris / Helix Nebula & Zero Black Cutouts (`src/world/space.js`):**
  - Removed the cloned duplicate nebula (`twin`) in `createNebula()` so Chapters 1 & 2 contain a single Iris/Helix nebula (`the_helix_nebula_-_eye_of_god.glb`).
  - Converted all nebula card materials to `AdditiveBlending` (`transparent: true`, `depthWrite: false`, `fog: false`, `side: THREE.DoubleSide`, `renderOrder: -120`) so dark texture background cards blend invisibly into the deep cosmic outer space dome instead of drawing black rectangular cutouts.

### [2026-12-26] — Realistic Enemy Shader Thrusters, Full Ch.2/Ch.3 Solid Collisions, Binary Radiation & Black Hole Capture
- **Layered FBM Shader Thrusters for Helveta Mothership & Rogue Baby/Heavy Ships (`src/gameplay/chapter3Combat.js`):**
  - Replaced basic `ConeGeometry` cones and aligned `mothership_helveta.glb` (`m.rotation.y = Math.PI`) so bow faces `+Z` and stern engine bells (`Cylinder.009..019`) face `-Z`.
  - Added `_attachShaderThrusters()` using the same 3-layer (`Core` + `Main` + `Aura`) FBM volumetric plasma shader as Milano (`ship.js`), scaled proportionally for `mothership_helveta.glb` (`6` engine plumes), `space_ship.glb` (`3` plumes), and `space_ship (1).glb` (`2` plumes).
- **Chapter 2 Full Solid Collisions & Binary/White Dwarf Thermal Radiation (`src/world/space.js`, `src/main.js`):**
  - Added solid `checkCollision()` impact/bounce/damage across Binary Stars (`Star01`/`Star02`), Space Outpost, Mechanical Planet & its orbiting asteroids, Sector Planets, White Dwarf, Asteroid Belt, and Khyron's hull (leaving Jump Gates `BX-9` / `KS-4` non-blocking).
  - Added live Thermal/UV Radiation hazard zones (`< 960m` around Binary Stars, `< 820m` around White Dwarf) with `#solar-warning`, heat rise, shield drain, audio/voice warning, and emergency corona deflection (`< 420m` / `< 360m`).
- **Chapter 3 Black Hole Tight Photon Glow, Singularity Capture & Full Collisions (`src/world/chapter3Sector.js`, `src/main.js`):**
  - Sized the yellowish photon-ring corona sprite around ONLY the measured central black sphere (`coreDiam * 1.52`) instead of a sector-wide sprite.
  - Added solid collisions against all `6` Sector Planets, the Helveta Mothership's hull/wing zones, and active wave enemies (excluding Jump Gates `C-1..C-3` and `MX-0`).
  - Added continuous Black Hole gravity well pull (`dist < 1650`), critical event-horizon pull/warning (`dist < 520`), and inner singularity capture (`dist < 210`) that pulls Milano into `(0,0,0)` and triggers mission failure.

### [2026-12-26] — Chapter 3 Polish, Milano Glare Fix, Rebuilt Helveta Mothership, `[Y]` Dodge & 1-Lap Rescue Finale
- **Milano Upgrade Glare Fix (`src/gameplay/ship.js`):**
  - Clamped attached upgrade `emissiveIntensity <= 0.06`, darkened neon cyan/white albedo multipliers, raised roughness `>= 0.56`, and capped metalness `<= 0.65` inside `attachUpgradePart()` so rear Overdrive thruster pods and stripes render cleanly without bloom glare.
- **Rebuilt Textured Helveta Mothership (`assets/models/ships/mothership_helveta.glb`, `src/gameplay/chapter3Combat.js`):**
  - Rebuilt and exported a beveled dreadnought capital ship (`199 KB`) with packed `1024x1024` armored panel textures (`TexHelvetaSteel`, `TexHelvetaDark`, `TexHelvetaCrimson`), 6 stern crimson engine bells pointing `-Z`, multi-angle PointLight fill rig, and **`6` Reactor Weak Points (3 Port + 3 Starboard)**.
- **Chapter 3 Environment, Combat, Cutscenes & Escape Climax (`src/main.js`, `src/world/space.js`, `src/world/chapter3Sector.js`, `src/story/narrative.js`, `index.html`):**
  - Stripped leftover Iris/Helix nebulae (`helix-nebula-skybox` / `deep-space-nebulas`) during Chapter 3 ONLY while leaving Chapters 1 & 2 completely untouched.
  - Removed red full-screen `flashDamage()` flashes during Chapter 3; added center Targeting Scope reticle (`#ch3-targeting-scope`), vertical `30s` side Belly Plasma loader (`[RMB / B]`), and `[Y]` Tactical Dodge Drift evasive roll (`dodgeInvuln`).
  - Extended Rogue Fleet arrival to a full `10s` cutscene with timed FRIDAY & ELIRON reactions; changed Mission `3.3` so reaching **SOLARA HOME GATE MX-0** lets the player activate `[E]` first before the Mothership shock-blast triggers a **`10s` Stagger + 30 Khyron Jedi Starfighters Rising From Bottom** rescue cutscene (`deployKhyronArmada`), ~1-minute tactical conversation, **`01:00` countdown**, and **`1`-lap** Black Hole Oberth slingshot escape.

### [2026-12-26] — Chapter 3 ("THE FINAL CONCLUSION"): Milky Way Core, Main Gate, 3-Wave Rogue Armada & Black Hole Slingshot
- **Blender Main Gate & Optimized Helveta Mothership (`assets/models/main_jumpgate.glb`, `assets/models/ships/mothership_helveta.glb`):**
  - Modeled `main_jumpgate.glb` matching Reference Image 1 (dark gunmetal octagonal ring, red-amber warning inner bands, symmetrical heavy side thruster pylons, glowing electric-blue portal horizon + slipstream rays).
  - Decimated & optimized `helveta_space_battle_ship.glb` (`112.7 MB / 1.43M polys`) cleanly in Blender to [mothership_helveta.glb](file:///d:/stellar/stellar/game/assets/models/ships/mothership_helveta.glb) (`13.99 MB / 78.4k polys`) with glowing crimson Rogue booster exhaust cones.
- **Galactic Core Sector & 50-Ship Allied Rescue (`src/world/chapter3Sector.js`):**
  - Expanded `our_milky_way_galaxy.glb` around `(0,0,0)` into a navigable cosmic arena containing the Central Black Hole (`black_hole (1).glb`), `6` well-spaced planets, `3` Relay Gates (`C-1`..`C-3`), giant Main Home Gate (`MX-0`), Black Hole orbital slingshot rings, and Khyron's `50`-fighter Vanguard Armada rendered cleanly via `THREE.InstancedMesh`.
- **3 Relay Puzzles, 3-Wave Action Combat & Slingshot Escape (`src/gameplay/chapter3Combat.js`, `src/story/narrative.js`, `index.html`, `src/main.js`):**
  - Added 3 quick calibration mini-games for `C-1..C-3`, Rogue Fleet arrival cutscene, Wave 1 (`10` small black-smoke `space_ship (1).glb` fighters), Wave 2 (`6` heavy `space_ship.glb` fighters), and Wave 3 (`1` close escort + `4` glowing Reactor Weak Points on `mothership_helveta.glb`), with `[Left-Click]` blue plasma bolts, FRIDAY dorsal auto-turret cover fire, and `[Right-Click]` `30s` Heavy Belly Plasma Cannon blast.
  - Added climax Mothership knockback, Relay Gate destruction, Khyron 50-ship arrival, `02:00` Main Gate collapse countdown, and `[1]` Engine -> `2`-lap Black Hole Gravity Orbit -> `[SHIFT]` Oberth Slingshot escape finale + `Alt + K` dev shortcut.

### [2026-12-25] — Chapter 2 ("A NEW ALLY"): Binary Star Sector, Ship Hardpoints, Khyron, White Dwarf Supernova & `Alt + J` Shortcut
- **Interactive Halfway Cutscene 1 (`[E]` + Mouse QTE), 3D Tow Rope, In-Flight Subtitles, Smooth Finale & Performance Optimization (`assets/models/ships/tow_coupler.glb`, `assets/video/ch2_supernova_finale.mp4`, `src/core/engine.js`, `src/world/space.js`, `index.html`, `src/main.js`):**
  - Triggers Cutscene 1 right at halfway (`~50%`) between Space Outpost and Mechanical Planet: first highlighting the radar lock (`#ch2-cutscene1-radar`), then illuminating Khyron's burning damaged starfighter (`jedi_star_fighter_damaged.glb`) with a 3-point + fire-glow rig while the player completes a Spider-Man-style **Hold `[E]` + Drag Cursor into Target Circle** QTE (`#ch2-qte-stage`) to bank into a razor-thin near-miss (collision cleanly restarts `Mission 2.2`).
  - Added a physical 14-segment 3D armored tow cable with Blender magnetic couplers ([tow_coupler.glb](file:///d:/stellar/stellar/game/assets/models/ships/tow_coupler.glb)) plus non-blocking cinema subtitles (`#ch2-flight-subtitle`) between FRIDAY, Eliron, and Khyron while towing in `Mission 2.4`.
  - Re-rendered [ch2_supernova_finale.mp4](file:///d:/stellar/stellar/game/assets/video/ch2_supernova_finale.mp4) (`1280x720 @ 24fps`, zero camera shake, 4 steady-glide shots) and removed high-frequency jitter from Cutscene 2.
  - Optimized framerate and cutscene flow: suspended background WebGL rendering (`engine.renderSuspended`) during fullscreen MP4 cutscenes, halved `UnrealBloomPass` resolution, clamped `pixelRatio <= 1.25`, trimmed Binary Sector belt draw calls (`110 -> 36`), clamped 8K planet texture anisotropy, and disposed Chapter 1 GPU buffers on Chapter 2 transition.
  - Upgraded all 6 Chapter 2 calibration mini-games in [chapter2MiniGames.js](file:///d:/stellar/stellar/game/src/gameplay/chapter2MiniGames.js) to multi-stage animated 2D Canvas puzzles matching Chapter 1's depth (`wingtips` attitude & harmonic phase lock, `prow` 3-beam optical collimation, `dorsal` `3x4` power bus + 5-target radar sweep, `plasma_belly` pinch wave sync + 4-chamber ignition, `overdrive` `3x4` deuterium circuit + twin exhaust plume align, `khyron_repair` `3x4` hyperdrive bus + 6-seam wing weld).
- **Chapter 2 3D Assets, Damaged Khyron & Finale Cutscene (`assets/models/`, `src/gameplay/chapter2MiniGames.js`):**
  - Modeled & integrated Sector Space Outpost (`assets/models/stations/space_outpost.glb`, clean hull with no blue ring), Mechanical Planet with orbiting asteroids (`assets/models/celestial/mechanical_planet.glb`), cobalt/cyan White Dwarf (`assets/models/celestial/white_dwarf.glb`), Belly Quad Plasma Cannon (`assets/models/ships/plasma_model.glb`), aligned Milano hardpoints (`upgrade_wingtips.glb`, `upgrade_prow_lances.glb`, `upgrade_dorsal_turret.glb`, `upgrade_overdrive_engines.glb`), and battle-damaged `assets/models/ships/jedi_star_fighter_damaged.glb` sculpted in Blender (restores to `jedi_star_fighter.glb` after repair).
  - Integrated animated `binary_star_system_with_atmospheric_mass_flow.glb` with dual Sun-style lens flares (yellow-orange flare on `Star01`, white flare on `Star02`), unified `stargate.glb` across all Jumpchain Gates, and 3 well-spaced planets (`theia_prime_a_-_molten_lava_planet.glb`, `venus.glb`, `saturn__20_major_moons_8k.glb`) on thin dimmed orbit tracks (`opacity: 0.065`).
  - Added 6 interactive calibration mini-games (`Chapter2MiniGame`): 3 at Sector Space Outpost (`wingtips`, `prow`, `dorsal`) and 3 at Mechanical Planet (`plasma_belly`, `overdrive`, `khyron_repair`).
  - Upgraded Chapter 1 completion card to `"FIRST LIGHT"`, allowed Gate AX-7 `space_jump.mp4` full 10s transit without malfunction, added 10s radar-scan + camera-switch Khyron near-miss cutscene, post-repair **"Black Smoke Ships"** debrief (`narrative.js`), sequential **`Gate KS-4` -> `Gate BX-9`** activation in Mission `2.5`, smooth volumetric GLSL orange plasma waves (zero wireframe rings), and a custom 10s in-engine multi-shot Supernova Collapse Finale Cutscene.
- **Modular Milano Hardpoint Retrofits (`src/gameplay/ship.js`, `index.html`, `src/main.js`):**
  - Added `attachUpgradePart()` mounting exterior combat parts (`wingtips`, `prow`, `dorsal`) at Sector Space Outpost (`Mission 2.1`) and heavy foundry upgrades (`plasma_belly`, `overdrive`) at Mechanical Planet (`Mission 2.4`), keeping the core Milano hull consistent while visually evolving into a heavy warship for Chapter 3.
- **Khyron Encounter, Moral Choice, White Dwarf 10:00 Supernova & 2:00 Plasma Shockwaves (`src/world/space.js`, `src/story/narrative.js`, `src/core/audio.js`, `src/main.js`):**
  - Added Mission `2.2` flight to Mechanical Planet with in-engine Cutscene 1 (`_playKhyronNearMissCutscene()`, skip `[T]`).
  - Added Mission `2.3` Choice: **Option A** engages glowing Tow Tether (`updateTowBeam`) escorting Khyron directly to Mechanical Planet for dual repairs; **Option B** prioritizes time/fuel solo.
  - Added Mission `2.4` two-phase Mechanical Planet foundry bay: midway through primary upgrades, Cutscene 2 (`_playWhiteDwarfFlareCutscene()`, skip `[T]`) triggers the White Dwarf accretion rupture and first expanding Doomsday-style Orange Spherical Plasma Wave, starting the live `10:00` countdown (`#ch2-countdown-hud`) and `2:00` repeating waves (`triggerOrangePlasmaWave()`).
  - Added Mission `2.5` escape race with Khyron wingman to `Gate KS-4` / `Gate BX-9`, triggering `white_dwarf_explosion.mp4` (`#ch2-explosion-overlay`, skip `[T]`) and completing **Chapter 2: A New Ally**.
- **Testing Shortcut (`src/main.js`)**:
  - Pressing `Alt + J` from the Title Screen, Chapter 0, or Chapter 1 jumps straight to active `Gate AX-7` (`Mission 1.7`) with Milano restored so Chapter 2 entry can be tested immediately.

### [2026-12-24] — Blender Dyson Solar Plants, Cockpit Clear-Glass Canopy, Exact Thrusters & Expanded System
- **Cockpit Glass Windshield & Exact 8-Nozzle Thrusters (`src/gameplay/ship.js`)**:
  - Removed outlier `Icosphere`/stray marker bounds contamination and converted opaque/city-reflected cockpit windshield glass materials in `control dash board.glb` to crystal-clear transparent canopy glass (`opacity: 0.09`).
  - Repositioned `ship corridor.glb` (`z += 36`) behind the pilot seats so the front canopy blast wall no longer blocks the view into space; added wide-angle cockpit Boost FOV (`66° → 74°`) and moved `[FRIDAY TELEMETRY ARCHIVE]` above `PWR ROUTING`.
  - Measured the exact 8 rear engine exhaust bells on `yellow ship.glb` in Blender (`6` round center nozzles + `2` wingtip vents) so normal/boost plasma cones and sparks fire accurately from the hull vents.
- **2x Enlarged Sun & Expanded Solar System Transit Timing (`src/world/space.js`, `src/gameplay/ship.js`, `src/main.js`)**:
  - Doubled Aurelia Star core radius (`280 → 560`, radiation warning `< 1,550`, safe respawn `< 1,050 → r=2,200`) and expanded orbits (`5,500 .. 30,000`).
  - Tuned flight speeds (`cruise: 160 m/s`, `boost: 280 m/s`) against ~23,000–25,000m sector legs for **~1.5 min with Boost / ~2.5 min without Boost**, and ~9,526m (**~1 min**) between adjacent Dyson Solar Power Plants.
- **Blender Dyson Solar Power Plant Model, 3 Unique 2D Mini-Games & Nidavellir Beam Cutscene (`assets/models/stations/solar_power_plant.glb`, `src/world/world.js`, `src/gameplay/solarPlantMiniGames.js`, `src/main.js`)**:
  - Modeled and exported `assets/models/stations/solar_power_plant.glb` via Blender Lab MCP (verified via `render_viewport_to_path`).
  - Added `SolarPowerPlant` instances (`Alpha`, `Beta`, `Gamma`) orbiting Aurelia Star at `r = 5,500` (replacing Vesper plasma orbs), each featuring a distinct 2D calibration mini-game: **Heliostat Mirror Alignment**, **Solar Plasma Resonance Sync**, and **4x4 Superconducting Grid Circuit**.
  - Activating all 3 plants triggers `_playDysonBeamCutscene()` (Nidavellir-style converging golden-cyan energy beams blasting into `Gate RX-7`) -> `Gate RX-7` sync -> **Observatory** telescope scan -> **Star Map (`[M]`)** -> **Gate AX-7** light & hexagonal warp into Chapter 2.

### [2026-12-24] — Complete Chapter 1 Loop, Cockpit Flight, Thrusters, Solid Collisions & Hex Jump
- **Thruster Placement, Boost Plumes & Damaged Imbalance (`src/gameplay/ship.js`)**:
  - Fixed `_setupThrusterNozzles` computing `Box3` in world space after ship placement; now computes local stern bounds so all 5 engine plumes, boost cones, shock diamonds, and sparks attach directly behind `yellow ship.glb`.
  - Added Chapter 1 `thrusterImbalance` subtle pull & sputtering starboard nozzle glow on arrival, cleared permanently upon completing Ranger Outpost repairs (`Mission 1.2`).
  - Enabled full flight controls (`W/A/S/D`, `Shift` boost, `Space` brake, Mouse pitch/yaw, `[1-4]` power routing) while inside Cockpit View (`[R]`), and began Chapter 1 inside the Milano Cockpit with one-key toggle to 3rd-person view.
- **Solid 3D Object Collisions & Clean Solar Hazard (`src/gameplay/ship.js`, `src/world/space.js`, `src/main.js`)**:
  - Stored `userData.collisionRadius` on asteroids in `space.js` and extended `ship.checkCollision` with surface ejection, velocity bounce, impact sound, camera/damage flash, and throttled `HULL IMPACT` notifications across Aurelia Star, all 5 planets, Skyport, Observatory, Ranger Outpost, Relay Satellite, Gates, and Belt Asteroids.
  - Replaced duplicate solar proximity checks with a single unified state machine (`< 560` warning once per approach via `FridayVoice.speak`, `< 310` emergency safe-orbit respawn clearing all alerts immediately, `>= 580` alert dismissal).
- **Full Chapter 1 Narrative & Gameplay Sequence (`src/main.js`, `src/story/narrative.js`)**:
  - **1.1**: Aurelia Skyport -> Integrate FRIDAY AI.
  - **1.2**: Abandoned Ranger Outpost -> Box-Free 2D Repair Interior + clear thruster imbalance + fuel/power restore.
  - **1.3**: Drifted Relay Satellite -> Ship-style remote piloting into glowing 3D orbital bracket (`[E]`).
  - **1.4**: Planet Vesper -> Harvest 3 Geothermal Plasma Cells orbiting Vesper.
  - **1.5**: Power Relay `Gate RX-7` -> Inject Vesper Plasma Core (`[E]`) to restore sector grid & power The Observatory.
  - **1.6**: The Observatory -> Dock & scan with Deep-Space Telescope Array (`[U]` / `[F]`) to unlock Star Map (`[M]`) & reveal Gate AX-7.
  - **1.7**: Jump Gate `AX-7` -> Navigate via Star Map & launch through a *Guardians*-style rotating hexagonal Jumpchain warp sequence into Chapter 2.
- **Optimization & Cache Sync (`src/core/engine.js`, `src/world/space.js`, `index.html`)**:
  - Capped renderer pixelRatio at `1.5`, reduced asteroid belt draw-call count from `350` to `140` + fallback rocks, and synced cache-buster `?v=20261224-3` across all modified ES module imports.

### [2026-12-24] — Ship-Style Relay Satellite Controls & Clear Orbital Target
- **Ship-Identical Satellite Flight (`src/world/world.js`, `src/main.js`, `src/gameplay/ship.js`)**:
  - Updated `ShipController._processInput` to return early when `_inputLocked` is active so the Milano ship stops rotating/responding to mouse or roll keys during remote satellite piloting.
  - Added `camera.userData.cinematic = true` during `satellitePilotingActive` (and reset to `false` on `_endSatellitePiloting()`) so the ship camera no longer fights the satellite chase camera every frame.
  - Added `CommunicationRelaySatellite.initRemotePiloting()` and `applyShipControls(dt, input)` using Explorer-mode flight: `W/S` forward/back, `A/D` left/right strafe, mouse pitch/yaw steering with auto-level roll, `Space` brake, gentle speed (`maxSpeed: 28`), and **no Boost**.
- **Unmistakable Orbital Destination & `[E]` Lock-In (`src/world/world.js`, `src/main.js`, `index.html`)**:
  - Upgraded `_buildOrbitalBracket()` with dual 3D torus rings, a vertical glowing beacon column, and a live cyan-to-green `guideLine` directly from the satellite to `targetSlot`.
  - Updated HUD Mission Tracker, `navSystem.autoTarget`, and waypoints during `satellitePilotingActive` to target `SATELLITE ORBIT TARGET`, showing `[E]` lock-in prompt inside `slotRadius` (`24.0`) before handing cleanly back to the ship for Mission 1.4 (`The Observatory`).
  - Bumped entry script cache-buster in `index.html` to `src/main.js?v=20261224-1`.

### [2026-12-23] — Built-In Station Landing Decks & Box-Free Ship Repair Interior (3D GLB Models)
- **Built-In Station Landing Decks (`src/world/world.js`)**:
  - Removed the separate floating `createStationLandingPad` hex-pad meshes (`this.landingPad`) from `AureliaSkyport`, `Observatory`, and `RangerOutpostStation`.
  - Updated `landingPadLocal`, `getLandingPadWorldPos()`, and `getLandingApproachWorldPos()` so the player's ship lands directly onto each station's built-in deck inside its `.glb` model (`Cylinder018_demirzmn_0` / `Cylinder018` glowing deck pads on `i.s.f_space_station.glb` for the Ranger Outpost, and the scaled built-in decks on `port2.glb` and `observatory.glb`).
- **Box-Free Open Ship Interior & New 3D Models (`src/gameplay/shipRepair2D.js`, `index.html`)**:
  - Removed all boxy internal room rectangles/walls so the ship repair scene renders only the outer spacecraft silhouette (`hullPolygon` with `_isInsideHull` boundary collision), letting the player walk freely across the entire interior.
  - Integrated the three uploaded `.glb` models from `assets/models/`:
    - `assets/models/tv_man_super_realistic_model_by_mr_bruh.glb` as the playable character inside the ship (with procedural walk animation via `ValveBiped` bones).
    - `assets/models/low_poly_ac_ceiling_vent.glb` placed as ship ceiling/floor AC vents.
    - `assets/models/simple_industrial_onoff_switch.glb` wired to the Engine Manifold station (`Switch.001` flips on completion).
  - Updated `#ship-repair-2d-modal` controls hint and bumped entry script cache-buster in `index.html` to `src/main.js?v=20261223-6`.

### [2026-12-23] — Natural Flow Voices, Mayday Arrival, 2D Among Us Repair & Station Landings
- **Natural-Flow Voices (`assets/audio/voices/`, `src/story/chapter0.js`, `src/main.js`):**
  - Regenerated smooth conversational `.mp3` clips (`en-US-BrianNeural` for Commander Vance, `en-US-AndrewMultilingualNeural` for Eliron, `en-GB-SoniaNeural` for FRIDAY) removing choppy pauses (`...`, `—`) and repeating `"Eliron"` only once per introduction.
- **Chapter 0 Arrival Sequence (`src/story/chapter0.js`):**
  - Replaced immediate AI chatter with dead-comms silence first: Eliron realizes he's lost, broadcasts an emergency Mayday distress signal (with transmission static), and only then does Skyport's FRIDAY AI respond.
- **2D *Among Us*-Style Ship Interior (`src/gameplay/shipRepair2D.js`, `index.html`):**
  - Rebuilt as a top-down 2D *Among Us*-style multi-room ship cutaway (`FUEL BAY`, `TOOL ALCOVE`, `ENGINEERING`, `MANIFOLD DECK`) with interactive drag-weld, 3-valve manifold lock, and deuterium fuel pump popups.
  - Supports automatic loading of custom user artwork if placed at `assets/images/milano_interior_amongus.png` and `assets/sprites/eliron_2d.png`.
- **Station Scale & Physical Landing Sequence (`src/world/world.js`, `src/main.js`):**
  - Scaled up Skyport (`340`), Ranger Outpost (`280`), and Observatory (`240`) with visible glowing landing pads.
  - Added `_landShipAtStation()` so pressing `[E]` smoothly pilots and aligns the Milano onto each station's landing pad before opening docking dialogues.
- **Solar Hazard & Satellite Controls (`src/main.js`):**
  - Solar proximity now warns once and pulses a subtle red border flash (`< 1050m`) without repeated spoken spam or solar hull-melting death.
  - Simplified Relay Satellite remote piloting to match ship flight controls relative to camera (no boost needed) + press `[E]` when inside the orbital bracket (`< 24m`).

### [2026-12-23] — Neural Voice Acting & 2.5D Three.js Ship Interior Repair Upgrade
- **Natural Neural TTS Voices (`assets/audio/voices/`, `src/core/audio.js`):**
  - Generated 45 neural `.mp3` voice clips (`manifest.json`) using distinct voices: `en-US-ChristopherNeural` (deep baritone for Commander Vance), `en-US-GuyNeural` (young male for Eliron), and `en-GB-SoniaNeural` (futuristic female AI for FRIDAY).
  - Updated `FridayVoice` (`src/core/audio.js`) to play the pre-generated `.mp3` clips directly with fallback to `speechSynthesis` (and fixed Eliron's fallback to use `maleVoice` instead of female `voice`).
- **2.5D 3D Ship Interior & Among Us-Style Tasks (`src/gameplay/shipRepair2D.js`, `index.html`):**
  - Replaced the flat 2D canvas repair scene with a live 2.5D Three.js interior combining `ship corridor.glb`, `control dash board.glb`, a 3D ladder, 3D deck steps, 3D hull fracture seam, engine core, fuel tank, and an articulated 3D Eliron avatar.
  - Added interactive Among Us-style task popups (`#repair2d-task-popup`): drag-across 4-node plasma welding, 3-valve manifold pressure lock (`320–360 kPa`), and hold-to-pump deuterium refuel.

### [2026-12-23] — Chapter 0 Story Polish, Real Fuel/Heat, 2D Ship Repair & Chapter 1 Reorder
- **Chapter 0 Prologue (`src/story/chapter0.js`, `src/core/audio.js`, `src/main.js`):**
  - Fixed missing `this.engine.dialogueSystem = this.dialogueSystem` (and `this.engine.gameInstance = this`) binding in `NovaFallGame` constructor (`src/main.js`), which was causing `Chapter0Scene` to skip the opening cutscene, cockpit dialogue, and arrival dialogue.
  - Updated opening cutscene & cockpit pre-flight dialogue for rookie Space Ranger **Eliron** and Commander Vance (briefing on Solar System pre-training before becoming a full Ranger).
  - Kept Jump Chain activation, `space_jump.mp4`, `_startHyperdriveShip()`, and conduit collapse malfunction untouched.
  - Fixed arrival `ship.position` desync (`ship.position.set(0, 0, 0)`) and replaced `AURELIA CONTROL` post-arrival dialogue with **FRIDAY AI** explaining that Aurelia was evacuated/abandoned ~30 years ago (zero people), warning of heavy damage/low fuel, and guiding Eliron to Aurelia Skyport.
  - Added `'ELIRON'` voice profile match in `FridayVoice.speak()` (`src/core/audio.js`).
- **Real Fuel & Thermal Limits (`src/gameplay/ship.js`, `src/main.js`):**
  - Removed unlimited `fuel = 100` overrides in `ShipSystems.update()` and `ShipController._processInput()`.
  - Added fuel consumption on thrust (`0.35/s`) and boost (`1.15/s`) plus an emergency `8%` solar trickle reserve (`1.4/s`) to avoid soft-locks.
  - Fixed `this.ship.boostLocked` reference in `main.js` so `#heat-alert` warnings display properly.
- **2D Inside-Ship Repair Platformer (`src/gameplay/shipRepair2D.js`, `index.html`, `src/main.js`):**
  - Created `ShipRepair2DMiniGame` (`#ship-repair-2d-modal`): side-view 2D platformer inside Eliron's ship with 4 spacecraft-tech steps (collect Plasma Torch & Patch, weld hull seam, calibrate manifold to `320–360 kPa`, refill deuterium fuel to `100%`).
- **Reordered Chapter 1 & Star Map Lock (`src/main.js`, `src/story/narrative.js`, `src/world/space.js`):**
  - Reordered Chapter 1 flow to `1.1` Skyport AI integration → `1.2` Ranger Outpost 2D repair & fuel → `1.3` Drifted Relay Satellite alignment → `1.4` Observatory telescope scan (unlocking Star Map `[M]` & minimap) → `1.5` Gate AX-7 jump.
  - Locked Star Map (`[M]`) and `#hud-minimap` until Observatory system scan completes in Mission `1.4`.
  - Fixed `NavGlideRings.update` undeclared `now` (`src/world/space.js:2031`) and cleaned up Observatory telescope listeners on undock.

### [2026-12-23] — Asset Cleanup, Broken Model Path Fixes & Ordered Restructuring
- **Removed 10 unused `.glb` models (freed 125.18 MB):**
  - Deleted `aurellia_sun.glb`, `binary stars.glb`, `free_-_skybox_space_nebula.glb`, `jwst_james_webb_space_telescope.glb`, `northstar_fighter_ship.glb`, `port.glb`, `space_port _final.glb`, `space_port.glb`, `space_port2.glb`, `spaceship.glb`.
- **Fixed broken planet GLB paths in `src/world/space.js`:**
  - Moridia (`CelestialBody._build`): fixed `'src/kepler_186f.glb'` → `'assets/models/celestial/kepler-186f.glb'`.
  - Serendip (`CelestialBody._build`): fixed `'src/planet_serendip_free_sample.glb'` → `'assets/models/celestial/planet_serendip__free_sample.glb'`.
- **Reorganized project into ordered directory layers:**
  - Split flat `src/` folder into `src/core/`, `src/gameplay/`, `src/world/`, `src/story/`, and `src/main.js`.
  - Moved all 17 `.glb` models out of `src/` into `assets/models/{ships,stations,celestial,asteroids}/` and `space_jump.mp4` into `assets/video/`.
  - Updated all relative ES module `import` specifiers and asset loader URLs across `index.html`, `src/main.js`, `src/core/systems.js`, `src/gameplay/{ship,combat,science,jumpchain}.js`, `src/world/{space,world}.js`, and `src/story/{narrative,chapter0}.js`.
- **Created `GAME_DOCUMENTATION.md`:**
  - Documented full directory structure, controls, flight/power/science/combat/story mechanics, active asset manifest, and running changelog.

---

## 5. Known Issues / Technical Debt (Remaining)

1. **`src/world/space.js` (`createMoon`):** Requests `assets/models/celestial/moon.glb`, which does not exist on disk.
2. **`src/story/narrative.js` (`getSkyportEncounter`):** `onEnd` is nested inside `nodes[7]` instead of the conversation root object (note: `_dockAtSkyport` in `main.js` uses its own inline conversation).
3. **`src/main.js` (`CombatSystem` init):** `new CombatSystem(..., this.ship)` runs before `this.ship = new ShipController(...)`, passing `null`.
4. **`src/gameplay/science.js` (`TelescopeSystem`):** Legacy class binds to removed DOM IDs; `main.js` runs its own `enableTelescopeMode()` cleanly while docked.
5. **`src/main.js` (`_continueGame`):** Loading a save calls `_startChapter1()`, resetting chapter/mission progress to `1` / `'1.1'`.
6. **`src/main.js` & `src/story/narrative.js` (Ch. 2 / legacy refs):** `NavigationSystem` Chapter 2 targets `vesper`/`lyra`/`noctis` whereas `AureliaSystem` builds `Vesper`/`Moridia`/`Serendip`/`Tempest`/`Frost`; Missions `1.8`/`1.9` reference non-existent `Characters.lyra`/`rhea`/`claveri`.
7. **`src/core/audio.js` (`MusicSystem.changeMood`):** `stopMusic()`'s `2000ms` timeout wipes `this.layers` after `startAmbientMusic()` starts new music at `1000ms`.
