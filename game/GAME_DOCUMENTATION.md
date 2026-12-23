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
  - Fuel is currently overridden to `100` every frame (`ShipSystems.update` & `ShipController._processInput`).
  - Heat dissipates at `5/s` base plus `powerRouting.cooling * 2/s`; thrust adds `1.5/s` and boost adds `8/s`.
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
| **The Observatory** | Science Station | `(621, 30, -2318)` | `observatory.glb` | Mission `1.2`, deep-space telescope mode (`FOV 2.5–65°`) |
| **Ranger Outpost** | Abandoned Station | `(3810, 40, -2200)` | `i.s.f_space_station.glb` | Mission `1.3`, ship repair & power routing unlock |
| **Relay Satellite** | Comm Relay | `(1950, 110, 650)` | `satellite.glb` | Mission `1.4`, remote piloting into `22m` orbital slot |
| **Gate AX-7** | Jumpchain Gate | `(-4915, 20, -3442)` | Procedural Torus + Particles | Mission `1.5`, requires cockpit view + Shields ≥ 3 + Engine ≥ 3 |

---

### 3.4 Story & Mission Progression

1. **Chapter 0 — *The Wrong Jump* (`src/story/chapter0.js`)**
   - 3-shot cinematic intro with Commander Vance & Elyraan → Shot 4 flight handoff → Cockpit preflight (`[E]` ignite, `[Space]` arm) → `[Tab]` departure → `space_jump.mp4` + 3D slipstream canvas malfunction → arrival in damaged Aurelia system → Aurelia Control dialogue → transitions to Chapter 1.
2. **Chapter 1 — *First Light* (`src/main.js` & `src/story/narrative.js`)**
   - **Mission `1.1`:** Fly to **Aurelia Skyport**, dock (`[E]`), and transfer **FRIDAY AI** (`#ai-transfer-modal`), unlocking the Star Map (`[M]`) and minimap.
   - **Mission `1.2`:** Fly to **The Observatory**, dock (`[E]`), enter Telescope mode (`[U]`), scan target (`[F]`), inspect lore (`[I]`), and undock.
   - **Mission `1.3`:** Fly to **Abandoned Ranger Outpost**, dock (`[E]`), scavenge & install upgrades (`#ranger-repair-modal`) to restore ship to 100% and unlock Power Routing (`1–4`).
   - **Mission `1.4`:** Approach **Drifting Relay Satellite**, remote-pilot it into the green `22m` orbital bracket, and energize (`[Y]` / `[E]`) to power **Gate AX-7**.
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

## 5. Known Issues / Technical Debt (Not Yet Modified)

1. **`src/world/space.js` (`NavGlideRings.update`):** References undeclared `now` when `onRingBoost` callback is supplied (throws `ReferenceError`).
2. **`src/world/space.js` (`createMoon`):** Requests `assets/models/celestial/moon.glb`, which does not exist on disk.
3. **`src/story/narrative.js` (`getSkyportEncounter`):** `onEnd` is nested inside `nodes[7]` instead of the conversation root object, so `DialogueSystem.endConversation()` skips it.
4. **`src/main.js` (`CombatSystem` init):** `new CombatSystem(..., this.ship)` runs before `this.ship = new ShipController(...)`, passing `null`.
5. **`src/main.js` vs `src/gameplay/science.js` (Telescope):** Two separate telescope systems exist; `science.js`'s `TelescopeSystem` targets removed DOM IDs, and `main.js`'s `_undock()` does not clean up `enableTelescopeMode` window listeners.
6. **`src/main.js` (`_continueGame`):** Loading a save calls `_startChapter1()`, resetting chapter/mission progress to `1` / `'1.1'`.
7. **`src/main.js` & `src/story/narrative.js` (Ch. 2 / legacy refs):** `NavigationSystem` Chapter 2 targets `vesper`/`lyra`/`noctis` whereas `AureliaSystem` builds `Vesper`/`Moridia`/`Serendip`/`Tempest`/`Frost`; Missions `1.8`/`1.9` reference non-existent `Characters.lyra`/`rhea`/`claveri`.
8. **`src/core/audio.js` (`MusicSystem.changeMood`):** `stopMusic()`'s `2000ms` timeout wipes `this.layers` after `startAmbientMusic()` starts new music at `1000ms`.
9. **`src/story/chapter0.js` (`_triggerArrivalTransition`):** Resets `ship.mesh.position` to `(0,0,0)` without resetting `ship.position`.
