// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Chapter 0: The Wrong Jump
// Cinematic Prologue — Open Space, Jump Chain Transit
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { UI } from '../core/engine.js';
import { createDamagedSpaceScene, createDeepSpaceDome, createStarfield } from '../world/space.js?v=20261226-6';
import { JumpchainGate, JumpSequence, GateActivation } from '../gameplay/jumpchain.js?v=20261225-7';
import { ShipController } from '../gameplay/ship.js?v=20261225-1';
import { FridayVoice } from '../core/audio.js';

// ─────────────────────────────────────────────────────────────────────────────
// VOLUMETRIC 360° STARFIELD — warm white · pale azure · soft amber
// Distributed uniformly on a sphere (no floor clustering)
// ─────────────────────────────────────────────────────────────────────────────

function _makeStarSpriteTex() {
    const S = 64;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S/2, S/2, 0, S/2, S/2, S/2);
    g.addColorStop(0,   'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(220,230,255,0.7)');
    g.addColorStop(0.5, 'rgba(160,185,255,0.2)');
    g.addColorStop(1,   'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
}

function _makeDustTex(r, g, b) {
    const S = 128;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(S/2, S/2, 0, S/2, S/2, S/2);
    gr.addColorStop(0,    `rgba(${r},${g},${b},1.0)`);
    gr.addColorStop(0.35, `rgba(${r},${g},${b},0.55)`);
    gr.addColorStop(0.7,  `rgba(${r},${g},${b},0.12)`);
    gr.addColorStop(1,    `rgba(${r},${g},${b},0.0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
}

function createVolumetricStarfield(count = 5000) {
    // True spherical distribution — Fibonacci sphere for even coverage
    const positions = new Float32Array(count * 3);
    const colors    = new Float32Array(count * 3);
    const PALETTES  = [
        [1.00, 1.00, 1.00],   // warm white
        [0.53, 0.80, 1.00],   // pale azure
        [1.00, 0.87, 0.67]    // soft amber
    ];

    for (let i = 0; i < count; i++) {
        // Uniform sphere via spherical coords with random stratified sampling
        const theta = Math.random() * Math.PI * 2;
        const phi   = Math.acos(2 * Math.random() - 1);
        const r     = 12000 + Math.random() * 6000;   // 12k – 18k units

        positions[i*3]   = r * Math.sin(phi) * Math.cos(theta);
        positions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i*3+2] = r * Math.cos(phi);

        const p = PALETTES[Math.floor(Math.random() * PALETTES.length)];
        const v = 0.6 + Math.random() * 0.4;           // brightness variance
        colors[i*3]   = p[0] * v;
        colors[i*3+1] = p[1] * v;
        colors[i*3+2] = p[2] * v;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(colors,    3));

    const mat = new THREE.PointsMaterial({
        size:            1.8,
        map:             _makeStarSpriteTex(),
        vertexColors:    true,
        transparent:     true,
        opacity:         0.92,
        blending:        THREE.AdditiveBlending,
        depthWrite:      false,
        sizeAttenuation: false
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.name = 'ch0-stars';
    return pts;
}

// ─────────────────────────────────────────────────────────────────────────────
// COSMIC DUST — dispersed ribbons of cyan & violet tinting
// ─────────────────────────────────────────────────────────────────────────────

function createCosmicDust() {
    const group = new THREE.Group();
    group.name  = 'ch0-dust';

    const BANDS = [
        { r: 0,   g: 218, b: 255, hex: 0x00daff, count: 1800, baseR: 5500, ribbonW: 3200, ySpread: 3800, size: 110, opacity: 0.42 },
        { r: 145, g: 68,  b: 235, hex: 0x9144eb, count: 1400, baseR: 7500, ribbonW: 4200, ySpread: 5000, size: 135, opacity: 0.34 },
        { r: 255, g: 175, b: 75,  hex: 0xffaf4b, count: 900,  baseR: 9000, ribbonW: 3600, ySpread: 4200, size: 150, opacity: 0.28 }
    ];

    for (const b of BANDS) {
        const positions = new Float32Array(b.count * 3);
        for (let i = 0; i < b.count; i++) {
            // Full 360° sweep — loose ribbon with generous Y spread
            const theta = Math.random() * Math.PI * 2;
            const r     = b.baseR + (Math.random() - 0.5) * b.ribbonW;
            // Y distributed with Gaussian-ish taper — no floor bias
            const y     = (Math.random() - 0.5) * b.ySpread;
            positions[i*3]   = r * Math.cos(theta);
            positions[i*3+1] = y;
            positions[i*3+2] = r * Math.sin(theta);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color:           b.hex,
            size:            b.size,
            map:             _makeDustTex(b.r, b.g, b.b),
            transparent:     true,
            opacity:         b.opacity,
            blending:        THREE.AdditiveBlending,
            depthWrite:      false,
            sizeAttenuation: true
        });
        const pts = new THREE.Points(geo, mat);
        pts.frustumCulled = false;
        group.add(pts);
    }
    return group;
}

// ─────────────────────────────────────────────────────────────────────────────
// FLOATING SPACE DEBRIS FIELD (Solara Perimeter & Gate Corridor)
// ─────────────────────────────────────────────────────────────────────────────

function createChapter0DebrisField(count = 55) {
    const group = new THREE.Group();
    group.name = 'ch0-debris-field';

    const debrisMat = new THREE.MeshStandardMaterial({
        color: 0x556677,
        metalness: 0.85,
        roughness: 0.35
    });

    const goldMat = new THREE.MeshStandardMaterial({
        color: 0xcca044,
        metalness: 0.9,
        roughness: 0.25
    });

    const panelMat = new THREE.MeshStandardMaterial({
        color: 0x1a3355,
        metalness: 0.95,
        roughness: 0.15,
        emissive: 0x002244
    });

    for (let i = 0; i < count; i++) {
        const size = 0.5 + Math.random() * 2.8;
        const type = i % 4;
        let geo;
        let mat = debrisMat;
        if (type === 0) {
            geo = new THREE.BoxGeometry(size * 1.8, size * 0.3, size * 0.9);
            mat = (i % 3 === 0) ? panelMat : debrisMat;
        } else if (type === 1) {
            geo = new THREE.DodecahedronGeometry(size * 0.7, 0);
            mat = (i % 5 === 0) ? goldMat : debrisMat;
        } else if (type === 2) {
            geo = new THREE.CylinderGeometry(size * 0.15, size * 0.25, size * 2.4, 6);
            mat = debrisMat;
        } else {
            geo = new THREE.TetrahedronGeometry(size, 0);
            mat = (i % 4 === 0) ? goldMat : debrisMat;
        }

        const mesh = new THREE.Mesh(geo, mat);
        // Distribute in a perimeter around the ship and along the departure corridor toward Solara gate
        const radius = 18 + Math.random() * 160;
        const angle = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.5) * 55;
        const z = -10 - Math.random() * 320;

        mesh.position.set(Math.cos(angle) * radius, y, z);
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        mesh.userData = {
            rotSpeedX: (Math.random() - 0.5) * 0.3,
            rotSpeedY: (Math.random() - 0.5) * 0.4,
            rotSpeedZ: (Math.random() - 0.5) * 0.25
        };
        group.add(mesh);
    }
    return group;
}

// ─────────────────────────────────────────────────────────────────────────────
// CHAPTER 0 SCENE
// ─────────────────────────────────────────────────────────────────────────────

export class Chapter0Scene {

    constructor() {
        this.scene  = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 100000);

        this.cameraRig = new THREE.Group();
        this.cameraRig.add(this.camera);
        this.scene.add(this.cameraRig);

        this.phase            = 'init';
        this.elapsed          = 0;
        this.cameraOrbitAngle = 0;
        this.engine           = null;

        this.starfield        = null;
        this.cosmicDust       = null;
        this.debrisField      = null;
        this.gate             = null;
        this.jumpSequence     = null;
        this.gateActivation   = null;
        this.ship             = null;
        this.spaceScene       = null;
        this.dashLight        = null;
        this.shipAnchorLight  = null;

        // Cinematic Cutscene State
        this.cutsceneActive      = false;
        this.currentShot         = 1;
        this.shotTime            = 0;
        this.cameraLookTarget    = new THREE.Vector3(0, 0.45, 0.2);
        this.handoffActive       = false;
        this.handoffProgress     = 0;
        this.handoffStartPos     = new THREE.Vector3();
        this.handoffStartLook    = new THREE.Vector3();

        this.relayDialogueStarted    = false;
        this.interiorDialogueStarted = false;
        this.shipIgnited             = false;
        this.shipArmed               = false;
        this.viewState               = 'ship';
        this.rPressed                = false;
        this._onContextMenu          = null;
        this._escListener            = null;
        this._skipBtnListener        = null;
        this._screenClickListener    = null;
        this._finishJumpVideo        = null;
    }

    async onEnter(engine) {
        this.engine = engine;

        this.phase            = 'cinematic_intro';
        this.elapsed          = 0;
        this.cameraOrbitAngle = 0;
        this.viewState        = 'ship';
        this.shipIgnited      = false;
        this.shipArmed        = false;
        this.rPressed         = false;
        this.cutsceneActive   = true;
        this.currentShot      = 1;
        this.shotTime         = 0;
        this.handoffActive    = false;
        this.handoffProgress  = 0;
        this.relayDialogueStarted    = false;
        this.interiorDialogueStarted = false;

        this._onContextMenu = (e) => {
            if (['init','cinematic_intro','assignment','interior_intro','wait_depart'].includes(this.phase)) {
                e.preventDefault();
            }
        };
        window.addEventListener('contextmenu', this._onContextMenu);

        // ══════════════════════════════════════════════════════
        // OUTER SPACE SKY DOME & CRISP STARFIELD (MATCHING CH.3 VOID, NO GALAXY GLB)
        // ══════════════════════════════════════════════════════
        this.scene.background = new THREE.Color(0x02040a);
        this.scene.fog = null;

        this.outerSpaceDome = createDeepSpaceDome(58000);
        this.scene.add(this.outerSpaceDome);

        // ── VOLUMETRIC 360° STARFIELD ──────────────────────────
        this.starfield = createStarfield(3200);
        this.scene.add(this.starfield);

        // ── RICH COLORFUL COSMIC NEBULA CLOUDS (cyan + violet + warm amber) ──
        this.cosmicDust = createCosmicDust();
        this.scene.add(this.cosmicDust);

        // Uncluttered prologue space (flat floating debris triangles removed cleanly)
        this.debrisField = null;

        // ══════════════════════════════════════════════════════
        // THREE-POINT STUDIO / CINEMATIC LIGHTING RIG
        // ══════════════════════════════════════════════════════

        // 1. Pleasant hemisphere & ambient fill — soft colorful blue/gold space bounce
        const hemiLight = new THREE.HemisphereLight(0x4a78c4, 0x2a1d44, 1.8);
        this.scene.add(hemiLight);
        const ambientLight = new THREE.AmbientLight(0x3a5480, 3.0);
        this.scene.add(ambientLight);

        // 2. Key Sun — high-left specular highlight across Milano metallic surfaces
        const keyLight = new THREE.DirectionalLight(0xffffff, 4.2);
        keyLight.position.set(180, 220, 120);
        this.scene.add(keyLight);

        // 3. Cyan Rim / Back Light — electric edge glow outlining the silhouette
        const rimLight = new THREE.DirectionalLight(0x00d4ff, 3.5);
        rimLight.position.set(-140, -40, -180);
        this.scene.add(rimLight);

        // 4. Dedicated Ship Anchor Light — local PointLight parked above Milano
        this.shipAnchorLight = new THREE.PointLight(0xddeeff, 1.8, 40);
        this.shipAnchorLight.position.set(0, 4, 0);
        this.scene.add(this.shipAnchorLight);

        // 5. Jump Gate Glow — amber beacon illuminating ring pylons
        const gateBeacon = new THREE.PointLight(0xffcc00, 2.5, 500);
        gateBeacon.position.set(0, 0, -350);
        this.scene.add(gateBeacon);

        // ── JUMP CHAIN GATE ────────────────────────────────────
        this.gate = new JumpchainGate(this.scene, new THREE.Vector3(0, 0, -350), {
            name: 'Solara Route Gate', radius: 80, state: 'dormant'
        });
        this.jumpSequence   = new JumpSequence();
        this.gateActivation = new GateActivation(this.gate);

        // ── MILANO SHIP ────────────────────────────────────────
        this.ship = new ShipController(this.scene, engine.state, engine);
        this.ship.engine = engine;
        this.ship.position.set(0, 0, 0);
        if (this.ship.mesh) this.ship.mesh.scale.setScalar(1.0);
        if (this.ship.systems) {
            const eng = this.ship.systems.getModule('engines');
            if (eng) eng.online = false;
        }
        this.dashLight = this.ship.dashLight || null;

        // ══════════════════════════════════════════════════════
        // SHOT 1 SETUP — LOW-ANGLE COCKPIT PAN
        // ══════════════════════════════════════════════════════
        this.cameraRig.position.set(0, 0, 0);
        this.cameraRig.rotation.set(0, 0, 0);
        this.camera.position.set(3.8, -0.4, 2.8);
        this.cameraLookTarget.set(0, 0.45, 0.2);
        this.camera.userData.cinematic = true;
        this.camera.lookAt(this.cameraLookTarget);

        engine.setScene(this.scene, this.camera);
        if (engine.setBloom) engine.setBloom(0.9, 0.45, 0.50);

        UI.hide('hud');
        UI.hide('controls-hint');

        if (engine.audioManager) {
            engine.audioManager.init();
            engine.audioManager.resume();
        }

        // ══════════════════════════════════════════════════════
        // CINEMATIC LETTERBOXING & SKIP BUTTON
        // ══════════════════════════════════════════════════════
        const bars = document.getElementById('cinematic-bars');
        const barTop = document.getElementById('cinema-bar-top');
        const barBottom = document.getElementById('cinema-bar-bottom');
        const skipBtn = document.getElementById('skip-intro-btn');
        if (bars) bars.style.display = 'block';
        if (barTop) barTop.style.height = '64px';
        if (barBottom) barBottom.style.height = '64px';
        if (skipBtn) skipBtn.style.display = 'block';

        // Skip intro listeners ([ESC] key and Skip button)
        this._escListener = (e) => {
            if (this.cutsceneActive && (e.code === 'Escape' || e.key === 'Escape')) {
                e.preventDefault();
                e.stopPropagation();
                this.skipIntro();
            }
        };
        window.addEventListener('keydown', this._escListener, true);

        this._skipBtnListener = (e) => {
            e.stopPropagation();
            this.skipIntro();
        };
        if (skipBtn) skipBtn.addEventListener('click', this._skipBtnListener);

        // Click anywhere to advance cutscene dialogue line
        this._screenClickListener = (e) => {
            if (this.cutsceneActive && this.engine && this.engine.dialogueSystem && this.engine.dialogueSystem.isActive()) {
                if (e.target.closest('#skip-intro-btn') || e.target.closest('.dialogue-choice')) return;
                this.engine.dialogueSystem.skipLine();
            }
        };
        window.addEventListener('click', this._screenClickListener);

        await this._sleep(700);
        this._startCinematicDialogue();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CINEMATIC CUTSCENE: MULTI-ANGLE CAMERA SWITCHER
    // ─────────────────────────────────────────────────────────────────────────

    _switchShot(shotNumber) {
        this.currentShot = shotNumber;
        this.shotTime = 0;

        if (shotNumber === 1) {
            // Shot 1: Low-Angle Cockpit Pan
            this.camera.position.set(3.8, -0.4, 2.8);
            this.cameraLookTarget.set(0, 0.45, 0.2);
        } else if (shotNumber === 2) {
            // Shot 2: Wide Orbital Flyby
            this.camera.position.set(-13.8, 3.2, 7.5);
            this.cameraLookTarget.set(0, 0.2, 0.0);
        } else if (shotNumber === 3) {
            // Shot 3: Rear Stern View of the Milano & Jump Gate
            this.camera.position.set(0.0, 0.75, 8.8);
            this.cameraLookTarget.set(0, 0.05, 5.0);
        }
        this.camera.lookAt(this.cameraLookTarget);
    }

    _startCinematicDialogue() {
        const conversation = {
            speaker: 'COMMANDER VANCE',
            portrait: '🎖️',
            nodes: [
                {
                    speaker: 'COMMANDER VANCE',
                    portrait: '🎖️',
                    text: "Congratulations on making it into the Space Rangers, Eliron. You earned your wings, so give this expedition everything you've got."
                },
                {
                    speaker: 'COMMANDER VANCE',
                    portrait: '🎖️',
                    text: "Since you're still a rookie, your first assignment is to open the Jump Chain and head to the Solar System for mandatory pre-training before you become a full Ranger."
                },
                {
                    speaker: 'ELIRON',
                    portrait: '👨‍🚀',
                    text: "Thank you, Commander! I won't let you down. My ship is finishing its final checks and my coordinates are locked onto the Solar System gate."
                },
                {
                    speaker: 'COMMANDER VANCE',
                    portrait: '🎖️',
                    text: "Good. Board your Vanguard interceptor, ignite the drive, and jump through the Solara gate. Safe skies out there."
                },
                {
                    speaker: 'ELIRON',
                    portrait: '👨‍🚀',
                    text: "Copy that, Commander! Boarding the Milano and starting pre-flight checks now."
                }
            ],
            onNodeChange: (index, node) => {
                if (index === 0) {
                    this._switchShot(1);
                } else if (index === 1 || index === 2) {
                    if (this.currentShot !== 2) this._switchShot(2);
                } else if (index === 3 || index === 4) {
                    if (this.currentShot !== 3) this._switchShot(3);
                }
            },
            onEnd: () => {
                this._startShot4Handoff(false);
            }
        };

        if (this.engine && this.engine.dialogueSystem) {
            this.engine.dialogueSystem.startConversation(conversation);
        } else {
            this._startShot4Handoff(false);
        }
    }

    skipIntro() {
        if (!this.cutsceneActive) return;
        FridayVoice.stop();
        if (this.engine && this.engine.dialogueSystem && this.engine.dialogueSystem.isActive()) {
            this.engine.dialogueSystem.endConversation();
        }
        this._startShot4Handoff(true);
    }

    _startShot4Handoff(immediate = false) {
        this.cutsceneActive = false;
        this.handoffActive = true;
        this.camera.userData.cinematic = false;
        this.handoffProgress = immediate ? 0.85 : 0.0;
        this.handoffStartPos.copy(this.camera.position);
        this.handoffStartLook.copy(this.cameraLookTarget);

        // Smoothly retract letterbox bars
        const barTop = document.getElementById('cinema-bar-top');
        const barBottom = document.getElementById('cinema-bar-bottom');
        const skipBtn = document.getElementById('skip-intro-btn');
        const bars = document.getElementById('cinematic-bars');

        if (barTop) barTop.style.height = '0px';
        if (barBottom) barBottom.style.height = '0px';
        if (skipBtn) skipBtn.style.display = 'none';

        setTimeout(() => {
            if (bars && !this.cutsceneActive) bars.style.display = 'none';
        }, 850);

        // Transition to wait_depart — player boards cockpit to complete pre-flight check
        this.phase = 'wait_depart';
        UI.show('hud');
        if (this.engine && this.engine.input) {
            this.engine.input.setMode('flight');
        }

        UI.notify('MISSION', 'CHAPTER 0 — DEPARTURE', 'info', 4000);
        UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Pre-flight check: Board the Milano', 'Cockpit Dashboard', null);
        UI.setText('controls-hint', '[ R ] ENTER COCKPIT');
        const hint = document.getElementById('controls-hint');
        if (hint) hint.classList.add('neon-hud-text');
        UI.show('controls-hint');
    }

    _startInteriorDialogue() {
        this.phase = 'wait_depart';
        this._updateDashboardUI();

        const conversation = {
            speaker: 'MILANO COMPUTER', portrait: '💻',
            nodes: [
                { speaker: 'MILANO COMPUTER', portrait: '💻', text: "Welcome aboard, Eliron. Milano command interface is now active." },
                { speaker: 'MILANO COMPUTER', portrait: '💻', text: "Running pre-flight diagnostics for Jump Chain transit to the Solar System pre-training sector." },
                { speaker: 'ELIRON', portrait: '👨‍🚀', text: "Computer, give me a status check on the engines, shields, and jump drive." },
                { speaker: 'MILANO COMPUTER', portrait: '💻', text: "Engines are offline, and your shields and weapon arrays need manual arming." },
                { speaker: 'ELIRON', portrait: '👨‍🚀', text: "Alright, starting ignition and arming systems now." },
                { speaker: 'MILANO COMPUTER', portrait: '💻', text: "Press E to ignite main engines and Space to arm weapons and shields." }
            ],
            onEnd: () => { this._onInteriorDialogueEnd(); }
        };

        if (this.engine && this.engine.dialogueSystem) {
            this.engine.dialogueSystem.startConversation(conversation);
        } else {
            this._onInteriorDialogueEnd();
        }
    }

    _onInteriorDialogueEnd() {
        this.phase = 'wait_depart';
        if (this.engine && this.engine.input) this.engine.input.setMode('flight');
        UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Complete pre-flight check', 'Control Dashboard', null);
        this._updateDashboardUI();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SHIP SYSTEMS — IGNITE / ARM / DEPART
    // ─────────────────────────────────────────────────────────────────────────

    _ignite() {
        this.shipIgnited = true;
        // Ramp up cockpit interior light and ship thrusters
        const dl = this.dashLight || (this.ship && this.ship.dashLight);
        if (dl) dl.intensity = 1.8;
        if (this.ship && this.ship.systems) {
            const eng = this.ship.systems.getModule('engines');
            if (eng) eng.online = true;
        }
        if (this.ship && this.ship.thrusterLight) {
            this.ship.thrusterLight.intensity = 2.4;
            this.ship.thrusterLight.color.setHex(0x00e5ff);
        }
        if (this.engine.audioManager) {
            this.engine.audioManager.startEngineHum();
            this.engine.audioManager.setEngineThrust(0.24);
            this.engine.audioManager.playDiscoveryChime();
        }
        UI.notify('IGNITION COMPLETE', 'ENGINES ONLINE', 'info', 2000);
        UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Arm weapons and shields', 'System Controls', null);
        UI.setText('controls-hint', '[ SPACE ] ARM SYSTEMS  |  [ R ] RETURN TO SHIP');
        const hint = document.getElementById('controls-hint');
        if (hint) hint.classList.add('neon-hud-text');
        UI.show('controls-hint');
    }

    _arm() {
        this.shipArmed = true;
        if (this.engine.audioManager) this.engine.audioManager.playUIClick();
        UI.notify('WEAPONS & SHIELDS', 'ARMED', 'success', 2000);
        UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Engage Jump Chain transit', 'Jump Chain Gate', 0.35);
        UI.setText('controls-hint', 'SYSTEMS ARMED  |  [ R ] RETURN TO SHIP');
        const hint = document.getElementById('controls-hint');
        if (hint) hint.classList.add('neon-hud-text');
        UI.show('controls-hint');
    }

    _updateDashboardUI() {
        if (!this.shipIgnited) {
            UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Initialize ship systems', 'Engine Controls', null);
            UI.setText('controls-hint', '[ E ] IGNITE ENGINES  |  [ R ] RETURN TO SHIP');
        } else if (!this.shipArmed) {
            UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Arm weapons and shields', 'System Controls', null);
            UI.setText('controls-hint', '[ SPACE ] ARM SYSTEMS  |  [ R ] RETURN TO SHIP');
        } else {
            UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Engage Jump Chain transit', 'Jump Chain Gate', 0.35);
            UI.setText('controls-hint', 'SYSTEMS ARMED  |  [ R ] RETURN TO SHIP');
        }
        const hint = document.getElementById('controls-hint');
        if (hint) hint.classList.add('neon-hud-text');
        UI.show('controls-hint');
    }

    _depart() {
        this.phase = 'departure';
        UI.hide('controls-hint');
        const hint = document.getElementById('controls-hint');
        if (hint) hint.classList.remove('neon-hud-text');
        UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Enter the Jump Chain', 'Jump Chain Gate', 0.0);
        if (this.ship && this.ship.mesh) this.ship.mesh.scale.setScalar(1.0);
        if (this.ship) {
            this.ship.viewState = 'ship';
            if (this.ship.mesh)      this.ship.mesh.visible      = true;
            if (this.ship.dashboard) {
                this.ship.dashboard.visible = false;
                this.scene.remove(this.ship.dashboard);
            }
            this.ship.velocity.set(0, 0, -65);
        }
        if (this.gateActivation) {
            this.gateActivation.start(() => { this._enterJumpChain(); });
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // JUMP SEQUENCE & 3D HYPERDRIVE SHIP
    // ─────────────────────────────────────────────────────────────────────────

    _startHyperdriveShip() {
        const canvas = document.getElementById('jump-ship-canvas');
        if (!canvas) return;

        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;

        const hud = document.getElementById('hyperdrive-hud');
        if (hud) {
            hud.style.opacity = '1';
            const statusEl = document.getElementById('hyperdrive-status');
            if (statusEl) {
                statusEl.textContent = 'SOLARA ROUTE SLIPSTREAM // WARP VELOCITY 14.8 LY/S';
                statusEl.style.color = '#00ffcc';
                statusEl.style.textShadow = '0 0 12px #00ffcc';
            }
            const titleEl = document.getElementById('hyperdrive-title');
            if (titleEl) {
                titleEl.textContent = 'HYPERDRIVE ENGAGED';
                titleEl.style.color = '#ffffff';
                titleEl.style.textShadow = '0 0 25px #00d4ff, 0 0 50px #0088ff';
            }
        }

        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance'
        });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.35;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 2000);
        camera.position.set(0, 2.2, 9.8);
        camera.lookAt(0, 0.15, -12);

        // Hyperspace Lighting
        const ambient = new THREE.AmbientLight(0x103058, 2.8);
        scene.add(ambient);

        const frontKey = new THREE.DirectionalLight(0x00f0ff, 4.2);
        frontKey.position.set(0, 14, -28);
        scene.add(frontKey);

        const rimLight = new THREE.DirectionalLight(0xffb000, 2.4);
        rimLight.position.set(12, -4, -10);
        scene.add(rimLight);

        const warpPulseLight = new THREE.PointLight(0x60dfff, 3.5, 45);
        warpPulseLight.position.set(0, 0, -18);
        scene.add(warpPulseLight);

        const engineLight = new THREE.PointLight(0x00e5ff, 4.0, 20);
        engineLight.position.set(0, 0.2, 4.5);
        scene.add(engineLight);

        // Ship Root Container
        const shipRoot = new THREE.Group();
        shipRoot.position.set(0, -0.2, 0);
        scene.add(shipRoot);

        // Add Ship Model Clone
        let shipVisual = null;
        if (this.ship && this.ship.shipModel) {
            shipVisual = this.ship.shipModel.clone(true);
        } else if (this.ship && this.ship.mesh) {
            shipVisual = this.ship.mesh.clone(true);
        }
        if (shipVisual) {
            shipVisual.position.set(0, 0, 0);
            shipVisual.visible = true;
            shipRoot.add(shipVisual);
        }

        // Hyperdrive Thruster Flames & Shock Diamonds
        const thrusterGroup = new THREE.Group();
        thrusterGroup.name = 'hyperdrive-thrusters';

        const rearZ = 4.2;
        const nozzles = [
            new THREE.Vector3(-0.72, 0.05, rearZ),
            new THREE.Vector3(0.72, 0.05, rearZ),
            new THREE.Vector3(-0.30, -0.18, rearZ),
            new THREE.Vector3(0.30, -0.18, rearZ),
            new THREE.Vector3(0.0, 0.15, rearZ)
        ];

        const outerMat = new THREE.MeshBasicMaterial({
            color: 0xff5500,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const innerMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const diamondMat = new THREE.MeshBasicMaterial({
            color: 0x88ffff,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const outerGeo = new THREE.ConeGeometry(0.32, 2.6, 16);
        outerGeo.rotateX(Math.PI / 2);
        outerGeo.translate(0, 0, 1.3);

        const innerGeo = new THREE.ConeGeometry(0.16, 1.9, 14);
        innerGeo.rotateX(Math.PI / 2);
        innerGeo.translate(0, 0, 0.95);

        const ringGeo = new THREE.TorusGeometry(0.30, 0.04, 8, 16);

        const flameMeshes = [];
        const shockDiamonds = [];

        nozzles.forEach((pos, idx) => {
            const node = new THREE.Group();
            node.position.copy(pos);

            const oMesh = new THREE.Mesh(outerGeo, outerMat.clone());
            const iMesh = new THREE.Mesh(innerGeo, innerMat.clone());
            node.add(oMesh);
            node.add(iMesh);
            flameMeshes.push({ outer: oMesh, inner: iMesh, baseScale: idx <= 1 ? 1.3 : 0.85 });

            if (idx <= 1) {
                for (let d = 1; d <= 4; d++) {
                    const ring = new THREE.Mesh(ringGeo, diamondMat.clone());
                    ring.position.z = d * 0.55;
                    ring.scale.setScalar(1.0 - d * 0.12);
                    node.add(ring);
                    shockDiamonds.push(ring);
                }
            }
            thrusterGroup.add(node);
        });
        shipRoot.add(thrusterGroup);

        // 3D Hyperspace Slipstream Streaks (flying past the ship)
        const streakCount = 90;
        const streakGeo = new THREE.BufferGeometry();
        const streakPositions = new Float32Array(streakCount * 6);
        const streakColors = new Float32Array(streakCount * 6);
        const streakSpeeds = [];

        for (let i = 0; i < streakCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 1.2 + Math.random() * 8.0;
            const x = Math.cos(angle) * dist;
            const y = Math.sin(angle) * dist * 0.7;
            const z = -40 - Math.random() * 80;
            const len = 4.0 + Math.random() * 12.0;

            streakPositions[i * 6] = x;
            streakPositions[i * 6 + 1] = y;
            streakPositions[i * 6 + 2] = z;
            streakPositions[i * 6 + 3] = x;
            streakPositions[i * 6 + 4] = y;
            streakPositions[i * 6 + 5] = z + len;

            const isWhite = Math.random() > 0.4;
            const r = isWhite ? 0.9 : 0.0;
            const g = isWhite ? 0.95 : 0.85;
            const b = 1.0;
            streakColors[i * 6] = r;
            streakColors[i * 6 + 1] = g;
            streakColors[i * 6 + 2] = b;
            streakColors[i * 6 + 3] = r * 0.3;
            streakColors[i * 6 + 4] = g * 0.3;
            streakColors[i * 6 + 5] = b * 0.3;

            streakSpeeds.push(160 + Math.random() * 140);
        }

        streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
        streakGeo.setAttribute('color', new THREE.BufferAttribute(streakColors, 3));
        const streakMat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const streakMesh = new THREE.LineSegments(streakGeo, streakMat);
        scene.add(streakMesh);

        // Trailing plasma sparks from thrusters
        const sparkCount = 100;
        const sparkGeo = new THREE.BufferGeometry();
        const sparkPositions = new Float32Array(sparkCount * 3);
        const sparks = [];
        for (let i = 0; i < sparkCount; i++) {
            sparkPositions[i * 3] = 0;
            sparkPositions[i * 3 + 1] = 0;
            sparkPositions[i * 3 + 2] = 100;
            sparks.push({
                x: 0, y: 0, z: 0,
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                vz: 25 + Math.random() * 45,
                life: Math.random(),
                maxLife: 0.3 + Math.random() * 0.4
            });
        }
        sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
        const sparkMat = new THREE.PointsMaterial({
            color: 0x00f0ff,
            size: 0.35,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
        scene.add(sparkPoints);

        // Interactive mouse & keyboard banking
        let targetBankX = 0;
        let targetBankY = 0;
        let currentBankX = 0;
        let currentBankY = 0;

        const onMouseMove = (e) => {
            const nx = (e.clientX / window.innerWidth) * 2 - 1;
            const ny = (e.clientY / window.innerHeight) * 2 - 1;
            targetBankX = THREE.MathUtils.clamp(nx * 1.2, -1.2, 1.2);
            targetBankY = THREE.MathUtils.clamp(-ny * 0.8, -0.8, 0.8);
        };
        window.addEventListener('mousemove', onMouseMove);

        const onResize = () => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        let animFrameId = null;
        const clock = new THREE.Clock();
        clock.start();
        let malfunctionTriggered = false;

        const animate = () => {
            animFrameId = requestAnimationFrame(animate);
            const dt = Math.min(clock.getDelta(), 0.05);
            const elapsed = clock.getElapsedTime();

            currentBankX += (targetBankX - currentBankX) * dt * 3.5;
            currentBankY += (targetBankY - currentBankY) * dt * 3.5;

            const isMalfunctioning = elapsed > 5.2;
            if (isMalfunctioning && !malfunctionTriggered) {
                malfunctionTriggered = true;
                const statusEl = document.getElementById('hyperdrive-status');
                if (statusEl) {
                    statusEl.textContent = 'CRITICAL ERROR: SLIPSTREAM DESTABILIZED // CORRIDOR SHEAR';
                    statusEl.style.color = '#ff3344';
                    statusEl.style.textShadow = '0 0 15px #ff3344';
                }
                const titleEl = document.getElementById('hyperdrive-title');
                if (titleEl) {
                    titleEl.textContent = 'CONDUIT COLLAPSE';
                    titleEl.style.color = '#ff4444';
                    titleEl.style.textShadow = '0 0 30px #ff0000, 0 0 60px #ff3344';
                }
                if (this.engine && this.engine.audioManager) {
                    this.engine.audioManager.playAlarm(2);
                }
            }

            const jitterScale = isMalfunctioning ? 0.12 : 0.015;
            const jitterX = (Math.sin(elapsed * 45) + Math.cos(elapsed * 67)) * jitterScale;
            const jitterY = (Math.cos(elapsed * 38) + Math.sin(elapsed * 59)) * jitterScale;

            const driftX = Math.sin(elapsed * 1.8) * 0.25;
            const driftY = Math.cos(elapsed * 2.3) * 0.12;

            shipRoot.position.x = currentBankX * 1.4 + driftX + jitterX;
            shipRoot.position.y = currentBankY * 0.9 + driftY + jitterY - 0.2;

            const malfunctionRoll = isMalfunctioning ? Math.sin(elapsed * 6) * 0.35 : 0;
            const malfunctionPitch = isMalfunctioning ? Math.cos(elapsed * 5) * 0.2 : 0;

            shipRoot.rotation.z = -currentBankX * 0.35 - (driftX * 0.15) + malfunctionRoll;
            shipRoot.rotation.x = -currentBankY * 0.2 + (Math.sin(elapsed * 2.8) * 0.03) + malfunctionPitch;
            shipRoot.rotation.y = currentBankX * 0.12;

            camera.position.x = shipRoot.position.x * 0.3 + (Math.random() - 0.5) * (isMalfunctioning ? 0.08 : 0.01);
            camera.position.y = 2.2 + shipRoot.position.y * 0.25 + (Math.random() - 0.5) * (isMalfunctioning ? 0.08 : 0.01);
            camera.lookAt(shipRoot.position.x * 0.5, shipRoot.position.y * 0.5 + 0.2, -12);

            warpPulseLight.intensity = 3.5 + Math.sin(elapsed * 12) * 1.2;
            const thrusterFlicker = isMalfunctioning ? (Math.random() > 0.3 ? 1.0 : 0.2) : (0.9 + Math.sin(elapsed * 25) * 0.1);
            engineLight.intensity = 4.0 * thrusterFlicker;

            flameMeshes.forEach(f => {
                const s = f.baseScale * thrusterFlicker * (1.0 + Math.sin(elapsed * 30) * 0.08);
                f.outer.scale.set(s, s, s * (1.1 + Math.sin(elapsed * 40) * 0.15));
                f.inner.scale.set(s, s, s * (1.15 + Math.cos(elapsed * 45) * 0.12));
            });

            shockDiamonds.forEach((ring, idx) => {
                ring.rotation.z += dt * 8;
                ring.material.opacity = (0.6 + Math.sin(elapsed * 20 + idx) * 0.3) * thrusterFlicker;
            });

            const pos = streakPositions;
            for (let i = 0; i < streakCount; i++) {
                const spd = streakSpeeds[i];
                pos[i * 6 + 2] += spd * dt;
                pos[i * 6 + 5] += spd * dt;
                if (pos[i * 6 + 2] > 20) {
                    const len = pos[i * 6 + 5] - pos[i * 6 + 2];
                    pos[i * 6 + 2] = -100 - Math.random() * 40;
                    pos[i * 6 + 5] = pos[i * 6 + 2] + len;
                }
            }
            streakGeo.attributes.position.needsUpdate = true;

            const sparkP = sparkPositions;
            for (let i = 0; i < sparkCount; i++) {
                const s = sparks[i];
                s.life += dt;
                if (s.life > s.maxLife) {
                    s.life = 0;
                    const nozzle = nozzles[Math.floor(Math.random() * 2)];
                    s.x = shipRoot.position.x + nozzle.x + (Math.random() - 0.5) * 0.2;
                    s.y = shipRoot.position.y + nozzle.y + (Math.random() - 0.5) * 0.2;
                    s.z = nozzle.z;
                } else {
                    s.x += s.vx * dt;
                    s.y += s.vy * dt;
                    s.z += s.vz * dt;
                }
                sparkP[i * 3] = s.x;
                sparkP[i * 3 + 1] = s.y;
                sparkP[i * 3 + 2] = s.z;
            }
            sparkGeo.attributes.position.needsUpdate = true;

            renderer.render(scene, camera);
        };

        animate();

        this._hyperdriveShipTeardown = () => {
            if (animFrameId) cancelAnimationFrame(animFrameId);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('resize', onResize);
            if (hud) hud.style.opacity = '0';
            scene.traverse(obj => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                    else obj.material.dispose();
                }
            });
            renderer.dispose();
            const ctx = canvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        };
    }

    _stopHyperdriveShip() {
        if (this._hyperdriveShipTeardown) {
            this._hyperdriveShipTeardown();
            this._hyperdriveShipTeardown = null;
        }
    }

    _enterJumpChain() {
        this.phase = 'jump_chain';
        UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Jump Chain active', 'Solara Route Gate', 0.0);
        if (this.engine.audioManager) this.engine.audioManager.startJumpAudio();

        const overlay = document.getElementById('video-overlay');
        const video   = document.getElementById('space-jump-video');
        let videoFinished = false;
        const finishVideo = () => {
            if (videoFinished) return;
            videoFinished = true;
            this._stopHyperdriveShip();
            if (video) { video.pause(); video.onended = null; video.onerror = null; }
            if (overlay) overlay.style.display = 'none';
            this._triggerArrivalTransition();
        };
        this._finishJumpVideo = finishVideo;

        if (overlay && video) {
            overlay.style.display = 'block';
            this._startHyperdriveShip();
            video.currentTime = 0;
            video.onended = finishVideo;
            video.onerror = (err) => { console.warn('space_jump.mp4 error:', err); finishVideo(); };
            setTimeout(() => { if (!videoFinished) finishVideo(); }, 10000);
            const pp = video.play();
            if (pp !== undefined) pp.catch(() => finishVideo());
        } else {
            setTimeout(() => this._triggerArrivalTransition(), 3500);
        }
    }

    _triggerArrivalTransition() {
        this.phase = 'arrival';
        UI.updateMissionTracker('CHAPTER 0 — MALFUNCTION', 'Rerouting Jump Destination...', 'Unknown Sector', null);
        this.engine.setDamageEffect(0.6);
        
        const flash = document.createElement('div');
        flash.id = 'chapter0-flash';
        flash.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#fff;z-index:9999;opacity:0;pointer-events:none;transition:opacity 0.5s ease-in;';
        document.body.appendChild(flash);
        setTimeout(() => { flash.style.opacity = '1'; }, 50);

        setTimeout(() => {
            if (this.engine.audioManager) this.engine.audioManager.stopJumpAudio();
            if (this.engine.audioManager) this.engine.audioManager.playAlarm(3);

            if (this.gate && this.gate.group) this.scene.remove(this.gate.group);
            if (this.cosmicDust)  { this.scene.remove(this.cosmicDust);  this.cosmicDust  = null; }
            if (this.debrisField) { this.scene.remove(this.debrisField); this.debrisField = null; }
            if (this.starfield)   { this.scene.remove(this.starfield);   this.starfield   = null; }
            if (this.outerSpaceDome) { this.scene.remove(this.outerSpaceDome); this.outerSpaceDome = null; }
            if (this.ship && this.ship.dashboard) this.scene.remove(this.ship.dashboard);
            if (this.jumpSequence) this.jumpSequence.active = false;

            this.spaceScene = createDamagedSpaceScene(this.scene);
            this.engine.setDamageEffect(0.3);

            if (this.ship && this.ship.mesh) {
                this.ship.position.set(0, 0, 0);
                this.ship.mesh.scale.setScalar(1.0);
                this.ship.mesh.position.set(0, 0, 0);
                this.ship.velocity.set(0, 0, -35);
                this.scene.add(this.ship.mesh);
            }
            this.cameraRig.position.copy(this.ship.position);
            if (this.engine && this.engine.state && this.engine.state.ship) {
                this.engine.state.ship.hull = 32;
                this.engine.state.ship.fuel = 22;
                this.engine.state.ship.heat = 58;
            }

            flash.style.transition = 'opacity 1.5s ease-out';
            flash.style.opacity    = '0';
            setTimeout(() => flash.remove(), 1500);

            // Delayed UI progression
            setTimeout(() => {
                UI.notify('NAVIGATION ERROR', 'COURSE TRAJECTORY DESTABILIZED', 'danger', 3500);
            }, 500);
            
            setTimeout(() => {
                UI.notify('NEW SYSTEM DETECTED', 'AURELIA SYSTEM — DRIFTING', 'discovery', 4000);
            }, 2000);

            setTimeout(() => {
                if (!this.relayDialogueStarted) {
                    this.relayDialogueStarted = true;
                    this._unauthorizedDialogue();
                }
            }, 4000);

        }, 620);
    }

    _unauthorizedDialogue() {
        this.phase = 'unauthorized';

        const conversation = {
            speaker: 'ELIRON', portrait: '👨‍🚀',
            nodes: [
                { speaker: 'ELIRON', portrait: '👨‍🚀', text: "Whoa, where am I? This isn't the Solar System at all, and all my long-range comms are dead." },
                {
                    speaker: 'ELIRON', portrait: '👨‍🚀',
                    text: "Sending out an emergency distress signal now. Hello, is anyone out there? Any Space Ranger station, please copy, my ship is badly damaged!",
                    onShow: (eng) => {
                        if (eng && eng.audioManager && eng.audioManager.initialized) {
                            eng.audioManager.playTransmissionStatic(1.8);
                        }
                    }
                },
                {
                    speaker: 'FRIDAY [AURELIA SKYPORT AI]', portrait: '💠',
                    text: "Distress signal picked up. Hold on, you are not supposed to be out here. You just dropped out of a broken Jump Chain into the Aurelia System."
                },
                { speaker: 'ELIRON', portrait: '👨‍🚀', text: "Thank goodness someone answered! Who is this? Can you send a rescue team?" },
                { speaker: 'FRIDAY [AURELIA SKYPORT AI]', portrait: '💠', text: "I am sorry, there are no people here. Aurelia was evacuated and abandoned thirty years ago after heavy rogue attacks." },
                { speaker: 'FRIDAY [AURELIA SKYPORT AI]', portrait: '💠', text: "Every station out here is decades old, your hull is cracked, and your fuel tank is nearly empty." },
                { speaker: 'ELIRON', portrait: '👨‍🚀', text: "Abandoned for thirty years? Then how am I going to fix my ship and get out of here?" },
                { speaker: 'FRIDAY [AURELIA SKYPORT AI]', portrait: '💠', text: "You don't have enough fuel to wander around alone. Follow my beacon to Aurelia Skyport and hook me into your computer so I can help you survive." }
            ],
            onEnd: () => { this._complete(); }
        };

        if (this.engine && this.engine.dialogueSystem) {
            this.engine.dialogueSystem.startConversation(conversation);
        } else {
            this._complete();
        }
    }

    _complete() {
        this.phase = 'complete';
        this.engine.setDamageEffect(0.0);
        if (this.spaceScene) this.spaceScene.removeFromScene(this.scene);
        this.engine.state.chapter0Complete = true;
        if (this.camera) this.camera.userData.cinematic = false;
        if (this.ship && this.ship.mesh) this.ship.mesh.scale.setScalar(1.0);
        UI.show('hud');
        if (this.engine && this.engine.input) this.engine.input.setMode('flight');
        UI.notify('CHAPTER 1', 'FIRST LIGHT', 'info', 5000);
        this.engine.emit('chapter0-complete');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MAIN UPDATE LOOP
    // ─────────────────────────────────────────────────────────────────────────

    update(dt, engine) {
        this.elapsed          += dt;
        this.cameraOrbitAngle += dt;

        // [T] skip jump video
        if (this.phase === 'jump_chain' && engine.input && engine.input.isPressed('KeyT')) {
            if (this._finishJumpVideo) this._finishJumpVideo();
        }

        // ═════════════════════════════════════════════════════
        // CINEMATIC INTRO — MULTI-ANGLE CAMERA CHOREOGRAPHY
        // ═════════════════════════════════════════════════════
        if (this.cutsceneActive) {
            // Milano floating hover locked to world origin
            if (this.ship && this.ship.mesh) {
                this.ship.mesh.position.set(
                    0,
                    Math.sin(this.elapsed * 0.8) * 0.16,
                    0
                );
                this.ship.mesh.rotation.set(
                    0,
                    0,
                    Math.sin(this.elapsed * 0.5) * 0.015
                );
            }

            if (this.shipAnchorLight) {
                this.shipAnchorLight.position.set(0, 4, 0);
            }
            if (this.cosmicDust) this.cosmicDust.rotation.y += dt * 0.004;

            this.cameraRig.position.set(0, 0, 0);
            this.cameraRig.rotation.set(0, 0, 0);

            this.shotTime += dt;
            if (this.currentShot === 1) {
                // Shot 1 (Low-Angle Cockpit Pan): Sweeps low from starboard across canopy
                const p0 = new THREE.Vector3(3.8, -0.4, 2.8);
                const p1 = new THREE.Vector3(1.6, 0.85, -1.2);
                const t = Math.min(1.0, this.shotTime / 8.5);
                const ease = t * (2 - t);
                this.camera.position.lerpVectors(p0, p1, ease);
                this.cameraLookTarget.set(0, 0.45, 0.2);
                this.camera.lookAt(this.cameraLookTarget);
            } else if (this.currentShot === 2) {
                // Shot 2 (Wide Orbital Flyby): Wide profile shot showing full yellow hull
                const p0 = new THREE.Vector3(-13.8, 3.2, 7.5);
                const p1 = new THREE.Vector3(-10.5, 1.6, -3.2);
                const t = Math.min(1.0, this.shotTime / 10.0);
                const ease = t * (2 - t);
                this.camera.position.lerpVectors(p0, p1, ease);
                this.cameraLookTarget.set(0, 0.2, 0.0);
                this.camera.lookAt(this.cameraLookTarget);
            } else if (this.currentShot === 3) {
                // Shot 3 (Rear Stern Engine Ignition): Close-up looking at rear nozzles
                const p0 = new THREE.Vector3(0.0, 0.75, 8.8);
                const p1 = new THREE.Vector3(0.0, 0.25, 7.0);
                const t = Math.min(1.0, this.shotTime / 8.0);
                const ease = t * (2 - t);
                this.camera.position.lerpVectors(p0, p1, ease);
                this.cameraLookTarget.set(0, 0.05, 5.0);
                this.camera.lookAt(this.cameraLookTarget);
            }

            // Keep thruster visuals and lights updated during cutscene
            if (this.ship && this.ship._updateTrails) {
                this.ship._updateTrails(dt);
            }
        } else if (this.handoffActive) {
            // Shot 4 (Smooth Handoff): Smoothly lerps into standard third-person chase camera
            this.handoffProgress += dt / 1.6;
            const hT = Math.min(1.0, this.handoffProgress);
            const smoothH = hT * hT * (3 - 2 * hT);
            const targetPos = new THREE.Vector3(0, 2.6, 12.0);
            const targetLook = new THREE.Vector3(0, 0.4, -10.0);

            this.camera.position.lerpVectors(this.handoffStartPos, targetPos, smoothH);
            this.cameraLookTarget.lerpVectors(this.handoffStartLook, targetLook, smoothH);
            this.camera.lookAt(this.cameraLookTarget);

            if (this.ship) {
                this.ship.update(dt, engine.input, this.camera);
                this.cameraRig.position.copy(this.ship.position);
                this.cameraRig.quaternion.slerp(this.ship.quaternion, Math.min(1, dt * 7.0));
            }

            if (hT >= 1.0) {
                this.handoffActive = false;
                this.phase = 'wait_depart';
                this.camera.userData.cinematic = false;
            }
        } else if (this.phase === 'wait_depart') {
            // ═════════════════════════════════════════════════════
            // PRE-FLIGHT CHECK & DEPARTURE PREPARATION
            // ═════════════════════════════════════════════════════
            if (this.ship) {
                this.ship.update(dt, engine.input, this.camera);
                this.cameraRig.position.copy(this.ship.position);
                this.cameraRig.quaternion.slerp(this.ship.quaternion, Math.min(1, dt * 8.0));
            }

            const inCockpit = this.ship && (this.ship.viewState === 'dashboard' || this.ship.viewState === 'transition_in');

            if (inCockpit) {
                if (!this.interiorDialogueStarted) {
                    this.interiorDialogueStarted = true;
                    this._startInteriorDialogue();
                }

                // Pre-flight check: [E] Ignite Engines, [SPACE] Arm Weapons & Shields
                if (engine.input && engine.input.isPressed('KeyE') && !this.shipIgnited) {
                    if (this.engine && this.engine.dialogueSystem && this.engine.dialogueSystem.isActive()) {
                        this.engine.dialogueSystem.endConversation();
                    }
                    this._ignite();
                } else if (engine.input && engine.input.isPressed('Space') && this.shipIgnited && !this.shipArmed) {
                    if (this.engine && this.engine.dialogueSystem && this.engine.dialogueSystem.isActive()) {
                        this.engine.dialogueSystem.endConversation();
                    }
                    this._arm();
                } else {
                    this._updateDashboardUI();
                }
            } else if (this.ship) {
                // Exterior 3rd-person ship view
                if (this.shipIgnited && this.shipArmed) {
                    UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Enter the Jump Chain Gate', 'Solara Gate', 0.35);
                    UI.setText('controls-hint', 'SYSTEMS READY  |  [ TAB ] ENGAGE JUMP CHAIN  |  [ R ] COCKPIT');
                    const hint = document.getElementById('controls-hint');
                    if (hint) hint.classList.add('neon-hud-text');
                    UI.show('controls-hint');

                    // [TAB] or flying through the gate engages the jump sequence
                    if (engine.input && (engine.input.isPressed('Tab') || (this.ship.position && this.ship.position.z < -180))) {
                        this._depart();
                    }
                } else {
                    UI.updateMissionTracker('CHAPTER 0 — DEPARTURE', 'Pre-flight check: Board the Milano', 'Cockpit Dashboard', null);
                    UI.setText('controls-hint', '[ R ] ENTER COCKPIT');
                    const hint = document.getElementById('controls-hint');
                    if (hint) hint.classList.add('neon-hud-text');
                    UI.show('controls-hint');
                }
            }

            if (this.cosmicDust) this.cosmicDust.rotation.y += dt * 0.004;
        }

        // Tumbling animation for floating space debris field
        if (this.debrisField) {
            this.debrisField.children.forEach(d => {
                if (d.userData) {
                    d.rotation.x += (d.userData.rotSpeedX || 0.05) * dt;
                    d.rotation.y += (d.userData.rotSpeedY || 0.05) * dt;
                    d.rotation.z += (d.userData.rotSpeedZ || 0.05) * dt;
                }
            });
        }

        // ═════════════════════════════════════════════════════
        // DEPARTURE — camera locked to ship
        // ═════════════════════════════════════════════════════
        if (this.phase === 'departure' || this.phase === 'jump_chain') {
            this.cameraRig.position.copy(this.ship.position);
            // Dissolve cosmic dust once ship leaves the vicinity
            if (this.cosmicDust && this.ship.position.z < -100) {
                this.scene.remove(this.cosmicDust);
                this.cosmicDust = null;
            }
        }

        // ═════════════════════════════════════════════════════
        // MALFUNCTION — tumble ship
        // ═════════════════════════════════════════════════════
        if (this.phase === 'malfunction') {
            if (this.jumpSequence) {
                this.ship.mesh.rotation.z += dt * 3.5;
                this.ship.mesh.rotation.x += dt * 2.0;
            } else {
                this.cameraRig.position.lerp(this.ship.position, dt * 5.0);
                this.ship.mesh.rotation.z += dt * 3.5;
                this.ship.mesh.rotation.x += dt * 2.0;
                this.camera.position.x += (Math.random() - 0.5) * 5;
                this.camera.position.y += (Math.random() - 0.5) * 5;
                this.camera.position.lerp(new THREE.Vector3(0, 5, 20), dt * 10.0);
            }
        }

        // ═════════════════════════════════════════════════════
        // ARRIVAL / UNAUTHORIZED — slow drift
        // ═════════════════════════════════════════════════════
        if (this.phase === 'arrival' || this.phase === 'unauthorized') {
            this.cameraRig.position.lerp(this.ship.position, dt * 2.0);
            this.ship.mesh.rotation.z += dt * 0.15;
            this.ship.mesh.rotation.x += dt * 0.08;
        }

        // ── Ship position fallback ───────────────────────────
        if (this.ship && (this.phase === 'departure' || this.phase === 'jump_chain' || this.phase === 'malfunction')) {
            this.ship.position.addScaledVector(this.ship.velocity, dt);
            this.ship.mesh.position.copy(this.ship.position);
            if (this.ship._updateTrails) this.ship._updateTrails(dt);
        }

        if (this.gate)                                            this.gate.update(dt);
        if (this.gateActivation)                                  this.gateActivation.update(dt);
        if (this.jumpSequence && this.jumpSequence.isActive())    this.jumpSequence.update(dt, engine);
        if (this.spaceScene)                                      this.spaceScene.update(dt);
    }

    _sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

    onExit() {
        this._stopHyperdriveShip();
        this.cutsceneActive = false;
        this.handoffActive = false;

        // Hide and reset letterbox bars
        const bars = document.getElementById('cinematic-bars');
        const barTop = document.getElementById('cinema-bar-top');
        const barBottom = document.getElementById('cinema-bar-bottom');
        const skipBtn = document.getElementById('skip-intro-btn');
        if (bars) bars.style.display = 'none';
        if (barTop) barTop.style.height = '0px';
        if (barBottom) barBottom.style.height = '0px';
        if (skipBtn) skipBtn.style.display = 'none';

        const panel = document.getElementById('dialogue-panel');
        if (panel) panel.classList.remove('visible');

        if (this.ship && this.ship.mesh) this.ship.mesh.scale.setScalar(1.0);

        if (this._onContextMenu) {
            window.removeEventListener('contextmenu', this._onContextMenu);
            this._onContextMenu = null;
        }
        if (this._escListener) {
            window.removeEventListener('keydown', this._escListener, true);
            this._escListener = null;
        }
        if (this._skipBtnListener) {
            if (skipBtn) skipBtn.removeEventListener('click', this._skipBtnListener);
            this._skipBtnListener = null;
        }
        if (this._screenClickListener) {
            window.removeEventListener('click', this._screenClickListener);
            this._screenClickListener = null;
        }

        if (this.debrisField) {
            this.scene.remove(this.debrisField);
            this.debrisField = null;
        }
        if (this.cosmicDust) {
            this.scene.remove(this.cosmicDust);
            this.cosmicDust = null;
        }
        if (this.starfield) {
            this.scene.remove(this.starfield);
            this.starfield = null;
        }
        if (this.outerSpaceDome) {
            this.scene.remove(this.outerSpaceDome);
            this.outerSpaceDome = null;
        }
    }
}
