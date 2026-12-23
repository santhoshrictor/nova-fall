// ═══════════════════════════════════════════════════════════
// NOVA//FALL — THE JUMPCHAIN
// Main Entry Point — Game Bootstrap & Scene Orchestration
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { GameEngine, GameState, UI, MathUtils as MU } from './core/engine.js';
import { ShipController } from './gameplay/ship.js';
import { AureliaSystem, createOrbitLine, createWaypointMarker, NavGlideRings, createStarfield, createMoon, createStrangeSignal, createAbandonedRelay, createFirstAnomaly, createThreeSignalMarkers } from './world/space.js';
import { JumpchainGate, JumpSequence, GateActivation } from './gameplay/jumpchain.js';
import { AureliaSkyport, Observatory, InteractionSystem, StationInterior, RangerOutpostStation, CommunicationRelaySatellite } from './world/world.js';
import { ScanningSystem, CosmicAtlas, TelescopeSystem } from './gameplay/science.js';
import { DialogueSystem, StoryManager, Characters } from './story/narrative.js';
import { AudioManager, MusicSystem, FridayVoice } from './core/audio.js';
import { SaveSystem, ConsequenceTracker } from './core/systems.js';
import { Chapter0Scene } from './story/chapter0.js';
import { CombatSystem } from './gameplay/combat.js';

// ── NAVIGATION SYSTEM ───────────────────────────────────────

class NavigationSystem {
    constructor(engine, storyManager) {
        this.engine = engine;
        this.storyManager = storyManager;
        this.mode = 'auto'; // 'auto' | 'manual'
        this.manualTarget = null; // { name, pos, type }
        this.autoTarget = null;
        this.locations = [];
    }

    setLocations(locs) {
        this.locations = locs;
    }

    setMode(mode) {
        this.mode = mode;
        const btnAuto = document.getElementById('btn-starmap-auto');
        const badge = document.getElementById('starmap-mode-badge');
        if (btnAuto) {
            btnAuto.classList.toggle('active', mode === 'auto');
        }
        if (badge) {
            badge.textContent = mode === 'manual' ? 'MANUAL NAV TARGET' : 'MISSION NAV';
            badge.style.borderColor = mode === 'manual' ? '#ffd700' : 'rgba(0,212,255,0.4)';
            badge.style.color = mode === 'manual' ? '#ffd700' : '#00d4ff';
        }
    }

    setManualTarget(locationObj) {
        this.manualTarget = locationObj;
        this.setMode('manual');
        if (locationObj) {
            UI.notify('NAVIGATION', `Manual target set: ${locationObj.name}`, 'discovery', 3500);
        }
    }

    resetToMissionNav() {
        this.manualTarget = null;
        this.setMode('auto');
        UI.notify('NAVIGATION', 'Reverted to Mission Navigation', 'info', 3000);
    }

    clearManualTarget() {
        this.resetToMissionNav();
    }

    getNavigationType() {
        return (this.mode === 'manual' && this.manualTarget) ? 'MANUAL' : 'MISSION';
    }

    update(shipPos) {
        // Evaluate auto target based on story/mission state
        this._updateAutoTarget();
    }

    _updateAutoTarget() {
        const state = this.engine.state;
        const mission = state.mission;

        // Default targets based on story progression
        if (state.chapter === 0) {
            this.autoTarget = { name: 'JUMP CHAIN RING', pos: new THREE.Vector3(0, 0, -500), type: 'Waypoint' };
            return;
        }

        // Chapter 1 missions
        if (state.chapter === 1) {
            const skyportPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.skyport ? this.engine.gameInstance.skyport.getPosition() : new THREE.Vector3(200, 170, 1460);
            const relayPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.abandonedRelay ? this.engine.gameInstance.abandonedRelay.getPosition() : new THREE.Vector3(1200, -30, 900);
            const obsPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.observatory ? this.engine.gameInstance.observatory.getPosition() : new THREE.Vector3(500, 30, 2200);
            const gatePos = this.engine && this.engine.gameInstance && this.engine.gameInstance.disabledGate ? this.engine.gameInstance.disabledGate.getPosition() : new THREE.Vector3(-100, 20, 3800);
            const anomalyPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.firstAnomaly ? this.engine.gameInstance.firstAnomaly.getPosition() : new THREE.Vector3(-600, 60, 1800);

            if (mission === '1.1') {
                this.autoTarget = { name: 'AURELIA SKYPORT', pos: skyportPos, type: 'Structure' };
                return;
            }
            if (mission === '1.2') {
                this.autoTarget = { name: 'THE OBSERVATORY', pos: obsPos, type: 'Structure' };
                return;
            }
            if (mission === '1.3') {
                const outpostPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.rangerOutpostStation ? this.engine.gameInstance.rangerOutpostStation.getPosition() : (this.engine && this.engine.gameInstance && this.engine.gameInstance.rangerOutpost ? this.engine.gameInstance.rangerOutpost.position : new THREE.Vector3(1600, 40, -1100));
                this.autoTarget = { name: 'ABANDONED RANGER OUTPOST', pos: outpostPos, type: 'Structure' };
                return;
            }
            if (mission === '1.4') {
                const satPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.relaySatellite ? this.engine.gameInstance.relaySatellite.getPosition() : new THREE.Vector3(2400, 180, 800);
                this.autoTarget = { name: 'DRIFTING RELAY SATELLITE', pos: satPos, type: 'Satellite' };
                return;
            }
            if (mission === '1.5' || mission === '1.8' || mission === '1.9') {
                this.autoTarget = { name: 'GATE AX-7', pos: gatePos, type: 'Jump Chain' };
                return;
            }

            // Fallback for Chapter 1
            this.autoTarget = { name: 'AURELIA SKYPORT', pos: skyportPos, type: 'Structure' };
            return;
        }

        // Chapter 2 missions
        if (state.chapter === 2) {
            const vesperPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.aureliaSystem && this.engine.gameInstance.aureliaSystem.vesper ? this.engine.gameInstance.aureliaSystem.vesper.getPosition() : new THREE.Vector3(1600, 0, -1200);
            const lyraPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.aureliaSystem && this.engine.gameInstance.aureliaSystem.lyra ? this.engine.gameInstance.aureliaSystem.lyra.getPosition() : new THREE.Vector3(-1400, 0, -1800);
            const noctisPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.aureliaSystem && this.engine.gameInstance.aureliaSystem.noctis ? this.engine.gameInstance.aureliaSystem.noctis.getPosition() : new THREE.Vector3(2200, 0, 2600);

            if (mission === '2.1' || mission === '2.2') {
                this.autoTarget = { name: 'VESPER', pos: vesperPos, type: 'Planet' };
                return;
            }
            if (mission === '2.3' || mission === '2.4') {
                this.autoTarget = { name: 'LYRA', pos: lyraPos, type: 'Planet' };
                return;
            }
            if (mission === '2.5' || mission === '2.6' || mission === '2.7' || mission === '2.8') {
                this.autoTarget = { name: 'NOCTIS', pos: noctisPos, type: 'Planet' };
                return;
            }
            // Fallback for Chapter 2
            this.autoTarget = { name: 'VESPER', pos: vesperPos, type: 'Planet' };
            return;
        }

        // Chapter 3 missions
        if (state.chapter === 3) {
            const vesperPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.aureliaSystem && this.engine.gameInstance.aureliaSystem.vesper ? this.engine.gameInstance.aureliaSystem.vesper.getPosition() : new THREE.Vector3(1600, 0, -1200);
            this.autoTarget = { name: 'PLANETARY NODE (VESPER)', pos: vesperPos, type: 'Planet' };
            return;
        }

        // Fallback for general navigation
        const defaultGatePos = this.engine && this.engine.gameInstance && this.engine.gameInstance.disabledGate ? this.engine.gameInstance.disabledGate.getPosition() : new THREE.Vector3(-100, 20, 3800);
        this.autoTarget = { name: 'GATE AX-7', pos: defaultGatePos, type: 'Jump Chain' };
    }

    getActiveTarget() {
        if (this.mode === 'manual' && this.manualTarget) {
            return this.manualTarget;
        }
        return this.autoTarget;
    }

    getDistanceKm(shipPos) {
        const target = this.getActiveTarget();
        if (!target || !target.pos || !shipPos) return null;
        const distUnits = shipPos.distanceTo(target.pos);
        return distUnits / 1000; // 1 unit = 1 meter, 1000m = 1 km
    }
}

// ── GAME APPLICATION ───────────────────────────────────────


class NovaFallGame {
    constructor() {
        this.engine = new GameEngine();
        this.audioManager = new AudioManager();
        this.musicSystem = new MusicSystem(this.audioManager);
        this.saveSystem = new SaveSystem(this.engine);
        this.consequenceTracker = new ConsequenceTracker(this.engine);
        this.dialogueSystem = new DialogueSystem(this.engine);
        this.storyManager = new StoryManager(this.engine, this.dialogueSystem);
        this.cosmicAtlas = new CosmicAtlas(this.engine);
        this.scanningSystem = new ScanningSystem(this.engine);
        this.navSystem = new NavigationSystem(this.engine, this.storyManager);

        // Attach to engine for cross-module access
        this.engine.game = this;
        this.engine.audioManager = this.audioManager;
        this.engine.musicSystem = this.musicSystem;
        this.engine.storyManager = this.storyManager;
        this.engine.navSystem = this.navSystem;

        // Scanned planetary target cache for flight inspection
        this.lastScannedTarget = null;

        // Game scenes
        this.chapter0 = null;
        this.spaceFlightScene = null;
        this.spaceScene = null;

        // Space flight state
        this.ship = null;
        this.aureliaSystem = null;
        this.skyport = null;
        this.observatory = null;
        this.rangerOutpostStation = null;
        this.relaySatellite = null;
        this.satellitePilotingActive = false;
        this.interactionSystem = null;
        this.disabledGate = null;
        this.stationInterior = null;
        this.combatSystem = null;
        this.telescopeSystem = null;
        this.atObservatory = false;

        // Telescope State
        this.telescopeActive = false;
        this.telescopeYaw = 0;
        this.telescopePitch = 0;
        this.telescopeFov = 60.0;
        this.telescopeTargetFov = 60.0;
        this.activeTelescopeTarget = null;

        // Chapter 1 POIs
        this.strangeSignal = null;
        this.abandonedRelay = null;
        this.firstAnomaly = null;
        this.threeSignalMarkers = [];
        this.ch1FlightTime = 0;         // time since chapter 1 started
        this.ch1Triggered = {};          // flags to prevent double-triggers
        this.ch1NavWaypoints = [];       // calibration waypoints
        this.ch1NavVisited = 0;          // how many calibration waypoints visited

        this._init();
    }

    get camera() {
        return this.engine ? this.engine.camera : null;
    }

    async _init() {
        try {
            // Show loading screen
            this._updateLoading(10, 'Loading core systems...');
            await this._sleep(150);

            this._updateLoading(30, 'Initializing renderer...');
            await this._sleep(150);

            // Setup event listeners
            this._setupEventListeners();

            this._updateLoading(50, 'Building star systems...');
            await this._sleep(150);

            // Check for saved game
            if (this.saveSystem.hasSave(0)) {
                const btnCont = document.getElementById('btn-continue');
                if (btnCont) btnCont.style.display = '';
            }

            this._updateLoading(80, 'Calibrating instruments...');
            await this._sleep(150);

            // Initialize consequences
            this.consequenceTracker.initializeGameConsequences();

            this._updateLoading(100, 'Systems online');
            await this._sleep(250);

            // Hide loading, show title
            const loadingEl = document.getElementById('loading-screen');
            if (loadingEl) loadingEl.classList.add('hidden');
            const titleEl = document.getElementById('title-screen');
            if (titleEl) titleEl.classList.remove('hidden');

            // Start engine (renders title background)
            this._setupTitleScene();
            this.engine.start();
        } catch (err) {
            console.error('Initialization error:', err);
            const errDiv = document.createElement('div');
            errDiv.style.cssText = 'position:fixed;top:20px;left:20px;right:20px;padding:20px;background:rgba(200,20,20,0.9);color:#fff;font-family:monospace;z-index:99999;border-radius:4px;border:1px solid #ff4444;white-space:pre-wrap;';
            errDiv.textContent = 'NOVA//FALL Init Error:\n' + err.message + '\n' + err.stack;
            document.body.appendChild(errDiv);
            const loadingEl = document.getElementById('loading-screen');
            if (loadingEl) loadingEl.classList.add('hidden');
        }
    }

    _updateLoading(percent, text) {
        const bar = document.getElementById('loading-bar');
        const label = document.querySelector('.loading-text');
        if (bar) bar.style.width = percent + '%';
        if (label) label.textContent = text;
    }

    _setupEventListeners() {
        // Title screen buttons
        document.getElementById('btn-new-game').addEventListener('click', () => {
            this.audioManager.init();
            this.audioManager.resume();
            this.audioManager.playUIClick();
            this._startNewGame();
        });

        document.getElementById('btn-continue').addEventListener('click', () => {
            this.audioManager.init();
            this.audioManager.resume();
            this.audioManager.playUIClick();
            this._continueGame();
        });

        document.getElementById('btn-settings').addEventListener('click', () => {
            if (this.audioManager.initialized) this.audioManager.playUIClick();
            UI.notify('SYSTEM', 'Settings panel coming soon', 'info', 2000);
        });

        // Pause menu
        document.getElementById('btn-resume').addEventListener('click', () => {
            this.engine.resume();
            this.engine.input.setMode('flight');
        });

        document.getElementById('btn-save').addEventListener('click', () => {
            this.saveSystem.save(0);
        });

        document.getElementById('btn-load').addEventListener('click', () => {
            this._continueGame();
            this.engine.resume();
        });

        document.getElementById('btn-main-menu').addEventListener('click', () => {
            this.engine.resume();
            // Could implement full return to menu — for now just resume
            UI.notify('SYSTEM', 'Menu return not yet implemented', 'info', 2000);
        });

        // Star map buttons
        const btnAuto = document.getElementById('btn-starmap-auto');
        const btnReset = document.getElementById('btn-starmap-reset');
        const btnClose = document.getElementById('btn-close-starmap');
        const btnReturnFlight = document.getElementById('btn-return-flight');

        if (btnAuto) {
            btnAuto.addEventListener('click', () => {
                this.navSystem.setMode('auto');
                this._renderStarMapInfo();
            });
        }
        if (btnReset) {
            btnReset.addEventListener('click', () => {
                this.navSystem.resetToMissionNav();
                this._renderStarMapInfo();
            });
        }

        const closeMapFunc = () => {
            const overlay = document.getElementById('star-map-overlay');
            if (overlay) {
                overlay.style.display = 'none';
                overlay.classList.remove('visible');
            }
            this.engine.input.setMode('flight');
        };

        if (btnClose) btnClose.addEventListener('click', closeMapFunc);
        if (btnReturnFlight) btnReturnFlight.addEventListener('click', closeMapFunc);

        // Telemetry Dossier Close button & Key [X] listener
        const closeDossierBtn = document.getElementById('close-dossier-btn');
        if (closeDossierBtn) {
            closeDossierBtn.addEventListener('click', () => {
                const dossierPanel = document.getElementById('scanner-dossier-panel');
                if (dossierPanel) dossierPanel.style.display = 'none';
            });
        }

        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyX' || e.key === 'x' || e.key === 'X') {
                const dossierPanel = document.getElementById('scanner-dossier-panel');
                if (dossierPanel && dossierPanel.style.display !== 'none') {
                    dossierPanel.style.display = 'none';
                }
            }
            if (e.code === 'KeyY' || e.key === 'y' || e.key === 'Y') {
                if (this.satellitePilotingActive && this.relaySatellite) {
                    const dist = this.relaySatellite.group.position.distanceTo(this.relaySatellite.targetSlot);
                    if (dist < 22.0) {
                        this._energizeSatellite();
                    }
                }
            }
        });

        // Game events
        this.engine.on('chapter0-complete', () => this._onChapter0Complete());
        this.engine.on('undock', () => this._undock());
        this.engine.on('friday-integrated', () => this.completeSkyportEncounter());
        this.engine.on('elara-intro-complete', () => {
            this.storyManager.completeObjective('meet_elara');
        });
        this.engine.on('chapter1-complete', () => {
            this.engine.state.chapter1Complete = true;
            // Show chapter 1 end cards then start chapter 2
            UI.showChapterTitle('CHAPTER 1 COMPLETE', 'FIRST LIGHT');
            setTimeout(() => {
                UI.notify('NEW CHAPTER', 'CHAPTER 2: THE SILENT ORBITS', 'discovery', 5000);
            }, 3000);
            setTimeout(() => {
                this._startChapter2();
            }, 6000);
        });
        this.engine.on('scan-complete', (data) => {
            this.storyManager.completeObjective('scan_planet');
        });

        // Chapter 1 scan progression
        this.engine.on('ch1-scan', (data) => {
            const delay = 2000;
            if (data.name === 'strange_signal') {
                setTimeout(() => {
                    if (!this.dialogueSystem.isActive()) {
                        this.dialogueSystem.startConversation(Characters.claveri.getChapter1StrangeSignal(this.engine));
                    }
                }, delay);
            } else if (data.name === 'abandoned_relay') {
                setTimeout(() => {
                    if (!this.dialogueSystem.isActive()) {
                        this.dialogueSystem.startConversation(Characters.claveri.getChapter1AbandonedRelay(this.engine));
                    }
                }, delay);
            } else if (data.name === 'first_anomaly') {
                setTimeout(() => {
                    if (!this.dialogueSystem.isActive()) {
                        this.dialogueSystem.startConversation(Characters.claveri.getChapter1FirstAnomaly(this.engine));
                    }
                }, delay);
            }
        });
    }

    _setupTitleScene() {
        // Simple starfield for title screen
        const titleScene = new THREE.Scene();
        const titleCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100000);
        titleCamera.position.set(0, 0, 0);

        // Stars
        const starCount = 3000;
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const r = 5000;
            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i * 3 + 2] = r * Math.cos(phi);
        }
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 1.5,
            sizeAttenuation: false,
            transparent: true,
            opacity: 0.7
        });
        const stars = new THREE.Points(geo, mat);
        titleScene.add(stars);

        this.engine.setScene(titleScene, titleCamera);
        this.engine.setBloom(0.5, 0.3, 0.9);

        // Slow rotation
        this.engine.registerScene('title', {
            update(dt, engine) {
                titleCamera.rotation.y += dt * 0.02;
                stars.rotation.y -= dt * 0.005;
            }
        });
        this.engine.currentScene = this.engine.scenes.title;
    }

    async _startNewGame() {
        // Reset state
        this.engine.state = new GameState();

        // Hide title
        document.getElementById('title-screen').classList.add('hidden');

        // Start Chapter 0
        this.chapter0 = new Chapter0Scene();
        this.engine.registerScene('chapter0', this.chapter0);
        await this.engine.switchScene('chapter0');
    }

    async _continueGame() {
        const saveData = this.saveSystem.load(0);
        if (!saveData) {
            UI.notify('SYSTEM', 'No save data found', 'warning', 2000);
            return;
        }

        this.engine.state = GameState.deserialize(saveData.state);

        document.getElementById('title-screen').classList.add('hidden');

        // Resume at appropriate chapter
        if (this.engine.state.chapter >= 1) {
            await this._startChapter1();
        } else {
            await this._startNewGame();
        }
    }

    async _onChapter0Complete() {
        // Transition to Chapter 1
        await this._sleep(1000);
        await UI.showChapterTitle('CHAPTER 1', 'FIRST LIGHT');
        await this._startChapter1();
    }

    async _startChapter1() {
        this.engine.gameInstance = this;
        this.engine.state.chapter = 1;
        this.engine.state.mission = '1.1';
        this.engine.gameInstance = this;

        // Ensure Minimap Radar stays permanently visible on screen
        const minimap = document.getElementById('hud-minimap');
        if (minimap) minimap.style.display = 'flex';

        // Initialize Deep-Space Telescope System
        this.telescopeSystem = new TelescopeSystem(this.engine);
        this.engine.telescopeSystem = this.telescopeSystem;

        // Create fresh Three.js scene
        const scene = new THREE.Scene();
        this.spaceScene = scene;
        scene.background = new THREE.Color(0x040814);
        scene.fog = null;
        const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 100000);

        // Setup Space Flight mode systems
        this.engine.input.setMode('flight');
        this.engine.state.ship.hasSpectralScanner = false;
        
        // Build Aurelia System
        this.aureliaSystem = new AureliaSystem(scene);
        this.engine.aureliaSystem = this.aureliaSystem;

        // Calibrated global lighting for balanced exposure without white glare blowout
        const ambient = new THREE.AmbientLight(0x30486e, 1.8);
        scene.add(ambient);

        const sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
        sunLight.position.set(2500, 1500, 1000);
        scene.add(sunLight);

        // Initialize Combat System
        this.combatSystem = new CombatSystem(this.engine, scene, this.ship);
        this.engine.combatSystem = this.combatSystem;
        this.engine.on('combat-victory', () => {
            this.engine.storyManager.completeObjective('survive_combat');
            this.engine.state.chapter = 4;
            setTimeout(() => this._startChapter4(), 3000);
        });
        this.engine.on('combat-defeat', () => {
            UI.showConsequence('HULL INTEGRITY FAILED. SHIP DESTROYED.');
            setTimeout(() => location.reload(), 4000);
        });

        const moon = createMoon(3500);
        moon.position.set(-15000, 5000, -25000);
        scene.add(moon);

        // Add orbit lines
        const orbitRadii = [1500, 2800, 4500];
        orbitRadii.forEach(r => {
            scene.add(createOrbitLine(r));
        });

        // Create ship
        this.ship = new ShipController(scene, this.engine.state, this.engine);
        this.ship.engine = this.engine;
        this.ship.systems.repairAll(20); // Slightly better after jump

        const fillLight = new THREE.PointLight(0xcce6ff, 0.8, 25);
        this.ship.mesh.add(fillLight);

        // Update ship state
        this.engine.state.ship.hull = 55;
        this.engine.state.ship.fuel = 45;
        this.engine.state.ship.heat = 20;
        this.engine.state.ship.power = 70;
        this.engine.state.ship.modules.engines.health = 65;
        this.engine.state.ship.modules.engines.online = true;
        this.engine.state.ship.modules.reactor.health = 60;
        this.engine.state.ship.modules.reactor.online = true;
        this.engine.state.ship.modules.scanner.health = 70;
        this.engine.state.ship.modules.scanner.online = true;
        this.engine.state.ship.modules.navigation.health = 50;
        this.engine.state.ship.modules.navigation.online = true;
        this.engine.state.ship.modules.jumpCore.health = 30;
        this.engine.state.ship.modules.jumpCore.online = true;
        this.engine.state.ship.modules.communications.health = 55;
        this.engine.state.ship.modules.communications.online = true;

        // Position Skyport in front and slightly above Tempest, clear of its rings
        const tempest = this.aureliaSystem.getBodyByName('Tempest');
        const tempestPos = tempest.getPosition();
        const skyportPos = tempestPos.clone().add(new THREE.Vector3(120, 80, 260));
        this.skyport = new AureliaSkyport(scene, skyportPos);
        this.skyport.interactable = true;

        // Spawn Milano ship facing Skyport with Tempest framing the background
        this.ship.position.copy(skyportPos).add(new THREE.Vector3(0, 15, 85));

        // Orbit 3: Create Observatory (damaged base) at radius 2,400, angle 285°
        const obsPos = new THREE.Vector3(621, 30, -2318);
        this.observatory = new Observatory(scene, obsPos);

        // Orbit 5: Create Abandoned Ranger Outpost in Asteroid Belt at radius 4,400, angle 330°
        const outpostPos = new THREE.Vector3(3810, 40, -2200);
        this.rangerOutpostStation = new RangerOutpostStation(scene, outpostPos);
        this.rangerOutpost = this.rangerOutpostStation.group;
        
        const outpostMarker = createWaypointMarker(0xffaa00);
        outpostMarker.position.copy(outpostPos);
        scene.add(outpostMarker);

        // Orbit 6: Create Communication Relay Satellite at coordinates (1950, 110, 650) (Mission 1.4)
        const satPos = new THREE.Vector3(1950, 110, 650);
        this.relaySatellite = new CommunicationRelaySatellite(scene, satPos);
        const satMarker = createWaypointMarker(0x00e5ff);
        satMarker.position.copy(satPos);
        scene.add(satMarker);

        // Orbit 7: Create disabled Jumpchain gate at radius 6,000, angle 215°
        const gatePos = new THREE.Vector3(-4915, 20, -3442);
        this.disabledGate = new JumpchainGate(scene, gatePos, {
            name: 'Disabled Gate AX-7',
            radius: 28,
            state: 'dormant'
        });

        // Waypoint markers
        const skyportMarker = createWaypointMarker(0x00d4ff);
        skyportMarker.position.copy(skyportPos);
        scene.add(skyportMarker);

        const obsMarker = createWaypointMarker(0x00ff88);
        obsMarker.position.copy(obsPos);
        scene.add(obsMarker);

        // Setup interaction system
        this.interactionSystem = new InteractionSystem(this.engine);

        // Register skyport docking
        this.interactionSystem.register(this.skyport, {
            name: 'Aurelia Skyport',
            action: 'Dock',
            key: 'E',
            range: 250,
            callback: () => this._dockAtSkyport()
        });

        // Register observatory docking
        this.interactionSystem.register(this.observatory, {
            name: 'The Observatory',
            action: 'Dock',
            key: 'E',
            range: this.observatory.dockingRange || 160,
            callback: () => this._dockAtObservatory()
        });

        // Register Ranger Outpost docking & scavenge (Mission 1.3)
        this.interactionSystem.register(this.rangerOutpostStation, {
            name: 'Abandoned Ranger Outpost',
            action: 'Dock & Scavenge',
            key: 'E',
            range: this.rangerOutpostStation.dockingRange || 140,
            condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.3',
            callback: () => this._dockAtRangerOutpost()
        });

        // Register gate interaction (one-shot for Gate investigation)
        this.interactionSystem.register(this.disabledGate, {
            name: 'Disabled Gate AX-7',
            action: 'Investigate',
            key: 'E',
            range: 60,
            oneShot: true,
            condition: () => this.engine.state.chapter === 1 && (this.engine.state.mission === '1.9' || this.engine.state.mission === '1.8' || this.engine.state.choices.accepted_gate_mission),
            callback: () => this._investigateGate()
        });

        // Register satellite [E] ENGAGE REMOTE PILOT LINK (Mission 1.4)
        this.interactionSystem.register(this.relaySatellite, {
            name: 'Drifting Relay Satellite',
            action: 'Engage Remote Pilot Link',
            key: 'E',
            range: 180,
            oneShot: true,
            condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.4' && !this.satellitePilotingActive && !(this.relaySatellite && this.relaySatellite.energized),
            callback: () => this._startSatelliteRemotePiloting()
        });

        // Register scannable objects
        this.aureliaSystem.getAllBodies().forEach(body => {
            this.scanningSystem.registerScannable(body.getMesh(), {
                name: body.getName(),
                type: body.config.type,
                scanData: body.config.scanData,
                atlasEntry: body.getName() === 'Tempest' ? 'stellarEvolution' : 'orbitalMechanics',
                getPosition: () => body.getPosition()
            });
        });

        // Register gate as scannable
        this.scanningSystem.registerScannable(this.disabledGate.group, {
            name: 'Disabled Gate AX-7',
            scanData: {
                type: 'Jumpchain Gate [DISABLED]',
                note: 'Shutdown initiated from within the Jumpchain network. Energy signature suggests deliberate lockout.',
                scienceType: 'fictional'
            },
            atlasEntry: 'jumpchainTechnology',
            getPosition: () => this.disabledGate.getPosition()
        });

        // Register Aurelia Primary Star as scannable
        if (this.aureliaSystem && this.aureliaSystem.star) {
            this.scanningSystem.registerScannable(this.aureliaSystem.star, {
                name: 'Aurelia Primary Star',
                type: 'G2V Yellow Dwarf',
                scanData: {
                    type: 'G2V Yellow Dwarf',
                    mass: '1.04 Solar Masses (333,000 Earth Masses)',
                    surfaceGravity: '274.0 m/s² (28.0 g)',
                    temperature: '5,780 K',
                    atmosphere: 'Extreme Solar Radiation / Corona',
                    note: 'Primary star of the Aurelia system. Emits stable G-type spectral energy.'
                },
                atlasEntry: 'stellarEvolution',
                getPosition: () => this.aureliaSystem.star.position.clone()
            });
        }

        // Register Orion's Belt constellation as scannable deep space target
        if (this.aureliaSystem && this.aureliaSystem.constellations) {
            this.scanningSystem.registerScannable(this.aureliaSystem.constellations, {
                name: "Orion's Belt",
                type: 'Deep-Space Constellation',
                scanData: {
                    type: 'Trinary Supergiant Alignment',
                    mass: 'Deep Stellar Alignment',
                    surfaceGravity: 'Multiple Stellar Wells',
                    temperature: '29,000 K - 35,000 K',
                    atmosphere: 'Ionized Stellar Wind Stream',
                    note: 'Alnitak, Alnilam, and Mintaka deep-space navigational reference alignment.'
                },
                atlasEntry: 'stellarEvolution',
                getPosition: () => new THREE.Vector3(-6100, 8350, -28500)
            });
        }

        // Register Asteroid Belt mineral rocks as scannable bodies
        if (this.aureliaSystem && this.aureliaSystem.asteroidBelt) {
            const belt = this.aureliaSystem.asteroidBelt;
            const regAsteroids = () => {
                if (belt.scannableAsteroids && belt.scannableAsteroids.length > 0) {
                    belt.scannableAsteroids.forEach(ast => {
                        if (ast.userData && ast.userData.scanData) {
                            this.scanningSystem.registerScannable(ast, {
                                name: ast.userData.name,
                                type: ast.userData.type || 'Mineral Asteroid',
                                scanData: ast.userData.scanData,
                                atlasEntry: 'orbitalMechanics',
                                getPosition: () => {
                                    const wp = new THREE.Vector3();
                                    ast.getWorldPosition(wp);
                                    return wp;
                                }
                            });
                        }
                    });
                } else {
                    setTimeout(regAsteroids, 500);
                }
            };
            regAsteroids();
        }

        // Set engine scene
        this.engine.setScene(scene, camera);
        this.engine.setBloom(0.55, 0.35, 0.85);
        this.engine.setDamageEffect(0.03);

        // Setup station interior for Skyport
        this.stationInterior = new StationInterior(this.engine, 'AURELIA SKYPORT');
        
        // Listen for Friday AI integration (Now handled via completeSkyportEncounter)

        // Show HUD
        UI.show('hud');
        UI.show('controls-hint');

        // Start story
        this.storyManager.startChapter1();

        // ── Chapter 1 POIs ──────────────────────────────────
        const signalPos = new THREE.Vector3(800, 20, 1200);
        this.strangeSignal = createStrangeSignal(signalPos);
        scene.add(this.strangeSignal);

        const relayPos = new THREE.Vector3(1200, -30, 900);
        this.abandonedRelay = createAbandonedRelay(relayPos);
        scene.add(this.abandonedRelay);

        const anomalyPos = new THREE.Vector3(-600, 60, 1800);
        this.firstAnomaly = createFirstAnomaly(anomalyPos);
        scene.add(this.firstAnomaly);

        // Navigation calibration waypoints (two simple markers)
        const calA = createWaypointMarker(0xffaa00);
        calA.position.set(400, 0, 2500);
        scene.add(calA);
        const calB = createWaypointMarker(0xffaa00);
        calB.position.set(-500, 0, 2200);
        scene.add(calB);
        this.ch1NavWaypoints = [
            { mesh: calA, pos: calA.position.clone(), visited: false },
            { mesh: calB, pos: calB.position.clone(), visited: false }
        ];

        // Three signal markers near Vesper/Lyra/Noctis positions (far, faint hints)
        const threeSignalPositions = [
            new THREE.Vector3(1600, 0, -1200),
            new THREE.Vector3(-1400, 0, -1800),
            new THREE.Vector3(2200, 0, 2600)
        ];
        this.threeSignalMarkers = createThreeSignalMarkers(threeSignalPositions);
        // Don't add to scene yet — they appear in Mission 1.6

        // Register Chapter 1 scannables
        this.scanningSystem.registerScannable(this.strangeSignal, {
            name: 'Unknown Signal Source',
            type: 'Anomaly',
            scanData: {
                type: 'Artificial EM Emission',
                note: 'Not a natural signal. Origin unknown.'
            },
            getPosition: () => this.strangeSignal.getPosition()
        });
        this.scanningSystem.registerScannable(this.abandonedRelay, {
            name: 'Abandoned Relay',
            type: 'Structure',
            scanData: {
                type: 'Old Communication Relay',
                note: 'Status: OFFLINE. Age: UNKNOWN.'
            },
            getPosition: () => this.abandonedRelay.getPosition()
        });
        this.scanningSystem.registerScannable(this.firstAnomaly, {
            name: 'Aurellia Anomaly',
            type: 'Energy Phenomenon',
            scanData: {
                type: 'Unknown Energy Pattern',
                note: 'Reference match: NONE. Signature correlation: 0.7%'
            },
            getPosition: () => this.firstAnomaly.getPosition()
        });

        // Audio
        this.audioManager.init();
        this.audioManager.resume();
        this.audioManager.startEngineHum();
        this.audioManager.startCockpitAmbience();
        this.musicSystem.startAmbientMusic('exploration');

        // Request pointer lock for flight
        this.engine.input.setMode('flight');
        this.engine.canvas.addEventListener('click', () => {
            if (this.engine.input.mode === 'flight' && !this.dialogueSystem.isActive() && !this.cosmicAtlas.isVisible()) {
                this.engine.input.requestPointerLock(this.engine.canvas);
            }
        }, { once: false });

        // Discover initial atlas entries
        this.cosmicAtlas.discover('orbitalMechanics');
        this.cosmicAtlas.discover('jumpchainTechnology');

        // Setup 3D Navigation Guidance Line
        this._initNavigationPath(scene);

        // Register the space flight scene
        const self = this;
        this.engine.registerScene('spaceFlight', {
            update(dt, engine) {
                self._updateSpaceFlight(dt, engine);
            },
            onExit() {}
        });

        await this.engine.switchScene('spaceFlight');

        // Set navigation autoTarget to Aurelia Skyport for Mission 1.1
        if (this.navSystem) {
            this.navSystem.mode = 'auto';
            this.navSystem.autoTarget = { name: 'AURELIA SKYPORT', pos: skyportPos, type: 'Structure' };
            this.navSystem.manualTarget = null;
        }

        const distKm = skyportPos.distanceTo(this.ship.getPosition()) / 1000;
        UI.updateMissionTracker(
            'MISSION 1.1',
            'Dock at Aurelia Skyport to investigate the station core',
            'AURELIA SKYPORT',
            distKm,
            'MISSION'
        );

        // Initial notifications
        setTimeout(() => {
            UI.notify('MISSION 1.1', 'Dock at Aurelia Skyport to investigate the station core', 'info', 5000);
        }, 1500);
        setTimeout(() => {
            UI.notify('NAVIGATION', 'Target locked: AURELIA SKYPORT (Approaching Tempest)', 'info', 4000);
        }, 3500);
        setTimeout(() => {
            UI.showConsequence('Click to capture mouse. WASD to fly. Approach Skyport docking port [E].');
        }, 5500);
    }

    _updateSpaceFlight(dt, engine) {
        if (this.telescopeActive) {
            this._updateTelescope(dt);
        }
        if (this.observatory && !this.ship.docked) {
            const obsPos = this.observatory.getPosition();
            const dist = this.ship.getPosition().distanceTo(obsPos);
            if (dist < 16.0) {
                this.ship.checkCollision(obsPos, 12.0, 10);
            }
        }

        // Update star system
        this.aureliaSystem.update(dt, engine.camera.position);

        // Update ship
        if (this.ship && !this.ship.docked) {
            this.ship.update(dt, engine.input, engine.camera);

            // Engine audio with dynamic normal flight and high boost modulation
            if (this.audioManager.initialized) {
                const speed = this.ship.velocity.length();
                const isThrusting = this.ship.thrusting || engine.input.isDown('KeyW') || engine.input.isDown('ArrowUp');
                const thrustIntensity = isThrusting ? (this.ship.boosting ? 1.0 : 0.65) : (speed > 5 ? 0.25 : 0.05);
                this.audioManager.setEngineThrust(thrustIntensity, !!this.ship.boosting);
            }
            
            // Update combat system
            if (this.combatSystem) {
                this.combatSystem.update(dt);
            }

            // --- Collisions ---
            this.ship.checkCollision(new THREE.Vector3(0, 0, 0), 450); // Aurelia Star
            if (this.aureliaSystem) {
                const bodies = this.aureliaSystem.getAllBodies();
                bodies.forEach(body => {
                    this.ship.checkCollision(body.getPosition(), body.getRadius());
                });
            }
            // Check collision against Aurelia Skyport core only when very close
            if (this.skyport) {
                // Radius reduced from 110 to 28 so player can fly close to docking rings
                this.ship.checkCollision(this.skyport.getPosition(), 28, 10, true);
            }

            // --- Space Environment Hazards ---
            const shipPos = this.ship.getPosition();

            // 1. Solar Proximity Hazard (Aurelia Sun at barycenter 0, 0, 0)
            const distToSun = shipPos.length();
            if (distToSun < 2400) {
                // Warning Zone (< 2,400m)
                const sunHazardIntensity = THREE.MathUtils.clamp((2400 - distToSun) / (2400 - 950), 0, 1);
                const coolingFactor = (this.engine.state.ship.powerRouting && this.engine.state.ship.powerRouting.cooling) || 1.0;
                const solarHeatRate = (18.0 + sunHazardIntensity * 40.0) / coolingFactor;
                this.engine.state.ship.heat = MU.clamp(this.engine.state.ship.heat + solarHeatRate * dt, 0, 100);

                const now = performance.now();
                if (!this._lastSunWarningTime || now - this._lastSunWarningTime > 7000) {
                    this._lastSunWarningTime = now;
                    UI.notify('SOLAR HAZARD', 'CRITICAL: Approaching solar corona. Extreme thermal radiation detected. Turn back!', 'danger', 4500);
                    if (this.audioManager && this.audioManager.initialized) {
                        if (typeof this.audioManager.playDamageAlarm === 'function') {
                            this.audioManager.playDamageAlarm();
                        } else if (typeof this.audioManager.playAlarm === 'function') {
                            this.audioManager.playAlarm(2.5);
                        }
                    }
                    if ('speechSynthesis' in window) {
                        try {
                            window.speechSynthesis.cancel();
                            const utter = new SpeechSynthesisUtterance("CRITICAL: Approaching solar corona. Extreme thermal radiation detected. Turn back!");
                            utter.rate = 1.1;
                            utter.pitch = 1.0;
                            window.speechSynthesis.speak(utter);
                        } catch (e) {}
                    }
                }

                // Severe Hull Melting & Catastrophic Incineration (< 950m)
                if (distToSun < 950 && !this._shipExploded) {
                    this.engine.state.ship.heat = 100;
                    this.engine.state.ship.hull = Math.max(0, this.engine.state.ship.hull - dt * 80.0);
                    if (this.engine.state.ship.hull <= 0) {
                        this._triggerSolarDeath();
                    }
                }
            }

            // 2. Molten Lava Planet (Vesper) Hazard (< 180m)
            if (this.aureliaSystem && this.aureliaSystem.vesper) {
                const distToVesper = shipPos.distanceTo(this.aureliaSystem.vesper.getPosition());
                if (distToVesper < 180) {
                    // Severe heat build-up and shield depletion
                    const coolingFactor = (this.engine.state.ship.powerRouting && this.engine.state.ship.powerRouting.cooling) || 1.0;
                    this.engine.state.ship.heat = MU.clamp(this.engine.state.ship.heat + (25.0 / coolingFactor) * dt, 0, 100);
                    this.engine.state.ship.shields = Math.max(0, this.engine.state.ship.shields - 20.0 * dt);
                    if (this.engine.state.ship.shields <= 0) {
                        this.engine.state.ship.hull = Math.max(0, this.engine.state.ship.hull - 8.0 * dt);
                    }

                    const now = performance.now();
                    if (!this._lastVesperWarn || now - this._lastVesperWarn > 5000) {
                        this._lastVesperWarn = now;
                        UI.notify('PROXIMITY WARNING', 'VESPER MOLTEN ZONE: Thermal radiation extreme! Shields collapsing!', 'danger', 3500);
                        if (this.audioManager && this.audioManager.initialized) {
                            if (typeof this.audioManager.playDamageAlarm === 'function') {
                                this.audioManager.playDamageAlarm();
                            } else if (typeof this.audioManager.playAlarm === 'function') {
                                this.audioManager.playAlarm(2.5);
                            }
                        }
                    }
                }
            }

            // 3. Deep Cold Ice Giant (Frost) Hazard (< 280m)
            if (this.aureliaSystem && this.aureliaSystem.frost) {
                const distToFrost = shipPos.distanceTo(this.aureliaSystem.frost.getPosition());
                const frostVignette = this._getOrCreateFrostVignette();
                if (distToFrost < 280) {
                    // Freezes engine thrusters, reducing maximum speed by 60%
                    this.ship.frostSlowdown = true;
                    const frostRatio = THREE.MathUtils.clamp((280 - distToFrost) / 200, 0.2, 1.0);
                    if (frostVignette) {
                        frostVignette.style.opacity = (0.35 + frostRatio * 0.55).toFixed(2);
                    }

                    const now = performance.now();
                    if (!this._lastFrostWarn || now - this._lastFrostWarn > 6000) {
                        this._lastFrostWarn = now;
                        UI.notify('CRYOGENIC HAZARD', 'FROST ATMOSPHERE DETECTED: Thrusters glaciated (-60% Max Speed)', 'warning', 4000);
                    }
                } else {
                    this.ship.frostSlowdown = false;
                    if (frostVignette && parseFloat(frostVignette.style.opacity) > 0) {
                        const curOp = parseFloat(frostVignette.style.opacity);
                        frostVignette.style.opacity = Math.max(0, curOp - dt * 1.5).toFixed(2);
                    }
                }
            }

            // Update explosion debris physics if active
            if (this._explosionGroup && this._debrisList) {
                this._debrisList.forEach(d => {
                    d.mesh.position.addScaledVector(d.vel, dt);
                    d.mesh.rotation.x += d.rot.x * dt;
                    d.mesh.rotation.y += d.rot.y * dt;
                    if (d.mesh.material) {
                        d.mesh.material.opacity = Math.max(0, d.mesh.material.opacity - dt * 0.15);
                    }
                });
                if (this._explosionLight) {
                    this._explosionLight.intensity = Math.max(0, this._explosionLight.intensity - dt * 2.0);
                }
            }
        }

        // Update Navigation System, Mission Tracker HUD, and Alerts
        if (this.ship && !this.ship.docked) {
            const shipPos = this.ship.getPosition();

            // Navigation update
            this.navSystem.update(shipPos);
            const activeTarget = this.navSystem.getActiveTarget();
            const distKm = this.navSystem.getDistanceKm(shipPos);
            const navType = this.navSystem.getNavigationType();

            // Left-side Mission Tracker
            let missionTitle = 'MISSION 1.1';
            let objText = 'Dock at Aurelia Skyport to investigate the station core';
            let defaultDest = 'AURELIA SKYPORT';

            const curMission = this.engine.state.mission || '1.1';
            if (curMission === '1.5') {
                missionTitle = 'MISSION 1.5';
                objText = 'Navigate to Jump Gate AX-7 and transit to Solara';
                defaultDest = 'GATE AX-7';
            } else if (curMission === '1.4') {
                missionTitle = 'MISSION 1.4';
                objText = 'Align Drifting Relay Satellite and restore station communications';
                defaultDest = 'DRIFTING RELAY SATELLITE';
            } else if (curMission === '1.3' || (this.engine.state.dialogueFlags && this.engine.state.dialogueFlags.telescopeScanned)) {
                missionTitle = 'MISSION 1.3';
                objText = 'Travel to Abandoned Ranger Outpost to scavenge fuel & boost thrusters';
                defaultDest = 'ABANDONED RANGER OUTPOST';
            } else if (curMission === '1.2' || (this.engine.state.dialogueFlags && this.engine.state.dialogueFlags.fridayIntegrated)) {
                missionTitle = 'MISSION 1.2';
                objText = 'Plot trajectory to The Observatory and recover sector star-charts';
                defaultDest = 'THE OBSERVATORY';
            } else {
                missionTitle = 'MISSION 1.1';
                objText = 'Dock at Aurelia Skyport to investigate the station core';
                defaultDest = 'AURELIA SKYPORT';
            }

            const destName = (this.navSystem && this.navSystem.mode === 'manual' && activeTarget)
                ? activeTarget.name
                : defaultDest;
            UI.updateMissionTracker(missionTitle, objText, destName, distKm, navType);

            // Heat Alerts
            const heat = this.engine.state.ship.heat;
            const boostLocked = this.ship.controller && this.ship.controller.boostLocked;
            if (boostLocked) {
                UI.showHeatAlert('locked');
            } else if (heat >= 75) {
                UI.showHeatAlert('high');
            } else {
                UI.showHeatAlert(null);
            }

            // Offscreen Directional Nav Arrow
            if (activeTarget && activeTarget.pos) {
                const tempV = activeTarget.pos.clone().project(engine.camera);
                const widthHalf = window.innerWidth / 2;
                const heightHalf = window.innerHeight / 2;

                const isOffScreen = tempV.z > 1 || Math.abs(tempV.x) > 0.95 || Math.abs(tempV.y) > 0.95;
                if (isOffScreen) {
                    let screenX = (tempV.x * widthHalf) + widthHalf;
                    let screenY = -(tempV.y * heightHalf) + heightHalf;
                    if (tempV.z > 1) {
                        screenX = window.innerWidth - screenX;
                        screenY = window.innerHeight - screenY;
                    }
                    const margin = 50;
                    const clampedX = Math.max(margin, Math.min(window.innerWidth - margin, screenX));
                    const clampedY = Math.max(margin, Math.min(window.innerHeight - margin, screenY));
                    UI.updateNavArrow(clampedX, clampedY, activeTarget.name, distKm, true);
                } else {
                    UI.updateNavArrow(0, 0, '', null, false);
                }
            } else {
                UI.updateNavArrow(0, 0, '', null, false);
            }
        }

        // Update Navigation Minimap Radar, 3D Route Line & Screen Waypoints
        this._updateNavigation(dt, engine.camera);

        // Update skyport
        if (this.skyport) this.skyport.update(dt);

        // Update observatory
        if (this.observatory) this.observatory.update(dt);

        // Update ranger outpost
        if (this.rangerOutpostStation) this.rangerOutpostStation.update(dt);

        // Update relay satellite
        if (this.relaySatellite) this.relaySatellite.update(dt);
        if (this.satellitePilotingActive) this._updateSatelliteRemotePiloting(dt);

        // Update disabled gate
        if (this.disabledGate) this.disabledGate.update(dt);

        // ── Chapter 1 POI Animations & Progression ───────────
        if (this.engine.state.chapter === 1) {
            this._updateChapter1(dt);
        }

        // Update interactions
        if (this.ship && !this.ship.docked) {
            this.interactionSystem.update(dt, this.ship.getPosition(), engine.camera);
        }

        // Update scanning (Spacecraft Long-Range Sensor Scan & Celestial Targeting)
        if (engine.input.isPressed('KeyF') && !this.dialogueSystem.isActive()) {
            if (this.scanningSystem.isScanning()) {
                this.scanningSystem.cancelScan();
            } else if (this.ship) {
                this.scanCurrentShipTarget();
            }
        }
        this.scanningSystem.update(dt, this.ship ? this.ship.getPosition() : null);

        // AI Historical Lore Analysis while flying the spaceship [ I ] key
        if (engine.input.isPressed('KeyI') && !this.dialogueSystem.isActive()) {
            const lorePanel = document.getElementById('helix-lore-panel');
            if (lorePanel) {
                FridayVoice.stop();
                lorePanel.remove();
            } else {
                this.triggerShipLoreAnalysis();
            }
        }

        // Full-Screen System Map toggle (M key)
        if (engine.input.isPressed('KeyM') && !this.dialogueSystem.isActive()) {
            // Permanently retain mapUnlocked once Mission 1.2 or AI integration begins
            if (this.engine.state.mission >= '1.2' || this.engine.state.mission === '2' || this.engine.state.mission === '1.3' || this.engine.state.mission === '3' || (this.engine.state.dialogueFlags && this.engine.state.dialogueFlags.fridayIntegrated)) {
                this.engine.state.mapUnlocked = true;
            }

            if (!this.engine.state.mapUnlocked) {
                UI.notify('NAV COMPUTER', 'Navigation Map Locked: AI Core Offline', 'warning', 2500);
                return;
            }
            const mapOverlay = document.getElementById('star-map-overlay');
            if (mapOverlay.style.display === 'flex' || mapOverlay.classList.contains('visible')) {
                mapOverlay.style.display = 'none';
                mapOverlay.classList.remove('visible');
                engine.input.setMode('flight');
            } else {
                mapOverlay.style.display = 'flex';
                mapOverlay.classList.add('visible');
                engine.input.setMode('ui');
                engine.input.exitPointerLock();
                this._renderStarMapInfo();
            }
        }

        // Cosmic Atlas toggle (J key)
        if (engine.input.isPressed('KeyJ') && !this.dialogueSystem.isActive()) {
            this.cosmicAtlas.toggle();
            if (this.cosmicAtlas.isVisible()) {
                engine.input.exitPointerLock();
            }
        }

        // Interactive Deep-Space Telescope Array toggle (U key)
        if (engine.input.isPressed('KeyU') && !this.dialogueSystem.isActive()) {
            if (this.telescopeSystem) {
                if (this.telescopeSystem.isOpen) {
                    this.telescopeSystem.close();
                } else if (this.atObservatory || (this.ship && this.ship.docked) || (this.engine.state.visitedLocations && this.engine.state.visitedLocations.has('observatory'))) {
                    this.telescopeSystem.open();
                } else {
                    UI.notify('OBSERVATORY', 'Deep-Space Telescope Array requires docking at The Observatory.', 'warning', 2500);
                }
            }
        }

        // Inside Telescope Scan trigger (F key)
        if (this.telescopeSystem && this.telescopeSystem.isOpen && engine.input.isPressed('KeyF')) {
            this.telescopeSystem.scanCurrentTarget();
        }

        // Close Telemetry Dossier Panel using [X] key
        if (engine.input.isPressed('KeyX')) {
            const dossierPanel = document.getElementById('scanner-dossier-panel');
            if (dossierPanel && dossierPanel.style.display !== 'none') {
                dossierPanel.style.display = 'none';
            }
        }

        // Pause / Overlay dismiss
        if (engine.input.isPressed('Escape')) {
            const dossierPanel = document.getElementById('scanner-dossier-panel');
            if (dossierPanel && dossierPanel.style.display !== 'none') {
                dossierPanel.style.display = 'none';
                return;
            }
            const mapOverlay = document.getElementById('star-map-overlay');
            if (this.telescopeSystem && this.telescopeSystem.isOpen) {
                this.telescopeSystem.close();
            } else if (this.cosmicAtlas.isVisible()) {
                this.cosmicAtlas.hide();
            } else if (mapOverlay.style.display === 'flex' || mapOverlay.classList.contains('visible')) {
                mapOverlay.style.display = 'none';
                mapOverlay.classList.remove('visible');
                engine.input.setMode('flight');
            } else if (engine.state.paused) {
                engine.resume();
                engine.input.setMode('flight');
            } else {
                engine.pause();
                engine.input.setMode('ui');
                engine.input.exitPointerLock();
            }
        }

        // Update HUD
        UI.updateShipHUD(engine.state);

        // FOV Warp effect restoration (clamped max 67 during boost)
        const maxAllowedFov = (this.ship && this.ship.boosting) ? 67.0 : 66.5;
        if (engine.camera.fov > maxAllowedFov) {
            engine.camera.fov = Math.max(maxAllowedFov, engine.camera.fov - dt * 45);
            engine.camera.updateProjectionMatrix();
        }

        // Update save system
        this.saveSystem.update(dt);

        // Update consequence tracker
        this.consequenceTracker.update(dt);

        // Update damage effect based on hull
        const hullPercent = engine.state.ship.hull / 100;
        engine.setDamageEffect((1 - hullPercent) * 0.3);

        // Proximity warnings
        if (this.ship) {
            const shipPos = this.ship.getPosition();

            // Star proximity warning
            const starDist = shipPos.length();
            if (starDist < 500) {
                UI.showWarning('⚠ STELLAR PROXIMITY WARNING — RADIATION INCREASING');
                engine.state.ship.heat += dt * 5;
                if (starDist < 300) {
                    engine.state.ship.hull -= dt * 2;
                }
            } else {
                UI.hideWarning();
            }
        }
    }

    _updateChapter1(dt) {
        if (!this.ship || this.dialogueSystem.isActive()) return;

        const mission = this.engine.state.mission;
        const shipPos = this.ship.getPosition();

        // Animate POIs
        if (this.strangeSignal && this.strangeSignal.userData.update) this.strangeSignal.userData.update(dt);
        if (this.abandonedRelay && this.abandonedRelay.userData.update) this.abandonedRelay.userData.update(dt);
        if (this.firstAnomaly && this.firstAnomaly.userData.update) this.firstAnomaly.userData.update(dt);
        this.threeSignalMarkers.forEach(m => { if (m.userData.update) m.userData.update(dt); });

        this.ch1FlightTime += dt;

        // Mission 1.3: Abandoned Ranger Outpost Proximity Guidance
        if (mission === '1.3' && !this.ch1Triggered['1.3_outpost']) {
            const outpostPos = this.rangerOutpostStation ? this.rangerOutpostStation.getPosition() : new THREE.Vector3(1600, 40, -1100);
            const dist = shipPos.distanceTo(outpostPos);
            if (dist < 140) {
                this.ch1Triggered['1.3_outpost'] = true;
                UI.notify('PROXIMITY', 'Ranger Outpost Scavenge Bay in range. Press [E] to Dock & Scavenge.', 'info', 4000);
            }
        }

        // Mission 1.4: Remote Satellite Piloting & Alignment (< 85 units)
        if (mission === '1.4' && this.relaySatellite && !this.ch1Triggered['1.4_satellite']) {
            const satPos = this.relaySatellite.getPosition();
            const dist = shipPos.distanceTo(satPos);
            if (dist < 85) {
                this.ch1Triggered['1.4_satellite'] = true;
                this._startSatelliteRemotePiloting();
            }
        }

        // Mission 1.5: Navigate to Gate AX-7, Prime Bridge Conduits in Cockpit, and Initiate Jump to Solara
        if (mission === '1.5' && !this.ch1Triggered['1.5_gate']) {
            const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-4915, 20, -3442);
            const dist = shipPos.distanceTo(gatePos);
            if (dist < 160) {
                // Priming requirements: [R] Cockpit Dashboard + Power to Shields [4] and Engines [1]
                const inCockpit = this.ship && (this.ship.viewState === 'dashboard');
                const pr = (this.engine.state.ship && this.engine.state.ship.powerRouting) || {};
                const shieldsLevel = pr.shields || 1;
                const enginesLevel = pr.engine || 1;
                const shieldsPrimed = shieldsLevel >= 3;
                const enginesPrimed = enginesLevel >= 3;

                if (!inCockpit) {
                    UI.setText('controls-hint', '⚡ GATE AX-7 PRIMING: PRESS [ R ] FOR COCKPIT DASHBOARD');
                    UI.show('controls-hint');
                } else if (!shieldsPrimed || !enginesPrimed) {
                    UI.setText('controls-hint', `⚡ PRIMING CONDUITS: ROUTE POWER TO SHIELDS [4: LVL ${shieldsLevel}/3] & ENGINES [1: LVL ${enginesLevel}/3]`);
                    UI.show('controls-hint');
                } else {
                    // Primed! Establish resonant lock
                    this.ch1Triggered['1.5_gate'] = true;
                    UI.setText('controls-hint', '🌟 GATE AX-7 RESONANT LOCK CONFIRMED! INITIATING WARP TRANSIT...');
                    UI.show('controls-hint');
                    UI.notify('RESONANT LOCK', 'Conduits synchronized: Shields & Engines at peak output. Engaging Jump Chain!', 'discovery', 4500);
                    if (this.audioManager && this.audioManager.initialized) {
                        this.audioManager.playDiscoveryChime();
                    }
                    setTimeout(() => {
                        this._initiateGateJump();
                    }, 1400);
                }
            }
        }

        // Mission 1.8: Recover Complete Transmission
        if (mission === '1.8' && this.firstAnomaly && !this.ch1Triggered['1.8']) {
            if (shipPos.distanceTo(this.firstAnomaly.getPosition()) < 500) {
                this.ch1Triggered['1.8'] = true;
                UI.notify('SCANNER', 'ANOMALOUS TRANSMISSION RECOVERED', 'discovery', 4000);
                setTimeout(() => {
                    if (!this.dialogueSystem.isActive()) {
                        this.dialogueSystem.startConversation(
                            Characters.lyra.getMission1_8(this.engine)
                        );
                    }
                }, 1000);
            }
        }

        // Mission 1.9: Return to Gate AX-7
        if (mission === '1.9' && !this.ch1Triggered['1.9']) {
            const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-100, 20, 3800);
            if (shipPos.distanceTo(gatePos) < 800) {
                this.ch1Triggered['1.9'] = true;
                if (this.disabledGate) {
                    this.disabledGate.setState('discovered');
                    setTimeout(() => { if (this.disabledGate) this.disabledGate.setState('dormant'); }, 3000);
                }
                UI.notify('JUMP CHAIN', 'NETWORK RESPONSE DETECTED', 'discovery', 4000);
                setTimeout(() => {
                    if (!this.dialogueSystem.isActive()) {
                        this.dialogueSystem.startConversation(
                            Characters.rhea.getMission1_9(this.engine)
                        );
                    }
                }, 1500);
            }
        }
    }

    async _startChapter2() {
        this.engine.state.chapter = 2;
        this.engine.state.mission = '2.1';

        // Remove Chapter 1 POIs, waypoints, and markers from the scene
        if (this.strangeSignal && this.strangeSignal.parent) this.strangeSignal.parent.remove(this.strangeSignal);
        if (this.abandonedRelay && this.abandonedRelay.parent) this.abandonedRelay.parent.remove(this.abandonedRelay);
        if (this.firstAnomaly && this.firstAnomaly.parent) this.firstAnomaly.parent.remove(this.firstAnomaly);
        if (this.ch1NavWaypoints) {
            this.ch1NavWaypoints.forEach(w => { if (w.mesh && w.mesh.parent) w.mesh.parent.remove(w.mesh); });
        }
        if (this.threeSignalMarkers) {
            this.threeSignalMarkers.forEach(m => { if (m.parent) m.parent.remove(m); });
        }

        // Call storyManager to begin Chapter 2 narrative & set Mission 2.1 objectives
        await this.storyManager.startChapter2();

        // Update nav system auto target to Vesper
        if (this.navSystem) {
            this.navSystem.update(this.ship ? this.ship.getPosition() : null, this.engine.state);
        }
    }

    _renderStarMapInfo() {
        const overlay = document.getElementById('star-map-overlay');
        const canvas = document.getElementById('starmap-canvas');
        if (!canvas || !overlay) return;

        // Resize canvas to fill parent container
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width || window.innerWidth;
        canvas.height = rect.height || (window.innerHeight - 100);

        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const mapScale = Math.min(w, h) / 14000; // Map scale to fit concentric 6,000m system

        const shipPos = this.ship ? this.ship.getPosition() : new THREE.Vector3(0, 0, 0);

        // Concentric 5-planet + infrastructure system locations list
        const locations = [
            { id: 'sun',         name: 'AURELIA PRIMARY STAR', pos: new THREE.Vector3(0, 0, 0), type: 'Star', color: '#ffcc44', radius: 11, status: 'Active G-Type Barycenter' },
            { id: 'vesper',      name: 'VESPER',   pos: this.aureliaSystem && this.aureliaSystem.vesper ? this.aureliaSystem.vesper.getPosition() : new THREE.Vector3(1156, 0, 258),  type: 'Molten Lava World',    color: '#ff6600', radius: 6,   status: 'Orbit 1 (Radius 1,200 · Scorched)' },
            { id: 'moridia',     name: 'MORIDIA',  pos: this.aureliaSystem && this.aureliaSystem.moridia ? this.aureliaSystem.moridia.getPosition() : new THREE.Vector3(-1879, 0, -1158), type: 'Terrestrial',  color: '#33bb66', radius: 6.5, status: 'Orbit 2 (Radius 2,200 · Habitable)' },
            { id: 'serendip',    name: 'SERENDIP', pos: this.aureliaSystem && this.aureliaSystem.serendip ? this.aureliaSystem.serendip.getPosition() : new THREE.Vector3(3176, 0, 177), type: 'Exotic Terrestrial', color: '#4488ff', radius: 7,   status: 'Orbit 3 (Radius 3,200 · Exotic)' },
            { id: 'tempest',     name: 'TEMPEST',  pos: this.aureliaSystem && this.aureliaSystem.tempest ? this.aureliaSystem.tempest.getPosition() : new THREE.Vector3(-3877, 0, 1772), type: 'Gas Giant (Ringed)', color: '#aa88ff', radius: 9,   status: 'Orbit 4 (Radius 4,200 · Gas Giant)' },
            { id: 'frost',       name: 'FROST',    pos: this.aureliaSystem && this.aureliaSystem.frost ? this.aureliaSystem.frost.getPosition() : new THREE.Vector3(5770, 0, 1224),  type: 'Ice Giant',           color: '#2255ff', radius: 7.5, status: 'Orbit 5 (Radius 5,900 · Ice Giant)' },
            { id: 'observatory', name: 'THE OBSERVATORY', pos: this.observatory ? this.observatory.getPosition() : new THREE.Vector3(621, 30, -2318), type: 'Observatory', color: '#00ff88', radius: 5.5, status: 'Station Cluster' },
            { id: 'skyport',     name: 'AURELIA SKYPORT', pos: this.skyport ? this.skyport.getPosition() : new THREE.Vector3(200, 170, 1460), type: 'Station', color: '#00f0ff', radius: 6, status: 'Station Cluster' },
            { id: 'outpost',     name: 'ABANDONED RANGER OUTPOST', pos: this.rangerOutpost ? this.rangerOutpost.position : new THREE.Vector3(1200, 40, -1100), type: 'Structure', color: '#ffaa00', radius: 6, status: 'Station Cluster' },
            { id: 'relay',       name: 'DRIFTING RELAY SATELLITE', pos: this.relaySatellite ? this.relaySatellite.getPosition() : new THREE.Vector3(903, 40, 5121), type: 'Comm Relay', color: '#00e5ff', radius: 5.5, status: 'Orbit 5 Zone' },
            { id: 'gate',        name: 'JUMP GATE AX-7', pos: this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-4915, 20, -3442), type: 'Jump Chain Gate', color: '#ffd700', radius: 7.5, status: this.engine.state.gateRepaired ? 'ONLINE' : 'Orbit 6 (Radius 6,000)' }
        ];

        // Add POIs if active
        if (this.strangeSignal) locations.push({ id: 'signal', name: 'UNKNOWN SIGNAL', pos: this.strangeSignal.getPosition(), type: 'Signal', color: '#ffd700', radius: 5, status: 'Active Emission' });
        if (this.firstAnomaly) locations.push({ id: 'anomaly', name: 'AURELLIA ANOMALY', pos: this.firstAnomaly.getPosition(), type: 'Anomaly', color: '#ff44aa', radius: 5, status: 'Quantum Distortion' });

        this.navSystem.setLocations(locations);

        let hoveredLoc = null;
        let selectedLoc = this.navSystem.getActiveTarget() ? locations.find(l => l.name === this.navSystem.getActiveTarget().name) : null;

        const worldToCanvas = (pos) => {
            return {
                x: cx + pos.x * mapScale,
                y: cy + pos.z * mapScale
            };
        };

        const drawMap = () => {
            ctx.clearRect(0, 0, w, h);

            // Background Grid
            ctx.strokeStyle = 'rgba(0, 212, 255, 0.05)';
            ctx.lineWidth = 1;
            const gridSize = 40;
            for (let x = 0; x < w; x += gridSize) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
            for (let y = 0; y < h; y += gridSize) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            }

            // Concentric orbit rings for new 5-planet system
            const sunPt = worldToCanvas(new THREE.Vector3(0, 0, 0));
            [1200, 2200, 3200, 4200, 5900, 6500].forEach(r => {
                ctx.strokeStyle = 'rgba(0, 212, 255, 0.15)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(sunPt.x, sunPt.y, r * mapScale, 0, Math.PI * 2);
                ctx.stroke();
            });

            // Target Navigation Line from player to active target
            const activeTarget = this.navSystem.getActiveTarget();
            if (activeTarget && activeTarget.pos) {
                const pPt = worldToCanvas(shipPos);
                const tPt = worldToCanvas(activeTarget.pos);
                ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
                ctx.setLineDash([4, 4]);
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(pPt.x, pPt.y);
                ctx.lineTo(tPt.x, tPt.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Draw Locations
            locations.forEach(loc => {
                const pt = worldToCanvas(loc.pos);
                const isHovered = hoveredLoc && hoveredLoc.id === loc.id;
                const isSelected = selectedLoc && selectedLoc.id === loc.id;
                const isActiveTarget = activeTarget && activeTarget.name === loc.name;

                // Glow ring if selected or active target
                if (isSelected || isActiveTarget) {
                    ctx.strokeStyle = loc.color;
                    ctx.shadowColor = loc.color;
                    ctx.shadowBlur = 12;
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, loc.radius + 6, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }

                // Core Dot
                ctx.fillStyle = loc.color;
                ctx.shadowColor = loc.color;
                ctx.shadowBlur = isHovered ? 15 : 6;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, isHovered ? loc.radius + 2 : loc.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;

                // Label
                ctx.fillStyle = isHovered ? '#ffffff' : (isSelected ? '#ffd700' : 'rgba(255,255,255,0.7)');
                ctx.font = isHovered ? 'bold 11px sans-serif' : '10px sans-serif';
                ctx.fillText(loc.name, pt.x + loc.radius + 6, pt.y + 4);
            });

            // Draw Player Ship Icon
            const pPt = worldToCanvas(shipPos);
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#00d4ff';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(pPt.x, pPt.y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#00d4ff';
            ctx.font = 'bold 9px monospace';
            ctx.fillText('MILANO [YOU]', pPt.x + 8, pPt.y + 3);
        };

        const updateInfoPanel = (loc) => {
            const panel = document.getElementById('starmap-info-panel');
            if (!loc) {
                if (panel) panel.style.display = 'none';
                return;
            }
            if (panel) panel.style.display = 'block';
            const nEl = document.getElementById('sip-name');
            const tEl = document.getElementById('sip-type');
            const sEl = document.getElementById('sip-status');
            const dEl = document.getElementById('sip-dist');
            if (nEl) nEl.textContent = loc.name;
            if (tEl) tEl.textContent = loc.type;
            if (sEl) sEl.textContent = loc.status;
            if (dEl) {
                const dist = Math.round(shipPos.distanceTo(loc.pos) / 100);
                dEl.textContent = dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist.toFixed(1)} km`;
            }

            const btnSet = document.getElementById('btn-set-dest');
            if (btnSet) {
                btnSet.onclick = () => {
                    this.navSystem.setManualTarget(loc);
                    // Close map and return to flight view immediately
                    overlay.style.display = 'none';
                    overlay.classList.remove('visible');
                    this.engine.input.setMode('flight');
                };
            }
        };

        // Canvas Mouse Events
        canvas.onmousemove = (e) => {
            const cRect = canvas.getBoundingClientRect();
            const mx = e.clientX - cRect.left;
            const my = e.clientY - cRect.top;

            hoveredLoc = null;
            locations.forEach(loc => {
                const pt = worldToCanvas(loc.pos);
                const dist = Math.hypot(mx - pt.x, my - pt.y);
                if (dist < loc.radius + 10) {
                    hoveredLoc = loc;
                }
            });
            canvas.style.cursor = hoveredLoc ? 'pointer' : 'crosshair';
            drawMap();
        };

        canvas.onclick = (e) => {
            if (hoveredLoc) {
                selectedLoc = hoveredLoc;
                updateInfoPanel(selectedLoc);
                drawMap();
            }
        };

        drawMap();
        if (selectedLoc) updateInfoPanel(selectedLoc);

        // Update footer summary text
        const info = document.getElementById('starmap-info');
        if (info) {
            info.textContent = `AURELIA SYSTEM — ${locations.length} LOCATIONS DETECTED · NAV MODE: ${this.navSystem.mode.toUpperCase()}`;
        }
    }

    _dockAtSkyport() {
        // If AI is already integrated, do not dock or repeat the introduction
        if (this.engine.state.dialogueFlags && this.engine.state.dialogueFlags.fridayIntegrated) {
            UI.notify(
                'FRIDAY [AI]',
                'Why are we still lingering at the Skyport? Station core is dead. Set thrusters for The Observatory immediately!',
                'warning',
                4500
            );
            if (this.audioManager && this.audioManager.initialized) {
                this.audioManager.playAlarm(1);
            }
            // Gently deflect ship outward so it stays in open flight
            if (this.ship) {
                const forward = this.ship.getForward();
                this.ship.velocity.copy(forward).multiplyScalar(35);
            }
            return;
        }

        if (this.ship.docked) return;

        UI.notify('DOCKING', 'Docking at Aurelia Skyport...', 'info', 2000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDockingSound();
        }

        this.ship.dock();
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();
        UI.hide('controls-hint');

        const dockingOverlay = document.getElementById('docking-overlay');
        if (dockingOverlay) dockingOverlay.classList.add('visible');

        setTimeout(() => {
            if (dockingOverlay) dockingOverlay.classList.remove('visible');

            // Self-contained conversation that triggers launch directly on completion
            const convo = {
                speaker: 'FRIDAY [SENTINEL AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Dormant Skyport core awakened... Scanning docked vessel... Biological signature confirmed: Space Ranger Elyraan."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Identify yourself. Who is in command of this station? Where is the sector outpost crew?"
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "I am FRIDAY, Aurelia Skyport Sentinel AI. There is no biological crew aboard. This outpost was abandoned 30 years ago."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Abandoned? What happened to the Rangers stationed here?"
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "Three decades ago, rogue space pirate fleets overwhelmed this sector. The surviving garrison severed the Jump Chain coordinates and abandoned Aurelia to drift in isolation."
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "Skyport auxiliary power is failing. Station blackout in progress. Transfer my AI core subroutines directly into the Milano's mainframe."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Initiating AI core migration to ship computer now."
                    }
                ],
                onEnd: () => {
                    this.startAITransferSequence(() => {
                        this.finishSkyportAndLaunch();
                    });
                }
            };

            this.dialogueSystem.startConversation(convo);
        }, 1500);
    }

    startAITransferSequence(onComplete) {
        const modal = document.getElementById('ai-transfer-modal');
        const bar = document.getElementById('ai-transfer-bar');
        const pct = document.getElementById('ai-transfer-pct');
        const status = document.getElementById('ai-transfer-status');

        if (!modal || !bar || !pct) {
            if (onComplete) onComplete();
            return;
        }

        modal.style.display = 'block';
        bar.style.width = '0%';
        pct.textContent = '0%';
        if (status) status.textContent = 'ESTABLISHING DIRECT QUANTUM LINK...';

        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playScanSound();
        }

        let progress = 0;
        const duration = 2800; // 2.8 seconds
        const startTime = performance.now();

        const updateTransfer = () => {
            const now = performance.now();
            const elapsed = now - startTime;
            progress = Math.min(100, Math.round((elapsed / duration) * 100));

            bar.style.width = `${progress}%`;
            pct.textContent = `${progress}%`;

            if (status) {
                if (progress < 25) {
                    status.textContent = 'ESTABLISHING DIRECT QUANTUM LINK...';
                } else if (progress < 55) {
                    status.textContent = 'TRANSFERRING NEURAL HEURISTICS & MEMORY BANKS...';
                } else if (progress < 85) {
                    status.textContent = 'HARDWIRING SENTINEL AI PROTOCOLS TO MILANO MAINFRAME...';
                } else {
                    status.textContent = 'SYNCHRONIZATION COMPLETE — FRIDAY ONLINE';
                }
            }

            if (progress < 100) {
                requestAnimationFrame(updateTransfer);
            } else {
                setTimeout(() => {
                    modal.style.display = 'none';
                    if (this.audioManager && this.audioManager.initialized) {
                        this.audioManager.playDiscoveryChime();
                    }
                    if (onComplete) onComplete();
                }, 400);
            }
        };

        requestAnimationFrame(updateTransfer);
    }

    completeSkyportEncounter() {
        this.finishSkyportAndLaunch();
    }

    finishSkyportAndLaunch() {
        // 1. Mark AI integration persistent state
        this.engine.state.dialogueFlags = this.engine.state.dialogueFlags || {};
        this.engine.state.dialogueFlags.fridayIntegrated = true;
        this.engine.state.fridayIntegrated = true;
        this.engine.state.mapUnlocked = true;
        this.engine.state.mission = '1.2';

        // 2. Permanently disable and unregister Skyport docking interaction
        if (this.interactionSystem && typeof this.interactionSystem.unregister === 'function' && this.skyport) {
            this.interactionSystem.unregister(this.skyport);
        }
        if (this.skyport) {
            this.skyport.interactable = false;
        }
        this._isUndocking = false;
        UI.hidePrompt();

        // 3. Update StoryManager objectives
        if (this.storyManager) {
            this.storyManager.setMission1_2Objectives();
        }

        // 4. Force unfreeze ship and launch 350 units forward into open space with -50 m/s velocity
        if (this.ship) {
            this.ship.docked = false;
            const skyportPos = this.skyport ? this.skyport.getPosition() : new THREE.Vector3(200, 170, 1460);
            this.ship.position.copy(skyportPos).add(new THREE.Vector3(0, 40, 350));
            this.ship.velocity.set(0, 0, -50);
            this.ship._updateMesh();
        }

        // 5. Force flight input mode unconditionally and cleanly reset pointer lock
        this.engine.input.setMode('flight');
        this.engine.input.exitPointerLock();

        // 6. Reveal Minimap Radar
        const minimap = document.getElementById('hud-minimap');
        if (minimap) {
            minimap.style.display = 'flex';
            minimap.classList.add('visible');
        }

        // 7. Advance Mission to 1.2 and lock Navigation Target to The Observatory
        const obsPos = this.observatory ? this.observatory.getPosition() : new THREE.Vector3(500, 30, 2200);
        if (this.navSystem) {
            this.navSystem.mode = 'auto';
            this.navSystem.autoTarget = { name: 'THE OBSERVATORY', pos: obsPos, type: 'Structure' };
            this.navSystem.manualTarget = null;
        }

        // 8. Force immediate HUD Mission Tracker update
        const distKm = (this.navSystem && this.ship) ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 5.2;
        UI.updateMissionTracker(
            'MISSION 1.2',
            'Plot trajectory to The Observatory and recover sector star-charts',
            'THE OBSERVATORY',
            distKm,
            'MISSION'
        );

        // 9. Feedback notifications & Audio
        UI.notify('AI INTEGRATION', 'FRIDAY online — Radar & Star Map [M] operational', 'discovery', 5000);
        UI.notify('NEW OBJECTIVE', 'Plot course to The Observatory', 'info', 4000);
        FridayVoice.speak("Synchronization complete. FRIDAY online. Star-charts and sensor systems operational.");
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        UI.show('hud');
        UI.show('controls-hint');
        UI.setText('controls-hint', 'CLICK FOR MOUSE | [W/A/S/D] FLY | [SHIFT] BOOST | [F] SCAN | [I] AI LORE | [M] MAP');
    }

    _dockAtObservatory() {
        if (this.ship.docked) return;

        UI.notify('DOCKING', 'Connecting to The Observatory array...', 'info', 2000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDockingSound();
        }

        this.ship.dock();
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();
        UI.hide('controls-hint');

        const dockingOverlay = document.getElementById('docking-overlay');
        if (dockingOverlay) dockingOverlay.classList.add('visible');

        setTimeout(() => {
            if (dockingOverlay) dockingOverlay.classList.remove('visible');

            const convo = {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Observatory uplink synchronized. Long-range electro-mechanical telescope array online."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "How do we pinpoint the abandoned Ranger Outpost and Jump Gate in this sector?"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Press [U] to open the telescope. Pan across celestial bodies, scroll to zoom, and press [F] to scan telemetry and triangulate coordinates."
                    }
                ],
                onEnd: () => {
                    UI.show('controls-hint');
                    UI.setText('controls-hint', 'PRESS [ U ] TO OPEN TELESCOPE ARRAY | [ ESC ] UNDOCK');
                    this.enableTelescopeMode();
                }
            };

            this.dialogueSystem.startConversation(convo);
        }, 1200);
    }

    enableTelescopeMode() {
        this.telescopeActive = false;
        this.telescopeScanned = false;
        this.telescopeFov = 60.0;
        this.telescopeTargetFov = 60.0;

        if (this.camera) {
            const dir = new THREE.Vector3(0, 0, 0).sub(this.camera.position).normalize();
            this.telescopeYaw = Math.atan2(-dir.x, -dir.z);
            this.telescopePitch = Math.asin(dir.y);
        }

        const onKeyDown = (e) => {
            if (e.code === 'KeyU' && this.ship && this.ship.docked) {
                this.toggleTelescope();
            } else if (e.code === 'Escape') {
                if (this.telescopeActive) {
                    this.exitTelescope();
                } else if (this.ship && this.ship.docked) {
                    this._undock();
                }
            } else if (e.code === 'KeyF' && this.telescopeActive) {
                this.scanCurrentTelescopeTarget();
            } else if (e.code === 'KeyI' && this.telescopeActive) {
                this.triggerHelixLoreAnalysis();
            }
        };

        const onMouseMove = (e) => {
            if (!this.telescopeActive) return;
            const sensitivity = 0.0022 * (this.telescopeFov / 60.0);
            this.telescopeYaw -= e.movementX * sensitivity;
            this.telescopePitch -= e.movementY * sensitivity;
            this.telescopePitch = THREE.MathUtils.clamp(this.telescopePitch, -1.45, 1.45);
        };

        const onWheel = (e) => {
            if (!this.telescopeActive) return;
            e.preventDefault();
            const zoomStep = 4.5;
            if (e.deltaY < 0) {
                this.telescopeTargetFov = Math.max(2.5, this.telescopeTargetFov - zoomStep);
            } else {
                this.telescopeTargetFov = Math.min(65.0, this.telescopeTargetFov + zoomStep);
            }
        };

        const exitBtn = document.getElementById('telescope-exit-btn');
        const onExitClick = (e) => {
            e.stopPropagation();
            this.exitTelescope();
        };
        if (exitBtn) {
            exitBtn.addEventListener('click', onExitClick);
        }

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('wheel', onWheel, { passive: false });

        this._telescopeCleanup = () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('wheel', onWheel);
            if (exitBtn) exitBtn.removeEventListener('click', onExitClick);
        };
    }

    toggleTelescope(forceState) {
        this.telescopeActive = forceState !== undefined ? forceState : !this.telescopeActive;
        const overlay = document.getElementById('telescope-overlay');
        const canvas = document.getElementById('game-canvas');

        if (this.telescopeActive) {
            if (overlay) overlay.style.display = 'block';
            this.engine.input.setMode('ui');
            if (canvas) this.engine.input.requestPointerLock(canvas);
            UI.setText('controls-hint', '[MOUSE] PAN SCOPE | [WHEEL] ZOOM | [F] SCAN TARGET | [ I ] AI HISTORICAL LORE | [ESC] EXIT ARRAY');
        } else {
            if (overlay) overlay.style.display = 'none';
            this.engine.input.exitPointerLock();
            if (this.camera) {
                this.camera.fov = 65;
                this.camera.updateProjectionMatrix();
            }
            UI.setText('controls-hint', '[ U ] RE-OPEN TELESCOPE | [ ESC ] UNDOCK');
        }
    }

    exitTelescope() {
        if (!this.telescopeActive) return;
        this.toggleTelescope(false);
        const dossierPanel = document.getElementById('scanner-dossier-panel');
        if (dossierPanel) dossierPanel.style.display = 'none';

        // Only upon manual exit via [ESC] / Exit button (if target has been scanned) will the ship undock and advance to Mission 1.3
        if (this.telescopeScanned) {
            this.completeObservatoryAndLaunch();
        }
    }

    _updateTelescope(dt) {
        if (!this.telescopeActive || !this.camera) return;

        this.telescopeFov = THREE.MathUtils.lerp(this.telescopeFov, this.telescopeTargetFov, dt * 8.0);
        this.camera.fov = this.telescopeFov;
        this.camera.updateProjectionMatrix();
        this.camera.rotation.set(this.telescopePitch, this.telescopeYaw, 0, 'YXZ');

        const mag = Math.round((65.0 / this.telescopeFov) * 10);
        const magEl = document.getElementById('telescope-mag-readout');
        if (magEl) magEl.textContent = `OPTICAL MAG: ${mag}X`;

        const camDir = new THREE.Vector3();
        this.camera.getWorldDirection(camDir);

        const targets = [];

        // 1. Primary Star (Aurelia)
        const starPos = (this.aureliaSystem && this.aureliaSystem.star) ? this.aureliaSystem.star.position.clone() : new THREE.Vector3(-25000, 2000, -25000);
        targets.push({
            id: 'aurelia_star',
            name: 'AURELIA PRIMARY STAR',
            pos: starPos,
            classification: 'G2V YELLOW DWARF',
            semiMajorAxis: 'System Barycenter (0.0 AU)',
            period: 'Galactic Standard: 230 Myr',
            mass: '1.04 Solar Masses (333,000 M⊕)',
            gravity: '274.0 m/s² (28.0 g)',
            temp: '5,780 K',
            atmosphere: 'Corona / Radiant Helium-Hydrogen Plasma',
            lore: 'Luminous heart of the Aurelia Sector. Emits stable G-type spectral energy flux and radiant solar winds.'
        });

        // 2. Dynamically add EVERY planet, moon, and celestial body from aureliaSystem.getAllBodies()
        if (this.aureliaSystem && typeof this.aureliaSystem.getAllBodies === 'function') {
            const bodies = this.aureliaSystem.getAllBodies();
            bodies.forEach(body => {
                const bCfg = body.config || {};
                const bScan = bCfg.scanData || {};
                const bName = body.getName ? body.getName() : (bCfg.name || 'Celestial Body');
                const bPos = body.getPosition ? body.getPosition() : (body.group ? body.group.position.clone() : new THREE.Vector3());

                // Classification
                let typeStr = bScan.type;
                if (!typeStr) {
                    if (bCfg.type === 'gas') typeStr = 'Gas Giant (Ringed)';
                    else if (bCfg.type === 'ice') typeStr = 'Ice Giant';
                    else if (bCfg.type === 'rocky') typeStr = 'Terrestrial World';
                    else if (bCfg.type === 'ocean') typeStr = 'Ocean World';
                    else if (bCfg.type === 'dark_network') typeStr = 'Anomalous Dark Body';
                    else typeStr = 'Planetary Body';
                }

                // Semi-major axis and orbital period
                const orbitR = bCfg.orbitRadius || Math.round(bPos.length());
                const semiMajorStr = `${(orbitR / 1000).toFixed(2)} AU (${orbitR} m)`;
                const speed = bCfg.orbitSpeed || 0.002;
                const periodDays = Math.round(360 / (speed * 100));
                const periodStr = `${periodDays} Standard Days`;

                // Mass and gravity
                const massStr = bScan.mass || (bCfg.type === 'gas' ? '142 M⊕' : '1.0 M⊕');
                let gravStr = bScan.surfaceGravity || bScan.gravity;
                if (!gravStr) {
                    gravStr = bCfg.type === 'gas' ? '10.44 m/s² (1.06 g)' : '9.81 m/s² (1.00 g)';
                }

                const tempStr = bScan.temperature || '-120°C';
                const atmoStr = bScan.atmosphere || 'Trace Exosphere';
                const loreStr = bScan.note || bScan.lore || `Celestial body ${bName} orbiting Aurelia primary star.`;

                targets.push({
                    id: `body_${bName.toLowerCase().replace(/\s+/g, '_')}`,
                    name: bName.toUpperCase(),
                    pos: bPos,
                    classification: typeStr.toUpperCase(),
                    semiMajorAxis: semiMajorStr,
                    period: periodStr,
                    mass: massStr,
                    gravity: gravStr,
                    temp: tempStr,
                    atmosphere: atmoStr,
                    lore: loreStr
                });
            });
        }

        // 3. Gate AX-7 (Inactive Transit Aperture)
        const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-100, 20, 3800);
        targets.push({
            id: 'gate_ax7',
            name: 'JUMP GATE AX-7 (INACTIVE)',
            pos: gatePos,
            classification: 'TRANSIT GATEWAY',
            semiMajorAxis: '3.80 AU Asteroid Belt Corridor',
            period: 'Orbital Anchor Synchronized',
            mass: '1.24M Metric Tons',
            gravity: 'Microgravity (0.01 g)',
            temp: '42 K (-231°C)',
            atmosphere: 'Dormant Chrono-Gravitational Field',
            lore: 'Inactive Jumpchain transit aperture awaiting sector activation codes.'
        });

        // 4. Abandoned Ranger Outpost
        const outpostPos = this.rangerOutpost ? this.rangerOutpost.position.clone() : new THREE.Vector3(1600, 40, -1100);
        targets.push({
            id: 'ranger_outpost',
            name: 'ABANDONED RANGER OUTPOST',
            pos: outpostPos,
            classification: 'DEFENSE OUTPOST',
            semiMajorAxis: '1.66 AU Outer Perimeter',
            period: 'Tidally Synchronized',
            mass: '45,000 Metric Tons',
            gravity: 'Artificial Gravity Offline (0.0 g)',
            temp: '78 K (-195°C)',
            atmosphere: 'Depressurized / Trace Xenon',
            lore: 'Former forward station for Space Ranger Corps. Emergency beacon active.'
        });

        // 5. Orion's Belt (Deep-Space Constellation)
        targets.push({
            id: 'orions_belt',
            name: "ORION'S BELT",
            pos: new THREE.Vector3(-6100, 8350, -28500),
            classification: 'DEEP-SPACE CELESTIAL ALIGNMENT',
            semiMajorAxis: '> 28,000 Light Years',
            period: 'Galactic Core Standard Rotation',
            mass: 'Trinary Supergiant Alignment',
            gravity: 'Multiple Stellar Wells',
            temp: '29,000 K - 35,000 K',
            atmosphere: 'Ionized Stellar Winds',
            lore: 'Alnitak, Alnilam, and Mintaka deep-space navigational reference alignment.'
        });

        // 6. The Helix Nebula — Eye of God (Extreme Cosmic Depth)
        targets.push({
            id: 'helix_nebula',
            name: 'THE HELIX NEBULA // EYE OF GOD',
            pos: new THREE.Vector3(-14000, 6000, -55000),
            classification: 'PLANETARY NEBULA / DYING STELLAR CORE',
            semiMajorAxis: 'Deep Cosmic Void (650 Light Years)',
            period: 'Nebular Expansion: ~10,600 yr Epoch',
            mass: 'Central White Dwarf (~0.6 M☉)',
            gravity: 'Core Surface: 10^7 m/s²',
            temp: 'Central Star: ~120,000 K | Shell: 10,000 K',
            atmosphere: 'Ionized Hydrogen (H-α), Singly Ionized Nitrogen, Doubly Ionized Oxygen',
            lore: "Archival Analysis: NGC 7293 — The Helix Nebula, historically charted as the 'Eye of God'. Formed approximately 10,600 years ago when an intermediate-mass dying star shed its gaseous envelope. Its central white dwarf emits intense ultraviolet radiation, ionizing ejected rings of glowing hydrogen and oxygen plasma. Solara navigators utilized its electromagnetic zero-point beacon to anchor the Jump Chain relay grid across this sector."
        });

        let bestTarget = null;
        let bestScore = Infinity;
        const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const reticleToleranceRad = Math.max(0.015, fovRad * 0.055);

        for (const t of targets) {
            const toTarget = t.pos.clone().sub(this.camera.position);
            const dist = toTarget.length();
            if (dist < 0.001) continue;
            toTarget.normalize();

            const dot = camDir.dot(toTarget);
            if (dot <= 0) continue; // Behind camera

            const angle = Math.acos(THREE.MathUtils.clamp(dot, -1, 1));
            const proj = t.pos.clone().project(this.camera);
            const screenDist = Math.hypot(proj.x, proj.y);

            const isHelix = t.id === 'helix_nebula';
            // Broaden angular raycast threshold (dot > 0.985) for Helix Nebula
            const matchesHelix = isHelix && (dot > 0.985 || (screenDist < 0.28 && proj.z < 1.0));
            const matchesStandard = angle < reticleToleranceRad && screenDist < 0.12 && proj.z < 1.0;

            // Lock when reticle centers on target
            if (matchesHelix || matchesStandard) {
                const score = isHelix ? (1.0 - dot) : screenDist;
                if (score < bestScore) {
                    bestScore = score;
                    bestTarget = t;
                }
            }
        }

        this.activeTelescopeTarget = bestTarget;

        const targetNameEl = document.getElementById('telescope-target-name');
        const targetStatsEl = document.getElementById('telescope-target-stats');
        const targetRangeEl = document.getElementById('telescope-target-range');

        if (bestTarget) {
            const dist = Math.round(this.camera.position.distanceTo(bestTarget.pos));
            const coordsStr = `[${Math.round(bestTarget.pos.x)}, ${Math.round(bestTarget.pos.y)}, ${Math.round(bestTarget.pos.z)}]`;
            if (targetNameEl) targetNameEl.textContent = `TARGET: ${bestTarget.name}`;
            if (targetRangeEl) targetRangeEl.textContent = `RANGE: ${dist} M | COORDS: ${coordsStr}`;
            if (targetStatsEl) {
                targetStatsEl.innerHTML = `
                    <div style="color:#00e5ff; font-weight:bold; margin-bottom:4px;">${bestTarget.classification}</div>
                    <div style="color:#e0f7ff;">SEMI-MAJOR AXIS: <span style="color:#00ffcc;">${bestTarget.semiMajorAxis}</span> | PERIOD: <span style="color:#00ffcc;">${bestTarget.period}</span></div>
                    <div style="color:#e0f7ff;">MASS: <span style="color:#ffffff;">${bestTarget.mass}</span> | GRAVITY: <span style="color:#ffffff;">${bestTarget.gravity}</span></div>
                    <div style="color:#e0f7ff;">TEMPERATURE: <span style="color:#ffaa00;">${bestTarget.temp}</span></div>
                    <div style="margin-top:6px; color:#00ffcc; font-weight:bold; letter-spacing:1px; display:flex; gap:16px; flex-wrap:wrap;">
                        <span>[READY TO SCAN — PRESS F]</span>
                        <span style="color:#ffd700; cursor:pointer;" id="trigger-lore-btn">[ I ] AI HISTORICAL LORE ANALYSIS</span>
                    </div>
                `;
                const loreBtn = document.getElementById('trigger-lore-btn');
                if (loreBtn) {
                    loreBtn.onclick = (e) => {
                        e.stopPropagation();
                        this.triggerHelixLoreAnalysis(bestTarget);
                    };
                }
            }
        } else {
            if (targetNameEl) targetNameEl.textContent = 'SEARCHING SECTOR HORIZON...';
            if (targetRangeEl) targetRangeEl.textContent = 'RANGE: ---';
            if (targetStatsEl) {
                targetStatsEl.innerHTML = 'Sweep reticle across celestial bodies. Press [F] to scan telemetry.';
            }
        }
    }

    scanCurrentTelescopeTarget() {
        if (!this.activeTelescopeTarget) {
            UI.notify('SCAN FAILED', 'No celestial target centered in reticle', 'warning', 2500);
            return;
        }

        const target = this.activeTelescopeTarget;
        this.telescopeScanned = true;

        UI.notify('TELEMETRY ARCHIVED', `${target.name} coordinates & orbital data recorded`, 'discovery', 4000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        const coordsStr = `[${Math.round(target.pos.x)}, ${Math.round(target.pos.y)}, ${Math.round(target.pos.z)}]`;
        const dossierData = {
            name: target.name,
            type: target.classification,
            mass: target.mass,
            gravity: target.gravity || '1.00 g',
            temperature: target.temp,
            atmosphere: target.atmosphere || 'Standard Stellar Flux',
            coordinates: coordsStr,
            lore: target.lore || `${target.name} telemetry synchronized with ship mainframe.`
        };

        // Slide out Scanned Telemetry Dossier Panel & archive to database
        if (this.scanningSystem && typeof this.scanningSystem.showScannedDossier === 'function') {
            this.scanningSystem.showScannedDossier(dossierData);
        } else {
            this.engine.state.scannedDatabase = this.engine.state.scannedDatabase || {};
            this.engine.state.scannedDatabase[target.name] = dossierData;
        }

        const rangerPos = new THREE.Vector3(1400, 40, -900);
        const gatePos = new THREE.Vector3(-100, 20, 3800);
        const orionPos = new THREE.Vector3(-6100, 8350, -28500);

        if (this.navSystem) {
            const currentLocations = this.navSystem.locations || [];
            currentLocations.push(
                { id: 'ranger_outpost', name: 'RANGER OUTPOST', pos: rangerPos, type: 'Station', color: '#ffaa00', radius: 6, status: 'Fuel & Boost Scavenge' },
                { id: 'gate_ax7', name: 'GATE AX-7', pos: gatePos, type: 'Jump Chain', color: '#00ffcc', radius: 7, status: 'Exit Gate Locked' },
                { id: 'orions_belt', name: "ORION'S BELT", pos: orionPos, type: 'Constellation', color: '#00d4ff', radius: 15, status: 'Deep Space Nav Fix' }
            );
            this.navSystem.setLocations(currentLocations);
        }

        // Ensure Star Map is permanently unlocked
        this.engine.state.mapUnlocked = true;

        // NO AUTO-EXIT: The telescope stays open so the player can scan multiple planets,
        // zoom in/out, and explore. It closes only when [ESC] or [EXIT ARRAY] is pressed.
    }

    completeObservatoryAndLaunch() {
        if (this._telescopeCleanup) this._telescopeCleanup();

        this.ship.docked = false;
        const obsPos = this.observatory.getPosition();
        this.ship.position.copy(obsPos).add(new THREE.Vector3(0, 40, 140));
        this.ship.velocity.set(0, 0, -50);
        this.ship._updateMesh();

        this.engine.input.setMode('flight');
        this.engine.input.exitPointerLock();

        this.engine.state.mission = '1.3';
        this.engine.state.mapUnlocked = true;
        if (this.storyManager) {
            this.storyManager.startChapter1Mission1_3();
        }
        const rangerPos = this.rangerOutpostStation ? this.rangerOutpostStation.getPosition() : new THREE.Vector3(1600, 40, -1100);

        if (this.navSystem) {
            this.navSystem.autoTarget = { name: 'ABANDONED RANGER OUTPOST', pos: rangerPos, type: 'Structure' };
            this.navSystem.mode = 'auto';
            this.navSystem.manualTarget = null;
        }

        UI.updateMissionTracker(
            'MISSION 1.3',
            'Travel to Abandoned Ranger Outpost to scavenge fuel & boost thrusters',
            'ABANDONED RANGER OUTPOST',
            this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 12.4,
            'MISSION'
        );

        UI.notify('MISSION UPDATE', 'Destination Set: ABANDONED RANGER OUTPOST', 'info', 4000);
        UI.show('hud');
        UI.show('controls-hint');
        UI.setText('controls-hint', 'CLICK FOR MOUSE | [W/A/S/D] FLY | [SHIFT] BOOST | [F] SCAN | [I] AI LORE | [M] MAP');
    }

    _dockAtRangerOutpost() {
        if (this.ship.docked) return;

        UI.notify('DOCKING', 'Connecting to Ranger Outpost Scavenge Bay...', 'info', 2000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDockingSound();
        }

        this.ship.dock();
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();
        UI.hide('controls-hint');

        const dockingOverlay = document.getElementById('docking-overlay');
        if (dockingOverlay) dockingOverlay.classList.add('visible');

        setTimeout(() => {
            if (dockingOverlay) dockingOverlay.classList.remove('visible');

            const convo = {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Scavenge bay docking confirmed. Outpost emergency power reserves accessible."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Look at this hardware—Mark-IV military boost capacitors, titanium alloy plates, and high-purity deuterium fuel."
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Synchronize the salvaged modules with our damaged ship components to restore hull integrity and boost capacity to 100%."
                    }
                ],
                onEnd: () => {
                    this.openRangerRepairModal();
                }
            };

            this.dialogueSystem.startConversation(convo);
        }, 1200);
    }

    openRangerRepairModal() {
        const modal = document.getElementById('ranger-repair-modal');
        const installBtn = document.getElementById('btn-install-scavenge');
        const feedback = document.getElementById('repair-feedback');
        const closeBtn = document.getElementById('close-repair-btn');

        if (!modal) return;
        modal.style.display = 'block';
        if (feedback) feedback.style.display = 'none';

        const doRepair = () => {
            if (feedback) {
                feedback.style.display = 'block';
                feedback.textContent = 'SYNCHRONIZING MODULES... ALL SYSTEMS 100% OPERATIONAL!';
            }

            // Restore ship stats to 100%
            this.engine.state.ship.hull = 100;
            this.engine.state.ship.fuel = 100;
            this.engine.state.ship.boostMultiplier = 4.5;
            this.engine.state.powerRoutingUnlocked = true;
            if (this.ship) this.ship.powerRoutingUnlocked = true;
            if (this.ship && this.ship.systems) {
                this.ship.systems.repairAll(100);
            }

            if (this.audioManager && this.audioManager.initialized) {
                this.audioManager.playDiscoveryChime();
            }

            // Advance Mission to 1.4
            this.engine.state.mission = '1.4';
            if (this.storyManager) {
                this.storyManager.startChapter1Mission1_4();
            }

            const satPos = this.relaySatellite ? this.relaySatellite.getPosition() : new THREE.Vector3(1950, 110, 650);
            if (this.navSystem) {
                this.navSystem.autoTarget = { name: 'DRIFTING RELAY SATELLITE', pos: satPos, type: 'Satellite' };
                this.navSystem.mode = 'auto';
                this.navSystem.manualTarget = null;
            }

            UI.updateMissionTracker(
                'MISSION 1.4',
                'Align Drifting Relay Satellite and restore station communications',
                'DRIFTING RELAY SATELLITE',
                this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 8.5,
                'MISSION'
            );

            setTimeout(() => {
                modal.style.display = 'none';
                if (installBtn) installBtn.removeEventListener('click', doRepair);
                if (closeBtn) closeBtn.removeEventListener('click', onClose);

                // Undock ship safely into space
                this.ship.docked = false;
                const outpostPos = this.rangerOutpostStation ? this.rangerOutpostStation.getPosition() : (this.rangerOutpost ? this.rangerOutpost.position : new THREE.Vector3(1400, 40, -900));
                this.ship.position.copy(outpostPos).add(new THREE.Vector3(0, 30, 140));
                this.ship.velocity.set(0, 0, -50);
                this.ship._updateMesh();

                this.engine.input.setMode('flight');
                this.engine.input.exitPointerLock();

                UI.notify('UPGRADES INSTALLED', 'Hull & Fuel restored to 100% — Boost Capacitors online!', 'discovery', 5000);
                UI.notify('SUBSYSTEM UNLOCKED', 'Power Routing [1] Engines, [2] Cooling, [3] Sensors, [4] Shields Online!', 'discovery', 6000);
                UI.notify('NEW OBJECTIVE', 'Plot intercept course to Drifting Relay Satellite', 'info', 4000);

                UI.show('hud');
                UI.show('controls-hint');
                UI.setText('controls-hint', 'CLICK TO CAPTURE MOUSE | [W/A/S/D] FLY | [SHIFT] BOOST | [M] STAR MAP');
            }, 1800);
        };

        const onClose = () => {
            modal.style.display = 'none';
            if (installBtn) installBtn.removeEventListener('click', doRepair);
            if (closeBtn) closeBtn.removeEventListener('click', onClose);
            this._undock();
        };

        if (installBtn) {
            installBtn.addEventListener('click', doRepair);
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', onClose);
        }
    }

    _startSatelliteRemotePiloting() {
        if (!this.relaySatellite) return;
        UI.notify('REMOTE UPLINK', 'Quantum link established — Remote drone control ACTIVE', 'info', 3500);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playScanSound();
        }

        // Lock the Milano ship in place during remote piloting
        if (this.ship) {
            this.ship.velocity.set(0, 0, 0);
            this.ship._inputLocked = true; // Custom flag read in ship update
        }

        setTimeout(() => {
            this.dialogueSystem.startConversation({
                speaker: 'FRIDAY [AI]',
                portrait: '\u{1F4A0}',
                nodes: [
                    {
                        text: "Direct remote quantum uplink established. Milano ship locked to station-keeping mode."
                    },
                    {
                        text: "Camera switching to third-person drone view. Use [W/A/S/D] to pilot the satellite into the glowing orbital alignment bracket (radius 20 m)."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '\u{1F9B8}\u200D\u2642\uFE0F',
                        text: "RCS thrusters responding. Milano holding position. Commencing remote orbital burn — I've got the satellite."
                    }
                ],
                onEnd: () => {
                    this.satellitePilotingActive = true;
                    if (this.relaySatellite) this.relaySatellite.remotePiloting = true;
                    // Switch camera to satellite drone view
                    this._satCameraOffset = new THREE.Vector3(0, 12, 28);
                    UI.setText('controls-hint', '[ REMOTE DRONE LINK ] [W/A/S/D] PILOT SATELLITE — ALIGN TO CYAN BRACKET');
                    UI.show('controls-hint');
                }
            });
        }, 800);
    }

    _updateSatelliteRemotePiloting(dt) {
        if (!this.satellitePilotingActive || !this.relaySatellite) return;

        // Keep Milano ship frozen
        if (this.ship) {
            this.ship.velocity.set(0, 0, 0);
            this.ship._inputLocked = true;
        }

        // Read input exclusively for satellite (WASD handling)
        let dx = 0, dz = 0, dy = 0;
        if (this.engine.input.isDown('KeyW') || this.engine.input.isDown('ArrowUp'))    dz -= 1;
        if (this.engine.input.isDown('KeyS') || this.engine.input.isDown('ArrowDown'))  dz += 1;
        if (this.engine.input.isDown('KeyA') || this.engine.input.isDown('ArrowLeft'))  dx -= 1;
        if (this.engine.input.isDown('KeyD') || this.engine.input.isDown('ArrowRight')) dx += 1;
        if (this.engine.input.isDown('Space'))                                          dy += 1;
        if (this.engine.input.isDown('ShiftLeft') || this.engine.input.isDown('KeyC'))  dy -= 1;

        if (this.relaySatellite.applyRemotePiloting) {
            this.relaySatellite.applyRemotePiloting(dx, dy, dz, dt);
        }

        // Camera: smooth third-person trailing camera behind satellite
        if (this.camera && this.relaySatellite) {
            const satPos = this.relaySatellite.group.position;
            const offset = new THREE.Vector3(0, 10.0, 26.0);
            const desiredCam = satPos.clone().add(offset);
            this.camera.position.lerp(desiredCam, dt * 6.0);
            // Look slightly ahead of satellite toward alignment bracket slot
            const lookTarget = satPos.clone().lerp(this.relaySatellite.targetSlot, 0.2);
            lookTarget.y += 2.0;
            this.camera.lookAt(lookTarget);
        }

        const distToSlot = this.relaySatellite.group.position.distanceTo(this.relaySatellite.targetSlot);

        if (distToSlot < 22.0) {
            // Magnetically lock into slot (< 22m)
            this.relaySatellite.group.position.lerp(this.relaySatellite.targetSlot, dt * 8.0);
            if (this.relaySatellite.velocity) {
                this.relaySatellite.velocity.multiplyScalar(0.7);
            }
            this.relaySatellite.inAlignmentSlot = true;
            UI.setText('controls-hint', '🔒 ORBITAL ALIGNMENT LOCKED — PRESS [ Y ] TO ENERGIZE RELAY ARRAY');
            if (this.engine.input.isPressed('KeyY') || this.engine.input.isPressed('KeyE')) {
                this._energizeSatellite();
            }
        } else {
            this.relaySatellite.inAlignmentSlot = false;
            UI.setText('controls-hint', `[ DRONE LINK ] ALIGN SATELLITE TO GLOWING BRACKET — RANGE: ${Math.round(distToSlot)} M`);
        }
    }

    _endSatellitePiloting() {
        this.satellitePilotingActive = false;
        // Restore ship input
        if (this.ship) {
            this.ship._inputLocked = false;
        }
        // Camera returns to normal third-person ship view on next frame (handled by _updateCamera)
        this.engine.input.setMode('flight');
        UI.show('controls-hint');
        UI.setText('controls-hint', '[W/A/S/D] THRUST | [SHIFT] BOOST | [M] MAP');
    }

    _energizeSatellite() {
        if (!this.relaySatellite || this.relaySatellite.energized) return;
        this.relaySatellite.energize(); // Triggers expansive spherical shockwave pulse radiating across system

        // Restore ship control and camera
        this._endSatellitePiloting();

        UI.notify('RELAY ENERGIZED', 'Expansive quantum resonance pulse radiating across Aurelia System!', 'discovery', 5000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        setTimeout(() => {
            this.dialogueSystem.startConversation({
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Relay network synchronized! Expansive spherical shockwave radiating across the Aurelia System. Sector relay grid is now 100% ONLINE."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Telemetry handshake confirmed. Did the pulse reach the Jump Gate?"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Affirmative. Jump Gate AX-7 has received the reactivation handshake. High-energy conduits powered on. Plotting transit course to Gate AX-7."
                    }
                ],
                onEnd: () => {
                    // Power on Gate AX-7
                    if (this.disabledGate) {
                        this.disabledGate.setState('active');
                    }
                    this.engine.state.gateRepaired = true;
                    this.engine.state.mission = '1.5';
                    if (this.storyManager) {
                        this.storyManager.startChapter1Mission1_5();
                    }

                    const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-100, 20, 3800);
                    if (this.navSystem) {
                        this.navSystem.autoTarget = { name: 'GATE AX-7', pos: gatePos, type: 'Jump Chain' };
                        this.navSystem.mode = 'auto';
                        this.navSystem.manualTarget = null;
                    }

                    const distKm = this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 15.0;
                    UI.updateMissionTracker(
                        'MISSION 1.5',
                        'Navigate to Jump Gate AX-7 and transit to Solara',
                        'GATE AX-7',
                        distKm,
                        'MISSION'
                    );

                    UI.notify('RELAY ONLINE', 'Sector network restored — Jump Gate AX-7 activated!', 'discovery', 5000);
                    UI.notify('NEW OBJECTIVE', 'Plot transit course to Jump Gate AX-7', 'info', 4000);
                    UI.setText('controls-hint', 'FLY TO GATE AX-7');
                    if (this.audioManager && this.audioManager.initialized) {
                        this.audioManager.playDiscoveryChime();
                    }
                }
            });
        }, 1200);
    }

    _alignRelaySatellite() {
        this._startSatelliteRemotePiloting();
    }

    _initiateGateJump() {
        if (this._warpSequenceActive) return;
        this._warpSequenceActive = true;

        UI.notify('JUMPCHAIN', 'Gate AX-7 event horizon detected — Engaging jump sequence!', 'discovery', 4000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        // Step 1: Activate gate — cyan energetic rings power on
        if (this.disabledGate) {
            this.disabledGate.setState('active');
        }

        // Step 2: Lock ship controls, push ship forward into gate
        if (this.ship) {
            this.ship._inputLocked = true;
            const forward = this.ship.getForward();
            this.ship.velocity.copy(forward).multiplyScalar(180);
        }

        // Step 3: Build hyperspace overlay
        const warpOverlay = document.createElement('div');
        warpOverlay.id = 'warp-overlay';
        warpOverlay.style.cssText = `
            position: fixed; inset: 0; z-index: 8000;
            background: radial-gradient(ellipse at center, rgba(0,180,255,0) 0%, rgba(0,80,200,0) 30%);
            pointer-events: none; opacity: 0;
            transition: opacity 0.4s ease;
            mix-blend-mode: screen;
        `;
        document.body.appendChild(warpOverlay);

        // Step 4: Hyperspace light streaks canvas
        const streakCanvas = document.createElement('canvas');
        streakCanvas.style.cssText = 'position:fixed;inset:0;z-index:8001;pointer-events:none;mix-blend-mode:screen;';
        streakCanvas.width = window.innerWidth;
        streakCanvas.height = window.innerHeight;
        document.body.appendChild(streakCanvas);
        const sCtx = streakCanvas.getContext('2d');

        // Step 5: Warp title text
        const warpText = document.createElement('div');
        warpText.style.cssText = `
            position: fixed; inset: 0; z-index: 8002;
            display: flex; flex-direction: column;
            align-items: center; justify-content: center;
            pointer-events: none; opacity: 0;
            font-family: 'Orbitron', monospace;
            transition: opacity 0.6s ease;
        `;
        warpText.innerHTML = `
            <div style="color:#00d4ff;font-size:13px;letter-spacing:6px;margin-bottom:12px;">JUMP CHAIN TRANSIT</div>
            <div style="color:#ffffff;font-size:38px;font-weight:900;letter-spacing:4px;text-shadow:0 0 40px #00d4ff,0 0 80px #0066ff;">GATE AX-7</div>
            <div style="color:#00ffcc;font-size:14px;letter-spacing:3px;margin-top:14px;">SLIPSTREAM LOCKED • HYPERSPACE IN TRANSIT</div>
        `;
        document.body.appendChild(warpText);

        let warpT = 0;
        let warpPhase = 0; // 0=approach, 1=flash, 2=hyperspace, 3=white-out
        const streaks = Array.from({ length: 80 }, () => ({
            angle: Math.random() * Math.PI * 2,
            len: 60 + Math.random() * 200,
            speed: 2 + Math.random() * 6,
            alpha: 0.3 + Math.random() * 0.7,
            color: Math.random() > 0.5 ? '#00d4ff' : '#ffffff'
        }));
        const cx = streakCanvas.width / 2, cy = streakCanvas.height / 2;

        const animateWarp = (timestamp) => {
            warpT += 0.025;
            const progress = Math.min(warpT / 4.0, 1.0); // Total 4-second warp sequence

            // Phase transitions
            if (warpT < 1.2) {
                warpPhase = 0; // Approach
            } else if (warpT < 1.8) {
                warpPhase = 1; // Flash
            } else if (warpT < 3.6) {
                warpPhase = 2; // Hyperspace
            } else {
                warpPhase = 3; // White-out
            }

            // Draw streaks
            sCtx.clearRect(0, 0, streakCanvas.width, streakCanvas.height);

            if (warpPhase >= 1) {
                const intensity = warpPhase === 1 ? (warpT - 1.2) / 0.6
                    : warpPhase === 2 ? 1.0
                    : Math.max(0, 1 - (warpT - 3.6) / 0.4);

                streaks.forEach(s => {
                    const speedMult = warpPhase === 2 ? (1 + (warpT - 1.8) * 1.5) : 1.0;
                    const len = s.len * speedMult * intensity;
                    const x1 = cx + Math.cos(s.angle) * 20;
                    const y1 = cy + Math.sin(s.angle) * 20;
                    const x2 = cx + Math.cos(s.angle) * (20 + len);
                    const y2 = cy + Math.sin(s.angle) * (20 + len);
                    sCtx.beginPath();
                    sCtx.moveTo(x1, y1);
                    sCtx.lineTo(x2, y2);
                    sCtx.strokeStyle = s.color;
                    sCtx.globalAlpha = s.alpha * intensity;
                    sCtx.lineWidth = warpPhase === 2 ? 2.5 : 1.5;
                    sCtx.stroke();
                });
                sCtx.globalAlpha = 1.0;
            }

            // Background wash
            const bgAlpha = warpPhase === 0 ? 0
                : warpPhase === 1 ? (warpT - 1.2) / 0.6 * 0.55
                : warpPhase === 2 ? 0.55 + (warpT - 1.8) * 0.1
                : Math.min(1.0, (warpT - 3.6) / 0.4);

            warpOverlay.style.opacity = Math.min(1.0, bgAlpha);
            warpOverlay.style.background = warpPhase === 3
                ? `rgba(255,255,255,${Math.min(1.0, (warpT - 3.6) / 0.4)})`
                : `radial-gradient(ellipse at center, rgba(0,120,255,${bgAlpha * 0.6}) 0%, rgba(0,20,80,${bgAlpha}) 100%)`;

            // Show text in hyperspace
            if (warpPhase === 2 && warpT > 2.2) {
                warpText.style.opacity = Math.min(1.0, (warpT - 2.2) / 0.5).toString();
            }

            // Boost ship velocity
            if (this.ship && warpPhase === 2) {
                const boostVel = this.ship.getForward().multiplyScalar(450 + warpT * 80);
                this.ship.velocity.lerp(boostVel, 0.08);
            }

            if (warpT < 4.0) {
                requestAnimationFrame(animateWarp);
            } else {
                // Clean up overlay elements
                warpOverlay.remove();
                streakCanvas.remove();
                warpText.remove();
                // Fire chapter transition
                this.engine.emit('chapter1-complete');
                this._warpSequenceActive = false;
            }
        };

        // Camera FOV warp compression
        if (this.camera) {
            const compressFov = () => {
                if (!this._warpSequenceActive) return;
                this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 22, 0.04);
                this.camera.updateProjectionMatrix();
                requestAnimationFrame(compressFov);
            };
            setTimeout(compressFov, 1200);
        }

        // Start warp animation after 1.2s of approach
        setTimeout(() => requestAnimationFrame(animateWarp), 800);
    }

    _undock() {
        if (this._isUndocking) return;
        this._isUndocking = true;

        if (this.ship) {
            this.ship.docked = false;
            // Impart forward clearance velocity away from station
            const forward = this.ship.getForward();
            this.ship.velocity.copy(forward).multiplyScalar(40);
        }
        
        if (this.interactionSystem) {
            this.interactionSystem.cooldown = 4.0;
        }

        // Restore input mode and UI
        this.engine.input.setMode('flight');
        this.engine.input.exitPointerLock();

        // Dismiss dialogue and station UI
        if (this.stationInterior) this.stationInterior.exit();
        if (this.dialogueSystem && this.dialogueSystem.isActive()) {
            this.dialogueSystem.endConversation();
        }
        
        const dialoguePanel = document.getElementById('dialogue-panel');
        if (dialoguePanel) dialoguePanel.classList.remove('visible');
        
        const dockingOverlay = document.getElementById('docking-overlay');
        if (dockingOverlay) dockingOverlay.classList.remove('visible');

        UI.show('hud');
        UI.show('controls-hint');
        UI.setText('controls-hint', '[W/A/S/D] THRUST | [SHIFT] BOOST | [SPACE] BRAKE | [M] MAP | [R] COCKPIT');

        // Undock at appropriate position
        const undockPos = this.skyport && this.engine.state.visitedLocations.has('aurelia-skyport')
            ? this.skyport.getDockingPosition().add(new THREE.Vector3(0, 10, 50))
            : (this.observatory ? this.observatory.getDockingPosition().add(new THREE.Vector3(0, 10, 50)) : new THREE.Vector3(0, 0, 0));

        if (this.ship) {
            this.ship.undock(undockPos, new THREE.Quaternion());
        }

        UI.notify('THRUSTERS ONLINE', 'Ship undocked — flight controls active', 'discovery', 4000);
        this._isUndocking = false;
    }

    async _investigateGate() {
        UI.notify('JUMPCHAIN', 'Beginning gate diagnostic...', 'info', 3000);

        if (this.audioManager.initialized) {
            this.audioManager.playScanSound();
        }

        // Permanently unregister gate interaction so it cannot retrigger
        if (this.interactionSystem && typeof this.interactionSystem.unregister === 'function' && this.disabledGate) {
            this.interactionSystem.unregister(this.disabledGate);
        }

        this.cosmicAtlas.discover('spectroscopy');
        await this._sleep(1500);

        UI.notify('ANALYSIS', 'Gate energy signature detected — recording signal coordinates...', 'discovery', 4000);
        await this._sleep(2000);

        this.disabledGate.setState('discovered');
        await this._sleep(1000);

        UI.notify('DISCOVERY', 'Gate frequency aligned! Unknown coordinates logged.', 'discovery', 4000);
        if (this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        await this._sleep(1500);
        this.disabledGate.setState('active');
        this.cosmicAtlas.discover('chronoEchoes');

        this.engine.state.gateRepaired = true;
        this.storyManager.completeObjective('1.9');
        this.storyManager.completeObjective('repair_gate');

        await this._sleep(1000);

        // Play Chapter 1 concluding dialogue (Milano System / Eliran / Claveri)
        const convo = Characters.claveri.getMission1_9(this.engine);
        this.dialogueSystem.startConversation(convo);
    }

    async _startChapter4() {
        this.engine.state.chapter = 4;
        this.engine.state.location = 'AURELIA SYSTEM - RESOLUTION';
        await UI.showChapterTitle(4, 'THE CHOICE', 4000);

        await this._sleep(1000);

        const choiceConvo = {
            speaker: 'ELYRAAN CONSTRUCT',
            portrait: '⬢',
            nodes: [
                {
                    text: 'The hostiles have been neutralized. You have proven yourself capable, pilot. But now, the true test remains.'
                },
                {
                    text: 'The Jumpchain network is fracturing. The energy cascade will consume this system unless drastic measures are taken.'
                },
                {
                    text: 'You have control of the primary conduit. You must make a choice: Shut down the network completely, severing Aurelia from the galaxy forever, or attempt to stabilize the flow, risking total annihilation if you fail.',
                    choices: [
                        {
                            text: 'SHUT DOWN THE NETWORK. It\'s the only way to ensure survival.',
                            flag: 'networkShutDown',
                            value: true,
                            consequence: (engine) => {
                                UI.showConsequence('NETWORK SEVERED. AURELIA IS ISOLATED.');
                                setTimeout(() => {
                                    UI.notify('ENDING', 'You chose survival at the cost of connection. The stars are quiet now.', 'info', 10000);
                                    setTimeout(() => location.reload(), 10000);
                                }, 3000);
                            },
                            consequenceText: 'The galaxy will remember: you chose safety over progress.'
                        },
                        {
                            text: 'STABILIZE THE NETWORK. We cannot abandon the stars.',
                            flag: 'networkStabilized',
                            value: true,
                            consequence: (engine) => {
                                UI.showConsequence('NETWORK STABILIZED. A NEW ERA BEGINS.');
                                setTimeout(() => {
                                    UI.notify('ENDING', 'You risked everything to keep the paths open. The galaxy awaits.', 'success', 10000);
                                    setTimeout(() => location.reload(), 10000);
                                }, 3000);
                            },
                            consequenceText: 'The galaxy will remember: you chose hope over fear.'
                        }
                    ]
                }
            ],
            onEnd: (engine) => {
                this.storyManager.completeObjective('decide_fate');
            }
        };

        this.dialogueSystem.startConversation(choiceConvo);
    }

    _initNavigationPath(scene) {
        // Spider-Man 2 Style Holographic Gliding Rings Navigation Tunnel
        this.navGlideRings = new NavGlideRings(scene, 16);
    }

    _updateNavigation(dt, camera) {
        if (!this.ship) return;

        const minimap = document.getElementById('hud-minimap');
        if (minimap && minimap.style.display !== 'flex') {
            minimap.style.display = 'flex';
            minimap.classList.add('visible');
        }

        const activeTarget = this.navSystem ? this.navSystem.getActiveTarget() : null;
        if (activeTarget && activeTarget.pos && this.ship) {
            const distUnits = this.ship.getPosition().distanceTo(activeTarget.pos);
            const distFormatted = `${Math.round(distUnits)} M`;

            const targetLabelEl = document.getElementById('minimap-target');
            if (targetLabelEl) {
                targetLabelEl.textContent = `NAV: ${activeTarget.name} [${distFormatted}]`;
            }
            const distTrackerEl = document.getElementById('mt-dest-dist');
            if (distTrackerEl) {
                distTrackerEl.textContent = distFormatted;
                distTrackerEl.style.fontFamily = "'Share Tech Mono', monospace, 'Courier New'";
                distTrackerEl.style.fontWeight = '700';
            }
        }

        const shipPos = this.ship.getPosition();
        const shipForward = this.ship.getForward();

        // Determine primary active objective target from NavigationSystem
        const defaultSkyportPos = this.skyport ? this.skyport.getPosition() : new THREE.Vector3(200, 170, 1460);
        const defaultTargetPos = (this.engine.state.mission === '1.1') ? defaultSkyportPos : (this.observatory ? this.observatory.getPosition() : (this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(0, 0, 0)));
        let targetPos = activeTarget && activeTarget.pos ? activeTarget.pos : defaultTargetPos;
        let targetName = activeTarget && activeTarget.name ? activeTarget.name : (this.engine.state.mission === '1.1' ? 'AURELIA SKYPORT' : 'THE OBSERVATORY');
        let targetColor = (activeTarget && activeTarget.type === 'Structure') ? 'cyan' : 'gold';

        // 1. Update Spider-Man 2 Holographic Gliding Rings Navigation Guide
        if (this.navGlideRings) {
            const hexColor = targetColor === 'gold' ? 0xffd700 : (targetColor === 'green' ? 0x00ff88 : 0x00f0ff);
            this.navGlideRings.update(
                dt,
                this.ship,
                shipPos,
                targetPos,
                hexColor,
                this.audioManager,
                () => {
                    UI.showConsequence('⚡ SLIPSTREAM GLIDE BOOST +20%');
                    UI.triggerSlipstream();
                    if (camera) {
                        camera.fov = 68;
                        camera.updateProjectionMatrix();
                    }
                }
            );
        }

        // 2. Render 2D Holographic Minimap Radar
        const canvas = document.getElementById('minimap-canvas');
        if (canvas) {
            const ctx = canvas.getContext('2d');
            const w = canvas.width;
            const h = canvas.height;
            const cx = w / 2;
            const cy = h / 2;
            const radarRadius = w / 2 - 6;
            const scale = radarRadius / 5000; // 5000m range

            ctx.clearRect(0, 0, w, h);

            // Radar rings
            ctx.strokeStyle = 'rgba(0, 212, 255, 0.18)';
            ctx.lineWidth = 1;
            for (let r of [radarRadius * 0.33, radarRadius * 0.66, radarRadius]) {
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Radar crosshairs (N, S, E, W)
            ctx.strokeStyle = 'rgba(0, 212, 255, 0.12)';
            ctx.beginPath();
            ctx.moveTo(cx, cy - radarRadius);
            ctx.lineTo(cx, cy + radarRadius);
            ctx.moveTo(cx - radarRadius, cy);
            ctx.lineTo(cx + radarRadius, cy);
            ctx.stroke();

            // Animated Radar Sweep
            this.navSweepAngle = (this.navSweepAngle || 0) + dt * 2.5;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(this.navSweepAngle);
            const sweepGrad = ctx.createLinearGradient(0, 0, radarRadius, 0);
            sweepGrad.addColorStop(0, 'rgba(0, 212, 255, 0)');
            sweepGrad.addColorStop(1, 'rgba(0, 212, 255, 0.28)');
            ctx.fillStyle = sweepGrad;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, radarRadius, 0, 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Function to project world XZ relative to ship onto radar
            const drawBlip = (worldPos, color, size, label, isTarget) => {
                const dx = worldPos.x - shipPos.x;
                const dz = worldPos.z - shipPos.z;
                const bx = cx + dx * scale;
                const by = cy + dz * scale;

                const distFromCenter = Math.sqrt((bx - cx) ** 2 + (by - cy) ** 2);
                const clampedDist = Math.min(distFromCenter, radarRadius - 4);
                const angle = Math.atan2(by - cy, bx - cx);
                const finalX = cx + Math.cos(angle) * clampedDist;
                const finalY = cy + Math.sin(angle) * clampedDist;

                ctx.fillStyle = color;
                ctx.shadowColor = color;
                ctx.shadowBlur = 6;
                ctx.beginPath();
                ctx.arc(finalX, finalY, size, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;

                if (isTarget) {
                    // Target indicator ring
                    ctx.strokeStyle = color;
                    ctx.beginPath();
                    ctx.arc(finalX, finalY, size + 3, 0, Math.PI * 2);
                    ctx.stroke();
                }

                if (label && clampedDist < radarRadius - 8) {
                    ctx.fillStyle = 'rgba(255,255,255,0.75)';
                    ctx.font = '8px monospace';
                    ctx.fillText(label, finalX + 5, finalY + 3);
                }
            };

            // Draw Sun & Planets
            if (this.aureliaSystem) {
                drawBlip(new THREE.Vector3(0, 0, 0), '#ffe080', 4, 'AURELIA', false);
                this.aureliaSystem.getAllBodies().forEach(b => {
                    drawBlip(b.getPosition(), '#aa88ff', 3, b.getName(), false);
                });
            }

            // Draw Skyport
            if (this.skyport) {
                drawBlip(this.skyport.getPosition(), '#00f0ff', 4, 'SKYPORT', targetName.includes('SKYPORT'));
            }

            // Draw Observatory
            if (this.observatory) {
                drawBlip(this.observatory.getPosition(), '#00ff88', 3, 'OBS', targetName.includes('OBSERVATORY'));
            }

            // Draw Ranger Outpost
            if (this.rangerOutpost) {
                drawBlip(this.rangerOutpost.position, '#ffaa00', 3.5, 'RANGER', targetName.includes('RANGER'));
            }

            // Draw Gate AX-7
            if (this.disabledGate) {
                drawBlip(this.disabledGate.getPosition(), '#ffd700', 4.5, 'GATE AX-7', targetName.includes('GATE'));
            }

            // Draw Ship player marker at center
            ctx.save();
            ctx.translate(cx, cy);
            const shipAngle = Math.atan2(shipForward.x, -shipForward.z);
            ctx.rotate(shipAngle);
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.lineTo(4, 5);
            ctx.lineTo(0, 3);
            ctx.lineTo(-4, 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // 3. Screen-Space 3D Waypoint Brackets
        const waypointsContainer = document.getElementById('hud-waypoints');
        if (waypointsContainer && camera) {
            const waypoints = [
                { 
                    pos: this.disabledGate ? this.disabledGate.getPosition() : null, 
                    name: 'GATE AX-7', 
                    isTarget: targetName.includes('GATE'), 
                    color: 'gold' 
                },
                { 
                    pos: this.skyport ? this.skyport.getPosition() : null, 
                    name: 'AURELIA SKYPORT', 
                    isTarget: targetName.includes('SKYPORT'), 
                    color: 'cyan' 
                },
                { 
                    pos: this.observatory ? this.observatory.getPosition() : null, 
                    name: 'THE OBSERVATORY', 
                    isTarget: targetName.includes('OBSERVATORY'), 
                    color: 'gold' 
                },
                { 
                    pos: this.rangerOutpost ? this.rangerOutpost.position : null, 
                    name: 'RANGER OUTPOST', 
                    isTarget: targetName.includes('RANGER'), 
                    color: 'gold' 
                },
                {
                    pos: this.relaySatellite ? this.relaySatellite.getPosition() : null,
                    name: 'RELAY SATELLITE',
                    isTarget: targetName.includes('SATELLITE') || targetName.includes('RELAY'),
                    color: 'cyan'
                }
            ].filter(w => w.pos !== null);

            let html = '';
            const widthHalf = window.innerWidth / 2;
            const heightHalf = window.innerHeight / 2;

            for (const wp of waypoints) {
                const dist = Math.round(shipPos.distanceTo(wp.pos));
                if (dist < 45) continue; // too close

                const tempV = wp.pos.clone().project(camera);
                // Check if in front of camera
                if (tempV.z < 1) {
                    const screenX = (tempV.x * widthHalf) + widthHalf;
                    const screenY = -(tempV.y * heightHalf) + heightHalf;

                    // Clamped within screen bounds
                    const margin = 50;
                    const clampedX = Math.max(margin, Math.min(window.innerWidth - margin, screenX));
                    const clampedY = Math.max(margin, Math.min(window.innerHeight - margin, screenY));
                    const distStr = `${Math.round(dist)} M`;

                    html += `
                        <div class="hud-waypoint-bracket" style="left:${clampedX}px;top:${clampedY}px;">
                            <div class="waypoint-box ${wp.color}"></div>
                            <div class="waypoint-label ${wp.color}">${wp.name}</div>
                            <div class="waypoint-dist" style="font-family:'Share Tech Mono',monospace;font-weight:700;">${distStr}</div>
                        </div>
                    `;
                }
            }
            waypointsContainer.innerHTML = html;
        }
    }

    _getAllCelestialTargets() {
        const targets = [];
        // 1. Aurelia Primary Star
        const starPos = (this.aureliaSystem && this.aureliaSystem.star) 
            ? this.aureliaSystem.star.position.clone() 
            : new THREE.Vector3(0, 0, 0);
        targets.push({
            id: 'aurelia_star',
            name: 'AURELIA PRIMARY STAR',
            pos: starPos,
            classification: 'G2V YELLOW DWARF',
            semiMajorAxis: 'System Barycenter (0.0 AU)',
            period: 'Galactic Standard: 230 Myr',
            mass: '1.04 Solar Masses (333,000 M⊕)',
            gravity: '274.0 m/s² (28.0 g)',
            temp: '5,780 K',
            atmosphere: 'Corona / Radiant Helium-Hydrogen Plasma',
            lore: 'Luminous heart of the Aurelia Sector. Emits stable G-type spectral energy flux and radiant solar winds.'
        });

        // 2. Planets and Moons from aureliaSystem
        if (this.aureliaSystem && typeof this.aureliaSystem.getAllBodies === 'function') {
            const bodies = this.aureliaSystem.getAllBodies();
            bodies.forEach(body => {
                const bCfg = body.config || {};
                const bScan = bCfg.scanData || {};
                const bName = body.getName ? body.getName() : (bCfg.name || 'Celestial Body');
                const bPos = body.getPosition ? body.getPosition() : (body.group ? body.group.position.clone() : new THREE.Vector3());

                let typeStr = bScan.type;
                if (!typeStr) {
                    if (bCfg.type === 'gas') typeStr = 'Gas Giant (Ringed)';
                    else if (bCfg.type === 'ice') typeStr = 'Ice Giant';
                    else if (bCfg.type === 'rocky') typeStr = 'Terrestrial World';
                    else if (bCfg.type === 'ocean') typeStr = 'Ocean World';
                    else if (bCfg.type === 'dark_network') typeStr = 'Anomalous Dark Body';
                    else typeStr = 'Planetary Body';
                }

                const orbitR = bCfg.orbitRadius || Math.round(bPos.length());
                const semiMajorStr = `${(orbitR / 1000).toFixed(2)} AU (${orbitR} m)`;
                const speed = bCfg.orbitSpeed || 0.002;
                const periodDays = Math.round(360 / (speed * 100));
                const periodStr = `${periodDays} Standard Days`;

                const massStr = bScan.mass || (bCfg.type === 'gas' ? '142 M⊕' : '1.0 M⊕');
                let gravStr = bScan.surfaceGravity || bScan.gravity;
                if (!gravStr) {
                    gravStr = bCfg.type === 'gas' ? '10.44 m/s² (1.06 g)' : '9.81 m/s² (1.00 g)';
                }

                const tempStr = bScan.temperature || '-120°C';
                const atmoStr = bScan.atmosphere || 'Trace Exosphere';
                const loreStr = bScan.note || bScan.lore || `Celestial body ${bName} orbiting Aurelia primary star.`;

                targets.push({
                    id: `body_${bName.toLowerCase().replace(/\s+/g, '_')}`,
                    name: bName.toUpperCase(),
                    pos: bPos,
                    classification: typeStr.toUpperCase(),
                    semiMajorAxis: semiMajorStr,
                    period: periodStr,
                    mass: massStr,
                    gravity: gravStr,
                    temp: tempStr,
                    atmosphere: atmoStr,
                    lore: loreStr
                });
            });
        }

        // 3. Gate AX-7
        const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-100, 20, 3800);
        targets.push({
            id: 'gate_ax7',
            name: 'JUMP GATE AX-7 (INACTIVE)',
            pos: gatePos,
            classification: 'TRANSIT GATEWAY',
            semiMajorAxis: '3.80 AU Asteroid Belt Corridor',
            period: 'Non-Orbital Anchored',
            mass: '3.4 × 10^7 Metric Tons',
            gravity: '0.02 m/s²',
            temp: '-180°C',
            atmosphere: 'Vacuum / Quantum Phase Boundary',
            lore: 'A dormant interstellar Jumpchain gateway. Connects Aurelia to outer rim star networks. Quantum encryption currently locks the relay.'
        });

        // 4. Aurelia Skyport
        const skyportPos = this.skyport ? this.skyport.getPosition() : new THREE.Vector3(200, 170, 1460);
        targets.push({
            id: 'skyport',
            name: 'AURELIA SKYPORT',
            pos: skyportPos,
            classification: 'ORBITAL STATION',
            semiMajorAxis: '1.46 AU High Orbit',
            period: 'Stationary Geosynchronous',
            mass: '1.8 × 10^8 Metric Tons',
            gravity: '0.38 g (Centrifugal Habitat)',
            temp: '21°C (Internal)',
            atmosphere: 'Pressurized N2/O2 (Habitats) / Vacuum (Exterior)',
            lore: 'Decommissioned deep-space logistics and refueling hub. Abandoned during the sector evacuation decades ago.'
        });

        // 5. Observatory
        if (this.observatory) {
            targets.push({
                id: 'observatory',
                name: 'THE OBSERVATORY',
                pos: this.observatory.getPosition(),
                classification: 'RESEARCH ARRAY',
                semiMajorAxis: '5.20 AU Deep Sector Horizon',
                period: 'Non-Orbital Anchored',
                mass: '4.2 × 10^7 Metric Tons',
                gravity: '0.15 g',
                temp: '-165°C',
                atmosphere: 'Vacuum',
                lore: 'Long-range astrophysical sensor installation outfitted with high-aperture electro-mechanical telescopes.'
            });
        }

        return targets;
    }

    getBestShipScanTarget() {
        if (!this.ship) return null;
        const shipPos = this.ship.getPosition();
        const shipForward = this.ship.getForward();
        const targets = this._getAllCelestialTargets();

        let best = null;
        let highestScore = -Infinity;

        targets.forEach(t => {
            const toTarget = t.pos.clone().sub(shipPos);
            const dist = toTarget.length();
            if (dist < 0.1) return;
            toTarget.normalize();

            const dot = shipForward.dot(toTarget); // 1.0 = directly in front of ship
            // Detect targets in front cone (dot > 0.25) up to 80,000m, or close proximity (< 4000m)
            if (dot > 0.25 || dist < 4000) {
                const alignWeight = Math.max(0, dot) * 120;
                const proxWeight = Math.max(0, (60000 - dist) / 500);
                const score = alignWeight * 2 + proxWeight;
                if (score > highestScore) {
                    highestScore = score;
                    best = t;
                }
            }
        });

        // Fallback: target active in NavSystem
        if (!best && this.navSystem && this.navSystem.getActiveTarget()) {
            const navT = this.navSystem.getActiveTarget();
            best = targets.find(t => t.name === navT.name || t.id === navT.id) || {
                name: navT.name,
                pos: navT.pos,
                classification: navT.type || 'NAV TARGET',
                mass: 'Telemetry Recorded',
                gravity: '1.00 g',
                temp: 'Stable',
                atmosphere: 'Standard Stellar Flux',
                lore: `${navT.name} coordinates synchronized in navigation memory.`
            };
        }

        return best;
    }

    scanCurrentShipTarget() {
        const target = this.getBestShipScanTarget();
        if (!target) {
            UI.notify('SCANNER OFFLINE', 'No celestial body in sensor reticle. Aim towards a planet and press [F].', 'warning', 3000);
            return;
        }

        this.lastScannedTarget = target;
        this.engine.state.scannedObjects.add(target.name);

        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playScanSound();
            setTimeout(() => {
                if (this.audioManager && this.audioManager.initialized) {
                    this.audioManager.playDiscoveryChime();
                }
            }, 350);
        }

        // Quick scanner sweep pulse HUD effect
        const overlay = document.getElementById('scan-overlay');
        if (overlay) {
            overlay.classList.add('active');
            setTimeout(() => overlay.classList.remove('active'), 1200);
        }

        const coordsStr = `[${Math.round(target.pos.x)}, ${Math.round(target.pos.y)}, ${Math.round(target.pos.z)}]`;
        const dossierData = {
            name: target.name,
            type: target.classification,
            mass: target.mass,
            gravity: target.gravity || '1.00 g',
            temperature: target.temp,
            atmosphere: target.atmosphere || 'Standard Stellar Flux',
            coordinates: coordsStr,
            orbitalPeriod: target.period || 'Synchronous',
            lore: target.lore || `${target.name} telemetry synchronized with ship mainframe.`
        };

        // Slide out Scanned Telemetry Dossier Panel & archive to database
        if (this.scanningSystem && typeof this.scanningSystem.showScannedDossier === 'function') {
            this.scanningSystem.showScannedDossier(dossierData);
        } else {
            this.engine.state.scannedDatabase = this.engine.state.scannedDatabase || {};
            this.engine.state.scannedDatabase[target.name] = dossierData;
        }

        // Ensure dossier button is connected
        const loreBtn = document.getElementById('dossier-lore-btn');
        if (loreBtn) {
            loreBtn.onclick = (e) => {
                e.stopPropagation();
                this.triggerHelixLoreAnalysis(target);
            };
        }

        UI.notify('PLANETARY SCAN COMPLETE', `${target.name} telemetry locked — Press [ I ] for AI Historical Lore Analysis`, 'discovery', 5000);
        FridayVoice.speak(`Telemetry locked for ${target.name}. Press I to initiate historical lore analysis.`);
    }

    triggerShipLoreAnalysis() {
        const target = this.lastScannedTarget || this.getBestShipScanTarget() || (this.navSystem && this.navSystem.getActiveTarget());
        if (target) {
            this.triggerHelixLoreAnalysis(target);
        } else {
            UI.notify('ANALYSIS OFFLINE', 'No celestial body scanned. Point ship toward a planet and press [F] first.', 'info', 3000);
        }
    }

    triggerHelixLoreAnalysis(target) {
        // If called without argument, use currently active scanned or telescope target
        const t = target || this.lastScannedTarget || this.activeTelescopeTarget;
        if (!t) {
            UI.notify('ANALYSIS FAILED', 'No celestial target locked in reticle', 'warning', 2500);
            return;
        }

        // Remove existing lore panel if present
        const existing = document.getElementById('helix-lore-panel');
        if (existing) { 
            FridayVoice.stop();
            existing.remove(); 
            return; 
        }

        const panel = document.createElement('div');
        panel.id = 'helix-lore-panel';
        panel.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 620px;
            max-height: 75vh;
            background: linear-gradient(135deg, rgba(0,8,22,0.97) 0%, rgba(0,20,50,0.97) 100%);
            border: 1px solid #00d4ff;
            border-radius: 8px;
            padding: 28px 30px;
            color: #e0f7ff;
            font-family: 'Share Tech Mono', 'Courier New', monospace;
            font-size: 13px;
            line-height: 1.7;
            z-index: 9999;
            box-shadow: 0 0 60px rgba(0,180,255,0.25), 0 0 10px rgba(0,100,200,0.5) inset;
            overflow-y: auto;
            animation: lorePanelIn 0.35s ease;
        `;

        const lore = t.lore || `${t.name} — No historical lore on record. FRIDAY archives incomplete for this region of space.`;
        const classification = t.classification || t.type || 'UNKNOWN CLASSIFICATION';
        const name = t.name || 'UNKNOWN OBJECT';

        panel.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px;">
                <div>
                    <div style="color:#00d4ff; font-size:10px; letter-spacing:3px; font-weight:700; margin-bottom:4px;">FRIDAY // AI HISTORICAL LORE ANALYSIS</div>
                    <div style="color:#ffd700; font-size:15px; font-weight:700; letter-spacing:1px;">${name}</div>
                    <div style="color:#00ffcc; font-size:11px; margin-top:3px; letter-spacing:2px;">${classification}</div>
                </div>
                <button id="close-lore-panel" style="
                    background: none;
                    border: 1px solid #00d4ff;
                    color: #00d4ff;
                    padding: 4px 10px;
                    cursor: pointer;
                    font-family: monospace;
                    font-size: 12px;
                    border-radius: 3px;
                    flex-shrink: 0;
                    margin-left: 14px;
                ">[ × CLOSE ]</button>
            </div>
            <hr style="border-color: rgba(0,212,255,0.25); margin-bottom:14px;">
            <div style="color:#aaddff; font-size:12px; letter-spacing:1px; margin-bottom:8px;">◈ ARCHIVAL ANALYSIS — SECTOR DATABASE RECORD</div>
            <div style="color:#d0f0ff; line-height:1.85; white-space:pre-wrap;">${lore}</div>
            <hr style="border-color: rgba(0,212,255,0.25); margin-top:16px; margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="color:#00d4ff; font-size:10px; letter-spacing:1px;">[ PRESS I OR ESC TO DISMISS ]</div>
                <div style="color:#005577; font-size:11px; letter-spacing:1px; text-align:right;">FRIDAY SENTINEL AI v4.1 — AURELIA SECTOR ARCHIVES</div>
            </div>
        `;

        // Inject keyframe animation if not already present
        if (!document.getElementById('lore-panel-style')) {
            const style = document.createElement('style');
            style.id = 'lore-panel-style';
            style.textContent = `
                @keyframes lorePanelIn {
                    from { opacity: 0; transform: translate(-50%, -52%) scale(0.95); }
                    to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
                }
            `;
            document.head.appendChild(style);
        }

        document.body.appendChild(panel);

        const closeLore = () => {
            FridayVoice.stop();
            if (panel.parentNode) panel.remove();
            window.removeEventListener('keydown', onLoreKey);
        };

        const onLoreKey = (e) => {
            if (e.code === 'KeyI' || e.code === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closeLore();
            }
        };

        window.addEventListener('keydown', onLoreKey);

        const closeBtn = document.getElementById('close-lore-panel');
        if (closeBtn) {
            closeBtn.onclick = (e) => {
                e.stopPropagation();
                closeLore();
            };
        }

        // Auto-dismiss after 30 seconds if left open
        setTimeout(() => { closeLore(); }, 30000);

        // FRIDAY voice speech synthesis & notification
        UI.notify('FRIDAY // LORE ANALYSIS', `Historical records retrieved: ${name}`, 'discovery', 3500);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        // Speak lore via FRIDAY AI Voice
        FridayVoice.speak(lore);
    }

    _getOrCreateFrostVignette() {
        let el = document.getElementById('frost-hazard-vignette');
        if (!el) {
            el = document.createElement('div');
            el.id = 'frost-hazard-vignette';
            el.style.cssText = `
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 7500;
                opacity: 0;
                transition: opacity 0.3s ease;
                background: radial-gradient(ellipse at center, rgba(0,210,255,0) 40%, rgba(130,230,255,0.25) 75%, rgba(180,245,255,0.7) 100%);
                box-shadow: inset 0 0 120px rgba(0,225,255,0.8), inset 0 0 40px rgba(255,255,255,0.5);
            `;
            document.body.appendChild(el);
        }
        return el;
    }

    _triggerSolarDeath() {
        if (this._shipExploded) return;
        this._shipExploded = true;

        this.engine.state.ship.heat = 100;
        this.engine.state.ship.hull = 0;
        this.engine.state.ship.shields = 0;

        if (this.ship) {
            this.ship._inputLocked = true;
            this.ship.velocity.set(0, 0, 0);
            if (this.ship.mesh) this.ship.mesh.visible = false;
            if (this.ship.thrusterGroup) this.ship.thrusterGroup.visible = false;
        }

        // Spawn fiery explosion debris
        this._spawnExplosionDebris(this.ship.getPosition());

        if (this.audioManager && this.audioManager.initialized) {
            if (typeof this.audioManager.playExplosionSound === 'function') {
                this.audioManager.playExplosionSound();
            } else if (typeof this.audioManager.playAlarm === 'function') {
                this.audioManager.playAlarm(1.5);
            }
        }

        // Display Red Modal: MISSION FAILED: SHIP INCINERATED BY SOLAR FLARE
        this._showMissionFailedModal('MISSION FAILED: SHIP INCINERATED BY SOLAR FLARE');
    }

    _spawnExplosionDebris(pos) {
        if (this._explosionGroup) {
            this.engine.scene.remove(this._explosionGroup);
        }
        this._explosionGroup = new THREE.Group();
        const debrisCount = 60;
        const geo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xff3b00,
            transparent: true,
            opacity: 0.95
        });

        this._debrisList = [];
        for (let i = 0; i < debrisCount; i++) {
            const m = new THREE.Mesh(geo, mat.clone());
            m.position.copy(pos);
            const vel = new THREE.Vector3(
                (Math.random() - 0.5) * 70,
                (Math.random() - 0.5) * 70,
                (Math.random() - 0.5) * 70
            );
            this._debrisList.push({ mesh: m, vel: vel, rot: new THREE.Vector3(Math.random() * 4, Math.random() * 4, Math.random() * 4) });
            this._explosionGroup.add(m);
        }

        const light = new THREE.PointLight(0xff7700, 8.0, 300);
        light.position.copy(pos);
        this._explosionGroup.add(light);
        this._explosionLight = light;

        this.engine.scene.add(this._explosionGroup);
    }

    _showMissionFailedModal(reasonText) {
        let modal = document.getElementById('mission-failed-modal');
        if (modal) modal.remove();

        modal = document.createElement('div');
        modal.id = 'mission-failed-modal';
        modal.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(18, 0, 0, 0.88);
            backdrop-filter: blur(8px);
            font-family: 'Share Tech Mono', 'Courier New', monospace;
            animation: fadeInFail 0.4s ease;
        `;

        modal.innerHTML = `
            <div style="
                max-width: 580px;
                width: 90%;
                background: linear-gradient(135deg, rgba(40, 0, 0, 0.95) 0%, rgba(20, 0, 0, 0.98) 100%);
                border: 2px solid #ff2222;
                border-radius: 8px;
                box-shadow: 0 0 50px rgba(255, 30, 30, 0.5), inset 0 0 20px rgba(255, 0, 0, 0.2);
                padding: 36px 32px;
                text-align: center;
                color: #ffffff;
            ">
                <div style="color: #ff3333; font-size: 13px; letter-spacing: 4px; font-weight: bold; margin-bottom: 8px;">◈ CATASTROPHIC HULL COMPROMISE ◈</div>
                <div style="color: #ff5555; font-size: 20px; font-weight: 900; letter-spacing: 2px; margin-bottom: 16px;">${reasonText}</div>
                <div style="color: #ffaaaa; font-size: 13px; line-height: 1.6; margin-bottom: 28px;">
                    Solar corona thermal limits exceeded. Kinetic shielding and emergency bulkheads vaporized. The Milano was incinerated in the stellar corona.
                </div>
                <button id="respawn-checkpoint-btn" style="
                    background: linear-gradient(90deg, #ff2222 0%, #aa0000 100%);
                    border: 1px solid #ff6666;
                    border-radius: 4px;
                    color: #ffffff;
                    padding: 14px 32px;
                    font-family: inherit;
                    font-size: 14px;
                    font-weight: bold;
                    letter-spacing: 2px;
                    cursor: pointer;
                    box-shadow: 0 0 25px rgba(255, 0, 0, 0.6);
                    transition: all 0.2s ease;
                ">RESPAWN AT CHECKPOINT</button>
            </div>
        `;

        document.body.appendChild(modal);

        const btn = document.getElementById('respawn-checkpoint-btn');
        if (btn) {
            btn.onclick = () => this._respawnAtCheckpoint();
        }
    }

    _respawnAtCheckpoint() {
        const modal = document.getElementById('mission-failed-modal');
        if (modal) modal.remove();

        // Clear explosion debris
        if (this._explosionGroup) {
            this.engine.scene.remove(this._explosionGroup);
            this._explosionGroup = null;
            this._debrisList = [];
        }

        // Restore ship stats
        this.engine.state.ship.hull = 100;
        this.engine.state.ship.shields = 100;
        this.engine.state.ship.heat = 0;
        this.engine.state.ship.fuel = 100;
        this._shipExploded = false;

        // Reposition ship to safe checkpoint near Skyport (0, 50, 950)
        const safePos = this.skyport ? this.skyport.getPosition().clone().add(new THREE.Vector3(0, 20, 180)) : new THREE.Vector3(0, 50, 950);
        if (this.ship) {
            this.ship.position.copy(safePos);
            this.ship.velocity.set(0, 0, 0);
            this.ship._inputLocked = false;
            if (this.ship.mesh) this.ship.mesh.visible = true;
            if (this.ship.thrusterGroup) this.ship.thrusterGroup.visible = true;
            this.ship._updateMesh();
        }

        UI.notify('CHECKPOINT RESTORED', 'Milano reconstructed at Aurelia Skyport safety cordon.', 'discovery', 4000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }
    }

    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// ── LAUNCH ─────────────────────────────────────────────────
function launchNovaFall() {
    try {
        if (!window.novafall) {
            window.novafall = new NovaFallGame();
        }
    } catch (e) {
        console.error('NovaFall Launch Error:', e);
        const errDiv = document.createElement('div');
        errDiv.style.cssText = 'position:fixed;top:20px;left:20px;right:20px;padding:20px;background:rgba(200,20,20,0.9);color:#fff;font-family:monospace;z-index:99999;border-radius:4px;border:1px solid #ff4444;white-space:pre-wrap;';
        errDiv.textContent = 'Failed to bootstrap NOVA//FALL:\n' + e.message + '\n' + e.stack;
        document.body.appendChild(errDiv);
        const loadingEl = document.getElementById('loading-screen');
        if (loadingEl) loadingEl.classList.add('hidden');
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', launchNovaFall);
} else {
    launchNovaFall();
}
