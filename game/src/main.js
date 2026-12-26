// ═══════════════════════════════════════════════════════════
// NOVA//FALL — THE JUMPCHAIN
// Main Entry Point — Game Bootstrap & Scene Orchestration
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { GameEngine, GameState, UI, MathUtils as MU } from './core/engine.js';
import { ShipController } from './gameplay/ship.js?v=20261226-4';
import { AureliaSystem, BinarySectorSystem, createOrbitLine, createWaypointMarker, NavGlideRings, createStarfield, createDeepSpaceDome, createNebula, createMoon, createStrangeSignal, createAbandonedRelay, createFirstAnomaly, createThreeSignalMarkers } from './world/space.js?v=20261226-6';
import { JumpchainGate, JumpSequence, GateActivation } from './gameplay/jumpchain.js?v=20261225-7';
import { AureliaSkyport, Observatory, InteractionSystem, StationInterior, RangerOutpostStation, CommunicationRelaySatellite, SolarPowerPlant } from './world/world.js?v=20261225-7';
import { ScanningSystem, CosmicAtlas, TelescopeSystem } from './gameplay/science.js';
import { DialogueSystem, StoryManager, Characters } from './story/narrative.js?v=20261226-4';
import { AudioManager, MusicSystem, FridayVoice } from './core/audio.js';
import { SaveSystem, ConsequenceTracker } from './core/systems.js';
import { Chapter0Scene } from './story/chapter0.js?v=20261226-6';
import { CombatSystem } from './gameplay/combat.js';
import { ShipRepair2DMiniGame } from './gameplay/shipRepair2D.js';
import { SolarPlantMiniGame } from './gameplay/solarPlantMiniGames.js?v=20261224-12';
import { Chapter2MiniGame } from './gameplay/chapter2MiniGames.js?v=20261225-8';
import { Chapter3SectorSystem } from './world/chapter3Sector.js?v=20261226-5';
import { Chapter3GateMiniGame, Chapter3CombatSystem } from './gameplay/chapter3Combat.js?v=20261226-5';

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
                const outpostPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.rangerOutpostStation ? this.engine.gameInstance.rangerOutpostStation.getPosition() : (this.engine && this.engine.gameInstance && this.engine.gameInstance.rangerOutpost ? this.engine.gameInstance.rangerOutpost.position : new THREE.Vector3(3810, 40, -2200));
                this.autoTarget = { name: 'ABANDONED RANGER OUTPOST', pos: outpostPos, type: 'Structure' };
                return;
            }
            if (mission === '1.3') {
                const satPos = this.engine && this.engine.gameInstance && this.engine.gameInstance.relaySatellite ? this.engine.gameInstance.relaySatellite.getPosition() : new THREE.Vector3(1950, 110, 650);
                this.autoTarget = { name: 'DRIFTING RELAY SATELLITE', pos: satPos, type: 'Satellite' };
                return;
            }
            if (mission === '1.4') {
                const plants = this.engine && this.engine.gameInstance && this.engine.gameInstance.solarPlants;
                const nextP = plants ? plants.find(p => !p.activated) : null;
                this.autoTarget = nextP
                    ? { name: nextP.config.name, pos: nextP.getPosition(), type: 'Solar Power Plant' }
                    : { name: 'THE OBSERVATORY', pos: obsPos, type: 'Structure' };
                return;
            }
            if (mission === '1.5' || mission === '1.6') {
                this.autoTarget = { name: 'THE OBSERVATORY', pos: obsPos, type: 'Structure' };
                return;
            }
            if (mission === '1.7' || mission === '1.8' || mission === '1.9') {
                this.autoTarget = { name: 'GATE AX-7', pos: gatePos, type: 'Jump Chain' };
                return;
            }

            // Fallback for Chapter 1
            this.autoTarget = { name: 'AURELIA SKYPORT', pos: skyportPos, type: 'Structure' };
            return;
        }

        // Chapter 2 missions (Binary Star Sector & White Dwarf Supernova)
        if (state.chapter === 2) {
            const g = this.engine && this.engine.gameInstance ? this.engine.gameInstance : null;
            const bs = g && g.binarySector ? g.binarySector : null;
            const outpostPos = bs ? bs.spaceOutpostPos : new THREE.Vector3(3400, 60, 2800);
            const mechPos = bs ? bs.mechanicalPlanetPos : new THREE.Vector3(-5600, 40, -3400);
            const khyronPos = bs && bs.khyronGroup ? bs.khyronGroup.position.clone() : new THREE.Vector3(-1200, 50, -400);
            const gateBX9Pos = bs ? bs.gateBX9Pos : new THREE.Vector3(-7600, 120, 4200);

            if (mission === '2.1') {
                this.autoTarget = { name: 'SECTOR SPACE OUTPOST', pos: outpostPos, type: 'Structure' };
                return;
            }
            if (mission === '2.2') {
                this.autoTarget = { name: 'MECHANICAL PLANET', pos: mechPos, type: 'Foundry' };
                return;
            }
            if (mission === '2.3') {
                this.autoTarget = { name: "KHYRON'S STARFIGHTER", pos: khyronPos, type: 'Ally Distress' };
                return;
            }
            if (mission === '2.4') {
                this.autoTarget = { name: 'MECHANICAL PLANET', pos: mechPos, type: 'Foundry' };
                return;
            }
            if (mission === '2.5') {
                const gateKS4Pos = bs ? bs.gateKS4Pos : new THREE.Vector3(-7250, 160, 4650);
                if (g && g.ch2State && g.ch2State.helpedKhyron && !g.ch2State.gateKS4Activated) {
                    this.autoTarget = { name: 'JUMP GATE KS-4 (KHYRON)', pos: gateKS4Pos, type: 'Ally Gate' };
                    return;
                }
                this.autoTarget = { name: 'JUMP GATE BX-9', pos: gateBX9Pos, type: 'Jump Chain' };
                return;
            }
            this.autoTarget = { name: 'SECTOR SPACE OUTPOST', pos: outpostPos, type: 'Structure' };
            return;
        }

        // Chapter 3 missions
        if (state.chapter === 3) {
            const g = this.engine && this.engine.gameInstance;
            const c3 = g ? g.ch3Sector : null;
            const c3s = g ? g.ch3State : null;
            const mGatePos = c3 ? c3.mainGatePos : new THREE.Vector3(0, 140, -6800);
            if (mission === '3.1' && c3) {
                const nextIdx = (c3s && c3s.relayDone) ? c3s.relayDone.findIndex(v => !v) : 0;
                const idx = nextIdx >= 0 ? nextIdx : 0;
                this.autoTarget = { name: `RELAY GATE C-${idx + 1}`, pos: c3.relayPositions[idx], type: 'Jump Relay' };
                return;
            }
            if (mission === '3.2') {
                const combat = g ? g.ch3Combat : null;
                if (combat && combat.enemies && combat.enemies.length > 0) {
                    this.autoTarget = { name: `ROGUE WAVE ${combat.wave || 1}`, pos: combat.enemies[0].mesh.position.clone(), type: 'Hostile' };
                    return;
                }
                if (combat && combat.mothership) {
                    this.autoTarget = { name: 'HELVETA MOTHERSHIP', pos: combat.mothership.position.clone(), type: 'Mothership' };
                    return;
                }
            }
            if (mission === '3.3') {
                this.autoTarget = { name: 'SOLARA HOME GATE MX-0', pos: mGatePos, type: 'Main Jump Gate' };
                return;
            }
            if (mission === '3.5') {
                if (c3s && (c3s.slingshotPhase === 'boost' || c3s.slingshotPhase === 'launch')) {
                    this.autoTarget = { name: 'SOLARA HOME GATE MX-0', pos: mGatePos, type: 'Main Jump Gate' };
                } else {
                    this.autoTarget = { name: 'GALACTIC CORE BLACK HOLE', pos: c3 ? c3.blackHolePos : new THREE.Vector3(0, 0, 0), type: 'Black Hole' };
                }
                return;
            }
            this.autoTarget = { name: 'SOLARA HOME GATE MX-0', pos: mGatePos, type: 'Main Jump Gate' };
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
        this.ch2MiniGame = new Chapter2MiniGame(this.audioManager);
        this.ch3MiniGame = new Chapter3GateMiniGame(this.audioManager);
        this.saveSystem = new SaveSystem(this.engine);
        this.consequenceTracker = new ConsequenceTracker(this.engine);
        this.dialogueSystem = new DialogueSystem(this.engine);
        this.storyManager = new StoryManager(this.engine, this.dialogueSystem);
        this.cosmicAtlas = new CosmicAtlas(this.engine);
        this.scanningSystem = new ScanningSystem(this.engine);
        this.navSystem = new NavigationSystem(this.engine, this.storyManager);

        // Attach to engine for cross-module access
        this.engine.game = this;
        this.engine.gameInstance = this;
        this.engine.audioManager = this.audioManager;
        this.engine.musicSystem = this.musicSystem;
        this.engine.dialogueSystem = this.dialogueSystem;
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

        // Chapter 2 Binary Star Sector & White Dwarf Supernova state
        this.binarySector = null;
        this.gateBX9 = null;
        this.gateKS4 = null;
        this.ch2State = {};

        // Chapter 3 Galactic Core & Final Conclusion state
        this.ch3Sector = null;
        this.ch3Combat = null;
        this.ch3State = {};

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

            // Hide loading, show title unless shortcut jumped early
            const loadingEl = document.getElementById('loading-screen');
            if (loadingEl) loadingEl.classList.add('hidden');
            const titleEl = document.getElementById('title-screen');
            if (this.engine.state.chapter === 0 && !this._jumpingShortcutActive && !this._startingChapter3) {
                if (titleEl) titleEl.classList.remove('hidden');
                this._setupTitleScene();
                this.engine.start();
            } else if (!this.engine.running) {
                this.engine.start();
            }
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
            if (e.altKey && (e.code === 'KeyJ' || e.key === 'j' || e.key === 'J')) {
                e.preventDefault();
                if (this.engine && this.engine.state && this.engine.state.chapter >= 2) {
                    this._jumpToChapter2FinaleGate();
                } else {
                    this._jumpToChapter1FinaleGate();
                }
                return;
            }
            if (e.altKey && (e.code === 'KeyK' || e.key === 'k' || e.key === 'K')) {
                e.preventDefault();
                this._jumpToChapter3();
                return;
            }
            if (e.code === 'KeyX' || e.key === 'x' || e.key === 'X') {
                const dossierPanel = document.getElementById('scanner-dossier-panel');
                if (dossierPanel && dossierPanel.style.display !== 'none') {
                    dossierPanel.style.display = 'none';
                }
            }
            if (e.code === 'KeyY' || e.key === 'y' || e.key === 'Y') {
                if (this.satellitePilotingActive && this.relaySatellite) {
                    const slotRadius = this.relaySatellite.slotRadius || 24.0;
                    const dist = this.relaySatellite.group.position.distanceTo(this.relaySatellite.targetSlot);
                    if (dist <= slotRadius) {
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
            UI.showChapterTitle('CHAPTER 1 COMPLETE', 'FIRST LIGHT');
            setTimeout(() => {
                UI.notify('CHAPTER 2: A NEW ALLY', 'Entering Binary Star Sector...', 'discovery', 4500);
            }, 2400);
            setTimeout(() => {
                UI.showChapterTitle('CHAPTER 2', 'A NEW ALLY // BINARY STAR SECTOR');
                this._startChapter2();
            }, 4600);
        });
        this.engine.on('chapter2-complete', () => {
            if (this.engine.state.chapter === 2 && !this.ch3Sector) {
                setTimeout(() => {
                    if (this.engine.state.chapter === 2 && !this.ch3Sector) {
                        UI.showChapterTitle('CHAPTER 3', 'THE FINAL CONCLUSION // GALACTIC CORE');
                        this._startChapter3();
                    }
                }, 3600);
            }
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
        this.engine.state.mapUnlocked = false;
        this.engine.gameInstance = this;

        // Keep Minimap Radar & Star Map locked until Observatory system scan (Mission 1.4)
        const minimap = document.getElementById('hud-minimap');
        if (minimap) {
            minimap.style.display = 'none';
            minimap.classList.remove('visible');
        }

        // Initialize Deep-Space Telescope System
        this.telescopeSystem = new TelescopeSystem(this.engine);
        this.engine.telescopeSystem = this.telescopeSystem;

        // Create fresh Three.js scene
        const scene = new THREE.Scene();
        this.spaceScene = scene;
        scene.background = new THREE.Color(0x040814);
        scene.fog = null;
        const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 180000);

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

        // Add orbit lines matching Sun-cleared <=40s-hop solar system
        const orbitRadii = [4200, 5400, 6600, 7800, 9000, 10200, 11400, 12400];
        this.ch1OrbitLines = orbitRadii.map(r => {
            const line = createOrbitLine(r);
            scene.add(line);
            return line;
        });

        // Create ship
        this.ship = new ShipController(scene, this.engine.state, this.engine);
        this.ship.engine = this.engine;
        this.ship.systems.repairAll(20); // Slightly better after jump

        const fillLight = new THREE.PointLight(0xcce6ff, 0.8, 25);
        this.ship.mesh.add(fillLight);

        // Update ship state (arrives damaged & low on fuel from Jump Chain malfunction)
        this.engine.state.ship.hull = 35;
        this.engine.state.ship.fuel = 28;
        this.engine.state.ship.heat = 25;
        this.engine.state.ship.power = 60;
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

        // Position Skyport clear of Tempest rings at orbit 10,200
        const tempest = this.aureliaSystem.getBodyByName('Tempest');
        const tempestPos = tempest.getPosition();
        const skyportPos = tempestPos.clone().add(new THREE.Vector3(280, 110, 420));
        this.skyport = new AureliaSkyport(scene, skyportPos);
        this.skyport.interactable = true;

        // Spawn Milano ship facing Skyport landing pad with Tempest framing the background
        this.ship.position.copy(skyportPos).add(new THREE.Vector3(0, 32, 220));

        // Observatory (clear of Sun at r ~ 6,100m; <=35s flight from anywhere in sector)
        const obsPos = new THREE.Vector3(3200, 90, 5200);
        this.observatory = new Observatory(scene, obsPos);

        // Abandoned Ranger Outpost (~8,300m from Skyport -> ~34s boost)
        const outpostPos = new THREE.Vector3(-2800, 90, 900);
        this.rangerOutpostStation = new RangerOutpostStation(scene, outpostPos);
        this.rangerOutpost = this.rangerOutpostStation.group;
        
        const outpostMarker = createWaypointMarker(0xffaa00);
        outpostMarker.position.copy(outpostPos);
        scene.add(outpostMarker);

        // Relay Satellite (~7,520m from Ranger Outpost -> ~31s boost)
        const satPos = new THREE.Vector3(4100, 110, -2100);
        this.relaySatellite = new CommunicationRelaySatellite(scene, satPos);
        const satMarker = createWaypointMarker(0x00e5ff);
        satMarker.position.copy(satPos);
        scene.add(satMarker);

        // Orbit 0 (Radius 4,200 around Sun — safely clear of thermal hazard + NavGlideRings detour safely outside r=2,750):
        // 3 Blender-modeled Dyson Solar Power Plants (Alpha, Beta, Gamma)
        const solarOrbitR = 4200;
        const solarConfigs = [
            { id: 'alpha', name: 'SOLAR POWER PLANT ALPHA', angle: -Math.PI * 0.35, miniGameType: 'mirrors' },
            { id: 'beta',  name: 'SOLAR POWER PLANT BETA',  angle:  Math.PI * 0.32, miniGameType: 'frequency' },
            { id: 'gamma', name: 'SOLAR POWER PLANT GAMMA', angle:  Math.PI * 0.98, miniGameType: 'circuit' }
        ];
        this.solarPlants = solarConfigs.map(cfg => {
            const pPos = new THREE.Vector3(Math.cos(cfg.angle) * solarOrbitR, 40, Math.sin(cfg.angle) * solarOrbitR);
            const plant = new SolarPowerPlant(scene, pPos, cfg);
            const mk = createWaypointMarker(0xffaa00);
            mk.position.copy(pPos);
            scene.add(mk);
            return plant;
        });
        this._solarActivationOrder = [];
        this._dysonBeamsGroup = null;

        // Power Relay Jump Gate RX-7 (powered directly by the Dyson triangle surge cutscene!)
        const rx7Pos = new THREE.Vector3(-6200, 80, 6200);
        this.gateRX7 = new JumpchainGate(scene, rx7Pos, {
            name: 'Power Relay Gate RX-7',
            radius: 38,
            state: 'discovered'
        });
        this.gateRX7.group.lookAt(0, 80, 0);
        this.gateRX7Activated = false;
        const rx7Marker = createWaypointMarker(0xffaa00);
        rx7Marker.position.copy(rx7Pos);
        scene.add(rx7Marker);

        // Exit Jumpchain Gate AX-7 (~9,300m from Observatory -> ~38s boost)
        const gatePos = new THREE.Vector3(8400, 60, -3200);
        this.disabledGate = new JumpchainGate(scene, gatePos, {
            name: 'Disabled Gate AX-7',
            radius: 34,
            state: 'dormant'
        });
        this.disabledGate.group.lookAt(obsPos);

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
            action: 'Land & Dock',
            key: 'E',
            range: 300,
            callback: () => this._dockAtSkyport()
        });

        // Register observatory docking (Mission 1.6 — after Gate RX-7 restores sector power)
        this.interactionSystem.register(this.observatory, {
            name: 'The Observatory',
            action: 'Land & Dock',
            key: 'E',
            range: this.observatory.dockingRange || 220,
            condition: () => this.engine.state.chapter === 1 && (this.engine.state.mission === '1.6' || this.engine.state.mapUnlocked),
            callback: () => this._dockAtObservatory()
        });

        // Register Power Relay Gate RX-7 activation (no oneShot so accidental exit never locks out [E])
        this.interactionSystem.register(this.gateRX7, {
            name: 'Power Relay Gate RX-7',
            action: 'Synchronize Sector Power Grid',
            key: 'E',
            range: 150,
            oneShot: false,
            condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.5' && !this.gateRX7Activated,
            callback: () => this._activateGateRX7()
        });

        // Register all 3 Dyson Solar Power Plants (no oneShot — exiting mid-game still lets you re-enter via [E])
        if (this.solarPlants) {
            this.solarPlants.forEach(plant => {
                this.interactionSystem.register(plant, {
                    name: plant.config.name,
                    action: 'Calibrate & Power On Collector',
                    key: 'E',
                    range: 150,
                    oneShot: false,
                    condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.4' && !plant.activated,
                    callback: () => this._openSolarPlantMiniGame(plant)
                });
            });
        }

        // Register Ranger Outpost docking & 2D interior repair (Mission 1.2)
        this.interactionSystem.register(this.rangerOutpostStation, {
            name: 'Abandoned Ranger Outpost',
            action: 'Land & Repair Ship',
            key: 'E',
            range: this.rangerOutpostStation.dockingRange || 240,
            condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.2',
            callback: () => this._dockAtRangerOutpost()
        });

        // Register exit Gate AX-7 activation (Mission 1.7 — Chapter 1 finale jump)
        this.interactionSystem.register(this.disabledGate, {
            name: 'Jump Gate AX-7',
            action: 'Engage Jump Chain to Chapter 2',
            key: 'E',
            range: 150,
            oneShot: true,
            condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.7',
            callback: () => this._initiateGateJump()
        });

        // Register satellite [E] ENGAGE REMOTE PILOT LINK (Mission 1.3)
        this.interactionSystem.register(this.relaySatellite, {
            name: 'Drifting Relay Satellite',
            action: 'Engage Remote Pilot Link',
            key: 'E',
            range: 180,
            oneShot: true,
            condition: () => this.engine.state.chapter === 1 && this.engine.state.mission === '1.3' && !this.satellitePilotingActive && !(this.relaySatellite && this.relaySatellite.energized),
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
            'Dock at Aurelia Skyport to integrate FRIDAY AI',
            'AURELIA SKYPORT',
            distKm,
            'MISSION'
        );

        // Balanced flight enabled right away (thruster imbalance wobble removed per user request)
        if (this.ship) {
            this.ship.thrusterImbalance = false;
            this.ship.enterCockpitView(true);
        }

        // Initial notifications
        setTimeout(() => {
            UI.notify('MISSION 1.1', 'Dock at Aurelia Skyport to integrate FRIDAY AI', 'info', 5000);
        }, 1200);
        setTimeout(() => {
            UI.notify('FLIGHT SYSTEMS', 'Press [R] anytime to toggle Cockpit / 3rd-Person View.', 'info', 4500);
        }, 3200);
        setTimeout(() => {
            UI.showConsequence('Click mouse to steer. WASD to fly, SHIFT to boost, [R] Cockpit View. Dock at Skyport [E].');
        }, 5200);
    }

    _landShipAtStation(station, label, onLanded) {
        if (!this.ship || this.ship.docked || this._landingSequence) return;
        const padPos = station && typeof station.getLandingPadWorldPos === 'function'
            ? station.getLandingPadWorldPos()
            : (station ? station.getDockingPosition() : this.ship.getPosition());
        const approachPos = station && typeof station.getLandingApproachWorldPos === 'function'
            ? station.getLandingApproachWorldPos()
            : padPos.clone().add(new THREE.Vector3(0, 22, 45));

        this.ship._inputLocked = true;
        this.ship.velocity.set(0, 0, 0);
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();
        UI.hide('controls-hint');
        UI.hidePrompt();
        UI.notify('AUTO-LANDING', label || 'Aligning thrusters to landing pad...', 'info', 2000);

        this._landingSequence = {
            station,
            startPos: this.ship.position.clone(),
            startQuat: this.ship.quaternion.clone(),
            approachPos,
            padPos,
            elapsed: 0,
            duration: 1.9,
            onLanded
        };
    }

    _updateSpaceFlight(dt, engine) {
        if (this.telescopeActive) {
            this._updateTelescope(dt);
        }
        if (this._landingSequence && this.ship) {
            const seq = this._landingSequence;
            seq.elapsed += dt;
            const rawT = Math.min(1.0, seq.elapsed / seq.duration);
            const t = rawT * rawT * (3 - 2 * rawT);

            const targetPad = seq.station && typeof seq.station.getLandingPadWorldPos === 'function'
                ? seq.station.getLandingPadWorldPos()
                : seq.padPos;
            const targetApproach = seq.station && typeof seq.station.getLandingApproachWorldPos === 'function'
                ? seq.station.getLandingApproachWorldPos()
                : seq.approachPos;

            // Two-stage smooth curve: start -> approachPos -> landing pad
            if (t < 0.55) {
                const k = t / 0.55;
                this.ship.position.lerpVectors(seq.startPos, targetApproach, k);
            } else {
                const k = (t - 0.55) / 0.45;
                this.ship.position.lerpVectors(targetApproach, targetPad, k);
            }

            // Orient nose toward station pad / level upright
            const lookMat = new THREE.Matrix4().lookAt(this.ship.position, targetPad, new THREE.Vector3(0, 1, 0));
            const targetQuat = new THREE.Quaternion().setFromRotationMatrix(lookMat);
            this.ship.quaternion.slerp(targetQuat, Math.min(1, dt * 5.0));

            this.ship.thrusting = rawT < 0.88;
            this.ship.boosting = false;
            this.ship._updateMesh();
            if (this.ship._updateTrails) this.ship._updateTrails(dt);
            if (this.ship._updateCamera) this.ship._updateCamera(dt, engine.camera, engine.input);
            if (this.audioManager && this.audioManager.initialized) {
                this.audioManager.setEngineThrust(rawT < 0.88 ? 0.38 : 0.06, false);
            }

            if (rawT >= 1.0) {
                this.ship.thrusting = false;
                this.ship._inputLocked = false;
                if (this.audioManager && this.audioManager.initialized) {
                    this.audioManager.playDockingSound();
                }
                this.ship.dock();
                const cb = seq.onLanded;
                this._landingSequence = null;
                if (cb) cb();
            }
            return;
        }
        if (this.observatory && !this.ship.docked) {
            const obsPos = this.observatory.getPosition();
            const dist = this.ship.getPosition().distanceTo(obsPos);
            if (dist < 16.0) {
                this.ship.checkCollision(obsPos, 12.0, 10);
            }
        }

        // Update star system
        if (this.aureliaSystem) {
            this.aureliaSystem.update(dt, engine.camera.position);
        }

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

            // --- Collisions (Solid Planets, Stations, Solar Plants, Gates, Satellite, Asteroids/Debris) ---
            if (this.engine.state.chapter === 1) {
                this.ship.checkCollision(new THREE.Vector3(0, 0, 0), 840); // Enlarged 2x Aurelia Star core
            }
            if (this.aureliaSystem) {
                const bodies = this.aureliaSystem.getAllBodies();
                bodies.forEach(body => {
                    this.ship.checkCollision(body.getPosition(), body.getRadius(), 14, false);
                });
                // Asteroid belt & mid-system meteor clusters collisions (fast squared-distance prefilter, zero GC)
                for (const belt of [this.aureliaSystem.asteroidBelt, this.aureliaSystem.midMeteors]) {
                    if (belt && belt.children && belt.children.length > 0) {
                        if (!this._astTmpVec) this._astTmpVec = new THREE.Vector3();
                        const shipP = this.ship.position;
                        for (let i = 0; i < belt.children.length; i++) {
                            const ast = belt.children[i];
                            ast.getWorldPosition(this._astTmpVec);
                            if (shipP.distanceToSquared(this._astTmpVec) < 2200) {
                                const astRad = (ast.userData && ast.userData.collisionRadius) || 10;
                                if (this.ship.checkCollision(this._astTmpVec, astRad, 10, false)) {
                                    break;
                                }
                            }
                        }
                    }
                }
            }
            if (this.skyport) {
                this.ship.checkCollision(this.skyport.getPosition(), 38, 10, true);
            }
            if (this.observatory) {
                this.ship.checkCollision(this.observatory.getPosition(), 38, 10, true);
            }
            if (this.rangerOutpostStation) {
                this.ship.checkCollision(this.rangerOutpostStation.getPosition(), 46, 10, true);
            }
            if (this.solarPlants) {
                this.solarPlants.forEach(plant => {
                    this.ship.checkCollision(plant.getPosition(), 44, 10, true);
                });
            }
            if (this.relaySatellite && !this.satellitePilotingActive) {
                this.ship.checkCollision(this.relaySatellite.getPosition(), 16, 8, false);
            }
            if (this.gateRX7 && !this.gateRX7Activated) {
                this.ship.checkCollision(this.gateRX7.getPosition(), 16, 10, false);
            }
            if (this.disabledGate && this.disabledGate.state !== 'active') {
                this.ship.checkCollision(this.disabledGate.getPosition(), 16, 10, false);
            }

            // --- Space Environment Hazards ---
            const shipPos = this.ship.getPosition();

            // 1. Solar Proximity Hazard (strictly Chapter 1 Aurelia Star; tight inside r < 1,180)
            const distToSun = shipPos.length();
            const dmgOverlay = document.getElementById('damage-overlay');
            if (this.engine.state.chapter === 1 && distToSun < 1180) {
                this._solarInDanger = true;
                UI.showWarning('⚠ STELLAR PROXIMITY WARNING — RADIATION INCREASING');
                this.engine.state.ship.heat = MU.clamp(this.engine.state.ship.heat + dt * 6, 0, 100);

                if (!this._solarWarningSpoken) {
                    this._solarWarningSpoken = true;
                    UI.notify('SOLAR PROXIMITY', 'Extreme stellar radiation ahead! Turn back from the star.', 'warning', 3500);
                    FridayVoice.speak("Warning: extreme solar radiation ahead! Pull away from the star immediately.");
                    if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
                        this.audioManager.playAlert(1.2);
                    }
                }
                if (dmgOverlay) {
                    const pulse = (Math.sin(performance.now() * 0.008) + 1) * 0.5;
                    dmgOverlay.style.opacity = (0.16 + pulse * 0.30).toFixed(2);
                    dmgOverlay.classList.add('active');
                }

                // Critical thermal meltdown -> instant emergency respawn at safe orbit & reset alerts
                if (distToSun < 920 && !this._solarRespawning) {
                    this._solarRespawning = true;
                    this.engine.flashDamage();
                    UI.notify('THERMAL OVERLOAD', 'Emergency warp jump to safe solar orbit!', 'danger', 3500);
                    const outDir = distToSun > 1 ? shipPos.clone().normalize() : new THREE.Vector3(0, 0, 1);
                    const safePos = outDir.clone().multiplyScalar(2400);
                    safePos.y = 40;
                    const lookOut = new THREE.Matrix4().lookAt(safePos, safePos.clone().add(outDir), new THREE.Vector3(0, 1, 0));
                    const safeQuat = new THREE.Quaternion().setFromRotationMatrix(lookOut);
                    this.ship.teleportTo(safePos, safeQuat);
                    this.engine.state.ship.heat = 20;
                    this.engine.state.ship.hull = Math.max(this.engine.state.ship.hull, 40);

                    // Clear alerts cleanly after respawn
                    UI.hideWarning();
                    if (dmgOverlay) {
                        dmgOverlay.style.opacity = '';
                        dmgOverlay.classList.remove('active');
                    }
                    this._solarInDanger = false;
                    this._solarWarningSpoken = false;
                    this._solarRespawning = false;
                }
            } else {
                if (this._solarInDanger && distToSun >= 1280) {
                    UI.hideWarning();
                    if (dmgOverlay && this.engine.state.ship.hull > 25) {
                        dmgOverlay.style.opacity = '';
                        dmgOverlay.classList.remove('active');
                    }
                    this._solarInDanger = false;
                }
                if (distToSun > 1450) {
                    this._solarWarningSpoken = false;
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

            // 3. Deep Cold Ice Giants (Frost < 280m, Cryon < 300m): frost icing slowdown + Cryon heat-vent cooling
            if (this.aureliaSystem) {
                const frostVignette = this._getOrCreateFrostVignette();
                const frostPos = this.aureliaSystem.frost ? this.aureliaSystem.frost.getPosition() : null;
                const cryonPos = this.aureliaSystem.cryon ? this.aureliaSystem.cryon.getPosition() : null;
                const distToFrost = frostPos ? shipPos.distanceTo(frostPos) : Infinity;
                const distToCryon = cryonPos ? shipPos.distanceTo(cryonPos) : Infinity;
                const inCryo = (distToFrost < 280) || (distToCryon < 300);

                if (inCryo) {
                    this.ship.frostSlowdown = true;
                    const ratioF = distToFrost < 280 ? (280 - distToFrost) / 200 : 0;
                    const ratioC = distToCryon < 300 ? (300 - distToCryon) / 220 : 0;
                    const frostRatio = THREE.MathUtils.clamp(Math.max(ratioF, ratioC), 0.2, 1.0);
                    if (frostVignette) {
                        frostVignette.style.opacity = (0.35 + frostRatio * 0.55).toFixed(2);
                    }
                    if (distToCryon < 300) {
                        // Cryon super-cold methane exosphere rapidly vents reactor overheat
                        this.engine.state.ship.heat = Math.max(0, this.engine.state.ship.heat - 18.0 * dt);
                    }

                    const now = performance.now();
                    if (!this._lastFrostWarn || now - this._lastFrostWarn > 6000) {
                        this._lastFrostWarn = now;
                        const label = distToCryon < 300
                            ? 'CRYON EXOSPHERE: Reactor cooling -18/s | Thruster icing (-60% Speed)'
                            : 'FROST ATMOSPHERE DETECTED: Thrusters glaciated (-60% Max Speed)';
                        UI.notify('CRYOGENIC HAZARD', label, 'warning', 4000);
                    }
                } else {
                    this.ship.frostSlowdown = false;
                    if (frostVignette && parseFloat(frostVignette.style.opacity) > 0) {
                        const curOp = parseFloat(frostVignette.style.opacity);
                        frostVignette.style.opacity = Math.max(0, curOp - dt * 1.5).toFixed(2);
                    }
                }

                // 4. High-Gravity Ringed Terrestrial (Rubicon < 320m): gravitational well pull
                if (this.aureliaSystem.rubicon) {
                    const rubPos = this.aureliaSystem.rubicon.getPosition();
                    const toRub = rubPos.clone().sub(shipPos);
                    const distToRub = toRub.length();
                    if (distToRub > 60 && distToRub < 320) {
                        const pullStrength = 42.0 * (1.0 - distToRub / 320.0);
                        this.ship.velocity.addScaledVector(toRub.normalize(), pullStrength * dt);
                        const now = performance.now();
                        if (!this._lastRubWarn || now - this._lastRubWarn > 6000) {
                            this._lastRubWarn = now;
                            UI.notify('GRAVITY WELL (1.85g)', 'RUBICON GRAVITY PULL DETECTED — Use [SHIFT] thrust to break orbit!', 'warning', 3800);
                        }
                    }
                }

                // 5. Temperate Magnetosphere (Moridia < 240m): shield stabilization +3.5/s
                if (this.aureliaSystem.moridia) {
                    const distToMoridia = shipPos.distanceTo(this.aureliaSystem.moridia.getPosition());
                    if (distToMoridia < 240 && this.engine.state.ship.shields < 100) {
                        this.engine.state.ship.shields = Math.min(100, this.engine.state.ship.shields + 3.5 * dt);
                        const now = performance.now();
                        if (!this._lastMoridiaNote || now - this._lastMoridiaNote > 7000) {
                            this._lastMoridiaNote = now;
                            UI.notify('MORIDIA MAGNETOSPHERE', 'Geomagnetic field deflecting solar wind — Shields stabilizing (+3.5/s)', 'info', 3500);
                        }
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
            const originPos = (this.satellitePilotingActive && this.relaySatellite)
                ? this.relaySatellite.getPosition()
                : shipPos;

            // Navigation update
            this.navSystem.update(originPos);
            const activeTarget = this.navSystem.getActiveTarget();
            const distKm = this.navSystem.getDistanceKm(originPos);
            const navType = this.navSystem.getNavigationType();

            // Left-side Mission Tracker
            let missionTitle = 'MISSION 1.1';
            let objText = 'Dock at Aurelia Skyport to integrate FRIDAY AI';
            let defaultDest = 'AURELIA SKYPORT';

            const curMission = this.engine.state.mission || '1.1';
            if (this.engine.state.chapter === 3) {
                if (curMission === '3.1') {
                    const done = this.ch3State && this.ch3State.relayDone ? this.ch3State.relayDone.filter(Boolean).length : 0;
                    missionTitle = 'MISSION 3.1';
                    objText = `Energize all 3 Relay Jump Gates (${done}/3) [E] to unlock Main Gate MX-0`;
                    defaultDest = `RELAY GATE C-${Math.min(3, done + 1)}`;
                } else if (curMission === '3.2') {
                    const wv = this.ch3Combat ? this.ch3Combat.wave : 1;
                    missionTitle = `COMBAT WAVE ${wv}/3`;
                    objText = wv === 3
                        ? 'Destroy Escort & 6 Weak Points (3 Port / 3 Starboard)! [L-Click] / [RMB/B] / [Y] Dodge'
                        : 'Eliminate Rogue wave! [L-Click] Plasma | [RMB/B] 30s Belly | [Y] Dodge';
                    defaultDest = wv === 3 ? 'HELVETA MOTHERSHIP' : `ROGUE WAVE ${wv}`;
                } else if (curMission === '3.3') {
                    missionTitle = 'MISSION 3.3';
                    objText = 'Fly to SOLARA HOME GATE MX-0 & press [E] to activate Jumpchain!';
                    defaultDest = 'SOLARA HOME GATE MX-0';
                } else if (curMission === '3.5') {
                    missionTitle = 'SLINGSHOT ESCAPE';
                    const laps = this.ch3State ? (this.ch3State.slingshotLaps || 0) : 0;
                    objText = (this.ch3State && (this.ch3State.slingshotPhase === 'boost' || this.ch3State.slingshotPhase === 'launch'))
                        ? 'OBERTH IGNITION! Press [SHIFT] & race straight into MX-0 before 01:00!'
                        : `Route Engine [1] & orbit Black Hole (${laps}/1 lap — DO NOT boost yet!)`;
                    defaultDest = (this.ch3State && (this.ch3State.slingshotPhase === 'boost' || this.ch3State.slingshotPhase === 'launch'))
                        ? 'SOLARA HOME GATE MX-0'
                        : 'BLACK HOLE SLINGSHOT';
                } else {
                    missionTitle = 'CHAPTER 3';
                    objText = 'Navigate the Galactic Core';
                    defaultDest = 'SOLARA HOME GATE MX-0';
                }
            } else if (this.engine.state.chapter === 2) {
                if (curMission === '2.1') {
                    missionTitle = 'MISSION 2.1';
                    objText = 'Dock at Sector Space Outpost [E] & install exterior combat hardpoints';
                    defaultDest = 'SECTOR SPACE OUTPOST';
                } else if (curMission === '2.2') {
                    missionTitle = 'MISSION 2.2';
                    objText = 'Fly across the Binary Sector toward Mechanical Planet foundry';
                    defaultDest = 'MECHANICAL PLANET';
                } else if (curMission === '2.3') {
                    missionTitle = 'MISSION 2.3';
                    objText = 'Approach stalled starfighter & hail Pilot Khyron [E]';
                    defaultDest = "KHYRON'S STARFIGHTER";
                } else if (curMission === '2.4') {
                    missionTitle = 'MISSION 2.4';
                    objText = this.ch2State && this.ch2State.helpedKhyron
                        ? 'Tow Khyron to Mechanical Planet & dock at foundry bay [E]'
                        : 'Fly to Mechanical Planet foundry bay & complete heavy overhaul [E]';
                    defaultDest = 'MECHANICAL PLANET';
                } else if (curMission === '2.5') {
                    missionTitle = 'MISSION 2.5';
                    if (this.ch2State && this.ch2State.helpedKhyron && !this.ch2State.gateKS4Activated) {
                        objText = 'Activate Khyron’s Jump Gate KS-4 [E] first before White Dwarf detonates';
                        defaultDest = 'JUMP GATE KS-4 (KHYRON)';
                    } else {
                        objText = 'Outrun the 10:00 White Dwarf supernova & enter Jump Gate BX-9 [E]';
                        defaultDest = 'JUMP GATE BX-9';
                    }
                } else {
                    missionTitle = 'CHAPTER 2';
                    objText = 'Navigate Binary Star Sector';
                    defaultDest = 'BINARY SECTOR';
                }
            } else if (curMission === '1.7') {
                missionTitle = 'MISSION 1.7';
                objText = 'Use Star Map [M] to reach Jump Gate AX-7 & exit Aurelia';
                defaultDest = 'GATE AX-7';
            } else if (curMission === '1.6') {
                missionTitle = 'MISSION 1.6';
                objText = 'Dock at The Observatory & scan Aurelia system to unlock Star Map';
                defaultDest = 'THE OBSERVATORY';
            } else if (curMission === '1.5') {
                missionTitle = 'MISSION 1.5';
                objText = 'Fly to Power Relay Gate RX-7 & restore Aurelia sector power';
                defaultDest = 'GATE RX-7';
            } else if (curMission === '1.4') {
                missionTitle = 'MISSION 1.4';
                const activeCount = this.solarPlants ? this.solarPlants.filter(p => p.activated).length : 0;
                const nextPlant = this.solarPlants ? this.solarPlants.find(p => !p.activated) : null;
                objText = `Activate Dyson Solar Power Plants (${activeCount}/3)`;
                defaultDest = nextPlant ? nextPlant.config.name : 'GATE RX-7';
                if (nextPlant && this.navSystem && this.navSystem.autoTarget) {
                    this.navSystem.autoTarget = { name: nextPlant.config.name, pos: nextPlant.getPosition(), type: 'Solar Power Plant' };
                }
            } else if (curMission === '1.3') {
                missionTitle = 'MISSION 1.3';
                if (this.satellitePilotingActive) {
                    objText = 'Fly Relay Satellite into cyan orbit ring and press [E]';
                    defaultDest = 'SATELLITE ORBIT TARGET';
                } else {
                    objText = 'Locate Drifted Relay Satellite and pilot it back into orbit';
                    defaultDest = 'DRIFTING RELAY SATELLITE';
                }
            } else if (curMission === '1.2') {
                missionTitle = 'MISSION 1.2';
                objText = 'Fly to Abandoned Ranger Outpost to repair your ship & refill fuel';
                defaultDest = 'ABANDONED RANGER OUTPOST';
            } else {
                missionTitle = 'MISSION 1.1';
                objText = 'Dock at Aurelia Skyport to integrate FRIDAY AI';
                defaultDest = 'AURELIA SKYPORT';
            }

            const destName = (this.navSystem && this.navSystem.mode === 'manual' && activeTarget)
                ? activeTarget.name
                : defaultDest;
            UI.updateMissionTracker(missionTitle, objText, destName, distKm, navType);

            // Heat Alerts
            const heat = this.engine.state.ship.heat;
            const boostLocked = this.ship && this.ship.boostLocked;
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

        // Update gates, Dyson solar power plants & relay satellite
        if (this.relaySatellite) this.relaySatellite.update(dt);
        if (this.satellitePilotingActive) this._updateSatelliteRemotePiloting(dt);
        if (this.solarPlants) this.solarPlants.forEach(p => p.update(dt));
        if (this.gateRX7) this.gateRX7.update(dt);
        if (this.disabledGate) this.disabledGate.update(dt);

        // ── Chapter 1 POI Animations & Progression ───────────
        if (this.engine.state.chapter === 1) {
            this._updateChapter1(dt);
        } else if (this.engine.state.chapter === 2) {
            this._updateChapter2(dt);
        } else if (this.engine.state.chapter === 3) {
            this._updateChapter3(dt);
        }

        // Update interactions
        if (this.ship && !this.ship.docked) {
            this.interactionSystem.update(dt, this.ship.getPosition(), engine.camera);
        }

        // Update scanning (Spacecraft Long-Range Sensor Scan — disabled while docked or in Telescope mode so [F] never clashes!)
        if (!this.telescopeActive && !(this.telescopeSystem && this.telescopeSystem.isOpen) && !(this.ship && this.ship.docked)
            && engine.input.isPressed('KeyF') && !this.dialogueSystem.isActive()) {
            if (this.scanningSystem.isScanning()) {
                this.scanningSystem.cancelScan();
            } else if (this.ship) {
                this.scanCurrentShipTarget();
            }
        }
        this.scanningSystem.update(dt, this.ship ? this.ship.getPosition() : null);

        // AI Historical Lore Analysis while flying the spaceship [ I ] key
        if (!this.telescopeActive && !(this.ship && this.ship.docked) && engine.input.isPressed('KeyI') && !this.dialogueSystem.isActive()) {
            const lorePanel = document.getElementById('helix-lore-panel');
            if (lorePanel) {
                FridayVoice.stop();
                lorePanel.remove();
            } else {
                this.triggerShipLoreAnalysis();
            }
        }

        // Full-Screen System Map toggle (M key) — locked until Observatory scan in Mission 1.4
        if (engine.input.isPressed('KeyM') && !this.dialogueSystem.isActive()) {
            if (!this.engine.state.mapUnlocked) {
                UI.notify('NAV COMPUTER', 'Star Map Offline: Restore Relay Signal & Scan System at The Observatory', 'warning', 3000);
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

        // Cosmic Atlas toggle (J key — ignore Alt+J test shortcut)
        if (engine.input.isPressed('KeyJ') && !engine.input.isDown('AltLeft') && !engine.input.isDown('AltRight') && !this._jumpingShortcutActive && !this.dialogueSystem.isActive()) {
            this.cosmicAtlas.toggle();
            if (this.cosmicAtlas.isVisible()) {
                engine.input.exitPointerLock();
            }
        }

        // Interactive Deep-Space Telescope Array toggle (U key) — avoid clashing with docked Observatory mode
        if (engine.input.isPressed('KeyU') && !this.dialogueSystem.isActive() && !(this.ship && this.ship.docked)) {
            if (this.telescopeSystem) {
                if (this.telescopeSystem.isOpen) {
                    this.telescopeSystem.close();
                } else if (this.engine.state.visitedLocations && this.engine.state.visitedLocations.has('observatory')) {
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

        // FOV Warp effect restoration (allow wide Starfield cockpit Boost & Glide-Ring FOV up to 85)
        const maxAllowedFov = (this.ship && (this.ship.boosting || this.ship.glideBoostTimer > 0)) ? 85.0 : 72.5;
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

        // Mission 1.2: Abandoned Ranger Outpost Proximity Guidance
        if (mission === '1.2' && !this.ch1Triggered['1.2_outpost']) {
            const outpostPos = this.rangerOutpostStation ? this.rangerOutpostStation.getPosition() : new THREE.Vector3(3810, 40, -2200);
            const dist = shipPos.distanceTo(outpostPos);
            if (dist < 140) {
                this.ch1Triggered['1.2_outpost'] = true;
                UI.notify('PROXIMITY', 'Ranger Outpost Repair Bay in range. Press [E] to Dock & Repair Ship.', 'info', 4000);
            }
        }

        // Mission 1.3: Remote Satellite Piloting & Alignment (< 85 units)
        if (mission === '1.3' && this.relaySatellite && !this.ch1Triggered['1.3_satellite']) {
            const satPos = this.relaySatellite.getPosition();
            const dist = shipPos.distanceTo(satPos);
            if (dist < 85) {
                this.ch1Triggered['1.3_satellite'] = true;
                this._startSatelliteRemotePiloting();
            }
        }

        // Mission 1.4: Dyson Solar Power Plants (Alpha, Beta, Gamma) proximity brief
        if (mission === '1.4' && this.solarPlants) {
            const nextPlant = this.solarPlants.find(p => !p.activated);
            if (nextPlant) {
                const distP = shipPos.distanceTo(nextPlant.getPosition());
                if (distP < 240 && !this.ch1Triggered['1.4_solar_brief']) {
                    this.ch1Triggered['1.4_solar_brief'] = true;
                    UI.notify('DYSON SOLAR PLANT', 'Approach the Solar Collector gantry and press [E] to calibrate it.', 'discovery', 4500);
                    FridayVoice.speak("Solar collector array in range. Approach and press E to calibrate its power systems.");
                }
            }
        }

        // Mission 1.5: Power Relay Gate RX-7 Approach Guidance
        if (mission === '1.5' && this.gateRX7 && !this.gateRX7Activated) {
            const rx7Pos = this.gateRX7.getPosition();
            if (shipPos.distanceTo(rx7Pos) < 160) {
                UI.setText('controls-hint', '⚡ GATE RX-7 IN RANGE — PRESS [ E ] TO CHANNEL VESPER CORE & RESTORE POWER');
                UI.show('controls-hint');
            }
        }

        // Mission 1.7: Exit Jump Gate AX-7 (Star Map navigation -> press [E] or fly through active portal)
        if (mission === '1.7' && !this.ch1Triggered['1.7_gate'] && !this._warpSequenceActive) {
            const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-4915, 20, -3442);
            const dist = shipPos.distanceTo(gatePos);
            if (dist < 165) {
                UI.setText('controls-hint', '🌀 GATE AX-7 EVENT HORIZON READY — PRESS [ E ] OR FLY THROUGH PORTAL TO JUMP TO CHAPTER 2');
                UI.show('controls-hint');
                if (this.engine.input.isPressed('KeyE') || dist < 34) {
                    this.ch1Triggered['1.7_gate'] = true;
                    this._initiateGateJump();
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
        const scene = this.engine.scene;
        this.engine.state.chapter = 2;
        this.engine.state.mission = '2.1';
        this.engine.state.mapUnlocked = true;
        this._warpSequenceActive = false;

        // Clean up any active Chapter 3 state & HUDs if jumping back into Chapter 2
        if (this.ch3MiniGame && typeof this.ch3MiniGame.close === 'function') this.ch3MiniGame.close();
        if (this.ch3Combat) { this.ch3Combat.dispose(); this.ch3Combat = null; }
        if (this.ch3Sector) { this.ch3Sector.removeFromScene(); this.ch3Sector = null; }
        this.ch3State = {};
        ['ch3-gate-mg-modal', 'ch3-combat-hud', 'ch3-slingshot-hud', 'ch3-victory-overlay'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
        if (!scene.getObjectByName('ch3-outer-space-dome')) {
            scene.add(createDeepSpaceDome(58000));
        }
        if (!scene.getObjectByName('starfield')) {
            scene.add(createStarfield(3200));
        }
        if (!scene.getObjectByName('deep-space-nebulas')) {
            scene.add(createNebula());
        }

        // 1. Clean up Aurelia System planets, stations, gates & Chapter 1 POIs while keeping skybox & ship
        if (this.aureliaSystem && typeof this.aureliaSystem.removeSystemBodiesKeepSkybox === 'function') {
            this.aureliaSystem.removeSystemBodiesKeepSkybox();
        }
        this.aureliaSystem = null;

        if (this.interactionSystem && typeof this.interactionSystem.clear === 'function') {
            this.interactionSystem.clear();
        }

        const removeObj = (obj) => {
            if (!obj) return;
            const node = obj.group || obj.mesh || obj;
            if (typeof obj.removeFromScene === 'function') {
                obj.removeFromScene();
            } else if (node && node.parent) {
                node.parent.remove(node);
            }
            if (node && typeof node.traverse === 'function') {
                node.traverse((c) => {
                    if (c.geometry && typeof c.geometry.dispose === 'function') c.geometry.dispose();
                    if (c.material) {
                        const mats = Array.isArray(c.material) ? c.material : [c.material];
                        mats.forEach((m) => {
                            if (m.map) m.map.dispose();
                            if (typeof m.dispose === 'function') m.dispose();
                        });
                    }
                });
            }
        };
        const subEl = document.getElementById('ch2-flight-subtitle');
        if (subEl) subEl.style.display = 'none';

        removeObj(this.skyport);
        removeObj(this.observatory);
        removeObj(this.rangerOutpostStation);
        removeObj(this.rangerOutpost);
        removeObj(this.relaySatellite);
        removeObj(this.gateRX7);
        removeObj(this.disabledGate);
        removeObj(this.strangeSignal);
        removeObj(this.abandonedRelay);
        removeObj(this.firstAnomaly);
        if (this.solarPlants) this.solarPlants.forEach(removeObj);
        if (this.ch1NavWaypoints) this.ch1NavWaypoints.forEach(removeObj);
        if (this.threeSignalMarkers) this.threeSignalMarkers.forEach(removeObj);
        if (this.ch1OrbitLines) this.ch1OrbitLines.forEach(removeObj);

        this.skyport = null;
        this.observatory = null;
        this.rangerOutpostStation = null;
        this.rangerOutpost = null;
        this.relaySatellite = null;
        this.satellitePilotingActive = false;
        this.gateRX7 = null;
        this.disabledGate = null;
        this.solarPlants = [];
        this.strangeSignal = null;
        this.abandonedRelay = null;
        this.firstAnomaly = null;
        this.ch1NavWaypoints = [];
        this.threeSignalMarkers = [];
        this.ch1OrbitLines = [];

        // 2. Build Chapter 2 Binary Star Sector (Binary Stars, Space Outpost, Mechanical Planet, White Dwarf, Khyron)
        this.binarySector = new BinarySectorSystem(scene);
        this.gateBX9 = new JumpchainGate(scene, this.binarySector.gateBX9Pos, {
            name: 'Gate BX-9',
            radius: 38,
            state: 'dormant',
            type: 'exit',
            chapterExit: 2
        });
        this.gateBX9.group.lookAt(this.binarySector.mechanicalPlanetPos);
        this.gateBX9.setState('dormant');
        this.gateKS4 = new JumpchainGate(scene, this.binarySector.gateKS4Pos, {
            name: 'Gate KS-4',
            radius: 34,
            state: 'dormant',
            type: 'ally'
        });
        this.gateKS4.group.lookAt(this.binarySector.mechanicalPlanetPos);
        this.gateKS4.setState('dormant');

        this.ch2State = {
            cutscene1Played: false,
            cutscene1Active: false,
            choiceOpen: false,
            helpedKhyron: null,
            towedToMech: false,
            cutscene2Played: false,
            cutscene2Active: false,
            mechPhase: 0,
            outpostUpgrades: { wingtips: false, prow: false, dorsal: false },
            mechUpgrades: { plasma_belly: false, overdrive: false, khyron_repaired: false },
            collapseActive: false,
            collapseTimer: 600,
            waveTimer: 120,
            waveCount: 0,
            gateKS4Activated: false,
            farewellPlayed: false,
            escapeComplete: false,
            respawnAtCh2Checkpoint: false
        };

        // 3. Position Milano entering the Binary Sector facing Sector Space Outpost
        if (this.ship) {
            this.ship.docked = false;
            this.ship._inputLocked = false;
            this.ship.cockpitView = false;
            if (this.ship.mesh) this.ship.mesh.visible = true;
            if (this.ship.cockpitMesh) this.ship.cockpitMesh.visible = false;
            const spawnPos = new THREE.Vector3(4650, 110, 4150);
            const lookTarget = this.binarySector.spaceOutpostPos.clone();
            const m = new THREE.Matrix4().lookAt(spawnPos, lookTarget, new THREE.Vector3(0, 1, 0));
            const q = new THREE.Quaternion().setFromRotationMatrix(m);
            this.ship.teleportTo(spawnPos, q);
            this.ship.velocity.set(0, 0, 0);
        }

        this.engine.state.ship.hull = 100;
        this.engine.state.ship.shields = 100;
        this.engine.state.ship.fuel = 100;
        this.engine.state.ship.heat = 0;
        this.engine.state.ship.power = 100;

        if (this.camera) {
            this.camera.fov = 65;
            this.camera.updateProjectionMatrix();
        }
        this.engine.input.setMode('flight');

        // 4. Register Chapter 2 Interactables (Note: InteractionSystem expects key: 'E')
        if (this.interactionSystem) {
            this.interactionSystem.register(this.binarySector.spaceOutpost, {
                name: 'Sector Space Outpost',
                action: 'Dock & Retrofit Milano',
                key: 'E',
                range: 360,
                condition: () => this.engine.state.chapter === 2 && this.engine.state.mission === '2.1',
                callback: () => this._openCh2OutpostUpgradeBay()
            });

            this.interactionSystem.register(this.binarySector.khyronGroup, {
                name: "Khyron's Jedi Starfighter",
                action: 'Hail Pilot Khyron',
                key: 'E',
                range: 210,
                condition: () => this.engine.state.chapter === 2 && this.engine.state.mission === '2.3' && !this.ch2State.choiceOpen && this.ch2State.helpedKhyron === null,
                callback: () => this._openKhyronChoiceEncounter()
            });

            this.interactionSystem.register(this.binarySector.mechanicalPlanet, {
                name: 'Mechanical Planet Foundry',
                action: 'Enter Hollowed Drydock Bay',
                key: 'E',
                range: 460,
                condition: () => this.engine.state.chapter === 2 && (this.engine.state.mission === '2.4' || (this.engine.state.mission === '2.3' && this.ch2State.helpedKhyron === true)),
                callback: () => this._openCh2MechBay()
            });

            this.interactionSystem.register(this.gateKS4, {
                name: 'Khyron Jump Gate KS-4',
                action: 'Power & Activate Khyron’s Gate KS-4',
                key: 'E',
                range: 175,
                condition: () => this.engine.state.chapter === 2 && this.engine.state.mission === '2.5' && this.ch2State.helpedKhyron === true && !this.ch2State.gateKS4Activated,
                callback: () => this._activateCh2GateKS4()
            });

            this.interactionSystem.register(this.gateBX9, {
                name: 'Jump Gate BX-9',
                action: 'Engage Jumpchain Escape',
                key: 'E',
                range: 175,
                condition: () => this.engine.state.chapter === 2 && this.engine.state.mission === '2.5' && (!this.ch2State.helpedKhyron || this.ch2State.gateKS4Activated) && !this.ch2State.escapeComplete,
                callback: () => this._initiateCh2GateJump()
            });
        }

        // 5. Hide countdown HUD until White Dwarf destabilizes
        const ch2Hud = document.getElementById('ch2-countdown-hud');
        if (ch2Hud) ch2Hud.style.display = 'none';

        // 6. Launch Chapter 2 story objectives & FRIDAY's eerie Binary Sector remark
        if (this.storyManager && typeof this.storyManager.startChapter2 === 'function') {
            this.storyManager.startChapter2();
        }
        if (this.navSystem) {
            this.navSystem.clearManualTarget();
            this.navSystem.update(this.ship ? this.ship.getPosition() : null);
        }

        UI.notify('CHAPTER 2 // A NEW ALLY', 'Entered Binary Star Sector. Dock at Sector Space Outpost to upgrade Milano!', 'discovery', 5500);
        UI.setText('controls-hint', 'MISSION 2.1: FLY TO SECTOR SPACE OUTPOST | [E] DOCK & UPGRADE | [M] STAR MAP');

        if (!this._skipCh2ArrivalDialogue) {
            setTimeout(() => {
                if (!this._skipCh2ArrivalDialogue && this.engine.state.chapter === 2 && this.engine.state.mission === '2.1' && this.dialogueSystem && !this.dialogueSystem.isActive() && Characters.khyron) {
                    this.dialogueSystem.startConversation(Characters.khyron.getBinaryArrival());
                }
            }, 1200);
        }
    }

    _renderStarMapInfo() {
        const overlay = document.getElementById('star-map-overlay');
        const canvas = document.getElementById('starmap-canvas');
        if (!canvas || !overlay) return;

        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width || window.innerWidth;
        canvas.height = rect.height || (window.innerHeight - 100);

        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const baseScale = Math.min(w, h) / 28000; // Fits compact 12,400m Aurelia system cleanly
        let mapZoom = this._starMapZoom || 1.0;
        let panX = this._starMapPanX || 0;
        let panY = this._starMapPanY || 0;
        let isDragging = false;
        let dragMoved = false;
        let dragStartX = 0, dragStartY = 0;

        const shipPos = this.ship ? this.ship.getPosition() : new THREE.Vector3(0, 0, 0);

        const locations = (this.engine.state.chapter === 3 && this.ch3Sector) ? [
            { id: 'black_hole', name: 'GALACTIC CORE BLACK HOLE', pos: this.ch3Sector.blackHolePos.clone(), type: 'Supermassive Singularity', color: '#ffaa44', radius: 11, status: 'Gravitational Slingshot Core' },
            ...this.ch3Sector.relayGates.map((g, idx) => ({
                id: `relay_c${idx+1}`, name: `RELAY GATE C-${idx+1}`, pos: g.getPosition(), type: 'Relay Gate', color: g.state === 'active' ? '#00ffaa' : '#00e5ff', radius: 6, status: this.ch3Sector.relayDestroyed ? 'DESTROYED' : (g.state === 'active' ? 'ONLINE' : 'OFFLINE')
            })),
            ...this.ch3Sector.sectorPlanets.map(p => ({
                id: p.id, name: p.name, pos: p.getPosition(), type: 'Galactic Core Planet', color: p.color, radius: 6, status: 'Core Orbit'
            })),
            { id: 'main_gate', name: 'SOLARA HOME GATE MX-0', pos: this.ch3Sector.mainGatePos.clone(), type: 'Main Home Jump Gate', color: '#ffd700', radius: 8.5, status: this.ch3Sector.mainGate?.state === 'active' ? 'ACTIVE PORTAL' : 'LOCKED' }
        ] : (this.engine.state.chapter === 2 && this.binarySector) ? [
            { id: 'binary_stars',  name: 'BINARY STARS',        pos: new THREE.Vector3(0, 0, 0), type: 'Binary Star Core', color: '#88d8ff', radius: 10, status: 'Orbiting Mass-Transfer Pair' },
            { id: 'space_outpost', name: 'SECTOR SPACE OUTPOST', pos: this.binarySector.spaceOutpostPos.clone(), type: 'Ranger Outpost', color: '#00e5ff', radius: 6.5, status: 'Hull Retrofit Dock' },
            { id: 'mech_planet',   name: 'MECHANICAL PLANET',    pos: this.binarySector.mechanicalPlanetPos.clone(), type: 'Hollowed Foundry', color: '#ffaa33', radius: 8.5, status: 'Heavy Weapons & Drydock' },
            { id: 'white_dwarf',   name: 'WHITE DWARF',          pos: this.binarySector.whiteDwarfPos.clone(), type: 'Degenerate Remnant', color: '#b4e8ff', radius: 7.5, status: this.ch2State.collapseActive ? 'CRITICAL // SUPERNOVA COLLAPSE' : 'Accretion Instability' },
            { id: 'khyron_ship',   name: "KHYRON'S STARFIGHTER", pos: this.binarySector.khyronGroup ? this.binarySector.khyronGroup.position.clone() : new THREE.Vector3(-1200, 50, -400), type: 'Allied Vessel', color: '#00ffaa', radius: 5, status: this.ch2State.helpedKhyron ? 'ALLIED / ESCORT' : (this.ch2State.helpedKhyron === false ? 'STRANDED' : 'DRIFTING SIGNAL') },
            ...(this.binarySector.sectorPlanets ? this.binarySector.sectorPlanets.map(p => ({
                id: p.id, name: p.name, pos: p.getPosition(), type: p.classification, color: p.color, radius: p.id === 'saturn_major' ? 8 : 6, status: p.atmosphere
            })) : []),
            { id: 'gate_bx9',      name: 'JUMP GATE BX-9',       pos: this.binarySector.gateBX9Pos.clone(), type: 'Jump Chain Gate', color: '#ffd700', radius: 7.5, status: this.engine.state.mission === '2.5' ? 'ONLINE — ESCAPE PORTAL' : 'DORMANT' },
            ...(this.ch2State.helpedKhyron ? [{ id: 'gate_ks4', name: 'JUMP GATE KS-4', pos: this.binarySector.gateKS4Pos.clone(), type: "Khyron's Jump Gate", color: '#00ffaa', radius: 6.5, status: this.engine.state.mission === '2.5' ? 'ONLINE — ALLY VECTOR' : 'DORMANT' }] : [])
        ] : [
            { id: 'sun',         name: 'AURELIA PRIMARY STAR', pos: new THREE.Vector3(0, 0, 0), type: 'Star', color: '#ffcc44', radius: 10, status: 'G2V Solar Barycenter' },
            { id: 'vesper',      name: 'VESPER',   pos: this.aureliaSystem?.vesper ? this.aureliaSystem.vesper.getPosition() : new THREE.Vector3(2200, 0, 4900), type: 'Molten Lava World', color: '#ff6600', radius: 6, status: 'Orbit 1 (5,400m · Extreme Heat)' },
            { id: 'rubicon',     name: 'RUBICON',  pos: this.aureliaSystem?.rubicon ? this.aureliaSystem.rubicon.getPosition() : new THREE.Vector3(-1400, 60, -6400), type: 'Ringed High-Gravity World', color: '#ff5533', radius: 7, status: 'Orbit 2 (6,600m · 1.85g Pull)' },
            { id: 'moridia',     name: 'MORIDIA',  pos: this.aureliaSystem?.moridia ? this.aureliaSystem.moridia.getPosition() : new THREE.Vector3(-5400, 0, 5600), type: 'Terrestrial Habitable', color: '#33bb66', radius: 6.5, status: 'Orbit 3 (7,800m · Magnetosphere)' },
            { id: 'serendip',    name: 'SERENDIP', pos: this.aureliaSystem?.serendip ? this.aureliaSystem.serendip.getPosition() : new THREE.Vector3(7800, 0, 4300), type: 'Exotic Terrestrial', color: '#4488ff', radius: 7, status: 'Orbit 4 (9,000m · Xenon Storm)' },
            { id: 'tempest',     name: 'TEMPEST',  pos: this.aureliaSystem?.tempest ? this.aureliaSystem.tempest.getPosition() : new THREE.Vector3(-8100, 120, -6100), type: 'Gas Giant (Ringed)', color: '#aa88ff', radius: 9, status: 'Orbit 5 (10,200m · Skyport)' },
            { id: 'frost',       name: 'FROST',    pos: this.aureliaSystem?.frost ? this.aureliaSystem.frost.getPosition() : new THREE.Vector3(-4200, 0, 10600), type: 'Ice Giant', color: '#2255ff', radius: 7.5, status: 'Orbit 6 (11,400m · Cryo Hazard)' },
            { id: 'cryon',       name: 'CRYON',    pos: this.aureliaSystem?.cryon ? this.aureliaSystem.cryon.getPosition() : new THREE.Vector3(9000, -40, -8400), type: 'Methane Ice Giant', color: '#22ddff', radius: 7.5, status: 'Orbit 7 (12,400m · -18 Heat/s)' },
            { id: 'observatory', name: 'THE OBSERVATORY', pos: this.observatory ? this.observatory.getPosition() : new THREE.Vector3(3200, 90, 5200), type: 'Observatory', color: '#00ff88', radius: 5.5, status: 'System Scanner Array' },
            { id: 'skyport',     name: 'AURELIA SKYPORT', pos: this.skyport ? this.skyport.getPosition() : new THREE.Vector3(-7820, 230, -5680), type: 'Station', color: '#00f0ff', radius: 6, status: 'Orbit 5 Logistics Hub' },
            { id: 'outpost',     name: 'ABANDONED RANGER OUTPOST', pos: this.rangerOutpost ? this.rangerOutpost.position : new THREE.Vector3(-2800, 90, 900), type: 'Structure', color: '#ffaa00', radius: 6, status: 'Repair Drydock' },
            { id: 'relay',       name: 'DRIFTING RELAY SATELLITE', pos: this.relaySatellite ? this.relaySatellite.getPosition() : new THREE.Vector3(4100, 110, -2100), type: 'Comm Relay', color: '#00e5ff', radius: 5.5, status: 'Orbital Relay' },
            ...(this.solarPlants ? this.solarPlants.map(p => ({ id: `solar_${p.config.id}`, name: p.config.name, pos: p.getPosition(), type: 'Solar Power Plant', color: p.activated ? '#00ffaa' : '#ffaa00', radius: 5.5, status: p.activated ? 'ONLINE' : 'OFFLINE' })) : []),
            { id: 'gate_rx7',    name: 'GATE RX-7', pos: this.gateRX7 ? this.gateRX7.getPosition() : new THREE.Vector3(-6200, 80, 6200), type: 'Power Relay Gate', color: '#ffaa00', radius: 7, status: this.gateRX7Activated ? 'ONLINE' : 'Offline Power Relay' },
            { id: 'gate',        name: 'GATE AX-7', pos: this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(8400, 60, -3200), type: 'Jump Chain Gate', color: '#ffd700', radius: 7.5, status: this.engine.state.gateRepaired ? 'ONLINE — EXIT PORTAL' : 'Perimeter Orbit' }
        ];

        if (this.engine.state.chapter !== 2 && this.engine.state.chapter !== 3) {
            if (this.strangeSignal) locations.push({ id: 'signal', name: 'UNKNOWN SIGNAL', pos: this.strangeSignal.getPosition(), type: 'Signal', color: '#ffd700', radius: 5, status: 'Active Emission' });
            if (this.firstAnomaly) locations.push({ id: 'anomaly', name: 'AURELLIA ANOMALY', pos: this.firstAnomaly.getPosition(), type: 'Anomaly', color: '#ff44aa', radius: 5, status: 'Quantum Distortion' });
        }

        this.navSystem.setLocations(locations);

        let hoveredLoc = null;
        let selectedLoc = this.navSystem.getActiveTarget() ? locations.find(l => l.name === this.navSystem.getActiveTarget().name) : null;

        const worldToCanvas = (pos) => {
            const effScale = baseScale * mapZoom;
            return {
                x: cx + panX + pos.x * effScale,
                y: cy + panY + pos.z * effScale
            };
        };

        const drawMap = () => {
            const effScale = baseScale * mapZoom;
            ctx.clearRect(0, 0, w, h);

            ctx.strokeStyle = 'rgba(0, 212, 255, 0.05)';
            ctx.lineWidth = 1;
            const gridSize = 40;
            for (let x = 0; x < w; x += gridSize) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
            for (let y = 0; y < h; y += gridSize) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            }

            const sunPt = worldToCanvas(new THREE.Vector3(0, 0, 0));
            const orbitRadii = (this.engine.state.chapter === 3)
                ? [1200, 3200, 4800, 6800, 8400]
                : (this.engine.state.chapter === 2)
                    ? [3200, 4400, 4800, 5600, 6550, 8100, 9200]
                    : [4200, 5400, 6600, 7800, 9000, 10200, 11400, 12400];
            orbitRadii.forEach(r => {
                ctx.strokeStyle = this.engine.state.chapter === 2 ? 'rgba(90, 155, 200, 0.11)' : 'rgba(0, 212, 255, 0.16)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(sunPt.x, sunPt.y, r * effScale, 0, Math.PI * 2);
                ctx.stroke();
            });

            const activeTarget = this.navSystem.getActiveTarget();
            if (activeTarget && activeTarget.pos) {
                const pPt = worldToCanvas(shipPos);
                const tPt = worldToCanvas(activeTarget.pos);
                ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
                ctx.setLineDash([4, 4]);
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(pPt.x, pPt.y);
                ctx.lineTo(tPt.x, tPt.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            locations.forEach(loc => {
                const pt = worldToCanvas(loc.pos);
                const isHovered = hoveredLoc && hoveredLoc.id === loc.id;
                const isSelected = selectedLoc && selectedLoc.id === loc.id;
                const isActiveTarget = activeTarget && activeTarget.name === loc.name;

                if (isSelected || isActiveTarget) {
                    ctx.strokeStyle = loc.color;
                    ctx.shadowColor = loc.color;
                    ctx.shadowBlur = 12;
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, loc.radius + 6, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }

                ctx.fillStyle = loc.color;
                ctx.shadowColor = loc.color;
                ctx.shadowBlur = isHovered ? 15 : 6;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, isHovered ? loc.radius + 2 : loc.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;

                ctx.fillStyle = isHovered ? '#ffffff' : (isSelected ? '#ffd700' : 'rgba(255,255,255,0.78)');
                ctx.font = isHovered ? 'bold 11px sans-serif' : '10px sans-serif';
                ctx.fillText(loc.name, pt.x + loc.radius + 6, pt.y + 4);
            });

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

            const info = document.getElementById('starmap-info');
            if (info) {
                info.textContent = `AURELIA SYSTEM — ${locations.length} LOCATIONS | ZOOM: ${mapZoom.toFixed(1)}X | SCROLL TO ZOOM · DRAG TO PAN · CLICK BODY TO SET ROUTE · [M] CLOSE`;
            }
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
                const distKm = shipPos.distanceTo(loc.pos) / 1000;
                dEl.textContent = distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(2)} km`;
            }

            const btnSet = document.getElementById('btn-set-dest');
            if (btnSet) {
                btnSet.onclick = () => {
                    this.navSystem.setManualTarget(loc);
                    overlay.style.display = 'none';
                    overlay.classList.remove('visible');
                    this.engine.input.setMode('flight');
                    UI.notify('ROUTE LOCKED', `Navigation path set to ${loc.name}`, 'info', 2500);
                };
            }
        };

        canvas.onwheel = (e) => {
            e.preventDefault();
            const zoomFactor = e.deltaY < 0 ? 1.16 : 0.86;
            mapZoom = THREE.MathUtils.clamp(mapZoom * zoomFactor, 0.55, 4.5);
            this._starMapZoom = mapZoom;
            drawMap();
        };

        canvas.onmousedown = (e) => {
            isDragging = true;
            dragMoved = false;
            dragStartX = e.clientX - panX;
            dragStartY = e.clientY - panY;
        };

        canvas.onmouseup = () => {
            isDragging = false;
        };

        canvas.onmousemove = (e) => {
            if (isDragging) {
                const nx = e.clientX - dragStartX;
                const ny = e.clientY - dragStartY;
                if (Math.hypot(nx - panX, ny - panY) > 4) dragMoved = true;
                panX = nx; panY = ny;
                this._starMapPanX = panX;
                this._starMapPanY = panY;
                canvas.style.cursor = 'grabbing';
                drawMap();
                return;
            }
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
            canvas.style.cursor = hoveredLoc ? 'pointer' : 'grab';
            drawMap();
        };

        canvas.onclick = () => {
            if (dragMoved) { dragMoved = false; return; }
            if (hoveredLoc) {
                selectedLoc = hoveredLoc;
                updateInfoPanel(selectedLoc);
                drawMap();
            }
        };

        drawMap();
        if (selectedLoc) updateInfoPanel(selectedLoc);
    }

    _dockAtSkyport() {
        // If AI is already integrated, do not dock or repeat the introduction
        if (this.engine.state.dialogueFlags && this.engine.state.dialogueFlags.fridayIntegrated) {
            UI.notify(
                'FRIDAY [AI]',
                'Skyport core is offline. Stay on mission course.',
                'warning',
                3500
            );
            // Gently deflect ship outward so it stays in open flight
            if (this.ship) {
                const forward = this.ship.getForward();
                this.ship.velocity.copy(forward).multiplyScalar(35);
            }
            return;
        }

        if (this.ship.docked || this._landingSequence) return;

        this._landShipAtStation(this.skyport, 'Aligning thrusters for Aurelia Skyport landing pad...', () => {
            const dockingOverlay = document.getElementById('docking-overlay');
            if (dockingOverlay) dockingOverlay.classList.add('visible');

            setTimeout(() => {
                if (dockingOverlay) dockingOverlay.classList.remove('visible');

                const convo = {
                    speaker: 'FRIDAY [SENTINEL AI]',
                    portrait: '💠',
                    nodes: [
                        {
                            text: "Skyport core awakened! Scanning your docked ship, and wait a second, your Ranger badge says Eliron, right?"
                        },
                        {
                            speaker: 'ELIRON',
                            portrait: '👨‍🚀',
                            text: "Yes, that's me. Why is the entire station dark? Where did everyone go?"
                        },
                        {
                            speaker: 'FRIDAY [SENTINEL AI]',
                            portrait: '💠',
                            text: "I'm FRIDAY, the Skyport Sentinel AI. There are no people left in Aurelia. The Space Rangers evacuated nearly thirty years ago after heavy rogue attacks."
                        },
                        {
                            speaker: 'ELIRON',
                            portrait: '👨‍🚀',
                            text: "Thirty years ago. So there really is nobody here to rescue me."
                        },
                        {
                            speaker: 'FRIDAY [SENTINEL AI]',
                            portrait: '💠',
                            text: "Correct, and Skyport backup power is shutting down fast. Connect my AI core to your ship's computer right now, and I'll help you repair your ship and get back home."
                        },
                        {
                            speaker: 'ELIRON',
                            portrait: '👨‍🚀',
                            text: "Okay, let's do it. Starting AI core transfer into the Milano mainframe now."
                        }
                    ],
                    onEnd: () => {
                        this.startAITransferSequence(() => {
                            this.finishSkyportAndLaunch();
                        });
                    }
                };

                this.dialogueSystem.startConversation(convo);
            }, 900);
        });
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
        // 1. Mark AI integration persistent state (Star Map remains locked until Observatory scan)
        this.engine.state.dialogueFlags = this.engine.state.dialogueFlags || {};
        this.engine.state.dialogueFlags.fridayIntegrated = true;
        this.engine.state.fridayIntegrated = true;
        this.engine.state.mapUnlocked = false;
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

        // 4. Properly undock ship (restores thrusterGroup.visible!) and launch cleanly into open space
        if (this.ship) {
            const skyportPos = this.skyport ? this.skyport.getPosition() : new THREE.Vector3(-16900, 120, -13200);
            this.ship.undock(skyportPos.clone().add(new THREE.Vector3(0, 40, 350)), this.ship.quaternion.clone());
            this.ship.velocity.set(0, 0, -50);
            this.ship._updateMesh();
        }

        // 5. Force flight input mode unconditionally and cleanly reset pointer lock
        this.engine.input.setMode('flight');
        this.engine.input.exitPointerLock();

        // 6. Keep Minimap hidden until Observatory system scan (Mission 1.4)
        const minimap = document.getElementById('hud-minimap');
        if (minimap) {
            minimap.style.display = 'none';
            minimap.classList.remove('visible');
        }

        // 7. Advance Mission to 1.2 and lock Navigation Target to Abandoned Ranger Outpost
        const outpostPos = this.rangerOutpostStation ? this.rangerOutpostStation.getPosition() : new THREE.Vector3(3810, 40, -2200);
        if (this.navSystem) {
            this.navSystem.mode = 'auto';
            this.navSystem.autoTarget = { name: 'ABANDONED RANGER OUTPOST', pos: outpostPos, type: 'Structure' };
            this.navSystem.manualTarget = null;
        }

        // 8. Force immediate HUD Mission Tracker update
        const distKm = (this.navSystem && this.ship) ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 4.2;
        UI.updateMissionTracker(
            'MISSION 1.2',
            'Fly to Abandoned Ranger Outpost to repair your ship & refill fuel',
            'ABANDONED RANGER OUTPOST',
            distKm,
            'MISSION'
        );

        // 9. Feedback notifications & Audio
        UI.notify('AI INTEGRATION', 'FRIDAY online — Star Map offline until Observatory scan', 'discovery', 5000);
        UI.notify('NEW OBJECTIVE', 'Fly to Abandoned Ranger Outpost for ship repairs & fuel', 'info', 4500);
        FridayVoice.speak("AI integration complete! Your hull and fuel are critical, so head to the Abandoned Ranger Outpost first to repair your ship and refuel.");
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }

        UI.show('hud');
        UI.show('controls-hint');
        UI.setText('controls-hint', 'CLICK FOR MOUSE | [W/A/S/D] FLY | [SHIFT] BOOST | [R] COCKPIT');
    }

    _dockAtObservatory() {
        if (this.ship.docked || this._landingSequence) return;

        this._landShipAtStation(this.observatory, 'Landing at The Observatory docking pad...', () => {
            const dockingOverlay = document.getElementById('docking-overlay');
            if (dockingOverlay) dockingOverlay.classList.add('visible');

            setTimeout(() => {
                if (dockingOverlay) dockingOverlay.classList.remove('visible');

                const convo = {
                    speaker: 'FRIDAY [AI]',
                    portrait: '💠',
                    nodes: [
                        {
                            text: "Observatory uplink is synchronized! Relay Satellite signals are locked and the sensor array is powered on."
                        },
                        {
                            speaker: 'ELIRON',
                            portrait: '👨‍🚀',
                            text: "Awesome! Let's run the full system scan so our Star Map comes online and plots Gate AX-7!"
                        },
                        {
                            speaker: 'FRIDAY [AI]',
                            portrait: '💠',
                            text: "Press S right now for a Full Aurelia System Scan to bring your Star Map online, or optionally press U anytime if you want to explore planets and nebulae through the telescope!"
                        }
                    ],
                    onEnd: () => {
                        UI.show('controls-hint');
                        UI.setText('controls-hint', '[ S ] FULL SYSTEM SCAN (UNLOCK MAP) | [ U ] OPTIONAL TELESCOPE | [ ESC ] UNDOCK');
                        this.enableTelescopeMode();
                    }
                };

                this.dialogueSystem.startConversation(convo);
            }, 850);
        });
    }

    _runObservatoryFullSystemScan() {
        if (this._observatorySystemScanDone) return;
        this._observatorySystemScanDone = true;
        this.telescopeScanned = true;
        this.engine.state.mapUnlocked = true;
        this.engine.state.dialogueFlags = this.engine.state.dialogueFlags || {};
        this.engine.state.dialogueFlags.telescopeScanned = true;

        const minimap = document.getElementById('hud-minimap');
        if (minimap) {
            minimap.style.display = 'flex';
            minimap.classList.add('visible');
        }
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playScanSound();
            setTimeout(() => { if (this.audioManager.initialized) this.audioManager.playDiscoveryChime(); }, 400);
        }
        const scanOverlay = document.getElementById('scan-overlay');
        if (scanOverlay) {
            scanOverlay.classList.add('active');
            setTimeout(() => scanOverlay.classList.remove('active'), 1100);
        }
        UI.notify('FULL SYSTEM SCAN COMPLETE', 'All 7 planets charted onto Star Map [M]! Exit Gate AX-7 coordinates locked.', 'discovery', 5000);
        FridayVoice.speak("Full system scan complete! All seven Aurelia worlds are now mapped. Proceed to exit Gate AX-7.");

        setTimeout(() => {
            this.completeObservatoryAndLaunch();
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
            if (e.code === 'KeyS' && this.ship && this.ship.docked && !this.telescopeActive) {
                this._runObservatoryFullSystemScan();
            } else if (e.code === 'KeyU' && this.ship && this.ship.docked) {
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
                this.triggerHelixLoreAnalysis(this.activeTelescopeTarget);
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

        // 6. The Helix Nebula — Eye of God (Matches actual sky position in space.js!)
        targets.push({
            id: 'helix_nebula',
            name: 'THE HELIX NEBULA // EYE OF GOD',
            pos: new THREE.Vector3(-12000, 4200, -28000),
            classification: 'PLANETARY NEBULA / DYING STELLAR CORE',
            semiMajorAxis: 'Deep Cosmic Void (650 Light Years)',
            period: 'Nebular Expansion: ~10,600 yr Epoch',
            mass: 'Central White Dwarf (~0.6 M☉)',
            gravity: 'Core Surface: 10^7 m/s²',
            temp: 'Central Star: ~120,000 K | Shell: 10,000 K',
            atmosphere: 'Ionized Hydrogen (H-α), Singly Ionized Nitrogen, Doubly Ionized Oxygen',
            lore: "Archival Analysis: NGC 7293 — The Helix Nebula, historically charted as the 'Eye of God'. Formed approximately 10,600 years ago when an intermediate-mass dying star shed its gaseous envelope. Its central white dwarf emits intense ultraviolet radiation, ionizing ejected rings of glowing hydrogen and oxygen plasma."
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
        this.lastScannedTarget = target;
        this.telescopeScanned = true;

        UI.notify('TELEMETRY ARCHIVED', `${target.name} — ${target.classification}`, 'discovery', 4000);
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
            orbitalPeriod: target.period || 'Standard Orbit',
            lore: target.lore || `${target.name} telemetry synchronized with ship mainframe.`
        };

        // Slide out Scanned Telemetry Dossier Panel & archive to database
        if (this.scanningSystem && typeof this.scanningSystem.showScannedDossier === 'function') {
            this.scanningSystem.showScannedDossier(dossierData);
        } else {
            this.engine.state.scannedDatabase = this.engine.state.scannedDatabase || {};
            this.engine.state.scannedDatabase[target.name] = dossierData;
        }

        // Bind dossier AI analysis button & FRIDAY speech STRICTLY to the exact targeted object!
        const loreBtn = document.getElementById('dossier-lore-btn');
        if (loreBtn) {
            loreBtn.onclick = (e) => {
                e.stopPropagation();
                this.triggerHelixLoreAnalysis(target);
            };
        }

        const summarySpoken = `${target.name}: ${target.classification.toLowerCase()}. Temperature ${target.temp}. ${(target.lore || '').split('.')[0]}.`;
        FridayVoice.speak(summarySpoken);

        // Unlock Star Map & Minimap when scanning via optional Telescope as well
        const firstMapUnlock = !this.engine.state.mapUnlocked;
        this.engine.state.mapUnlocked = true;
        this.engine.state.dialogueFlags = this.engine.state.dialogueFlags || {};
        this.engine.state.dialogueFlags.telescopeScanned = true;
        const minimap = document.getElementById('hud-minimap');
        if (minimap) {
            minimap.style.display = 'flex';
            minimap.classList.add('visible');
        }
        if (firstMapUnlock) {
            UI.notify('STAR MAP ONLINE', 'System charted! Press [M] to zoom/pan Star Map, or [ESC] to proceed to Gate AX-7.', 'discovery', 5000);
        }
    }

    completeObservatoryAndLaunch() {
        if (this._telescopeCleanup) {
            this._telescopeCleanup();
            this._telescopeCleanup = null;
        }

        const obsPos = this.observatory.getPosition();
        this.ship.undock(obsPos.clone().add(new THREE.Vector3(0, 40, 140)), this.ship.quaternion.clone());
        this.ship.velocity.set(0, 0, -50);
        this.ship._updateMesh();

        this.engine.input.setMode('flight');
        this.engine.input.exitPointerLock();

        this.engine.state.mission = '1.7';
        this.engine.state.mapUnlocked = true;
        this.engine.state.gateRepaired = true;
        if (this.disabledGate) {
            this.disabledGate.setState('active');
        }
        if (this.storyManager) {
            this.storyManager.startChapter1Mission1_7();
        }
        const gatePos = this.disabledGate ? this.disabledGate.getPosition() : new THREE.Vector3(-4915, 20, -3442);

        if (this.navSystem) {
            this.navSystem.autoTarget = { name: 'GATE AX-7', pos: gatePos, type: 'Jump Chain' };
            this.navSystem.mode = 'auto';
            this.navSystem.manualTarget = null;
        }

        UI.updateMissionTracker(
            'MISSION 1.7',
            'Use Star Map [M] to reach Jump Gate AX-7 & warp to Chapter 2',
            'GATE AX-7',
            this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 6.0,
            'MISSION'
        );

        UI.notify('STAR MAP & GATE AX-7 ONLINE', 'Exit Jump Gate AX-7 is active! Open Star Map [M] and fly to Gate AX-7.', 'discovery', 5500);
        UI.show('hud');
        UI.show('controls-hint');
        UI.setText('controls-hint', '[M] STAR MAP | [W/A/S/D] FLY TO GATE AX-7 | [SHIFT] BOOST | [R] COCKPIT');
    }

    _dockAtRangerOutpost() {
        if (this.ship.docked || this._landingSequence) return;

        this._landShipAtStation(this.rangerOutpostStation, 'Aligning ship to Ranger Outpost repair bay...', () => {
            const dockingOverlay = document.getElementById('docking-overlay');
            if (dockingOverlay) dockingOverlay.classList.add('visible');

            setTimeout(() => {
                if (dockingOverlay) dockingOverlay.classList.remove('visible');

                const convo = {
                    speaker: 'FRIDAY [AI]',
                    portrait: '💠',
                    nodes: [
                        {
                            text: "Outpost repair gantry connected. Spare titanium patches, welding torches, and deuterium fuel reserves are ready inside."
                        },
                        {
                            speaker: 'ELIRON',
                            portrait: '👨‍🚀',
                            text: "Alright, I'm heading inside the engineering bay to patch the fractures, calibrate the manifold, and refill our fuel."
                        },
                        {
                            speaker: 'FRIDAY [AI]',
                            portrait: '💠',
                            text: "Watch your step around the cracked hull seam. Seal the hull first, calibrate pressure to 320 to 360 kilopascals, then fill the deuterium tank."
                        }
                    ],
                    onEnd: () => {
                        this.openRangerRepairModal();
                    }
                };

                this.dialogueSystem.startConversation(convo);
            }, 850);
        });
    }

    openRangerRepairModal() {
        const outpostPos = this.rangerOutpostStation
            ? this.rangerOutpostStation.getPosition()
            : (this.rangerOutpost ? this.rangerOutpost.position.clone() : new THREE.Vector3(3810, 40, -2200));

        const undockOutpost = () => {
            if (this.ship) {
                this.ship.undock(outpostPos.clone().add(new THREE.Vector3(0, 30, 140)), this.ship.quaternion.clone());
                this.ship.velocity.set(0, 0, -50);
                this.ship._updateMesh();
            }
            if (this.interactionSystem) this.interactionSystem.cooldown = 3.0;
            this.engine.input.setMode('flight');
            this.engine.input.exitPointerLock();
            UI.show('hud');
            UI.show('controls-hint');
        };

        this.repair2DMiniGame = new ShipRepair2DMiniGame({
            audioManager: this.audioManager,
            onComplete: () => {
                // Restore ship stats & fix damaged starboard thruster imbalance
                this.engine.state.ship.hull = 100;
                this.engine.state.ship.fuel = 100;
                this.engine.state.ship.heat = 0;
                this.engine.state.ship.boostMultiplier = 4.5;
                this.engine.state.powerRoutingUnlocked = true;
                if (this.ship) {
                    this.ship.powerRoutingUnlocked = true;
                    this.ship.thrusterImbalance = false;
                }
                if (this.ship && this.ship.systems) {
                    this.ship.systems.repairAll(100);
                }

                // Advance Mission to 1.3 (Relay Satellite before Observatory scan)
                this.engine.state.mission = '1.3';
                this.engine.state.mapUnlocked = false;
                if (this.storyManager) {
                    this.storyManager.startChapter1Mission1_3();
                }

                const satPos = this.relaySatellite ? this.relaySatellite.getPosition() : new THREE.Vector3(1950, 110, 650);
                if (this.navSystem) {
                    this.navSystem.autoTarget = { name: 'DRIFTING RELAY SATELLITE', pos: satPos, type: 'Satellite' };
                    this.navSystem.mode = 'auto';
                    this.navSystem.manualTarget = null;
                }

                undockOutpost();

                UI.updateMissionTracker(
                    'MISSION 1.3',
                    'Locate Drifted Relay Satellite and pilot it back into orbit',
                    'DRIFTING RELAY SATELLITE',
                    this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 3.4,
                    'MISSION'
                );

                UI.notify('SHIP REPAIRED', 'Hull & Fuel 100% — Power Routing [1–4] online!', 'discovery', 5000);
                UI.setText('controls-hint', 'CLICK FOR MOUSE | [W/A/S/D] FLY | [SHIFT] BOOST | [1-4] POWER ROUTING');

                setTimeout(() => {
                    this.dialogueSystem.startConversation({
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        nodes: [
                            {
                                text: "Repairs verified! Hull integrity, fuel tank, and power routing are all back at 100 percent."
                            },
                            {
                                text: "Next, you need to fly to The Observatory and scan the Aurelia system so we can put all the planets onto your Star Map. Until then, your map stays offline."
                            },
                            {
                                speaker: 'ELIRON',
                                portrait: '👨‍🚀',
                                text: "Got it, setting course for The Observatory now."
                            },
                            {
                                speaker: 'FRIDAY [AI]',
                                portrait: '💠',
                                text: "Hold on, Observatory radar has zero signal! Its Relay Satellite drifted out of orbit. Head to the drifted satellite first and guide it back into its orbital range."
                            }
                        ]
                    });
                }, 700);
            },
            onCancel: () => {
                undockOutpost();
                UI.notify('REPAIR ABORTED', 'Dock again at Ranger Outpost [E] to finish ship repairs.', 'warning', 3500);
                UI.setText('controls-hint', '[W/A/S/D] THRUST | [SHIFT] BOOST | [E] DOCK AT RANGER OUTPOST');
            }
        });

        this.repair2DMiniGame.start();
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
                        text: "Direct remote uplink established, and the Milano is holding position."
                    },
                    {
                        text: "Fly the satellite just like your ship using W, A, S, and D, plus Space and C for height. Guide it into the glowing cyan orbit ring and press E to lock it in."
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '\u{1F9B8}\u200D\u2642\uFE0F',
                        text: "Thrusters responding smoothly. Guiding the satellite back into orbit now!"
                    }
                ],
                onEnd: () => {
                    this.satellitePilotingActive = true;
                    if (this.relaySatellite) {
                        if (this.relaySatellite.initRemotePiloting) {
                            this.relaySatellite.initRemotePiloting();
                        } else {
                            this.relaySatellite.remotePiloting = true;
                        }
                    }
                    if (this.camera) {
                        this.camera.userData.cinematic = true;
                    }
                    if (this.navSystem && this.relaySatellite) {
                        this.navSystem.autoTarget = {
                            name: 'SATELLITE ORBIT TARGET',
                            pos: this.relaySatellite.getSlotPosition(),
                            type: 'Orbit Slot'
                        };
                        this.navSystem.mode = 'auto';
                    }
                    this.engine.input.setMode('flight');
                    if (this.engine.canvas) {
                        this.engine.input.requestPointerLock(this.engine.canvas);
                    }
                    UI.setText('controls-hint', '[ SATELLITE FLIGHT ] [MOUSE] STEER · [W/S] FWD/BACK · [A/D] LEFT/RIGHT · [SPACE] BRAKE (NO BOOST) — FLY TO CYAN RING');
                    UI.show('controls-hint');
                }
            });
        }, 800);
    }

    _updateSatelliteRemotePiloting(dt) {
        if (!this.satellitePilotingActive || !this.relaySatellite) return;

        // Keep Milano ship frozen while flying the satellite
        if (this.ship) {
            this.ship.velocity.set(0, 0, 0);
            this.ship._inputLocked = true;
        }

        // Fly satellite using identical Explorer ship controls (W/S fwd/back, A/D left/right, Mouse steer, Space brake — NO boost)
        if (this.relaySatellite.applyShipControls) {
            this.relaySatellite.applyShipControls(dt, this.engine.input);
        }

        // Stable ship-style third-person chase camera behind the satellite
        if (this.camera && this.relaySatellite) {
            this.camera.userData.cinematic = true;
            const satPos = this.relaySatellite.group.position;
            const satQuat = this.relaySatellite.quaternion || this.relaySatellite.group.quaternion;
            const satFwd = typeof this.relaySatellite.getForward === 'function'
                ? this.relaySatellite.getForward()
                : new THREE.Vector3(0, 0, -1).applyQuaternion(satQuat).normalize();

            const desiredCam = new THREE.Vector3(0, 5.5, 24.0)
                .applyQuaternion(satQuat)
                .add(satPos);
            this.camera.position.lerp(desiredCam, Math.min(dt * 10.0, 1.0));

            const lookTarget = satPos.clone()
                .addScaledVector(satFwd, 35.0)
                .add(new THREE.Vector3(0, 1.0, 0));
            this.camera.lookAt(lookTarget);
        }

        const slotRadius = this.relaySatellite.slotRadius || 24.0;
        const distToSlot = this.relaySatellite.group.position.distanceTo(this.relaySatellite.targetSlot);

        if (distToSlot <= slotRadius) {
            if (this.relaySatellite.velocity) {
                this.relaySatellite.velocity.multiplyScalar(0.85);
            }
            if (!this.relaySatellite.inAlignmentSlot) {
                UI.showPrompt('Press <kbd>E</kbd> to Lock Satellite into Orbit');
            }
            this.relaySatellite.inAlignmentSlot = true;
            UI.setText('controls-hint', '🛰️ SATELLITE IN ORBIT ZONE — PRESS [ E ] TO LOCK INTO ORBIT & SEND SIGNAL');
            if (this.engine.input.isPressed('KeyE') || this.engine.input.isPressed('KeyY')) {
                this._energizeSatellite();
            }
        } else {
            if (this.relaySatellite.inAlignmentSlot) {
                UI.hidePrompt();
            }
            this.relaySatellite.inAlignmentSlot = false;
            UI.setText('controls-hint', `[ SATELLITE FLIGHT ] [MOUSE] STEER · [W/S] FWD/BACK · [A/D] LEFT/RIGHT · [SPACE] BRAKE — TARGET: ${Math.round(distToSlot)} M`);
        }
    }

    _endSatellitePiloting() {
        this.satellitePilotingActive = false;
        if (this.relaySatellite) {
            this.relaySatellite.remotePiloting = false;
        }
        UI.hidePrompt();
        // Hand camera and flight input cleanly back to Milano ship
        if (this.camera) {
            this.camera.userData.cinematic = false;
        }
        if (this.ship) {
            this.ship._inputLocked = false;
        }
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
                        text: "Relay satellite locked into orbit! Wait — the relay link is aligned, but sector-wide grid power is completely dead."
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "No power? Then The Observatory can't receive telemetry either. Where does the system get its main power?"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Three Dyson Solar Power Plants orbit safely around Aurelia Star, wirelessly feeding Gate RX-7 and the Observatory. Fly to Collectors Alpha, Beta, and Gamma and power all three back on!"
                    }
                ],
                onEnd: () => {
                    this.engine.state.mission = '1.4';
                    if (this.storyManager) {
                        this.storyManager.startChapter1Mission1_4();
                    }

                    const firstPlant = this.solarPlants && this.solarPlants[0];
                    const firstPos = firstPlant ? firstPlant.getPosition() : new THREE.Vector3(2500, 40, -4900);
                    if (this.navSystem) {
                        this.navSystem.autoTarget = {
                            name: firstPlant ? firstPlant.config.name : 'SOLAR POWER PLANT ALPHA',
                            pos: firstPos,
                            type: 'Solar Power Plant'
                        };
                        this.navSystem.mode = 'auto';
                        this.navSystem.manualTarget = null;
                    }

                    const distKm = this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 23.0;
                    UI.updateMissionTracker(
                        'MISSION 1.4',
                        'Activate Dyson Solar Power Plants (0/3)',
                        firstPlant ? firstPlant.config.name : 'SOLAR POWER PLANT ALPHA',
                        distKm,
                        'MISSION'
                    );

                    UI.notify('MISSION 1.4 — DYSON SOLAR GRID', 'Activate all 3 Solar Power Plants orbiting Aurelia Star! Approaching Alpha.', 'discovery', 5500);
                    UI.setText('controls-hint', 'FLY TO SOLAR POWER PLANT ALPHA [E] | [SHIFT] BOOST | [R] COCKPIT VIEW');
                    if (this.audioManager && this.audioManager.initialized) {
                        this.audioManager.playDiscoveryChime();
                    }
                }
            });
        }, 1200);
    }

    _openSolarPlantMiniGame(plant) {
        if (!plant || plant.activated || this._solarMiniGameActive) return;
        this._solarMiniGameActive = true;

        if (this.ship) {
            this.ship.velocity.set(0, 0, 0);
            this.ship._inputLocked = true;
        }
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();
        UI.hidePrompt();

        const restoreFlight = () => {
            this._solarMiniGameActive = false;
            if (this.ship) {
                this.ship._inputLocked = false;
            }
            if (this.interactionSystem) this.interactionSystem.cooldown = 1.5;
            this.engine.input.setMode('flight');
            UI.show('hud');
            UI.show('controls-hint');
        };

        const mg = new SolarPlantMiniGame({
            type: plant.config.miniGameType,
            plantName: plant.config.name,
            audioManager: this.audioManager,
            onComplete: () => {
                restoreFlight();
                plant.activate();
                if (!this._solarActivationOrder) this._solarActivationOrder = [];
                if (!this._solarActivationOrder.includes(plant)) {
                    this._solarActivationOrder.push(plant);
                }
                const doneCount = this.solarPlants ? this.solarPlants.filter(p => p.activated).length : 3;
                const nextPlant = this.solarPlants ? this.solarPlants.find(p => !p.activated) : null;

                UI.notify('COLLECTOR ONLINE', `${plant.config.name} activated (${doneCount}/3)!`, 'discovery', 4000);

                if (nextPlant) {
                    if (this.navSystem) {
                        this.navSystem.autoTarget = { name: nextPlant.config.name, pos: nextPlant.getPosition(), type: 'Solar Power Plant' };
                        this.navSystem.mode = 'auto';
                    }
                    UI.updateMissionTracker(
                        'MISSION 1.4',
                        `Activate Dyson Solar Power Plants (${doneCount}/3)`,
                        nextPlant.config.name,
                        this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 5.8,
                        'MISSION'
                    );
                    UI.setText('controls-hint', `NEXT COLLECTOR: ${nextPlant.config.name} (~25s FLIGHT) | [SHIFT] BOOST`);
                    FridayVoice.speak(`Collector online! Proceed to ${nextPlant.config.name.toLowerCase()} next.`);
                } else {
                    // All 3 Solar Power Plants online -> 10s Blender 3D Thor/Nidavellir Plasma Cutscene + instant Gate RX-7 power!
                    this._playDysonBeamCutscene();
                }
            },
            onCancel: () => {
                restoreFlight();
                UI.notify('CALIBRATION PAUSED', `Press [E] near ${plant.config.name} to resume calibration.`, 'warning', 3000);
            }
        });
        mg.start();
    }

    _playDysonBeamCutscene() {
        if (this._dysonCutsceneActive || !this.spaceScene) return;
        this._dysonCutsceneActive = true;

        if (this.ship) {
            this.ship.velocity.set(0, 0, 0);
            this.ship._inputLocked = true;
            if (this.ship.viewState === 'dashboard') {
                this._cutsceneWasCockpit = true;
                this.ship.exitCockpitView(true);
            }
        }
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();
        UI.hidePrompt();

        const rx7Pos = this.gateRX7 ? this.gateRX7.getPosition() : new THREE.Vector3(-6200, 80, 6200);
        // Clear any leftover beams before playing cutscene, and do NOT keep persistent beams in space afterwards!
        if (this._dysonBeamsGroup) {
            this.spaceScene.remove(this._dysonBeamsGroup);
            this._dysonBeamsGroup = null;
        }

        // Power up Gate RX-7 directly as part of the cutscene impact!
        if (this.gateRX7) {
            this.gateRX7.setState('active');
        }
        this.gateRX7Activated = true;

        const overlay = document.getElementById('solar-cutscene-overlay');
        const video = document.getElementById('solar-forge-video');
        const skipBtn = document.getElementById('solar-cutscene-skip-btn');
        let finished = false;
        let skipHandler = null;
        let fallbackTimer = null;

        const completeCutscene = () => {
            if (finished) return;
            finished = true;
            if (fallbackTimer) clearTimeout(fallbackTimer);
            if (skipHandler) window.removeEventListener('keydown', skipHandler);
            if (skipBtn) skipBtn.removeEventListener('click', completeCutscene);
            if (video) {
                video.pause();
                video.onended = null;
                video.onerror = null;
            }
            if (overlay) overlay.style.display = 'none';
            if (this.engine) this.engine.renderSuspended = false;

            if (this.camera) this.camera.userData.cinematic = false;
            if (this.ship) {
                this.ship._inputLocked = false;
                if (this._cutsceneWasCockpit) {
                    this._cutsceneWasCockpit = false;
                    this.ship.enterCockpitView(true);
                }
            }
            this.engine.input.setMode('flight');
            this._dysonCutsceneActive = false;

            if (this.audioManager && this.audioManager.initialized) {
                this.audioManager.playDiscoveryChime();
            }
            UI.notify('GATE RX-7 SYNCHRONIZED', 'Sector power restored! Fly to The Observatory to scan Aurelia.', 'discovery', 5000);
            this._finishDysonSolarArrayMission();
        };

        if (overlay && video) {
            overlay.style.display = 'block';
            if (this.engine) this.engine.renderSuspended = true;
            video.currentTime = 0;
            video.onended = completeCutscene;
            video.onerror = () => completeCutscene();
            skipHandler = (e) => {
                if (e.code === 'KeyT' || e.code === 'Escape') completeCutscene();
            };
            window.addEventListener('keydown', skipHandler);
            if (skipBtn) skipBtn.addEventListener('click', completeCutscene);
            fallbackTimer = setTimeout(completeCutscene, 11200);
            const pp = video.play();
            if (pp !== undefined) pp.catch(() => { /* fallback or click skip handles headless block cleanly */ });
        } else {
            completeCutscene();
        }
    }

    _finishDysonSolarArrayMission() {
        this.dialogueSystem.startConversation({
            speaker: 'FRIDAY [AI]',
            portrait: '💠',
            nodes: [
                {
                    text: "Incredible! The triangular solar plasma surge blasted straight into Power Relay Gate RX-7 and brought the entire sector power grid online!"
                },
                {
                    speaker: 'ELIRON',
                    portrait: '👨‍🚀',
                    text: "The Observatory dishes are powered up now! No stop needed at RX-7 — let's fly straight to The Observatory and integrate our Star Map!"
                }
            ],
            onEnd: () => {
                this.engine.state.mission = '1.6';
                if (this.storyManager) {
                    this.storyManager.startChapter1Mission1_6();
                }
                const obsPos = this.observatory ? this.observatory.getPosition() : new THREE.Vector3(2600, 90, 4400);
                if (this.navSystem) {
                    this.navSystem.autoTarget = { name: 'THE OBSERVATORY', pos: obsPos, type: 'Structure' };
                    this.navSystem.mode = 'auto';
                    this.navSystem.manualTarget = null;
                }
                const distKm = this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 5.5;
                UI.updateMissionTracker(
                    'MISSION 1.6',
                    'Dock at The Observatory & scan Aurelia system to unlock Star Map',
                    'THE OBSERVATORY',
                    distKm,
                    'MISSION'
                );
                UI.notify('OBSERVATORY ONLINE', 'Sector power restored! Dock at The Observatory [E] to scan & unlock Star Map.', 'discovery', 5500);
                UI.setText('controls-hint', 'FLY TO THE OBSERVATORY [E] TO DOCK & SCAN SYSTEM | [SHIFT] BOOST');
            }
        });
    }

    _activateGateRX7() {
        if (this.gateRX7Activated || !this.gateRX7) return;
        this.gateRX7Activated = true;
        UI.hidePrompt();
        UI.notify('GATE RX-7 SYNCHRONIZED', 'Sector grid locked — The Observatory dishes are now fully powered!', 'discovery', 4000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }
        this.gateRX7.setState('active');

        setTimeout(() => {
            this.dialogueSystem.startConversation({
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Gate RX-7 is synchronized! Power is flooding across Aurelia — the Relay Satellite and The Observatory dishes just came online!"
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Awesome! That means The Observatory has live relay signals now. Let's scan the system!"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Dock at The Observatory, use its telescope array to chart our Star Map, and lock onto our exit Jump Gate AX-7."
                    }
                ],
                onEnd: () => {
                    this.engine.state.mission = '1.6';
                    if (this.storyManager) {
                        this.storyManager.startChapter1Mission1_6();
                    }
                    const obsPos = this.observatory ? this.observatory.getPosition() : new THREE.Vector3(621, 30, -2318);
                    if (this.navSystem) {
                        this.navSystem.autoTarget = { name: 'THE OBSERVATORY', pos: obsPos, type: 'Structure' };
                        this.navSystem.mode = 'auto';
                        this.navSystem.manualTarget = null;
                    }
                    const distKm = this.navSystem ? this.navSystem.getDistanceKm(this.ship.getPosition()) : 3.5;
                    UI.updateMissionTracker(
                        'MISSION 1.6',
                        'Dock at The Observatory & scan Aurelia system to unlock Star Map',
                        'THE OBSERVATORY',
                        distKm,
                        'MISSION'
                    );
                    UI.notify('OBSERVATORY POWERED', 'Relay & Observatory online! Fly to The Observatory and press [E] to dock.', 'discovery', 5000);
                    UI.setText('controls-hint', 'FLY TO THE OBSERVATORY [E] TO DOCK & SCAN SYSTEM');
                }
            });
        }, 900);
    }

    _alignRelaySatellite() {
        this._startSatelliteRemotePiloting();
    }

    _initiateGateJump() {
        if (this._warpSequenceActive) return;
        this._warpSequenceActive = true;

        UI.notify('JUMPCHAIN', 'Gate AX-7 event horizon locked — Engaging slipstream jump!', 'discovery', 4000);
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }
        if (this.disabledGate) {
            this.disabledGate.setState('active');
        }
        if (this.ship) {
            this.ship._inputLocked = true;
            const forward = this.ship.getForward();
            this.ship.velocity.copy(forward).multiplyScalar(220);
        }

        // Reuse the Chapter 0 opening space_jump.mp4 light-tunnel warp overlay (no hexagons!)
        const overlay = document.getElementById('video-overlay');
        const video = document.getElementById('space-jump-video');
        const hudEl = document.getElementById('hyperdrive-hud');
        const titleEl = document.getElementById('hyperdrive-title');
        const statusEl = document.getElementById('hyperdrive-status');

        let jumpDone = false;
        let skipHandler = null;
        let endTimer = null;

        const finishJump = () => {
            if (jumpDone) return;
            jumpDone = true;
            if (endTimer) clearTimeout(endTimer);
            if (skipHandler) window.removeEventListener('keydown', skipHandler);
            if (video) {
                video.pause();
                video.onended = null;
                video.onerror = null;
            }
            if (hudEl) hudEl.style.opacity = '0';
            if (overlay) overlay.style.display = 'none';
            if (this.engine) this.engine.renderSuspended = false;
            this._warpSequenceActive = false;
            this.engine.emit('chapter1-complete');
        };

        if (overlay && video) {
            overlay.style.display = 'block';
            if (this.engine) this.engine.renderSuspended = true;
            if (titleEl) titleEl.textContent = 'JUMPCHAIN TRANSIT // GATE AX-7';
            if (statusEl) statusEl.textContent = 'DEPARTING AURELIA SECTOR // OUTER BINARY BOUNDARY';
            if (hudEl) hudEl.style.opacity = '1';

            video.currentTime = 0;
            video.onended = finishJump;
            video.onerror = finishJump;
            skipHandler = (e) => {
                if (e.code === 'KeyT' || e.code === 'Escape') finishJump();
            };
            window.addEventListener('keydown', skipHandler);
            endTimer = setTimeout(finishJump, 10800);
            const pp = video.play();
            if (pp !== undefined) pp.catch(() => { /* fallback timer finishes transition cleanly */ });
        } else {
            finishJump();
        }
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
        if (this._telescopeCleanup) {
            this._telescopeCleanup();
            this._telescopeCleanup = null;
        }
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
        if (minimap) {
            if (this.engine.state.mapUnlocked) {
                if (minimap.style.display !== 'flex') {
                    minimap.style.display = 'flex';
                    minimap.classList.add('visible');
                }
            } else {
                minimap.style.display = 'none';
                minimap.classList.remove('visible');
            }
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
            const scale = radarRadius / 18000; // 18km range for expanded solar system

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

            // Draw Sun & Planets (or Chapter 2 Binary Sector bodies)
            if (this.engine.state.chapter === 3 && this.ch3Sector) {
                drawBlip(this.ch3Sector.blackHolePos, '#ffaa44', 5.5, 'BLACK HOLE', targetName.includes('BLACK'));
                this.ch3Sector.relayGates.forEach((g, idx) => {
                    if (g.group.visible) drawBlip(g.getPosition(), g.state === 'active' ? '#00ffaa' : '#00e5ff', 4, `C-${idx+1}`, targetName.includes(`C-${idx+1}`));
                });
                this.ch3Sector.sectorPlanets.forEach(p => drawBlip(p.getPosition(), p.color, 3, p.name.split(' ')[0], false));
                if (this.ch3Combat) {
                    this.ch3Combat.enemies.forEach((en, idx) => drawBlip(en.mesh.position, '#ff3344', 3.2, idx === 0 ? 'HOSTILE' : '', false));
                    if (this.ch3Combat.mothership) drawBlip(this.ch3Combat.mothership.position, '#ff2222', 5.5, 'MOTHERSHIP', targetName.includes('MOTHERSHIP'));
                }
                drawBlip(this.ch3Sector.mainGatePos, '#ffd700', 5, 'MX-0 GATE', targetName.includes('MX-0'));
            } else if (this.engine.state.chapter === 2 && this.binarySector) {
                drawBlip(new THREE.Vector3(0, 0, 0), '#88d8ff', 4.5, 'BINARY STARS', false);
                drawBlip(this.binarySector.spaceOutpostPos, '#00e5ff', 4, 'OUTPOST', targetName.includes('OUTPOST'));
                drawBlip(this.binarySector.mechanicalPlanetPos, '#ffaa33', 4.5, 'MECH BAY', targetName.includes('MECHANICAL'));
                drawBlip(this.binarySector.whiteDwarfPos, '#b4e8ff', 4, 'WHITE DWARF', false);
                if (this.binarySector.khyronGroup && this.binarySector.khyronGroup.visible) {
                    const isIncoming = !!(this.ch2State && this.ch2State.cutscene1Active);
                    drawBlip(this.binarySector.khyronGroup.position, isIncoming ? '#ff3333' : '#00ffaa', isIncoming ? 4.8 : 3.5, isIncoming ? 'BOGEY!' : 'KHYRON', isIncoming || targetName.includes('KHYRON'));
                }
                if (this.binarySector.sectorPlanets) {
                    this.binarySector.sectorPlanets.forEach(p => {
                        drawBlip(p.getPosition(), p.color, 3.2, p.name.split(' ').pop(), false);
                    });
                }
                if (this.gateBX9) {
                    drawBlip(this.gateBX9.getPosition(), '#ffd700', 4.5, 'GATE BX-9', targetName.includes('BX-9'));
                }
                if (this.gateKS4 && this.ch2State && this.ch2State.helpedKhyron) {
                    drawBlip(this.gateKS4.getPosition(), '#00ffaa', 4, 'GATE KS-4', targetName.includes('KS-4'));
                }
            } else {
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

                // Draw Gate RX-7 & Gate AX-7
                if (this.gateRX7) {
                    drawBlip(this.gateRX7.getPosition(), '#ffaa00', 4.0, 'GATE RX-7', targetName.includes('RX-7'));
                }
                if (this.disabledGate) {
                    drawBlip(this.disabledGate.getPosition(), '#ffd700', 4.5, 'GATE AX-7', targetName.includes('AX-7') || targetName.includes('GATE'));
                }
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
            const waypoints = (this.engine.state.chapter === 3 && this.ch3Sector) ? [
                { pos: this.ch3Sector.blackHolePos, name: 'BLACK HOLE CORE', isTarget: targetName.includes('BLACK'), color: 'gold' },
                ...this.ch3Sector.relayGates.filter(g => g.group.visible).map((g, idx) => ({
                    pos: g.getPosition(), name: `RELAY GATE C-${idx+1}`, isTarget: targetName.includes(`C-${idx+1}`), color: g.state === 'active' ? 'green' : 'cyan'
                })),
                ...(this.ch3Combat && this.ch3Combat.mothership ? [{
                    pos: this.ch3Combat.mothership.position, name: 'HELVETA MOTHERSHIP', isTarget: targetName.includes('MOTHERSHIP'), color: 'gold'
                }] : []),
                { pos: this.ch3Sector.mainGatePos, name: 'SOLARA HOME GATE MX-0', isTarget: targetName.includes('MX-0'), color: 'gold' }
            ].filter(w => w.pos !== null) : (this.engine.state.chapter === 2 && this.binarySector) ? [
                {
                    pos: this.binarySector.spaceOutpostPos,
                    name: 'SECTOR SPACE OUTPOST',
                    isTarget: targetName.includes('OUTPOST'),
                    color: 'cyan'
                },
                {
                    pos: this.binarySector.mechanicalPlanetPos,
                    name: 'MECHANICAL PLANET',
                    isTarget: targetName.includes('MECHANICAL'),
                    color: 'gold'
                },
                {
                    pos: this.binarySector.whiteDwarfPos,
                    name: this.ch2State.collapseActive ? 'WHITE DWARF (CRITICAL)' : 'WHITE DWARF',
                    isTarget: false,
                    color: 'cyan'
                },
                ...(this.binarySector.sectorPlanets ? this.binarySector.sectorPlanets.map(p => ({
                    pos: p.getPosition(),
                    name: p.name,
                    isTarget: false,
                    color: 'cyan'
                })) : []),
                {
                    pos: (this.engine.state.mission === '2.3' && this.binarySector.khyronGroup) ? this.binarySector.khyronGroup.position : null,
                    name: "KHYRON'S STARFIGHTER",
                    isTarget: targetName.includes('KHYRON'),
                    color: 'gold'
                },
                {
                    pos: this.gateBX9 ? this.gateBX9.getPosition() : null,
                    name: 'JUMP GATE BX-9',
                    isTarget: targetName.includes('BX-9'),
                    color: 'gold'
                },
                {
                    pos: (this.gateKS4 && this.ch2State && this.ch2State.helpedKhyron) ? this.gateKS4.getPosition() : null,
                    name: 'JUMP GATE KS-4 (KHYRON)',
                    isTarget: targetName.includes('KS-4'),
                    color: 'cyan'
                }
            ].filter(w => w.pos !== null) : [
                { 
                    pos: this.gateRX7 ? this.gateRX7.getPosition() : null, 
                    name: 'GATE RX-7', 
                    isTarget: targetName.includes('RX-7'), 
                    color: 'gold' 
                },
                { 
                    pos: this.disabledGate ? this.disabledGate.getPosition() : null, 
                    name: 'GATE AX-7', 
                    isTarget: targetName.includes('AX-7') || (targetName.includes('GATE') && !targetName.includes('RX-7')), 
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
                    pos: this.satellitePilotingActive && this.relaySatellite
                        ? this.relaySatellite.getSlotPosition()
                        : (this.relaySatellite ? this.relaySatellite.getPosition() : null),
                    name: this.satellitePilotingActive ? 'SATELLITE ORBIT TARGET' : 'RELAY SATELLITE',
                    isTarget: targetName.includes('SATELLITE') || targetName.includes('RELAY') || targetName.includes('ORBIT'),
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
        if (this.engine.state.chapter === 3 && this.ch3Sector) {
            this._bhCaptured = false;
            this._bhWarnSpoken = false;
            if (this.ch3State && this.ch3State.gateCountdownActive && this.ch3State.gateTimer <= 0) {
                this.ch3State.gateTimer = 60;
            }
            const safePos = this.ch3Sector.blackHolePos.clone().add(new THREE.Vector3(0, 120, 1450));
            if (this.ship) {
                this.ship.position.copy(safePos);
                this.ship.velocity.set(0, 0, 0);
                this.ship._inputLocked = false;
                if (this.ship.mesh) this.ship.mesh.visible = true;
                if (this.ship.thrusterGroup) this.ship.thrusterGroup.visible = true;
                this.ship._updateMesh();
            }
            UI.notify('CHECKPOINT RESTORED', 'Milano restored near Galactic Core Black Hole.', 'discovery', 4000);
            return;
        }

        if (this.engine.state.chapter === 2 && this.binarySector) {
            return [
                {
                    id: 'binary_stars',
                    name: 'BINARY STAR PAIR',
                    pos: new THREE.Vector3(0, 0, 0),
                    classification: 'MASS-TRANSFER BINARY',
                    semiMajorAxis: '0.0 AU Barycenter',
                    period: '42.6 Standard Hours',
                    mass: '2.45 Solar Masses (Combined)',
                    gravity: 'Tidal Roche-Lobe Overflow',
                    temp: '11,400 K',
                    atmosphere: 'Ionized Hydrogen Accretion Stream',
                    lore: 'Twin close-orbiting stars exchanging superheated plasma across their common Roche lobe.'
                },
                {
                    id: 'mech_planet',
                    name: 'MECHANICAL PLANET',
                    pos: this.binarySector.mechanicalPlanetPos.clone(),
                    classification: 'ARTIFICIAL FOUNDRY SPHERE',
                    semiMajorAxis: '6.55 AU (6,552 m)',
                    period: '190 Standard Days',
                    mass: '0.68 Earth Masses (Hollowed)',
                    gravity: '6.40 m/s² (0.65 g)',
                    temp: '-38°C Exterior / +420°C Forge',
                    atmosphere: 'Vacuum / Industrial Bay Pressurized',
                    lore: 'Hollowed metallic world engineered to build heavy hulls and Quad Plasma armaments.'
                },
                {
                    id: 'white_dwarf',
                    name: 'WHITE DWARF REMNANT',
                    pos: this.binarySector.whiteDwarfPos.clone(),
                    classification: 'CARBON-OXYGEN WHITE DWARF',
                    semiMajorAxis: '9.20 AU (9,200 m)',
                    period: 'Roche Instability Phase',
                    mass: '1.38 Solar Masses (Chandrasekhar Limit)',
                    gravity: '3,200,000 m/s²',
                    temp: '29,500 K',
                    atmosphere: 'Degenerate Electron Core + Unstable Plasma Shell',
                    lore: 'Approaching the 1.44 Solar Mass Chandrasekhar threshold. Any runaway shell surge detonates a Type-Ia supernova.'
                },
                ...(this.binarySector.sectorPlanets ? this.binarySector.sectorPlanets.map(p => ({
                    id: p.id,
                    name: p.name,
                    pos: p.getPosition(),
                    classification: p.classification,
                    semiMajorAxis: `${(p.orbitRadius / 1000).toFixed(2)} AU (${p.orbitRadius} m)`,
                    period: 'Binary Resonant Orbit',
                    mass: p.mass,
                    gravity: p.gravity,
                    temp: p.temp,
                    atmosphere: p.atmosphere,
                    lore: p.lore
                })) : [])
            ];
        }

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

        if (this.engine.state.chapter === 3 && this.ch3Sector) {
            this._bhCaptured = false;
            this._bhWarnSpoken = false;
            if (this.ch3State && this.ch3State.gateCountdownActive && this.ch3State.gateTimer <= 0) {
                this.ch3State.gateTimer = 60;
            }
            const safePos = this.ch3Sector.blackHolePos.clone().add(new THREE.Vector3(0, 120, 1450));
            if (this.ship) {
                this.ship.position.copy(safePos);
                this.ship.velocity.set(0, 0, 0);
                this.ship._inputLocked = false;
                if (this.ship.mesh) this.ship.mesh.visible = true;
                if (this.ship.thrusterGroup) this.ship.thrusterGroup.visible = true;
                this.ship._updateMesh();
            }
            UI.notify('CHECKPOINT RESTORED', 'Milano restored near Galactic Core Black Hole.', 'discovery', 4000);
            return;
        }

        if (this.engine.state.chapter === 2 && this.binarySector) {
            if (this.ch2State.collapseActive && this.ch2State.collapseTimer <= 0) {
                this.ch2State.collapseTimer = 360;
                this.ch2State.waveTimer = 120;
            }
            const safePos = this.binarySector.mechanicalPlanetPos.clone().add(new THREE.Vector3(0, 60, 480));
            if (this.ship) {
                this.ship.position.copy(safePos);
                this.ship.velocity.set(0, 0, 0);
                this.ship._inputLocked = false;
                if (this.ship.mesh) this.ship.mesh.visible = true;
                if (this.ship.thrusterGroup) this.ship.thrusterGroup.visible = true;
                this.ship._updateMesh();
            }
            UI.notify('CHECKPOINT RESTORED', 'Milano restored near Mechanical Planet.', 'discovery', 4000);
            return;
        }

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

    // ═══════════════════════════════════════════════════════════
    // ALT + J TESTING SHORTCUT -> END OF CHAPTER 1 (GATE AX-7)
    // ═══════════════════════════════════════════════════════════
    async _jumpToChapter1FinaleGate() {
        if (this._jumpingShortcutActive) return;
        this._jumpingShortcutActive = true;

        try {
            FridayVoice.stop();
            if (this.dialogueSystem && this.dialogueSystem.isActive()) {
                this.dialogueSystem.endConversation();
            }
            const titleScreen = document.getElementById('title-screen');
            if (titleScreen) titleScreen.classList.add('hidden');

            ['star-map-overlay', 'video-overlay', 'solar-cutscene-overlay', 'ch2-khyron-cutscene-overlay', 'ch2-explosion-overlay',
             'ch2-outpost-upgrade-modal', 'ch2-mech-bay-modal', 'docking-overlay', 'ch2-flight-subtitle'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.style.display = 'none';
                    el.classList.remove('visible');
                }
            });
            if (this.engine) this.engine.renderSuspended = false;
            document.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (_) {} });

            if (this.chapter0) {
                if (typeof this.chapter0.cleanup === 'function') this.chapter0.cleanup();
                this.chapter0 = null;
            }

            if (this.engine.state.chapter !== 1 || !this.disabledGate || !this.ship) {
                await this._startChapter1();
            }

            // Force Chapter 1 Mission 1.7 finale state directly in front of Gate AX-7
            this.engine.state.chapter = 1;
            this.engine.state.mission = '1.7';
            this.engine.state.mapUnlocked = true;
            this.engine.state.gateRepaired = true;
            this.engine.state.fridayIntegrated = true;
            this.engine.state.dialogueFlags.fridayIntegrated = true;
            this.engine.state.ship.hull = 100;
            this.engine.state.ship.shields = 100;
            this.engine.state.ship.fuel = 100;
            this.engine.state.ship.heat = 0;
            this.engine.state.ship.power = 100;
            this.ch1Triggered['1.7_gate'] = false;

            if (this.dialogueSystem && this.dialogueSystem.isActive()) {
                this.dialogueSystem.endConversation();
            }
            FridayVoice.stop();

            if (this.disabledGate) {
                this.disabledGate.setState('active');
                const gatePos = this.disabledGate.getPosition();
                const frontDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.disabledGate.group.quaternion).normalize();
                const spawnPos = gatePos.clone().addScaledVector(frontDir, 135).add(new THREE.Vector3(0, 6, 0));
                const lookMat = new THREE.Matrix4().lookAt(spawnPos, gatePos, new THREE.Vector3(0, 1, 0));
                const lookQuat = new THREE.Quaternion().setFromRotationMatrix(lookMat);
                if (this.ship) {
                    this.ship.docked = false;
                    this.ship._inputLocked = false;
                    this.ship.cockpitView = false;
                    if (this.ship.mesh) this.ship.mesh.visible = true;
                    if (this.ship.cockpitMesh) this.ship.cockpitMesh.visible = false;
                    this.ship.teleportTo(spawnPos, lookQuat);
                    this.ship.velocity.set(0, 0, 0);
                }
            }

            if (this.navSystem) {
                this.navSystem.clearManualTarget();
                this.navSystem.update(this.ship ? this.ship.getPosition() : null);
            }

            if (this.cosmicAtlas && this.cosmicAtlas.isVisible()) {
                this.cosmicAtlas.hide();
            }
            const atlasEl = document.getElementById('cosmic-atlas');
            if (atlasEl) atlasEl.classList.remove('visible');
            if (this.engine && this.engine.input) {
                this.engine.input.keysPressed['KeyJ'] = false;
                this.engine.input.keys['KeyJ'] = false;
            }

            this.engine.input.setMode('flight');
            UI.notify('SHORTCUT [ALT+J] — CHAPTER 1 FINALE', 'Positioned at active Gate AX-7! Press [E] or fly into the portal to start Chapter 2.', 'discovery', 5500);
            UI.setText('controls-hint', 'GATE AX-7 READY — PRESS [ E ] OR FLY THROUGH PORTAL TO ENTER CHAPTER 2: A NEW ALLY');
        } finally {
            this._jumpingShortcutActive = false;
        }
    }

    // ═══════════════════════════════════════════════════════════
    // ALT + J (IN CH2/CH3) -> END OF CHAPTER 2 (JUMP GATE BX-9)
    // ═══════════════════════════════════════════════════════════
    async _jumpToChapter2FinaleGate() {
        if (this._jumpingShortcutActive) return;
        this._jumpingShortcutActive = true;

        try {
            FridayVoice.stop();
            if (this.dialogueSystem && this.dialogueSystem.isActive()) this.dialogueSystem.endConversation();
            if (typeof this._stopCh2TowFlightSubtitles === 'function') this._stopCh2TowFlightSubtitles();
            const titleScreen = document.getElementById('title-screen');
            if (titleScreen) titleScreen.classList.add('hidden');

            ['star-map-overlay', 'video-overlay', 'solar-cutscene-overlay', 'ch2-khyron-cutscene-overlay', 'ch2-explosion-overlay',
             'ch2-outpost-upgrade-modal', 'ch2-mech-bay-modal', 'docking-overlay', 'ch2-flight-subtitle',
             'ch3-gate-mg-modal', 'ch3-combat-hud', 'ch3-slingshot-hud', 'ch3-victory-overlay'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.style.display = 'none';
                    el.classList.remove('visible');
                }
            });
            if (this.engine) this.engine.renderSuspended = false;
            document.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (_) {} });

            this._skipCh2ArrivalDialogue = true;
            if (!this.spaceScene || !this.ship) {
                await this._startChapter1();
            }
            if (this.engine.state.chapter !== 2 || !this.binarySector || !this.gateBX9) {
                await this._startChapter2();
            }

            if (this.dialogueSystem && this.dialogueSystem.isActive()) this.dialogueSystem.endConversation();
            FridayVoice.stop();

            // Force Chapter 2 Mission 2.5 Finale right in front of active Jump Gate BX-9
            this.engine.state.chapter = 2;
            this.engine.state.mission = '2.5';
            this.engine.state.chapter2Complete = false;
            this.engine.state.ship.hull = 100;
            this.engine.state.ship.shields = 100;
            this.engine.state.ship.fuel = 100;
            this.engine.state.ship.heat = 0;
            this.engine.state.ship.power = 100;

            if (this.ch2State) {
                this.ch2State.helpedKhyron = true;
                this.ch2State.gateKS4Activated = true;
                this.ch2State.farewellPlayed = true;
                this.ch2State.escapeComplete = false;
                this.ch2State.collapseActive = false;
            }
            if (this.ship) {
                ['wingtips', 'prow', 'dorsal', 'plasma_belly', 'overdrive'].forEach(p => {
                    if (!this.ship.hasUpgrade(p)) this.ship.attachUpgradePart(p);
                });
            }
            if (this.gateKS4) this.gateKS4.setState('active');
            if (this.gateBX9) {
                this.gateBX9.setState('active');
                const gatePos = this.gateBX9.getPosition();
                const frontDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.gateBX9.group.quaternion).normalize();
                const spawnPos = gatePos.clone().addScaledVector(frontDir, 145).add(new THREE.Vector3(0, 8, 0));
                const lookMat = new THREE.Matrix4().lookAt(spawnPos, gatePos, new THREE.Vector3(0, 1, 0));
                const lookQuat = new THREE.Quaternion().setFromRotationMatrix(lookMat);
                if (this.ship) {
                    this.ship.docked = false;
                    this.ship._inputLocked = false;
                    this.ship.cockpitView = false;
                    if (this.ship.mesh) this.ship.mesh.visible = true;
                    if (this.ship.cockpitMesh) this.ship.cockpitMesh.visible = false;
                    this.ship.teleportTo(spawnPos, lookQuat);
                    this.ship.velocity.set(0, 0, 0);
                }
            }

            if (this.storyManager) this.storyManager.setMission2_5Objectives(true, true);
            if (this.navSystem) {
                this.navSystem.clearManualTarget();
                this.navSystem.update(this.ship ? this.ship.getPosition() : null);
            }
            if (this.engine && this.engine.input) {
                this.engine.input.keysPressed['KeyJ'] = false;
                this.engine.input.keys['KeyJ'] = false;
            }
            this.engine.input.setMode('flight');

            UI.notify('SHORTCUT [ALT+J] — CHAPTER 2 FINALE', 'Positioned at active Gate BX-9! Press [E] or fly through the portal to enter Chapter 3.', 'discovery', 5500);
            UI.setText('controls-hint', 'GATE BX-9 READY — PRESS [ E ] OR FLY THROUGH PORTAL TO ENTER CHAPTER 3: THE FINAL CONCLUSION');
        } finally {
            this._jumpingShortcutActive = false;
            this._skipCh2ArrivalDialogue = false;
        }
    }

    // ═══════════════════════════════════════════════════════════
    // CHAPTER 2: BINARY STAR SECTOR & WHITE DWARF SUPERNOVA
    // ═══════════════════════════════════════════════════════════
    _updateChapter2(dt) {
        if (!this.binarySector || !this.ship) return;
        const shipPos = this.ship.getPosition();

        this.binarySector.update(dt, shipPos);
        if (this.gateBX9) this.gateBX9.update(dt);
        if (this.gateKS4) this.gateKS4.update(dt);

        // Solid hull collision bounds for EVERY Chapter 2 object (except Jump Gates BX-9 / KS-4)
        let star01Pos = null;
        let star02Pos = null;
        if (!this._astTmpVec) this._astTmpVec = new THREE.Vector3();
        if (this.binarySector.star01Mesh) {
            star01Pos = new THREE.Vector3();
            this.binarySector.star01Mesh.getWorldPosition(star01Pos);
        }
        if (this.binarySector.star02Mesh) {
            star02Pos = new THREE.Vector3();
            this.binarySector.star02Mesh.getWorldPosition(star02Pos);
        }

        if (!this.ship.docked && !this.ch2State.cutscene1Active && !this.ch2State.cutscene2Active) {
            // Binary Star cores (Star01 & Star02, fallback center)
            if (star01Pos) this.ship.checkCollision(star01Pos, 175, 22, false);
            if (star02Pos) this.ship.checkCollision(star02Pos, 165, 22, false);
            if (!star01Pos && !star02Pos) {
                this.ship.checkCollision(this.binarySector.binaryCenterPos, 320, 22, false);
            }
            // Space Outpost & Mechanical Planet & White Dwarf
            this.ship.checkCollision(this.binarySector.spaceOutpostPos, 74, 14, false);
            this.ship.checkCollision(this.binarySector.mechanicalPlanetPos, 238, 16, false);
            this.ship.checkCollision(this.binarySector.whiteDwarfPos, 270, 20, false);

            // Chapter 2 Sector Planets
            if (this.binarySector.sectorPlanets) {
                for (const p of this.binarySector.sectorPlanets) {
                    this.ship.checkCollision(p.getPosition(), p.collisionRadius, 14, false);
                }
            }
            // Mechanical Planet Orbiting Asteroids
            if (this.binarySector.mechAsteroidsGroup && this.binarySector.mechAsteroidsGroup.children) {
                for (const ma of this.binarySector.mechAsteroidsGroup.children) {
                    ma.getWorldPosition(this._astTmpVec);
                    if (shipPos.distanceToSquared(this._astTmpVec) < 3600) {
                        if (this.ship.checkCollision(this._astTmpVec, 18, 10, false)) break;
                    }
                }
            }
            // Binary Sector Asteroid Belt
            if (this.binarySector.sectorBelts && this.binarySector.sectorBelts.children) {
                for (const ast of this.binarySector.sectorBelts.children) {
                    ast.getWorldPosition(this._astTmpVec);
                    if (shipPos.distanceToSquared(this._astTmpVec) < 2500) {
                        const astRad = (ast.userData && ast.userData.collisionRadius) || 11;
                        if (this.ship.checkCollision(this._astTmpVec, astRad, 10, false)) break;
                    }
                }
            }
            // Khyron Starfighter solid hull (when visible & not currently tethered on tow beam)
            if (this.binarySector.khyronGroup && this.binarySector.khyronGroup.visible && !this.binarySector.towActive) {
                this.ship.checkCollision(this.binarySector.khyronGroup.position, 12, 8, false);
            }

            // Binary Stars & White Dwarf Thermal Radiation Hazard (mirrors Chapter 1 solar radiation behavior)
            const distStar1 = star01Pos ? shipPos.distanceTo(star01Pos) : Infinity;
            const distStar2 = star02Pos ? shipPos.distanceTo(star02Pos) : Infinity;
            const distBinary = Math.min(distStar1, distStar2, shipPos.distanceTo(this.binarySector.binaryCenterPos) + 120);
            const distWD = shipPos.distanceTo(this.binarySector.whiteDwarfPos);
            const nearBinary = distBinary < 960;
            const nearWD = distWD < 820;
            const dmgOverlay = document.getElementById('damage-overlay');

            if (nearBinary || nearWD) {
                this._ch2RadInDanger = true;
                const radLabel = nearWD
                    ? '⚠ WHITE DWARF UV RADIATION — EXTREME THERMAL SURGE'
                    : '⚠ BINARY STELLAR RADIATION — THERMAL LEVELS INCREASING';
                UI.showWarning(radLabel);
                this.engine.state.ship.heat = MU.clamp(this.engine.state.ship.heat + dt * 8.5, 0, 100);
                this.engine.state.ship.shields = Math.max(0, this.engine.state.ship.shields - dt * 5.0);
                if (this.engine.state.ship.shields <= 0) {
                    this.engine.state.ship.hull = Math.max(10, this.engine.state.ship.hull - dt * 3.5);
                }
                if (dmgOverlay) {
                    const pulse = (Math.sin(performance.now() * 0.008) + 1) * 0.5;
                    dmgOverlay.style.opacity = (0.16 + pulse * 0.28).toFixed(2);
                    dmgOverlay.classList.add('active');
                }
                if (!this._ch2RadSpoken) {
                    this._ch2RadSpoken = true;
                    UI.notify(nearWD ? 'WHITE DWARF RADIATION' : 'BINARY SOLAR RADIATION', 'Extreme stellar thermal flux ahead! Pull back from the star.', 'warning', 3500);
                    FridayVoice.speak(nearWD
                        ? "Warning: extreme ultraviolet radiation from the White Dwarf! Pull back immediately!"
                        : "Warning: binary star thermal radiation spiking! Pull away from the stars immediately.");
                    if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
                        this.audioManager.playAlert(1.1);
                    }
                }
                // Critical thermal overload -> emergency safe-orbit push
                if ((distBinary < 420 || distWD < 360) && !this._ch2RadRespawning) {
                    this._ch2RadRespawning = true;
                    this.engine.flashDamage();
                    UI.notify('THERMAL OVERLOAD', 'Emergency thrusters deflected Milano out of star corona!', 'danger', 3200);
                    const corePos = nearWD ? this.binarySector.whiteDwarfPos : (distStar1 <= distStar2 && star01Pos ? star01Pos : (star02Pos || this.binarySector.binaryCenterPos));
                    const outDir = shipPos.clone().sub(corePos);
                    if (outDir.lengthSq() < 1) outDir.set(0, 0, 1);
                    outDir.normalize();
                    const safePos = corePos.clone().addScaledVector(outDir, 1520);
                    safePos.y = 60;
                    const lookOut = new THREE.Matrix4().lookAt(safePos, safePos.clone().add(outDir), new THREE.Vector3(0, 1, 0));
                    this.ship.teleportTo(safePos, new THREE.Quaternion().setFromRotationMatrix(lookOut));
                    this.engine.state.ship.heat = 28;
                    UI.hideWarning();
                    if (dmgOverlay) {
                        dmgOverlay.style.opacity = '';
                        dmgOverlay.classList.remove('active');
                    }
                    this._ch2RadInDanger = false;
                    this._ch2RadSpoken = false;
                    this._ch2RadRespawning = false;
                }
            } else {
                if (this._ch2RadInDanger && distBinary >= 1080 && distWD >= 940) {
                    UI.hideWarning();
                    if (dmgOverlay && this.engine.state.ship.hull > 25) {
                        dmgOverlay.style.opacity = '';
                        dmgOverlay.classList.remove('active');
                    }
                    this._ch2RadInDanger = false;
                }
                if (distBinary > 1250 && distWD > 1100) {
                    this._ch2RadSpoken = false;
                }
            }
        }

        // White Dwarf 10:00 Collapse Countdown & 2:00 Doomsday Orange Plasma Waves
        if (this.ch2State.collapseActive && !this.ch2State.escapeComplete) {
            this.ch2State.collapseTimer = Math.max(0, this.ch2State.collapseTimer - dt);
            this.ch2State.waveTimer = Math.max(0, this.ch2State.waveTimer - dt);

            const mins = Math.floor(this.ch2State.collapseTimer / 60);
            const secs = Math.floor(this.ch2State.collapseTimer % 60);
            const collapseEl = document.getElementById('ch2-collapse-timer');
            if (collapseEl) collapseEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

            const wMins = Math.floor(this.ch2State.waveTimer / 60);
            const wSecs = Math.floor(this.ch2State.waveTimer % 60);
            const waveEl = document.getElementById('ch2-wave-timer');
            if (waveEl) waveEl.textContent = `${String(wMins).padStart(2, '0')}:${String(wSecs).padStart(2, '0')}`;

            if (this.ch2State.waveTimer <= 0) {
                this.ch2State.waveTimer = 120;
                this.ch2State.waveCount++;
                this.binarySector.triggerOrangePlasmaWave(() => {
                    this._applyPlasmaWaveImpact();
                });
            }

            if (this.ch2State.collapseTimer <= 0 && !this._shipExploded) {
                this._shipExploded = true;
                this.ship._inputLocked = true;
                this._showMissionFailedModal('WHITE DWARF TYPE-Ia SUPERNOVA DETONATION');
                return;
            }
        }

        if (this.ch2State.cutscene1Active || this.ch2State.cutscene2Active || this.ch2State.escapeComplete || this.ship.docked) {
            return;
        }

        const mission = this.engine.state.mission;

        // Mission 2.2: Flying halfway (~50%) across Binary Sector -> Trigger Cutscene 1 (Radar Lock + [E]+Mouse QTE)
        if (mission === '2.2' && !this.ch2State.cutscene1Played) {
            const tripTotal = this.binarySector.spaceOutpostPos.distanceTo(this.binarySector.mechanicalPlanetPos);
            const distFromOutpost = shipPos.distanceTo(this.binarySector.spaceOutpostPos);
            const distToMech = shipPos.distanceTo(this.binarySector.mechanicalPlanetPos);
            if ((distFromOutpost >= tripTotal * 0.45 && distToMech <= tripTotal * 0.62) || distToMech < 5600) {
                this.ch2State.cutscene1Played = true;
                this._playKhyronNearMissCutscene();
                return;
            }
        }

        // Mission 2.3 / 2.4 Physical 3D Tow Rope physics if Option A chosen
        if (this.ch2State.helpedKhyron === true && this.binarySector.towActive && !this.ch2State.towedToMech) {
            const kGroup = this.binarySector.khyronGroup;
            if (kGroup) {
                const fwd = this.ship.getForward();
                const desiredPos = shipPos.clone().addScaledVector(fwd, -110).add(new THREE.Vector3(0, 10, 0));
                kGroup.position.lerp(desiredPos, Math.min(1, dt * 3.0));
                kGroup.lookAt(shipPos);
                const khFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(kGroup.quaternion).normalize();
                const shipHitch = shipPos.clone().addScaledVector(fwd, -9.5).add(new THREE.Vector3(0, -0.5, 0));
                const khNose = kGroup.position.clone().addScaledVector(khFwd, 6.8);
                this.binarySector.updateTowBeam(shipHitch, khNose);
            }
        }

        // Mission 2.5: Step 1 -> Activate Khyron's Gate KS-4 first (if Option A), Step 2 -> Escape through Gate BX-9
        if (mission === '2.5') {
            if (this.ch2State.helpedKhyron === true && this.gateKS4 && !this.ch2State.gateKS4Activated) {
                const kGroup = this.binarySector.khyronGroup;
                if (kGroup) {
                    const standby = this.binarySector.gateKS4Pos.clone().add(new THREE.Vector3(75, 18, 95));
                    kGroup.position.lerp(standby, Math.min(1, dt * 1.4));
                    kGroup.lookAt(this.binarySector.gateKS4Pos);
                }
                const distToKS4 = shipPos.distanceTo(this.gateKS4.getPosition());
                if (distToKS4 < 175 && this.engine.input.isPressed('KeyE')) {
                    this._activateCh2GateKS4();
                }
            } else if (this.ch2State.helpedKhyron === true && this.binarySector.khyronGroup && !this.ch2State.khyronDeparted) {
                const kGroup = this.binarySector.khyronGroup;
                const gateKS4Pos = this.binarySector.gateKS4Pos;
                const dirToGate = gateKS4Pos.clone().sub(kGroup.position);
                if (dirToGate.length() > 60) {
                    kGroup.position.addScaledVector(dirToGate.normalize(), Math.min(190 * dt, dirToGate.length()));
                    kGroup.lookAt(gateKS4Pos);
                } else {
                    kGroup.visible = false;
                    this.ch2State.khyronDeparted = true;
                    UI.notify('KHYRON DEPARTED', 'Khyron jumped through Gate KS-4! Now race to Gate BX-9!', 'discovery', 4200);
                }
            }

            if (this.gateBX9 && (!this.ch2State.helpedKhyron || this.ch2State.gateKS4Activated)) {
                const distToGate = shipPos.distanceTo(this.gateBX9.getPosition());
                if (distToGate < 950 && !this.ch2State.farewellPlayed && !this.dialogueSystem.isActive() && Characters.khyron) {
                    this.ch2State.farewellPlayed = true;
                    this.dialogueSystem.startConversation(Characters.khyron.getGateBX9Farewell(this.ch2State.helpedKhyron === true));
                }
                if (distToGate < 38 || (distToGate < 175 && this.engine.input.isPressed('KeyE'))) {
                    this._initiateCh2GateJump();
                }
            }
        }
    }

    _activateCh2GateKS4() {
        if (!this.ch2State || this.ch2State.gateKS4Activated) return;
        this.ch2State.gateKS4Activated = true;
        if (this.gateKS4) this.gateKS4.setState('active');
        if (this.gateBX9) this.gateBX9.setState('active');
        if (this.audioManager && this.audioManager.initialized) this.audioManager.playDiscoveryChime();
        if (this.storyManager) this.storyManager.setMission2_5Objectives(true, this.ch2State.helpedKhyron === true);
        if (this.navSystem) this.navSystem.update(this.ship ? this.ship.getPosition() : null);
        if (this.dialogueSystem && !this.dialogueSystem.isActive() && Characters.khyron) {
            this.dialogueSystem.startConversation(Characters.khyron.getGateKS4ActivatedDialogue());
        }
        UI.notify('GATE KS-4 ACTIVE!', 'Khyron Jumpchain opened! Now activate Gate BX-9 & escape the White Dwarf!', 'discovery', 5000);
        UI.setText('controls-hint', 'KHYRON ESCAPING KS-4! NOW RACE TO JUMP GATE BX-9 & PRESS [ E ]');
    }

    _applyPlasmaWaveImpact() {
        const flashEl = document.getElementById('ch2-plasma-flash');
        if (flashEl) {
            flashEl.style.opacity = '1';
            setTimeout(() => { flashEl.style.opacity = '0'; }, 360);
        }
        if (this.engine.state.chapter === 2 && this.engine.state.ship) {
            this.engine.state.ship.shields = Math.max(0, this.engine.state.ship.shields - 8);
            this.engine.state.ship.hull = Math.max(12, this.engine.state.ship.hull - 4);
        }
        if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
            this.audioManager.playAlert(0.9);
        }
        UI.notify('ORANGE PLASMA SURGE', 'Doomsday coronal shockwave swept the Binary Sector! Shields absorbed main impact.', 'warning', 4200);
    }

    _openCh2OutpostUpgradeBay() {
        if (!this.ship || this.ship.docked) return;
        this.ship.docked = true;
        this.ship.velocity.set(0, 0, 0);
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();

        const modal = document.getElementById('ch2-outpost-upgrade-modal');
        if (!modal) return;
        modal.style.display = 'flex';

        const stateFlags = this.ch2State.outpostUpgrades;
        const badge = document.getElementById('ch2-outpost-status-badge');
        const launchBtn = document.getElementById('ch2-outpost-launch-btn');
        const btnMap = [
            { id: 'ch2-install-wingtips', key: 'wingtips', label: 'WINGTIPS ATTACHED ✓' },
            { id: 'ch2-install-prow',     key: 'prow',     label: 'PROW ATTACHED ✓' },
            { id: 'ch2-install-dorsal',   key: 'dorsal',   label: 'DORSAL ATTACHED ✓' }
        ];

        const syncUI = () => {
            let count = 0;
            btnMap.forEach(({ id, key, label }) => {
                const btn = document.getElementById(id);
                if (!btn) return;
                if (stateFlags[key]) {
                    count++;
                    btn.textContent = label;
                    btn.disabled = true;
                    btn.style.borderColor = '#00ffaa';
                    btn.style.color = '#00ffaa';
                }
            });
            if (badge) badge.textContent = `${count} / 3 ATTACHED`;
            if (launchBtn) {
                const ready = count === 3;
                launchBtn.disabled = !ready;
                launchBtn.style.opacity = ready ? '1' : '0.45';
                launchBtn.style.cursor = ready ? 'pointer' : 'not-allowed';
            }
        };

        const installPart = (key) => {
            if (stateFlags[key]) return;
            this.ch2MiniGame.open(key, () => {
                stateFlags[key] = true;
                if (this.ship) this.ship.attachUpgradePart(key);
                syncUI();
            });
        };

        btnMap.forEach(({ id, key }) => {
            const btn = document.getElementById(id);
            if (btn) btn.onclick = () => installPart(key);
        });

        if (launchBtn) {
            launchBtn.onclick = () => {
                modal.style.display = 'none';
                this.ship.docked = false;
                if (this.interactionSystem) this.interactionSystem.cooldown = 3.0;
                const outpostPos = this.binarySector.spaceOutpostPos.clone();
                const mechPos = this.binarySector.mechanicalPlanetPos.clone();
                const departPos = outpostPos.clone().add(new THREE.Vector3(-220, 40, -180));
                const lookMat = new THREE.Matrix4().lookAt(departPos, mechPos, new THREE.Vector3(0, 1, 0));
                this.ship.teleportTo(departPos, new THREE.Quaternion().setFromRotationMatrix(lookMat));
                this.ship.velocity.copy(this.ship.getForward()).multiplyScalar(55);

                this.engine.state.mission = '2.2';
                if (this.storyManager) this.storyManager.setMission2_2Objectives();
                if (this.navSystem) this.navSystem.update(this.ship.getPosition());
                this.engine.input.setMode('flight');

                UI.notify('OUTPOST HARDPOINTS ONLINE', 'Wingtips, Prow & Dorsal mounts installed! Proceed to Mechanical Planet.', 'discovery', 5000);
                UI.setText('controls-hint', 'MISSION 2.2: FLY TO MECHANICAL PLANET FOR HEAVY OVERHAUL | [SHIFT] BOOST');
                FridayVoice.speak('Exterior hardpoints online. Plot course directly toward the Mechanical Planet foundry.');
            };
        }

        syncUI();
    }

    _playKhyronNearMissCutscene() {
        if (!this.binarySector || !this.ship) return;
        this.ch2State.cutscene1Active = true;
        this.ship._inputLocked = true;
        const prevVel = this.ship.velocity.clone();
        this.ship.velocity.set(0, 0, 0);

        const wasCockpit = !!this.ship.cockpitView;
        if (wasCockpit) {
            this.ship.cockpitView = false;
            if (this.ship.mesh) this.ship.mesh.visible = true;
            if (this.ship.cockpitMesh) this.ship.cockpitMesh.visible = false;
        }
        this.engine.input.exitPointerLock();
        this.engine.input.setMode('ui');

        const cam = this.camera;
        if (cam) cam.userData.cinematic = true;

        const baseShipPos = this.ship.getPosition().clone();
        const shipFwd = this.ship.getForward().clone().normalize();
        const shipRight = this.ship.getRight().clone().normalize();
        const shipUp = new THREE.Vector3(0, 1, 0);

        const kGroup = this.binarySector.khyronGroup;
        if (kGroup) {
            kGroup.visible = true;
            kGroup.position.copy(baseShipPos).addScaledVector(shipFwd, 460).add(new THREE.Vector3(16, 12, 0));
            kGroup.lookAt(baseShipPos);
        }

        // Bright 3-point + fire-glow lighting rig so Khyron's burning damaged ship is 100% vividly lit!
        const cLights = new THREE.Group();
        const kKeyLight = new THREE.DirectionalLight(0xffffff, 3.0);
        kKeyLight.position.copy(baseShipPos).addScaledVector(shipFwd, 120).add(new THREE.Vector3(120, 180, -80));
        const kRimLight = new THREE.DirectionalLight(0x66ddff, 2.2);
        kRimLight.position.copy(baseShipPos).addScaledVector(shipFwd, 620).add(new THREE.Vector3(-120, -40, 100));
        const kFireLight = new THREE.PointLight(0xff7722, 6.5, 240, 0.8);
        cLights.add(kKeyLight, kRimLight, kFireLight);
        this.spaceScene.add(cLights);

        const overlay = document.getElementById('ch2-khyron-cutscene-overlay');
        const radarBadge = document.getElementById('ch2-cutscene1-radar');
        const qteStage = document.getElementById('ch2-qte-stage');
        const targetEl = document.getElementById('ch2-qte-target');
        const ringFillEl = document.getElementById('ch2-qte-ring-fill');
        const cursorEl = document.getElementById('ch2-qte-cursor');
        const timerFillEl = document.getElementById('ch2-qte-timer-fill');
        const statusEl = document.getElementById('ch2-qte-status');
        const headlineEl = document.getElementById('ch2-khyron-headline');
        const minimapEl = document.getElementById('hud-minimap');
        if (minimapEl) minimapEl.style.boxShadow = '0 0 28px rgba(255,40,40,0.85)';

        UI.notify('⚠ RADAR BOGEY LOCK', 'Unknown object inbound dead ahead on radar!', 'danger', 4500);
        FridayVoice.speak("Wait—something just appeared on our radar map! Unknown burning fighter hurtling dead ahead!", 'friday');
        if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
            this.audioManager.playAlert(0.9);
        }

        const radarDuration = 2200;
        const qteDuration = 7200;
        const dodgeDuration = 2500;
        const startTime = performance.now();
        let phase = 'radar'; // 'radar' -> 'qte' -> 'dodge' | 'fail'
        let phaseStart = startTime;
        let lockProgress = 0;
        let eHeld = false;
        let mouseX = window.innerWidth * 0.35;
        let mouseY = window.innerHeight * 0.62;
        let finished = false;
        let rafId = null;

        const onMouseMove = (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        };
        const onKeyDown = (e) => {
            if (e.code === 'KeyE') eHeld = true;
            if (e.code === 'KeyT' || e.code === 'Escape') cleanup(true);
        };
        const onKeyUp = (e) => {
            if (e.code === 'KeyE') eHeld = false;
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);

        const cleanup = (success) => {
            if (finished) return;
            finished = true;
            if (rafId) cancelAnimationFrame(rafId);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);

            if (overlay) overlay.style.display = 'none';
            if (qteStage) qteStage.style.display = 'none';
            if (radarBadge) radarBadge.style.opacity = '1';
            if (minimapEl) minimapEl.style.boxShadow = '';
            if (cLights.parent) cLights.parent.remove(cLights);
            if (cam) cam.userData.cinematic = false;

            this.ch2State.cutscene1Active = false;
            this.ship._inputLocked = false;
            if (wasCockpit) {
                this.ship.cockpitView = true;
                if (this.ship.mesh) this.ship.mesh.visible = false;
                if (this.ship.cockpitMesh) this.ship.cockpitMesh.visible = true;
            }
            this.engine.input.setMode('flight');

            if (success) {
                const settleShip = baseShipPos.clone().addScaledVector(shipRight, -24);
                this.ship.position.copy(settleShip);
                this.ship._updateMesh();
                this.ship.velocity.copy(prevVel).multiplyScalar(0.2);
                if (kGroup) {
                    kGroup.visible = true;
                    kGroup.position.copy(settleShip).addScaledVector(shipFwd, 165).addScaledVector(shipRight, 42).add(new THREE.Vector3(0, 8, 0));
                    kGroup.rotation.set(0.18, 0.65, -0.32);
                }
                this.engine.state.mission = '2.3';
                if (this.storyManager) this.storyManager.setMission2_3Objectives();
                if (this.navSystem) this.navSystem.update(this.ship.getPosition());
                UI.notify('NEAR-MISS CLEARED', 'Crippled Jedi starfighter stalled ahead! Approach & press [E] to hail.', 'discovery', 5500);
                UI.setText('controls-hint', "MISSION 2.3: FLY NEAR KHYRON'S SMOKING FIGHTER & PRESS [ E ] TO HAIL");
            } else {
                // Collision -> Restart Mission 2.2 approach corridor cleanly
                const restartPos = this.binarySector.spaceOutpostPos.clone().lerp(this.binarySector.mechanicalPlanetPos, 0.25);
                const lookMat = new THREE.Matrix4().lookAt(restartPos, this.binarySector.mechanicalPlanetPos, shipUp);
                this.ship.teleportTo(restartPos, new THREE.Quaternion().setFromRotationMatrix(lookMat));
                this.ship.velocity.copy(this.ship.getForward()).multiplyScalar(55);
                if (kGroup) kGroup.visible = false;
                this.ch2State.cutscene1Played = false;
                this.engine.state.ship.hull = 100;
                this.engine.state.ship.shields = 100;
                this.engine.state.mission = '2.2';
                if (this.navSystem) this.navSystem.update(this.ship.getPosition());
                UI.notify('MISSION 2.2 RESTARTED', 'Re-approaching Mechanical Planet corridor—watch your radar!', 'warning', 4500);
            }
        };

        if (overlay) {
            overlay.style.display = 'block';
            if (radarBadge) radarBadge.style.opacity = '1';
            if (qteStage) qteStage.style.display = 'none';
            if (headlineEl) headlineEl.textContent = '⚠ RADAR CONTACT // SIGNAL ON INTERCEPT VECTOR';
        }

        let lastTs = startTime;
        const animate = (now) => {
            if (finished) return;
            const dtSec = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;
            const phaseElapsed = now - phaseStart;

            if (phase === 'radar') {
                const t = Math.min(1, phaseElapsed / radarDuration);
                if (kGroup) {
                    const kp = baseShipPos.clone().addScaledVector(shipFwd, 460 - t * 140).add(new THREE.Vector3(14, 10, 0));
                    kGroup.position.copy(kp);
                    kGroup.lookAt(baseShipPos);
                    kGroup.rotation.z += 0.35;
                    kFireLight.position.copy(kp).add(new THREE.Vector3(6, 5, 4));
                }
                if (cam) {
                    // Steady low chase camera showing Milano + incoming bright speck ahead
                    const cPos = baseShipPos.clone().addScaledVector(shipFwd, -34 + t * 8).addScaledVector(shipUp, 9);
                    const cLook = baseShipPos.clone().addScaledVector(shipFwd, 180);
                    cam.position.copy(cPos);
                    cam.lookAt(cLook);
                }
                if (phaseElapsed >= radarDuration) {
                    phase = 'qte';
                    phaseStart = now;
                    if (qteStage) qteStage.style.display = 'block';
                    if (headlineEl) headlineEl.textContent = '🔥 BURNING FIGHTER INBOUND! HOLD [ E ] + DRAG CURSOR INTO CIRCLE!';
                }
            } else if (phase === 'qte') {
                const t = Math.min(1, phaseElapsed / qteDuration);
                const ease = t * (2 - t);
                if (kGroup) {
                    // Well-lit burning starfighter hurtling directly down the corridor toward Milano!
                    const kp = baseShipPos.clone()
                        .addScaledVector(shipFwd, 320 - ease * 270)
                        .addScaledVector(shipUp, 4.5 - ease * 3.5);
                    kGroup.position.copy(kp);
                    kGroup.lookAt(baseShipPos);
                    kGroup.rotation.z = Math.sin(now * 0.0022) * 0.38;
                    kFireLight.position.copy(kp).add(new THREE.Vector3(4, 6, 4));
                    kFireLight.intensity = 6.5 + Math.sin(now * 0.018) * 1.4;
                }
                if (cam) {
                    // Smooth hero reverse-angle framing Milano + brightly lit incoming Khyron ahead!
                    const cPos = baseShipPos.clone().addScaledVector(shipFwd, -38).addScaledVector(shipRight, -18).addScaledVector(shipUp, 9);
                    const cLook = baseShipPos.clone().addScaledVector(shipFwd, 110);
                    cam.position.lerp(cPos, Math.min(1, dtSec * 6));
                    cam.lookAt(cLook);
                }

                // Target ring & manual Spider-Man cursor evaluation
                const w = window.innerWidth;
                const h = window.innerHeight;
                const tx = w * (0.60 + Math.sin(now * 0.0018) * 0.045);
                const ty = h * (0.46 + Math.cos(now * 0.0014) * 0.045);
                if (targetEl) {
                    targetEl.style.left = `${tx}px`;
                    targetEl.style.top = `${ty}px`;
                }
                if (cursorEl) {
                    cursorEl.style.left = `${mouseX}px`;
                    cursorEl.style.top = `${mouseY}px`;
                }

                const distPx = Math.hypot(mouseX - tx, mouseY - ty);
                const inside = distPx <= 68;
                const activeE = eHeld || (this.engine && this.engine.input && this.engine.input.isDown('KeyE'));

                if (inside && activeE) {
                    lockProgress = Math.min(1, lockProgress + dtSec / 0.55);
                    if (statusEl) {
                        statusEl.textContent = `EVASION LOCKING... ${Math.round(lockProgress * 100)}%`;
                        statusEl.style.color = '#00ffaa';
                    }
                    if (targetEl) targetEl.style.borderColor = '#00ffaa';
                } else {
                    lockProgress = Math.max(0, lockProgress - dtSec * 0.35);
                    if (statusEl) {
                        statusEl.textContent = inside ? 'NOW HOLD [ E ] TO ENGAGE BANKING THRUSTERS!' : 'HOLD [ E ] + DRAG CURSOR INTO EVASION CIRCLE';
                        statusEl.style.color = inside ? '#ffd700' : '#ffffff';
                    }
                    if (targetEl) targetEl.style.borderColor = '#00e5ff';
                }

                if (ringFillEl) {
                    ringFillEl.style.strokeDashoffset = String(339.29 * (1 - lockProgress));
                }
                if (timerFillEl) {
                    timerFillEl.style.width = `${Math.max(0, (1 - t) * 100)}%`;
                }

                if (lockProgress >= 1.0) {
                    phase = 'dodge';
                    phaseStart = now;
                    if (qteStage) qteStage.style.display = 'none';
                    if (radarBadge) radarBadge.style.opacity = '0';
                    if (headlineEl) headlineEl.textContent = '✓ EVASIVE ROLL ENGAGED — RAZOR-THIN NEAR MISS!';
                    if (this.audioManager && this.audioManager.initialized) this.audioManager.playDiscoveryChime();
                } else if (phaseElapsed >= qteDuration) {
                    phase = 'fail';
                    phaseStart = now;
                    if (qteStage) qteStage.style.display = 'none';
                    if (headlineEl) headlineEl.textContent = '✖ DIRECT COLLISION — RESTARTING INTERCEPT APPROACH...';
                    this.engine.flashDamage();
                    if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
                        this.audioManager.playAlert(1.0);
                    }
                }
            } else if (phase === 'dodge') {
                const t = Math.min(1, phaseElapsed / dodgeDuration);
                const ease = 1 - Math.pow(1 - t, 3);
                // Ships split smoothly port vs starboard past each other — zero collision, zero camera shake!
                const mPos = baseShipPos.clone()
                    .addScaledVector(shipFwd, ease * 26)
                    .addScaledVector(shipRight, -ease * 28)
                    .addScaledVector(shipUp, Math.sin(t * Math.PI) * 4);
                this.ship.position.copy(mPos);
                this.ship._updateMesh();
                if (this.ship.mesh) this.ship.mesh.rotation.z = Math.sin(t * Math.PI) * 0.65;

                if (kGroup) {
                    const kEnd = baseShipPos.clone()
                        .addScaledVector(shipFwd, 65 + ease * 115)
                        .addScaledVector(shipRight, 20 + ease * 34)
                        .add(new THREE.Vector3(0, 6, 0));
                    kGroup.position.copy(kEnd);
                    kGroup.rotation.z = -0.35 - Math.sin(t * Math.PI) * 0.35;
                    kFireLight.position.copy(kEnd).add(new THREE.Vector3(4, 6, 4));
                }
                if (cam) {
                    const cPos = baseShipPos.clone().addScaledVector(shipFwd, -44).addScaledVector(shipUp, 14);
                    const cLook = baseShipPos.clone().addScaledVector(shipFwd, 55);
                    cam.position.lerp(cPos, Math.min(1, dtSec * 4));
                    cam.lookAt(cLook);
                }
                if (phaseElapsed >= dodgeDuration) {
                    cleanup(true);
                    return;
                }
            } else if (phase === 'fail') {
                if (phaseElapsed >= 1650) {
                    cleanup(false);
                    return;
                }
            }

            rafId = requestAnimationFrame(animate);
        };

        rafId = requestAnimationFrame(animate);
    }

    _openKhyronChoiceEncounter() {
        if (this.ch2State.choiceOpen || !Characters.khyron) return;
        this.ch2State.choiceOpen = true;
        this.ship.velocity.set(0, 0, 0);

        const convo = Characters.khyron.getKhyronEncounter((choice) => {
            this.ch2State.choiceOpen = false;
            if (choice === true || choice === 'help') {
                this.ch2State.helpedKhyron = true;
                this.binarySector.towActive = true;
                UI.showConsequence('3D TOW ROPE CLAMPED — ESCORTING KHYRON TO MECHANICAL PLANET');
                UI.setText('controls-hint', 'MISSION 2.4: TOW KHYRON TO MECHANICAL PLANET & DOCK [ E ]');
                this._startCh2TowFlightSubtitles();
            } else {
                this.ch2State.helpedKhyron = false;
                this.binarySector.towActive = false;
                UI.showConsequence('PRIORITY SOLO TRANSIT — PROCEEDING TO MECHANICAL PLANET');
                UI.setText('controls-hint', 'MISSION 2.4: FLY TO MECHANICAL PLANET & DOCK [ E ]');
                if (this.dialogueSystem && !this.dialogueSystem.isActive()) {
                    setTimeout(() => {
                        this.dialogueSystem.startConversation(Characters.khyron.getKhyronLeaveNode());
                    }, 400);
                }
            }

            this.engine.state.mission = '2.4';
            if (this.storyManager) this.storyManager.setMission2_4Objectives(this.ch2State.helpedKhyron);
            if (this.navSystem) this.navSystem.update(this.ship.getPosition());
        });

        this.dialogueSystem.startConversation(convo);
    }

    _startCh2TowFlightSubtitles() {
        this._stopCh2TowFlightSubtitles();
        const box = document.getElementById('ch2-flight-subtitle');
        const spk = document.getElementById('ch2-sub-speaker');
        const txt = document.getElementById('ch2-sub-text');
        if (!box || !spk || !txt) return;

        const lines = [
            { at: 700,   speaker: 'FRIDAY [AI]', color: '#00e5ff', text: "Eliron, pulling an unidentified vessel drops our boost efficiency and drains heat capacity. Protocol warns against towing strangers in a destabilizing sector." },
            { at: 6800,  speaker: 'ELIRON',      color: '#ffd700', text: "Forget protocol, FRIDAY — we're not leaving another pilot stranded out here. Hang tight back there... who are you, and who did that to your ship?" },
            { at: 13200, speaker: 'KHYRON',      color: '#00ffaa', text: "Name's Khyron, outer-rim recon. Dark-hull fighters with black smoke trails ambushed my wing near the White Dwarf. Keep towing steady toward the foundry." },
            { at: 20200, speaker: 'ELIRON',      color: '#ffd700', text: "Black smoke fighters? Copy that, Khyron — once we reach the Mechanical Planet bay ahead, we'll patch both our ships and figure this out." },
            { at: 26200, speaker: 'FRIDAY [AI]', color: '#00e5ff', text: "3D grapple clamp holding steady. Approach the Mechanical Planet foundry entrance and press [E] to dock." }
        ];

        this._towSubTimers = [];
        lines.forEach((line) => {
            const id = setTimeout(() => {
                if (!this.binarySector || !this.binarySector.towActive || this.ship?.docked) return;
                spk.textContent = line.speaker;
                spk.style.color = line.color;
                txt.textContent = line.text;
                box.style.display = 'block';
                FridayVoice.speak(line.text, line.speaker);
            }, line.at);
            this._towSubTimers.push(id);
        });
        const endId = setTimeout(() => {
            box.style.display = 'none';
        }, 32000);
        this._towSubTimers.push(endId);
    }

    _stopCh2TowFlightSubtitles() {
        if (this._towSubTimers) {
            this._towSubTimers.forEach(id => clearTimeout(id));
            this._towSubTimers = [];
        }
        const box = document.getElementById('ch2-flight-subtitle');
        if (box) box.style.display = 'none';
    }

    _openCh2MechBay() {
        if (!this.ship || this.ship.docked) return;
        this._stopCh2TowFlightSubtitles();
        this.ship.docked = true;
        this.ship.velocity.set(0, 0, 0);
        this.ch2State.towedToMech = true;
        this.binarySector.towActive = false;
        this.engine.state.mission = '2.4';
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();

        if (!this.ch2State.mechPhase) this.ch2State.mechPhase = 1;

        const modal = document.getElementById('ch2-mech-bay-modal');
        if (!modal) return;
        modal.style.display = 'flex';

        const phaseBadge = document.getElementById('ch2-mech-phase-badge');
        const descEl = document.getElementById('ch2-mech-desc');
        const plasmaBtn = document.getElementById('ch2-install-plasma');
        const overdriveBtn = document.getElementById('ch2-install-overdrive');
        const khyronCard = document.getElementById('ch2-khyron-repair-card');
        const khyronDesc = document.getElementById('ch2-khyron-repair-desc');
        const khyronBtn = document.getElementById('ch2-repair-khyron-btn');
        const launchBtn = document.getElementById('ch2-mech-launch-btn');

        const flags = this.ch2State.mechUpgrades;
        const helped = this.ch2State.helpedKhyron === true;

        const syncMechUI = () => {
            if (phaseBadge) {
                phaseBadge.textContent = this.ch2State.cutscene2Played
                    ? 'PHASE 2 // SUPERNOVA EMERGENCY FINISH'
                    : 'PHASE 1 // PRIMARY MOUNT';
            }
            if (descEl) {
                descEl.textContent = this.ch2State.cutscene2Played
                    ? 'WARNING: The White Dwarf has destabilized! Finish all remaining foundry repairs immediately and race to Jump Gate BX-9 before the 10:00 detonation!'
                    : 'Automated foundry gantries are aligning Milano for the heavy Quad Plasma Belly Cannon and Overdrive Engine Pods.';
            }

            if (plasmaBtn && flags.plasma_belly) {
                plasmaBtn.textContent = 'PLASMA GUN MOUNTED ✓';
                plasmaBtn.disabled = true;
                plasmaBtn.style.borderColor = '#00ffaa';
                plasmaBtn.style.color = '#00ffaa';
            }
            if (overdriveBtn && flags.overdrive) {
                overdriveBtn.textContent = 'OVERDRIVE PODS MOUNTED ✓';
                overdriveBtn.disabled = true;
                overdriveBtn.style.borderColor = '#00ffaa';
                overdriveBtn.style.color = '#00ffaa';
            }
            if (khyronCard && khyronBtn) {
                if (!helped) {
                    khyronDesc.textContent = 'Pilot Khyron not present in bay (solo transit chosen).';
                    khyronBtn.textContent = 'SKIPPED (SOLO)';
                    khyronBtn.disabled = true;
                    khyronBtn.style.opacity = '0.5';
                } else if (flags.khyron_repaired) {
                    khyronBtn.textContent = 'KHYRON REPAIRED ✓';
                    khyronBtn.disabled = true;
                }
            }

            const allDone = flags.plasma_belly && flags.overdrive && (!helped || flags.khyron_repaired);
            if (launchBtn) {
                const canLaunch = allDone && this.ch2State.cutscene2Played;
                launchBtn.disabled = !canLaunch;
                launchBtn.style.opacity = canLaunch ? '1' : '0.45';
                launchBtn.style.cursor = canLaunch ? 'pointer' : 'not-allowed';
            }
        };

        const maybeTriggerCutscene2 = () => {
            if (!this.ch2State.cutscene2Played && (flags.plasma_belly || flags.overdrive)) {
                this.ch2State.cutscene2Played = true;
                modal.style.display = 'none';
                this._playWhiteDwarfFlareCutscene(() => {
                    modal.style.display = 'flex';
                    this.engine.input.setMode('ui');
                    this.engine.input.exitPointerLock();
                    syncMechUI();
                });
            }
        };

        if (plasmaBtn) {
            plasmaBtn.onclick = () => {
                if (flags.plasma_belly) return;
                this.ch2MiniGame.open('plasma_belly', () => {
                    flags.plasma_belly = true;
                    if (this.ship) this.ship.attachUpgradePart('plasma_belly');
                    syncMechUI();
                    maybeTriggerCutscene2();
                });
            };
        }

        if (overdriveBtn) {
            overdriveBtn.onclick = () => {
                if (flags.overdrive) return;
                this.ch2MiniGame.open('overdrive', () => {
                    flags.overdrive = true;
                    if (this.ship) this.ship.attachUpgradePart('overdrive');
                    syncMechUI();
                    maybeTriggerCutscene2();
                });
            };
        }

        if (khyronBtn) {
            khyronBtn.onclick = () => {
                if (!helped || flags.khyron_repaired) return;
                this.ch2MiniGame.open('khyron_repair', () => {
                    flags.khyron_repaired = true;
                    if (this.binarySector && typeof this.binarySector.repairKhyronShip === 'function') {
                        this.binarySector.repairKhyronShip();
                    }
                    syncMechUI();
                });
            };
        }

        if (launchBtn) {
            launchBtn.onclick = () => {
                modal.style.display = 'none';
                this.ship.docked = false;
                if (this.interactionSystem) this.interactionSystem.cooldown = 3.0;

                const mechPos = this.binarySector.mechanicalPlanetPos.clone();
                const departPos = mechPos.clone().add(new THREE.Vector3(-180, 75, 420));
                const gatePos = helped ? this.binarySector.gateKS4Pos.clone() : this.binarySector.gateBX9Pos.clone();
                const lookMat = new THREE.Matrix4().lookAt(departPos, gatePos, new THREE.Vector3(0, 1, 0));
                this.ship.teleportTo(departPos, new THREE.Quaternion().setFromRotationMatrix(lookMat));
                this.ship.velocity.copy(this.ship.getForward()).multiplyScalar(70);

                if (helped && this.binarySector.khyronGroup) {
                    this.binarySector.khyronGroup.position.copy(departPos).add(new THREE.Vector3(55, 8, -25));
                    this.binarySector.khyronGroup.visible = true;
                }

                this.engine.state.mission = '2.5';
                if (helped && this.gateKS4) this.gateKS4.setState('charged');
                if (this.gateBX9) this.gateBX9.setState(helped ? 'discovered' : 'active');
                if (this.storyManager) this.storyManager.setMission2_5Objectives(false, helped);
                if (this.navSystem) this.navSystem.update(this.ship.getPosition());
                this.engine.input.setMode('flight');

                if (helped && this.dialogueSystem && !this.dialogueSystem.isActive() && Characters.khyron) {
                    setTimeout(() => {
                        this.dialogueSystem.startConversation(Characters.khyron.getPostRepairDebrief(true));
                    }, 500);
                }

                UI.notify(
                    'ESCAPE RUN STARTED',
                    helped
                        ? 'Power Khyron’s Gate KS-4 [E] first, then race through Gate BX-9 before detonation!'
                        : 'Race to Jump Gate BX-9 before the 10:00 White Dwarf Supernova!',
                    'danger',
                    6000
                );
                UI.setText(
                    'controls-hint',
                    helped
                        ? 'MISSION 2.5: FLY TO KHYRON GATE KS-4 [ E ] -> THEN JUMP GATE BX-9 [ E ]'
                        : 'MISSION 2.5: RACE TO JUMP GATE BX-9 | [SHIFT] OVERDRIVE BOOST | [E] ENTER PORTAL'
                );
            };
        }

        syncMechUI();
    }

    _playWhiteDwarfFlareCutscene(onComplete) {
        if (!this.binarySector) {
            if (onComplete) onComplete();
            return;
        }
        this.ch2State.cutscene2Active = true;
        this.ship._inputLocked = true;
        this.binarySector.whiteDwarfDestabilized = true;

        const wdPos = this.binarySector.whiteDwarfPos.clone();
        const cam = this.camera;
        if (cam) cam.userData.cinematic = true;
        const startTime = performance.now();
        const duration = 9500;
        let firstWaveFired = false;
        let finished = false;
        let rafId = null;

        UI.notify('⚠ WHITE DWARF DESTABILIZING', 'Core accretion shell rupturing! Scan locked onto remnant. [T] Skip', 'danger', 5500);
        FridayVoice.speak('Massive plasma spike! Look at the White Dwarf — a runaway Type-1A eruption has begun! Ten minutes to sector detonation!', 'friday');

        const finishCutscene = () => {
            if (finished) return;
            finished = true;
            window.removeEventListener('keydown', onSkip);
            if (rafId) cancelAnimationFrame(rafId);

            this.ch2State.cutscene2Active = false;
            if (cam) cam.userData.cinematic = false;
            this.ship._inputLocked = false;
            this.ch2State.collapseActive = true;
            this.ch2State.collapseTimer = 600;
            this.ch2State.waveTimer = 120;

            const ch2Hud = document.getElementById('ch2-countdown-hud');
            if (ch2Hud) ch2Hud.style.display = 'block';

            if (!firstWaveFired) {
                firstWaveFired = true;
                this.binarySector.triggerOrangePlasmaWave(() => this._applyPlasmaWaveImpact());
            }

            if (onComplete) onComplete();
        };

        const onSkip = (e) => {
            if (e.code === 'KeyT' || e.code === 'Escape') finishCutscene();
        };
        window.addEventListener('keydown', onSkip);

        const animate = () => {
            if (finished) return;
            const elapsed = performance.now() - startTime;
            const t = Math.min(1, elapsed / duration);
            if (t >= 1) {
                finishCutscene();
                return;
            }

            // Trigger 1st Doomsday Orange Plasma Shockwave right at 35% of the cutscene!
            if (t >= 0.35 && !firstWaveFired) {
                firstWaveFired = true;
                this.binarySector.triggerOrangePlasmaWave(() => this._applyPlasmaWaveImpact());
                const flashEl = document.getElementById('ch2-plasma-flash');
                if (flashEl) {
                    flashEl.style.opacity = '0.85';
                    setTimeout(() => { flashEl.style.opacity = '0'; }, 350);
                }
            }

            if (cam) {
                // Smooth cubic ease-in-out orbital pan around White Dwarf (zero shake!)
                const smooth = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                const orbitAngle = smooth * 1.05 - 0.52;
                const radius = 640 + smooth * 120;
                cam.position.set(
                    wdPos.x + Math.sin(orbitAngle) * radius,
                    wdPos.y + 125 + Math.sin(smooth * Math.PI) * 35,
                    wdPos.z + Math.cos(orbitAngle) * radius
                );
                cam.lookAt(wdPos);
            }

            rafId = requestAnimationFrame(animate);
        };

        rafId = requestAnimationFrame(animate);
    }

    _initiateCh2GateJump() {
        if (this.ch2State.escapeComplete) return;
        this.ch2State.escapeComplete = true;
        this.ch2State.collapseActive = false;

        if (this.ship) {
            this.ship._inputLocked = true;
            this.ship.velocity.set(0, 0, 0);
        }
        FridayVoice.stop();
        if (this.dialogueSystem && this.dialogueSystem.isActive()) {
            this.dialogueSystem.endConversation();
        }
        const ch2Hud = document.getElementById('ch2-countdown-hud');
        if (ch2Hud) ch2Hud.style.display = 'none';

        this._playChapter2ExplosionCutscene();
    }

    // ═══════════════════════════════════════════════════════════
    // CHAPTER 2 FINALE: 10s BLENDER SUPERNOVA COLLAPSE MP4 CUTSCENE
    // ═══════════════════════════════════════════════════════════
    _playChapter2ExplosionCutscene() {
        const overlay = document.getElementById('ch2-explosion-overlay');
        const video = document.getElementById('ch2-explosion-video');
        const skipBtn = document.getElementById('ch2-explosion-skip-btn');

        let done = false;
        let onSkip = null;
        let fallbackTimer = null;

        const finishCh2 = () => {
            if (done) return;
            done = true;
            if (fallbackTimer) clearTimeout(fallbackTimer);
            if (onSkip) window.removeEventListener('keydown', onSkip);
            if (skipBtn) skipBtn.onclick = null;
            if (video) {
                video.pause();
                video.onended = null;
                video.onerror = null;
            }
            if (overlay) overlay.style.display = 'none';
            if (this.engine) this.engine.renderSuspended = false;

            this.engine.state.chapter2Complete = true;
            UI.showChapterTitle('CHAPTER 2 COMPLETE', 'A NEW ALLY // BINARY SECTOR CONSUMED');
            UI.notify('CHAPTER 2 CLEARED!', 'Binary Star Sector collapsed behind you! Ready for Chapter 3.', 'discovery', 7000);
            UI.setText('controls-hint', 'CHAPTER 2 COMPLETE — READY FOR CHAPTER 3 | PRESS [ALT+J] TO TEST AGAIN');
            this.engine.emit('chapter2-complete');
        };

        if (overlay && video) {
            overlay.style.display = 'block';
            if (this.engine) this.engine.renderSuspended = true;
            video.currentTime = 0;
            video.onended = finishCh2;
            video.onerror = finishCh2;
            onSkip = (e) => {
                if (e.code === 'KeyT' || e.code === 'Escape') finishCh2();
            };
            window.addEventListener('keydown', onSkip);
            if (skipBtn) skipBtn.onclick = finishCh2;
            fallbackTimer = setTimeout(finishCh2, 10800);
            const p = video.play();
            if (p !== undefined) p.catch(() => {});
        } else {
            finishCh2();
        }
    }

    // ═══════════════════════════════════════════════════════════
    // ALT + K SHORTCUT -> CHAPTER 3: GALACTIC CORE & FINAL CONCLUSION
    // ═══════════════════════════════════════════════════════════
    async _jumpToChapter3() {
        if (this._jumpingShortcutActive) return;
        this._jumpingShortcutActive = true;
        try {
            FridayVoice.stop();
            if (this.dialogueSystem && this.dialogueSystem.isActive()) this.dialogueSystem.endConversation();
            const titleScreen = document.getElementById('title-screen');
            if (titleScreen) titleScreen.classList.add('hidden');
            if (this.chapter0) {
                if (typeof this.chapter0.cleanup === 'function') this.chapter0.cleanup();
                this.chapter0 = null;
            }
            if (!this.spaceScene || !this.ship) {
                await this._startChapter1();
                if (this.dialogueSystem && this.dialogueSystem.isActive()) this.dialogueSystem.endConversation();
                FridayVoice.stop();
            }
            await this._startChapter3();
            UI.notify('SHORTCUT [ALT+K] — CHAPTER 3', 'Entered Galactic Core! Energize Relay Gates C-1..C-3.', 'discovery', 5000);
        } finally {
            this._jumpingShortcutActive = false;
        }
    }

    // ═══════════════════════════════════════════════════════════
    // CHAPTER 3: MILKY WAY GALAXY, BLACK HOLE SLINGSHOT & ROGUE FLEET
    // ═══════════════════════════════════════════════════════════
    async _startChapter3() {
        if (this._startingChapter3) return;
        this._startingChapter3 = true;

        try {
            const scene = this.spaceScene;
            if (!scene) return;

            FridayVoice.stop();
            if (this.dialogueSystem && this.dialogueSystem.isActive()) this.dialogueSystem.endConversation();
            if (typeof this._stopCh2TowFlightSubtitles === 'function') this._stopCh2TowFlightSubtitles();
            ['ch2-countdown-hud', 'ch2-outpost-upgrade-modal', 'ch2-mech-bay-modal', 'ch2-khyron-cutscene-overlay',
             'ch2-explosion-overlay', 'ch2-flight-subtitle', 'ch3-gate-mg-modal', 'ch3-combat-hud', 'ch3-targeting-scope', 'ch3-slingshot-hud', 'ch3-victory-overlay']
                .forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
            if (this.engine) this.engine.renderSuspended = false;

            const disposeObj = (obj) => {
                if (!obj) return;
                const node = obj.group || obj.mesh || obj;
                if (typeof obj.removeFromScene === 'function') obj.removeFromScene();
                else if (node && node.parent) node.parent.remove(node);
                if (node && typeof node.traverse === 'function') {
                    node.traverse((c) => {
                        if (c.geometry && typeof c.geometry.dispose === 'function') c.geometry.dispose();
                        if (c.material) {
                            const mats = Array.isArray(c.material) ? c.material : [c.material];
                            mats.forEach(m => { if (m.map) m.map.dispose(); if (typeof m.dispose === 'function') m.dispose(); });
                        }
                    });
                }
            };

            // Clear Chapter 1 & Chapter 2 bodies cleanly so our expanded Milky Way Galaxy GLB fills space!
            if (this.aureliaSystem && typeof this.aureliaSystem.removeFromScene === 'function') this.aureliaSystem.removeFromScene();
            if (this.aureliaSystem && typeof this.aureliaSystem.removeSystemBodiesKeepSkybox === 'function') this.aureliaSystem.removeSystemBodiesKeepSkybox();
            this.aureliaSystem = null;
            [this.skyport, this.observatory, this.rangerOutpostStation, this.rangerOutpost, this.relaySatellite,
             this.gateRX7, this.disabledGate, this.strangeSignal, this.abandonedRelay, this.firstAnomaly,
             this.binarySector, this.gateBX9, this.gateKS4].forEach(disposeObj);
            if (this.solarPlants) this.solarPlants.forEach(disposeObj);
            if (this.ch1NavWaypoints) this.ch1NavWaypoints.forEach(disposeObj);
            if (this.threeSignalMarkers) this.threeSignalMarkers.forEach(disposeObj);
            if (this.ch1OrbitLines) this.ch1OrbitLines.forEach(disposeObj);
            this.binarySector = null; this.gateBX9 = null; this.gateKS4 = null;
            this.skyport = null; this.observatory = null; this.disabledGate = null; this.solarPlants = [];
            if (this.ch3Combat) { this.ch3Combat.dispose(); this.ch3Combat = null; }
            if (this.ch3Sector) { this.ch3Sector.removeFromScene(); this.ch3Sector = null; }

            // Remove Chapter 0/1/2 Iris/Helix nebulae, outer-space dome & old starfield in Chapter 3 ONLY so Milky Way GLB stands out cleanly!
            const ch3SceneStrip = [];
            scene.traverse((obj) => {
                const n = (obj.name || '').toLowerCase();
                if (n.includes('nebula') || n.includes('helix') || n === 'starfield' || n === 'ch3-outer-space-dome') {
                    ch3SceneStrip.push(obj);
                }
            });
            ch3SceneStrip.forEach((obj) => {
                if (obj.parent) obj.parent.remove(obj);
            });

            if (this.interactionSystem && typeof this.interactionSystem.clear === 'function') {
                this.interactionSystem.clear();
            }

            this.engine.state.chapter = 3;
            this.engine.state.location = 'MILKY WAY GALACTIC CORE';
            this.engine.state.mission = '3.1';
            this.engine.state.mapUnlocked = true;
            this.engine.state.chapter3Complete = false;

            // Ensure Warship Milano carries full Chapter 2 upgrades into Chapter 3!
            if (this.ship) {
                ['wingtips', 'prow', 'dorsal', 'plasma_belly', 'overdrive'].forEach((part) => {
                    if (!this.ship.hasUpgrade(part)) this.ship.attachUpgradePart(part);
                });
            }

            this.ch3Sector = new Chapter3SectorSystem(scene);
            this.ch3Combat = new Chapter3CombatSystem(this.engine, scene, this.ship);
            this._bhCaptured = false;
            this._bhWarnSpoken = false;
            this.ch3State = {
                relayDone: [false, false, false],
                fleetCutscenePlayed: false,
                fleetCutsceneActive: false,
                combatStarted: false,
                ambushTriggered: false,
                khyronCutsceneActive: false,
                gateTimer: 60,
                gateCountdownActive: false,
                slingshotPhase: 'power', // 'power' -> 'orbit' -> 'boost' -> 'launch'
                slingshotLaps: 0,
                slingshotAccumAngle: 0,
                lastOrbitAngle: null,
                _slingshotBoostTimer: 0,
                finaleTriggered: false
            };

            if (this.ship) {
                this.ship.docked = false;
                this.ship._inputLocked = false;
                this.ship.cockpitView = false;
                if (this.ship.mesh) this.ship.mesh.visible = true;
                if (this.ship.cockpitMesh) this.ship.cockpitMesh.visible = false;
                const spawnPos = new THREE.Vector3(-1200, 120, 4600);
                const lookM = new THREE.Matrix4().lookAt(spawnPos, this.ch3Sector.relayPositions[0], new THREE.Vector3(0, 1, 0));
                this.ship.teleportTo(spawnPos, new THREE.Quaternion().setFromRotationMatrix(lookM));
                this.ship.velocity.set(0, 0, 0);
            }

            this.engine.state.ship.hull = 100;
            this.engine.state.ship.shields = 100;
            this.engine.state.ship.fuel = 100;
            this.engine.state.ship.heat = 0;
            this.engine.state.ship.power = 100;
            this.engine.input.setMode('flight');

            // Register [E] Interactables on 3 Relay Gates & SOLARA HOME GATE MX-0
            if (this.interactionSystem) {
                this.ch3Sector.relayGates.forEach((gate, idx) => {
                    this.interactionSystem.register(gate, {
                        name: gate.config.name,
                        action: `Sync Relay Capacitor [E]`,
                        key: 'E',
                        range: 195,
                        condition: () => this.engine.state.chapter === 3 && this.engine.state.mission === '3.1' && !this.ch3State.relayDone[idx] && !this.ch3Sector.relayDestroyed,
                        callback: () => {
                            this.engine.input.exitPointerLock();
                            this.engine.input.setMode('ui');
                            this.ch3MiniGame.open(idx, gate.config.name, () => {
                                this.ch3State.relayDone[idx] = true;
                                gate.setState('active');
                                const doneCount = this.ch3State.relayDone.filter(Boolean).length;
                                if (this.storyManager) this.storyManager.setMission3_1Objectives(doneCount);
                                if (this.navSystem) this.navSystem.update(this.ship ? this.ship.getPosition() : null);
                                this.engine.input.setMode('flight');
                                UI.notify(`${gate.config.name} ONLINE`, `${doneCount}/3 Relay Jump Gates energized!`, 'discovery', 4200);

                                if (doneCount === 3 && !this.ch3State.fleetCutscenePlayed) {
                                    this.ch3State.fleetCutscenePlayed = true;
                                    this.ch3Sector.mainGate.setState('active');
                                    this._playCh3RogueFleetCutscene();
                                }
                            });
                        }
                    });
                });

                this.interactionSystem.register(this.ch3Sector.mainGate, {
                    name: 'SOLARA HOME GATE MX-0',
                    action: 'Ignite Home Jumpchain [E]',
                    key: 'E',
                    range: 245,
                    condition: () => this.engine.state.chapter === 3 && ((this.engine.state.mission === '3.3' && !this.ch3State.ambushTriggered) || this.engine.state.mission === '3.5') && !this.ch3State.finaleTriggered,
                    callback: () => {
                        if (this.engine.state.mission === '3.3' && !this.ch3State.ambushTriggered) {
                            this.ch3State.ambushTriggered = true;
                            this.ch3Sector.mainGate.setState('active');
                            UI.notify('SOLARA GATE MX-0 IGNITING!', 'Portal aperture stabilizing — WAIT, INCOMING SHOCK BLAST!', 'warning', 2800);
                            this._triggerCh3AmbushKnockback();
                        } else if (this.engine.state.mission === '3.5') {
                            this._completeChapter3Finale();
                        }
                    }
                });
            }

            if (this.storyManager) this.storyManager.startChapter3();
            if (this.navSystem) this.navSystem.update(this.ship ? this.ship.getPosition() : null);

            UI.notify('CHAPTER 3: FINAL CONCLUSION', 'Milky Way Core reached! Power all 3 Relay Gates first.', 'discovery', 5500);
            UI.setText('controls-hint', 'MISSION 3.1: ENERGIZE RELAY GATES C-1, C-2 & C-3 [ E ] | [SHIFT] BOOST');
            if (Characters.chapter3) {
                setTimeout(() => {
                    if (this.engine.state.chapter === 3 && this.dialogueSystem && !this.dialogueSystem.isActive()) {
                        this.dialogueSystem.startConversation(Characters.chapter3.getGalacticArrival());
                    }
                }, 750);
            }
        } finally {
            this._startingChapter3 = false;
        }
    }

    _updateChapter3(dt) {
        if (!this.ch3Sector || !this.ship) return;
        const shipPos = this.ship.getPosition();

        const slingshotReady = this.ch3State.slingshotPhase === 'boost' || this.ch3State.slingshotPhase === 'launch';
        this.ch3Sector.update(dt, slingshotReady);

        // Update Chapter 3 Action Combat & Check Wave 3 Completion
        if (this.ch3Combat) {
            this.ch3Combat.update(dt, () => {
                // Mothership weak points shattered -> unlock escape sprint to Main Gate!
                this.engine.state.mission = '3.3';
                if (this.storyManager) this.storyManager.setMission3_3Objectives();
                if (this.navSystem) this.navSystem.update(this.ship.getPosition());
                UI.notify('MOTHERSHIP CRIPPLED!', 'Reactor nodes down! Race to SOLARA HOME GATE MX-0 [E] right now!', 'discovery', 5500);
                UI.setText('controls-hint', 'MISSION 3.3: RACE TO SOLARA HOME GATE MX-0 [ E ] TO ESCAPE!');
            });
        }

        if (this.ch3State.fleetCutsceneActive || this.ch3State.khyronCutsceneActive || this.ch3State.finaleTriggered || this.ship.docked || this._bhCaptured) {
            return;
        }

        // Solid hull collisions across Chapter 3 (except Jump Gates C-1..C-3 & MX-0): planets, Mothership & enemy hulls
        for (const p of this.ch3Sector.sectorPlanets) {
            this.ship.checkCollision(p.getPosition(), p.colR, 16, false);
        }
        if (this.ch3Combat) {
            if (this.ch3Combat.mothership) {
                const ms = this.ch3Combat.mothership;
                const msFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(ms.quaternion);
                const msRight = new THREE.Vector3(1, 0, 0).applyQuaternion(ms.quaternion);
                const msC = ms.position;
                this.ship.checkCollision(msC, 54, 18, false);
                this.ship.checkCollision(msC.clone().addScaledVector(msFwd, 85), 42, 18, false);
                this.ship.checkCollision(msC.clone().addScaledVector(msFwd, -85), 48, 18, false);
                this.ship.checkCollision(msC.clone().addScaledVector(msRight, 76), 34, 16, false);
                this.ship.checkCollision(msC.clone().addScaledVector(msRight, -76), 34, 16, false);
            }
            for (const en of this.ch3Combat.enemies) {
                this.ship.checkCollision(en.mesh.position, en.hitRadius * 0.72, 12, false);
            }
        }

        // Universal Black Hole Gravity Pull & Event Horizon Capture across ALL Chapter 3 missions
        const bhPos = this.ch3Sector.blackHolePos;
        const toBH = bhPos.clone().sub(shipPos);
        const distToBH = toBH.length();
        if (distToBH < 1650 && this.ch3State.slingshotPhase !== 'launch') {
            const pullDir = distToBH > 0.1 ? toBH.clone().normalize() : new THREE.Vector3(0, 0, 1);
            if (distToBH < 520) {
                const pullStrength = 220 + (520 - distToBH) * 1.15;
                this.ship.velocity.addScaledVector(pullDir, pullStrength * dt);
                this.ship.position.addScaledVector(pullDir, pullStrength * 0.18 * dt);
                this.ship._updateMesh();
                UI.showWarning('⚠ BLACK HOLE EVENT HORIZON — THRUST OUTWARD NOW!');
                if (!this._bhWarnSpoken) {
                    this._bhWarnSpoken = true;
                    UI.notify('EVENT HORIZON CRITICAL!', 'Black Hole tidal pull overwhelming engines — pull away immediately!', 'danger', 3200);
                    FridayVoice.speak("Critical gravity shear! Pull away from the Black Hole event horizon immediately!");
                }
            } else {
                const gentlePull = 34 + (1650 - distToBH) * 0.032;
                this.ship.velocity.addScaledVector(pullDir, gentlePull * dt);
                this.ship.position.addScaledVector(pullDir, gentlePull * 0.08 * dt);
                this.ship._updateMesh();
                if (this._bhWarnSpoken) {
                    UI.hideWarning();
                    this._bhWarnSpoken = false;
                }
            }

            // Crossed inner Singularity Horizon (< 210m) -> sucked straight inside & destroyed!
            if (distToBH < 210 && !this._bhCaptured && !this._shipExploded) {
                this._bhCaptured = true;
                this._shipExploded = true;
                this.ship._inputLocked = true;
                UI.hideWarning();
                UI.notify('EVENT HORIZON BREACHED', 'Milano crushed by Galactic Black Hole singularity!', 'danger', 3500);
                if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
                    this.audioManager.playAlert(1.2);
                }
                const startP = shipPos.clone();
                const suckT0 = performance.now();
                const suckAnim = (now) => {
                    const st = Math.min(1, (now - suckT0) / 600);
                    this.ship.position.lerpVectors(startP, bhPos, st * st);
                    this.ship.position.y += Math.sin(st * 18) * (1 - st) * 6;
                    this.ship._updateMesh();
                    if (st < 1) {
                        requestAnimationFrame(suckAnim);
                    } else {
                        this._showMissionFailedModal('CONSUMED BY GALACTIC BLACK HOLE SINGULARITY');
                    }
                };
                requestAnimationFrame(suckAnim);
                return;
            }
        } else if (this._bhWarnSpoken) {
            UI.hideWarning();
            this._bhWarnSpoken = false;
        }

        // 2:00 Main Gate Countdown Timer (Mission 3.5)
        if (this.ch3State.gateCountdownActive) {
            this.ch3State.gateTimer = Math.max(0, this.ch3State.gateTimer - dt);
            const mins = Math.floor(this.ch3State.gateTimer / 60);
            const secs = Math.floor(this.ch3State.gateTimer % 60);
            const tEl = document.getElementById('ch3-gate-timer');
            if (tEl) tEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

            if (this.ch3State.gateTimer <= 0 && !this._shipExploded) {
                this._shipExploded = true;
                this.ship._inputLocked = true;
                this._showMissionFailedModal('MAIN JUMP GATE MX-0 COLLAPSED — TIMELINE LOST');
                return;
            }
        }

        // Mission 3.3: Player flies up to SOLARA HOME GATE MX-0 to activate [E]; safety fallback if entering aperture directly
        if (this.engine.state.mission === '3.3' && !this.ch3State.ambushTriggered) {
            const distGate = shipPos.distanceTo(this.ch3Sector.mainGatePos);
            if (distGate < 95) {
                this.ch3State.ambushTriggered = true;
                this.ch3Sector.mainGate.setState('active');
                this._triggerCh3AmbushKnockback();
                return;
            }
        }

        // Mission 3.5: Gravitational Slingshot Physics around Central Black Hole (0/1 Laps -> [SHIFT] Launch!)
        if (this.engine.state.mission === '3.5') {
            const bhPos = this.ch3Sector.blackHolePos;
            const toBH = bhPos.clone().sub(shipPos);
            const horizR = Math.hypot(toBH.x, toBH.z);
            const stepEl = document.getElementById('ch3-sling-step');
            const fillEl = document.getElementById('ch3-sling-fill');

            // Step 1: Engine power allocation ([1])
            if (this.ch3State.slingshotPhase === 'power') {
                const engPwr = this.engine.state.ship.powerRouting ? this.engine.state.ship.powerRouting.engine : 2;
                if (this.engine.input.isPressed('Digit1') || engPwr >= 3) {
                    if (this.engine.state.ship.powerRouting) {
                        this.engine.state.ship.powerRouting.engine = Math.max(3, engPwr);
                    }
                    this.ch3State.slingshotPhase = 'orbit';
                    this.ch3State.slingshotLaps = 0;
                    this.ch3State.slingshotAccumAngle = 0;
                    this.ch3State.lastOrbitAngle = Math.atan2(shipPos.z, shipPos.x);
                    this.ch3Sector.slingshotGuideGroup.visible = true;
                    if (this.storyManager) this.storyManager.setMission3_5Objectives('orbit', 0);
                    UI.notify('ENGINE DRIVE ROUTED', 'Enter the cyan Black Hole Orbit Ring & complete ONE orbit (DO NOT boost yet)!', 'discovery', 5000);
                }
            } else if (this.ch3State.slingshotPhase === 'orbit') {
                // Track 1-lap angular sweep safely around the cyan Black Hole Orbit Ring (740m–1750m)
                const horizR2 = horizR;
                if (horizR2 >= 420 && horizR2 <= 1750) {
                    if (this.ship.boosting && (!this._lastBoostWarn || performance.now() - this._lastBoostWarn > 3500)) {
                        this._lastBoostWarn = performance.now();
                        UI.notify('HOLD BOOST!', 'Build orbital momentum cleanly first — wait for 1/1 Orbit Lock!', 'warning', 2600);
                    }

                    const curAng = Math.atan2(shipPos.z, shipPos.x);
                    if (this.ch3State.lastOrbitAngle !== null) {
                        let dA = curAng - this.ch3State.lastOrbitAngle;
                        while (dA > Math.PI) dA -= Math.PI * 2;
                        while (dA < -Math.PI) dA += Math.PI * 2;
                        this.ch3State.slingshotAccumAngle += Math.abs(dA);
                    }
                    this.ch3State.lastOrbitAngle = curAng;

                    const lapsExact = this.ch3State.slingshotAccumAngle / (Math.PI * 2);
                    const wholeLaps = Math.min(1, Math.floor(lapsExact));
                    if (wholeLaps > this.ch3State.slingshotLaps) {
                        this.ch3State.slingshotLaps = wholeLaps;
                        if (this.audioManager && this.audioManager.initialized) this.audioManager.playDiscoveryChime();
                        if (this.storyManager) this.storyManager.setMission3_5Objectives('orbit', wholeLaps);
                    }
                    if (fillEl) fillEl.style.width = `${Math.min(100, Math.round(lapsExact * 100))}%`;
                    if (stepEl) stepEl.textContent = `STEP 2: ORBIT BLACK HOLE (${Math.min(1, wholeLaps)}/1 LAPS · CRUISE ONLY)`;

                    if (this.ch3State.slingshotLaps >= 1) {
                        this.ch3State.slingshotPhase = 'boost';
                        if (this.storyManager) this.storyManager.setMission3_5Objectives('boost', 1);
                        if (this.navSystem) this.navSystem.update(shipPos);
                        UI.notify('OBERTH WINDOW READY!', 'Gravity well charged — PRESS [ SHIFT ] NOW to slingshot straight into MX-0!', 'discovery', 5500);
                        FridayVoice.speak("Orbit complete! Periapsis aligned toward Main Gate MX-0 — hit your thrusters with Shift right now!", 'friday');
                    }
                } else {
                    if (stepEl) stepEl.textContent = 'STEP 2: FLY INSIDE THE CYAN BLACK HOLE ORBIT RING!';
                }
            } else if (this.ch3State.slingshotPhase === 'boost') {
                if (fillEl) fillEl.style.width = '100%';
                if (stepEl) {
                    stepEl.textContent = 'STEP 3: OBERTH ALIGNED — PRESS [ SHIFT ] TO LAUNCH AT MAIN GATE!';
                    stepEl.style.color = '#ffd700';
                }
                const pressedBoost = this.engine.input.isDown('ShiftLeft') || this.engine.input.isDown('ShiftRight') || this.ship.boosting;
                if (pressedBoost) {
                    this.ch3State.slingshotPhase = 'launch';
                    this.ch3State._slingshotBoostTimer = 6.0;
                    if (this.storyManager) this.storyManager.setMission3_5Objectives('launch', 1);
                    UI.triggerSlipstream();
                    UI.notify('GRAVITATIONAL SLINGSHOT!', 'Hyper-velocity catapult engaged toward SOLARA HOME GATE MX-0!', 'discovery', 4500);
                }
            } else if (this.ch3State.slingshotPhase === 'launch') {
                this.ch3State._slingshotBoostTimer = Math.max(0, this.ch3State._slingshotBoostTimer - dt);
                const toGate = this.ch3Sector.mainGatePos.clone().sub(shipPos);
                if (toGate.length() > 80) {
                    const gDir = toGate.normalize();
                    this.ship.velocity.lerp(gDir.multiplyScalar(980), Math.min(1, dt * 4.5));
                    this.ship.glideBoostTimer = 1.0;
                    if (this.camera) {
                        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 78, dt * 4);
                        this.camera.updateProjectionMatrix();
                    }
                }
                if (stepEl) {
                    stepEl.textContent = '🚀 SLINGSHOT BOOST ACTIVE — IMPACTING PORTAL MX-0!';
                    stepEl.style.color = '#00ffaa';
                }
            }

            // Entering Main Gate MX-0 completes Chapter 3 cleanly!
            const distToMain = shipPos.distanceTo(this.ch3Sector.mainGatePos);
            if (distToMain < 88 || (distToMain < 240 && this.engine.input.isPressed('KeyE'))) {
                this._completeChapter3Finale();
            }
        }
    }

    _playCh3RogueFleetCutscene() {
        if (!this.ch3Sector || !this.ch3Combat || !this.ship) return;
        this.ch3State.fleetCutsceneActive = true;
        this.ship._inputLocked = true;
        this.ship.velocity.set(0, 0, 0);
        this.engine.input.exitPointerLock();
        this.engine.input.setMode('ui');

        const cam = this.camera;
        if (cam) cam.userData.cinematic = true;

        const baseShipPos = this.ship.getPosition().clone();
        const dirToGate = this.ch3Sector.mainGatePos.clone().sub(baseShipPos).normalize();
        const lookMat = new THREE.Matrix4().lookAt(baseShipPos, this.ch3Sector.mainGatePos, new THREE.Vector3(0, 1, 0));
        this.ship.quaternion.setFromRotationMatrix(lookMat);
        this.ship._updateMesh();

        // Spawn massive Helveta Mothership + 6 Heavy Escorts + 10 Small Interceptors!
        this.ch3Combat.spawnShowcaseArmada(baseShipPos, this.ch3Sector.mainGatePos);

        const subEl = document.getElementById('ch2-flight-subtitle');
        const subSpk = document.getElementById('ch2-sub-speaker');
        const subTxt = document.getElementById('ch2-sub-text');
        const showSub = (speaker, text, voiceKey) => {
            if (subEl && subSpk && subTxt) {
                subSpk.textContent = speaker;
                subTxt.textContent = text;
                subEl.style.display = 'block';
            }
            FridayVoice.speak(text, voiceKey);
        };

        UI.notify('⚠ ROGUE ARMADA WARP-IN', 'Giant Helveta Mothership & Dark-Smoke Fleet inbound!', 'danger', 5500);
        showSub('FRIDAY [AI]', 'Alert! Massive slipstream rupture ahead—it is the Rogue Helveta Mothership flanked by six heavy cruisers and ten light interceptors!', 'friday');

        const elironCue = setTimeout(() => {
            if (!this.ch3State || !this.ch3State.fleetCutsceneActive) return;
            showSub('ELIRON', 'Look at the armor on that dreadnought... Escorts spreading out! Weapons hot, FRIDAY—we punch straight through their vanguard!', 'eliron');
        }, 5000);

        const startTs = performance.now();
        const duration = 10000;
        let finished = false;
        let rafId = null;

        const finishCutscene = () => {
            if (finished) return;
            finished = true;
            clearTimeout(elironCue);
            FridayVoice.stop();
            if (subEl) subEl.style.display = 'none';
            window.removeEventListener('keydown', onSkip);
            if (rafId) cancelAnimationFrame(rafId);

            this.ch3State.fleetCutsceneActive = false;
            if (cam) cam.userData.cinematic = false;
            this.ship._inputLocked = false;
            this.engine.input.setMode('flight');

            this.ch3State.combatStarted = true;
            this.engine.state.mission = '3.2';
            if (this.storyManager) this.storyManager.setMission3_2Objectives(1);
            this.ch3Combat.startCombat();
            if (this.navSystem) this.navSystem.update(this.ship.getPosition());
            UI.setText('controls-hint', 'COMBAT HOT: [L-CLICK] PLASMA | [RMB/B] 30S BELLY BLAST | [Y] DODGE DRIFT | [SHIFT] BOOST');

            if (Characters.chapter3 && this.dialogueSystem && !this.dialogueSystem.isActive()) {
                this.dialogueSystem.startConversation(Characters.chapter3.getRogueAmbushAlert());
            }
        };

        const onSkip = (e) => {
            if (e.code === 'KeyT' || e.code === 'Escape') finishCutscene();
        };
        window.addEventListener('keydown', onSkip);

        const rightVec = new THREE.Vector3().crossVectors(dirToGate, new THREE.Vector3(0, 1, 0)).normalize();
        const animate = (now) => {
            if (finished) return;
            const t = Math.min(1, (now - startTs) / duration);
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

            if (cam && this.ch3Combat.mothership) {
                const msPos = this.ch3Combat.mothership.position;
                const camStart = baseShipPos.clone().addScaledVector(dirToGate, -70).addScaledVector(rightVec, -90).add(new THREE.Vector3(0, 55, 0));
                const camEnd = msPos.clone().addScaledVector(dirToGate, -460).addScaledVector(rightVec, 180).add(new THREE.Vector3(0, 110, 0));
                cam.position.lerpVectors(camStart, camEnd, ease);
                cam.lookAt(msPos);
            }

            if (t >= 1) {
                finishCutscene();
                return;
            }
            rafId = requestAnimationFrame(animate);
        };
        rafId = requestAnimationFrame(animate);
    }

    _triggerCh3AmbushKnockback() {
        if (!this.ch3Sector || !this.ship) return;
        this.ch3State.khyronCutsceneActive = true;
        this.ship._inputLocked = true;
        this.ship.velocity.set(0, 0, 0);
        if (this.ch3Combat) this.ch3Combat.stopCombat();

        // NO red screen damage overlay/flash in Chapter 3!
        this.engine.state.ship.shields = 0;
        this.engine.state.ship.hull = 32;
        if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playAlert === 'function') {
            this.audioManager.playAlert(1.0);
        }

        // Destroy all 3 Relay Gates + hurl Milano backward beyond the Black Hole (~10,200m from Main Gate!)
        this.ch3Sector.destroyRelayGates();
        const blastPos = new THREE.Vector3(0, 120, 3400);
        const lookM = new THREE.Matrix4().lookAt(blastPos, this.ch3Sector.blackHolePos, new THREE.Vector3(0, 1, 0));
        this.ship.teleportTo(blastPos, new THREE.Quaternion().setFromRotationMatrix(lookM));

        // Deploy Khyron + 30 Allied Vanguard Jedi Starfighters rising upward from below the screen!
        const msPos = this.ch3Combat && this.ch3Combat.mothership
            ? this.ch3Combat.mothership.position.clone()
            : this.ch3Sector.mainGatePos.clone().add(new THREE.Vector3(0, 60, 700));
        this.ch3Sector.deployKhyronArmada(blastPos, msPos);

        const cam = this.camera;
        if (cam) cam.userData.cinematic = true;
        this.engine.input.exitPointerLock();
        this.engine.input.setMode('ui');

        const subEl = document.getElementById('ch2-flight-subtitle');
        const subSpk = document.getElementById('ch2-sub-speaker');
        const subTxt = document.getElementById('ch2-sub-text');
        const setRescueSub = (speaker, text, voiceKey) => {
            if (subEl && subSpk && subTxt) {
                subSpk.textContent = speaker;
                subTxt.textContent = text;
                subEl.style.display = 'block';
            }
            FridayVoice.speak(text, voiceKey);
        };

        UI.notify('⚠ MOTHERSHIP AMBUSH BLAST', 'Milano staggered beyond the Black Hole! Hold on—unknown contacts rising!', 'danger', 5000);
        setRescueSub('ELIRON', 'Mayday... Mothership shock-cannon knocked out our shields! Thrusters dead—wait, what are those starfighters rising from below?!', 'eliron');

        const khyronCue = setTimeout(() => {
            if (!this.ch3State || !this.ch3State.khyronCutsceneActive) return;
            setRescueSub('KHYRON', 'Do you need any help, Eliron?! Thirty Vanguard Jedi starfighters coming up on your flank!', 'khyron');
        }, 4200);

        const startTs = performance.now();
        const duration = 10000;
        let lastFrameTs = startTs;
        let done = false;
        let rafId = null;

        const finishSetup = () => {
            if (done) return;
            done = true;
            clearTimeout(khyronCue);
            FridayVoice.stop();
            if (subEl) subEl.style.display = 'none';
            window.removeEventListener('keydown', onSkip);
            if (rafId) cancelAnimationFrame(rafId);

            if (cam) cam.userData.cinematic = false;
            if (this.ship.shipModel) this.ship.shipModel.rotation.z = 0;

            const enterMission35 = () => {
                this.ch3State.khyronCutsceneActive = false;
                this.ship._inputLocked = false;
                this.engine.state.mission = '3.5';
                this.ch3State.gateCountdownActive = true;
                this.ch3State.gateTimer = 60;
                this.ch3State.slingshotPhase = 'power';

                const hud = document.getElementById('ch3-slingshot-hud');
                if (hud) hud.style.display = 'block';
                const tEl = document.getElementById('ch3-gate-timer');
                if (tEl) tEl.textContent = '01:00';
                const stepEl = document.getElementById('ch3-sling-step');
                if (stepEl) stepEl.textContent = 'STEP 1: PRESS [1] ENGINE DRIVE & ORBIT BLACK HOLE (0/1 LAPS)';
                if (this.storyManager) this.storyManager.setMission3_5Objectives('power', 0);
                if (this.navSystem) this.navSystem.update(this.ship.getPosition());
                this.engine.input.setMode('flight');

                UI.notify('KHYRON ARMADA ENGAGED!', '30 Vanguard ships pin the Mothership! Slingshot around the Black Hole within 01:00!', 'danger', 6500);
                UI.setText('controls-hint', 'MISSION 3.5: PRESS [1] ENGINE DRIVE -> ORBIT BLACK HOLE ONCE -> [SHIFT] SLINGSHOT TO MX-0!');
            };

            if (Characters.chapter3 && this.dialogueSystem) {
                this.dialogueSystem.startConversation({
                    ...Characters.chapter3.getKhyronArmadaRescue(),
                    onEnd: enterMission35
                });
            } else {
                enterMission35();
            }
        };

        const onSkip = (e) => {
            if (e.code === 'KeyT' || e.code === 'Escape') finishSetup();
        };
        window.addEventListener('keydown', onSkip);

        const shipFwd = this.ship.getForward().clone();
        const shipRight = this.ship.getRight().clone();
        const animateRescue = (now) => {
            if (done) return;
            const dt = Math.min(0.05, (now - lastFrameTs) / 1000);
            lastFrameTs = now;
            const elapsed = now - startTs;
            const t = Math.min(1, elapsed / duration);

            // Stagger Milano visually for the first 3.6s from shockwave, then stabilize as armada ascends
            if (this.ship.shipModel) {
                const damp = Math.max(0, 1 - t * 1.8);
                this.ship.shipModel.rotation.z = Math.sin(elapsed * 0.011) * 0.42 * damp;
            }
            if (this.ch3Sector) this.ch3Sector.update(dt, false);

            // Heroic camera behind-and-below Milano showing the 30 Khyron Jedi Starfighters rising up from bottom!
            if (cam) {
                const cPos = blastPos.clone()
                    .addScaledVector(shipFwd, -46 + t * 14)
                    .addScaledVector(shipRight, 24 - t * 48)
                    .add(new THREE.Vector3(0, -10 + t * 28, 0));
                cam.position.copy(cPos);
                const focusPt = blastPos.clone().addScaledVector(shipFwd, 180).add(new THREE.Vector3(0, -40 + t * 65, 0));
                cam.lookAt(focusPt);
            }

            if (t >= 1) {
                finishSetup();
                return;
            }
            rafId = requestAnimationFrame(animateRescue);
        };
        rafId = requestAnimationFrame(animateRescue);
    }

    _completeChapter3Finale() {
        if (this.ch3State.finaleTriggered) return;
        this.ch3State.finaleTriggered = true;
        this.ch3State.gateCountdownActive = false;
        if (this.ch3Combat) this.ch3Combat.stopCombat();

        const hud = document.getElementById('ch3-slingshot-hud');
        if (hud) hud.style.display = 'none';

        if (this.ship) {
            this.ship._inputLocked = true;
            this.ship.velocity.set(0, 0, 0);
        }
        FridayVoice.stop();
        if (this.dialogueSystem && this.dialogueSystem.isActive()) this.dialogueSystem.endConversation();
        this.engine.input.exitPointerLock();
        this.engine.input.setMode('ui');

        const showVictory = () => {
            this.engine.state.chapter3Complete = true;
            if (this.engine) this.engine.renderSuspended = false;
            const vic = document.getElementById('ch3-victory-overlay');
            if (vic) {
                vic.style.display = 'flex';
                const btn = document.getElementById('ch3-replay-btn');
                if (btn) btn.onclick = () => location.reload();
            }
            UI.notify('MISSION ACCOMPLISHED!', 'Welcome home to Solara, Ranger Eliron!', 'discovery', 8000);
            this.engine.emit('chapter3-complete');
        };

        const overlay = document.getElementById('video-overlay');
        const video = document.getElementById('space-jump-video');
        const titleEl = document.getElementById('hyperdrive-title');
        const statusEl = document.getElementById('hyperdrive-status');
        const hudEl = document.getElementById('hyperdrive-hud');
        if (overlay && video) {
            let done = false;
            let tId = null;
            const fin = () => {
                if (done) return;
                done = true;
                if (tId) clearTimeout(tId);
                window.removeEventListener('keydown', onK);
                video.pause();
                video.onended = null;
                overlay.style.display = 'none';
                if (hudEl) hudEl.style.opacity = '0';
                showVictory();
            };
            const onK = (e) => { if (e.code === 'KeyT' || e.code === 'Escape') fin(); };
            window.addEventListener('keydown', onK);
            overlay.style.display = 'block';
            if (this.engine) this.engine.renderSuspended = true;
            if (titleEl) titleEl.textContent = 'SOLARA HOME GATE MX-0';
            if (statusEl) statusEl.textContent = 'JUMPCHAIN LOCKED // RETURNING TO SOLAR SYSTEM COMMAND';
            if (hudEl) hudEl.style.opacity = '1';
            video.currentTime = 0;
            video.onended = fin;
            video.onerror = fin;
            tId = setTimeout(fin, 5500);
            const pp = video.play();
            if (pp !== undefined) pp.catch(() => {});
        } else {
            showVictory();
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
