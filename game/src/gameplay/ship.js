// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Ship Controller & Systems
// 6DOF spacecraft flight, damage, modules, procedural model
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { MathUtils as MU, UI } from '../core/engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ── SHIP SYSTEMS ───────────────────────────────────────────

export class ShipSystems {
    constructor(state) {
        this.state = state;
    }

    getModule(name) {
        return this.state.ship.modules[name];
    }

    setModuleHealth(name, health) {
        if (this.state.ship.modules[name]) {
            this.state.ship.modules[name].health = MU.clamp(health, 0, 100);
            this.state.ship.modules[name].online = health > 10;
        }
    }

    repairModule(name, amount) {
        const mod = this.state.ship.modules[name];
        if (mod) {
            mod.health = MU.clamp(mod.health + amount, 0, 100);
            mod.online = mod.health > 10;
        }
    }

    damageModule(name, amount) {
        const mod = this.state.ship.modules[name];
        if (mod) {
            mod.health = MU.clamp(mod.health - amount, 0, 100);
            if (mod.health <= 10) mod.online = false;
        }
    }

    isOnline(name) {
        const mod = this.state.ship.modules[name];
        return mod ? mod.online : false;
    }

    repairAll(amount) {
        for (const name in this.state.ship.modules) {
            this.repairModule(name, amount);
        }
    }

    update(dt) {
        // Fuel is temporarily unlimited
        this.state.ship.fuel = 100;

        // Heat dissipation — base 5/sec, improved by cooling routing
        this.state.ship.heat = MU.clamp(this.state.ship.heat - dt * 5, 0, 100);

        // Power regeneration from reactor
        if (this.isOnline('reactor')) {
            const regenRate = this.state.ship.modules.reactor.health * 0.15;
            this.state.ship.power = MU.clamp(this.state.ship.power + dt * regenRate, 0, 100);
        }
    }
}

// ── PROCEDURAL SHIP MODEL ──────────────────────────────────

function createShipModel(damaged = true) {
    const group = new THREE.Group();
    group.name = 'player-ship';

    // Materials — High-contrast, sleek pearl titanium with radiant accents
    const hullMat = new THREE.MeshStandardMaterial({
        color: 0xebf3fc,
        metalness: 0.45,
        roughness: 0.42,
        emissive: 0x081525,
        emissiveIntensity: 0.2
    });

    const darkMat = new THREE.MeshStandardMaterial({
        color: 0x182638,
        metalness: 0.45,
        roughness: 0.42,
        emissive: 0x040a12,
        emissiveIntensity: 0.15
    });

    const glowMat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00d4ff,
        emissiveIntensity: 1.0,
        metalness: 0,
        roughness: 0.1
    });

    const goldGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffd700,
        emissive: 0xffaa00,
        emissiveIntensity: 1.0,
        metalness: 0.1,
        roughness: 0.2
    });

    const engineMat = new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00aaff,
        emissiveIntensity: 1.0,
        metalness: 0.2,
        roughness: 0.1
    });

    // Main hull — sleek elongated explorer wedge
    const hullGeo = new THREE.BoxGeometry(1.2, 0.42, 3.6);
    // Taper the front
    const hullPositions = hullGeo.attributes.position;
    for (let i = 0; i < hullPositions.count; i++) {
        const z = hullPositions.getZ(i);
        if (z < 0) { // front
            const taper = 0.35 + 0.65 * (1 + z / 1.8);
            hullPositions.setX(i, hullPositions.getX(i) * taper);
            hullPositions.setY(i, hullPositions.getY(i) * taper * 0.65);
        }
    }
    hullGeo.computeVertexNormals();
    const hull = new THREE.Mesh(hullGeo, hullMat);
    group.add(hull);

    // Hull upper armor ridge
    const ridgeGeo = new THREE.BoxGeometry(0.5, 0.15, 2.2);
    const ridge = new THREE.Mesh(ridgeGeo, darkMat);
    ridge.position.set(0, 0.22, 0.2);
    group.add(ridge);

    // Cockpit canopy — glowing crystal cyan
    const cockpitGeo = new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const cockpitMat = new THREE.MeshStandardMaterial({
        color: 0x00f5ff,
        metalness: 0.1,
        roughness: 0.1,
        emissive: 0x0066aa,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.85
    });
    const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
    cockpit.position.set(0, 0.22, -0.9);
    cockpit.scale.set(1, 0.65, 1.4);
    group.add(cockpit);

    // Wings with swept aerodynamics and dark contrast panels
    const wingGeo = new THREE.BoxGeometry(3.2, 0.07, 1.3);
    const wingPositions = wingGeo.attributes.position;
    for (let i = 0; i < wingPositions.count; i++) {
        const x = Math.abs(wingPositions.getX(i));
        const z = wingPositions.getZ(i);
        if (x > 0.7) {
            // Sweep back the tips
            wingPositions.setZ(i, z + (x - 0.7) * 0.7);
            // Taper
            wingPositions.setY(i, wingPositions.getY(i) * (1 - (x - 0.7) / 1.6));
        }
    }
    wingGeo.computeVertexNormals();
    const wings = new THREE.Mesh(wingGeo, hullMat);
    wings.position.set(0, -0.02, 0.5);
    group.add(wings);

    // Wing Inlay Panels
    for (let side of [-1, 1]) {
        const inlayGeo = new THREE.BoxGeometry(0.8, 0.02, 0.7);
        const inlay = new THREE.Mesh(inlayGeo, darkMat);
        inlay.position.set(side * 1.1, 0.02, 0.6);
        group.add(inlay);
    }

    // Engine nacelles — dual side turbines
    for (let side of [-1, 1]) {
        const nacGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.9, 12);
        const nacelle = new THREE.Mesh(nacGeo, darkMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(side * 0.95, -0.05, 1.25);
        group.add(nacelle);

        // Nacelle glow rings
        const ringGeo = new THREE.TorusGeometry(0.19, 0.02, 8, 16);
        const ring = new THREE.Mesh(ringGeo, glowMat);
        ring.position.set(side * 0.95, -0.05, 1.1);
        group.add(ring);

        // Engine glow
        const engGeo = new THREE.CircleGeometry(0.16, 12);
        const eng = new THREE.Mesh(engGeo, engineMat);
        eng.position.set(side * 0.95, -0.05, 1.71);
        eng.name = `engine-glow-${side > 0 ? 'r' : 'l'}`;
        group.add(eng);
    }

    // Central main thruster
    const mainEngGeo = new THREE.CircleGeometry(0.22, 16);
    const mainEng = new THREE.Mesh(mainEngGeo, engineMat);
    mainEng.position.set(0, 0.02, 1.82);
    mainEng.name = 'engine-glow-main';
    group.add(mainEng);

    // Accent light strips (Cyan & Gold)
    const stripGeo = new THREE.BoxGeometry(0.04, 0.03, 2.0);
    for (let side of [-1, 1]) {
        const strip = new THREE.Mesh(stripGeo, glowMat);
        strip.position.set(side * 0.58, 0.23, -0.1);
        group.add(strip);
    }

    // Wingtip glow blades
    for (let side of [-1, 1]) {
        const bladeGeo = new THREE.BoxGeometry(0.04, 0.03, 0.8);
        const blade = new THREE.Mesh(bladeGeo, goldGlowMat);
        blade.position.set(side * 1.55, 0.01, 0.9);
        group.add(blade);
    }

    // Antenna array
    const antGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6);
    const antenna = new THREE.Mesh(antGeo, darkMat);
    antenna.position.set(0, 0.48, 0.3);
    group.add(antenna);

    // Running lights (Strobes)
    const rlGeo = new THREE.SphereGeometry(0.04, 8, 6);
    const redLightMat = new THREE.MeshBasicMaterial({ color: 0xff3344 });
    const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });

    const rl = new THREE.Mesh(rlGeo, redLightMat);
    rl.position.set(-1.6, 0, 0.9);
    rl.name = 'running-light-red';
    group.add(rl);

    const gl = new THREE.Mesh(rlGeo, greenLightMat);
    gl.position.set(1.6, 0, 0.9);
    gl.name = 'running-light-green';
    group.add(gl);

    // Soft neutral fill light for ship depth
    const shipFillLight = new THREE.PointLight(0xffeedd, 0.5, 20);
    shipFillLight.position.set(0, 1.2, 0);
    group.add(shipFillLight);

    return group;
}

// ── ENGINE TRAIL PARTICLES (LEGACY PURGED) ─────────────────

function createEngineTrails() {
    return {
        mesh: new THREE.Group(),
        emit() {},
        update() {}
    };
}

// ── SHIP CONTROLLER ────────────────────────────────────────

export class ShipController {
    constructor(scene, state, engine = null) {
        this.scene = scene;
        this.state = state;
        this.engine = engine;
        this.systems = new ShipSystems(state);

        // Physics
        this.position = new THREE.Vector3(0, 0, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.quaternion = new THREE.Quaternion();
        this.angularVelocity = new THREE.Vector3(0, 0, 0);

        // Control settings calibrated for rapid system transit (cruise: 240 m/s, boost: 850 m/s)
        this.thrustPower = 65;
        this.boostMultiplier = 3.54;
        this.brakePower = 40;
        this.rotationSpeed = 1.8;
        this.rollSpeed = 1.5;
        this.dampening = 0.982; // Space friction for responsive playability
        this.angularDampening = 0.92;
        this.maxSpeed = 240;
        this.boostSpeed = 850;

        // Mode
        this.controlMode = 'explorer'; // 'explorer' or 'simulation'
        this.docked = false;
        this.autopilot = null; // { target: Vector3, callback: Function }

        // Ship model — Yellow Fighter (src/yellow ship.glb)
        this.shipGroup = new THREE.Group();
        this.shipGroup.name = 'player-ship-root';
        this.mesh = this.shipGroup;
        scene.add(this.mesh);

        // Thruster system state
        this.thrusterGroup = null;
        this.flameMeshes = [];
        this.innerCores = [];
        this.shockDiamonds = [];
        this.sparkPoints = null;
        this.sparkPositions = null;
        this.sparkVelocities = [];
        this.thrusterLight = null;
        this.frostSlowdown = false;
        this.powerRoutingUnlocked = false;

        this._setupThrusterNozzles();
        this._setupSpaceDustStreaks();
        this._loadShipModel();

        // Engine trails - legacy pixel trails removed
        this.trails = null;
        this._flameTime = 0;

        // Thruster state
        this.thrusting = false;
        this.boosting = false;
        this.boostLocked = false; // heat-based boost lockout

        // Camera setup — spacious, comfortable third-person view (restored original perspective)
        this.cameraOffset = new THREE.Vector3(0, 4.2, 14.2);
        this.cameraSmoothness = 10.0;
        this.cameraLookAhead = 35.0;

        // Running light blink timer
        this.blinkTimer = 0;

        // Temp vectors for calculations
        this._forward = new THREE.Vector3();
        this._right = new THREE.Vector3();
        this._up = new THREE.Vector3();
        this._tempV = new THREE.Vector3();
        this._tempQ = new THREE.Quaternion();
        this._engineWorldPos = new THREE.Vector3();
        this.scene = scene;
        
        // Global Dashboard State
        this.viewState = 'ship'; // 'ship', 'transition_in', 'dashboard', 'transition_out'
        this.rPressed = false;
        this.shipIgnited = true; // In normal gameplay, engines are already on
        this._setupDashboard(scene);
    }

    _setupThrusterNozzles() {
        const existing = this.shipGroup.getObjectByName('reactive-jet-thrusters');
        if (existing) this.shipGroup.remove(existing);
        if (this.thrusterGroup) this.shipGroup.remove(this.thrusterGroup);

        this.thrusterGroup = new THREE.Group();
        this.thrusterGroup.name = 'reactive-jet-thrusters';

        let rearZ = 6.75;
        let centerY = 0.02;
        if (this.shipModel) {
            this.shipModel.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(this.shipModel);
            if (!box.isEmpty()) {
                rearZ = box.max.z;
                centerY = (box.min.y + box.max.y) * 0.45;
            }
        }
        // Place nozzle origins cleanly at the stern exhaust bells
        const nozzleZ = rearZ - 0.05;

        // Primary dual port/starboard engines + dual secondary lower ports + central auxiliary
        this.nozzlePositions = [
            new THREE.Vector3(-0.72, centerY, nozzleZ),
            new THREE.Vector3(0.72, centerY, nozzleZ),
            new THREE.Vector3(-0.30, centerY - 0.22, nozzleZ),
            new THREE.Vector3(0.30, centerY - 0.22, nozzleZ),
            new THREE.Vector3(0.0, centerY + 0.12, nozzleZ)
        ];

        this.flameMeshes = [];
        this.innerCores = [];
        this.shockDiamonds = [];

        // Outer fiery solar-orange plume
        const outerMat = new THREE.MeshBasicMaterial({
            color: 0xff4800,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        // Inner electric cyan/white-hot plasma core
        const innerMat = new THREE.MeshBasicMaterial({
            color: 0x00e5ff,
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        // Supersonic Shock Diamond Ring Material
        const diamondMat = new THREE.MeshBasicMaterial({
            color: 0x70ffff,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const outerGeo = new THREE.ConeGeometry(0.26, 1.8, 16);
        outerGeo.rotateX(-Math.PI / 2);
        outerGeo.translate(0, 0, 0.9);

        const innerGeo = new THREE.ConeGeometry(0.14, 1.3, 14);
        innerGeo.rotateX(-Math.PI / 2);
        innerGeo.translate(0, 0, 0.65);

        const ringGeo = new THREE.TorusGeometry(0.28, 0.04, 8, 18);

        this.nozzlePositions.forEach((pos, idx) => {
            const node = new THREE.Group();
            node.position.copy(pos);

            const outer = new THREE.Mesh(outerGeo, outerMat.clone());
            const inner = new THREE.Mesh(innerGeo, innerMat.clone());

            outer.renderOrder = 999;
            inner.renderOrder = 1000;

            node.add(outer);
            node.add(inner);

            // Add shock diamond rings to the primary twin thrusters (idx 0 and 1)
            if (idx <= 1) {
                const ringGroup = new THREE.Group();
                for (let d = 1; d <= 4; d++) {
                    const ring = new THREE.Mesh(ringGeo, diamondMat.clone());
                    ring.position.z = d * 1.3;
                    ring.scale.setScalar(1.0 - d * 0.15);
                    ring.renderOrder = 1002;
                    ringGroup.add(ring);
                    this.shockDiamonds.push(ring);
                }
                node.add(ringGroup);
            }

            this.thrusterGroup.add(node);

            this.flameMeshes.push(outer);
            this.innerCores.push(inner);
        });

        // Trailing plasma spark particles
        const sparkCount = 140;
        const sparkGeo = new THREE.BufferGeometry();
        this.sparkPositions = new Float32Array(sparkCount * 3);
        this.sparkVelocities = [];

        for (let i = 0; i < sparkCount; i++) {
            this.sparkPositions[i * 3] = 0;
            this.sparkPositions[i * 3 + 1] = 0;
            this.sparkPositions[i * 3 + 2] = 0;
            this.sparkVelocities.push({
                x: (Math.random() - 0.5) * 0.5,
                y: (Math.random() - 0.5) * 0.5,
                z: 6.0 + Math.random() * 14.0,
                life: Math.random(),
                nozzleIdx: Math.floor(Math.random() * this.nozzlePositions.length)
            });
        }

        sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
        const sparkMat = new THREE.PointsMaterial({
            color: 0xffcc33,
            size: 0.38,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
        this.sparkPoints.renderOrder = 1005;
        this.thrusterGroup.add(this.sparkPoints);

        this.thrusterLight = new THREE.PointLight(0x00d4ff, 1.8, 22);
        this.thrusterLight.position.set(0, centerY, nozzleZ + 0.5);
        this.thrusterGroup.add(this.thrusterLight);

        this.shipGroup.add(this.thrusterGroup);
    }

    _setupSpaceDustStreaks() {
        // Toned-down elegant space dust streaks (reduced count 120, minimal obstruction)
        this.dustCount = 120;
        this.dustBoxSize = 120;
        const positions = new Float32Array(this.dustCount * 6);
        const colors = new Float32Array(this.dustCount * 6);

        this.dustParticles = [];
        for (let i = 0; i < this.dustCount; i++) {
            const x = (Math.random() - 0.5) * this.dustBoxSize;
            const y = (Math.random() - 0.5) * this.dustBoxSize;
            const z = (Math.random() - 0.5) * this.dustBoxSize;
            this.dustParticles.push({ x, y, z });

            const i6 = i * 6;
            positions[i6] = x;
            positions[i6 + 1] = y;
            positions[i6 + 2] = z;
            positions[i6 + 3] = x;
            positions[i6 + 4] = y;
            positions[i6 + 5] = z;

            // Electric cyan-white velocity tint
            colors[i6] = 0.5;
            colors[i6 + 1] = 0.85;
            colors[i6 + 2] = 1.0;
            colors[i6 + 3] = 0.1;
            colors[i6 + 4] = 0.35;
            colors[i6 + 5] = 0.8;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.spaceDustStreaks = new THREE.LineSegments(geo, mat);
        this.spaceDustStreaks.frustumCulled = false;
        this.scene.add(this.spaceDustStreaks);
    }

    _loadShipModel() {
        const loader = new GLTFLoader();
        // Load the new yellow ship GLB model
        loader.load(
            'assets/models/ships/yellow ship.glb',
            (gltf) => {
                const model = gltf.scene;
                model.name = 'player-ship-milano';

                // Rotate the model so its nose faces straight forward (-Z) and rear faces the camera
                model.rotation.y = -Math.PI / 2;

                const box = new THREE.Box3().setFromObject(model);
                const size = box.getSize(new THREE.Vector3());
                const center = box.getCenter(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);

                // Scale to hero ship dimensions (13.5 units length)
                const targetSize = 13.5;
                const scale = targetSize / maxDim;
                model.scale.setScalar(scale);

                // Center pivot accurately
                model.position.x = -center.x * scale;
                model.position.y = -center.y * scale;
                model.position.z = -center.z * scale;

                // Tame excessive specular glare to prevent white bloom blowout (roughness >= 0.42, metalness <= 0.45)
                model.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                        if (child.material) {
                            child.material.roughness = Math.max(child.material.roughness || 0, 0.42);
                            child.material.metalness = Math.min(child.material.metalness || 0, 0.45);
                        }
                    }
                });

                this.shipModel = model;
                this.shipGroup.add(model);
                this.modelLoaded = true;

                // Configure thrusters on the rear stern of the yellow ship
                this._setupThrusterNozzles();
            },
            undefined,
            (err) => {
                console.error('Error loading assets/models/ships/yellow ship.glb, falling back:', err);
                this._buildFallbackMesh();
            }
        );
    }

    _buildFallbackMesh() {
        const fallback = createShipModel(true);
        fallback.scale.setScalar(2.2);
        this.shipGroup.add(fallback);
        this._setupThrusterNozzles();
    }
    
    _setupDashboard(scene) {
        const loader = new GLTFLoader();
        this.dashboard = new THREE.Group();
        
        // Load Control Dashboard GLB
        loader.load('assets/models/ships/control dash board.glb', (gltf) => {
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            
            const scale = 25 / maxDim;
            model.position.copy(center).multiplyScalar(-1 * scale);
            model.scale.setScalar(scale);
            this.dashboard.add(model);
        }, undefined, (err) => {
            console.warn('control dash board.glb failed to load:', err);
        });

        // Load Spaceship Corridor GLB (ship corridor.glb)
        loader.load('assets/models/ships/ship corridor.glb', (gltf) => {
            const corridor = gltf.scene;
            const box = new THREE.Box3().setFromObject(corridor);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            
            const scale = 50 / maxDim;
            corridor.position.copy(center).multiplyScalar(-1 * scale);
            corridor.position.z += 8;
            corridor.scale.setScalar(scale);
            this.dashboard.add(corridor);
        }, undefined, (err) => {
            console.warn('ship corridor.glb failed to load:', err);
        });

        const interiorLight = new THREE.PointLight(0xffeedd, 1.8, 60);
        interiorLight.position.set(0, 5, 5);
        this.dashboard.add(interiorLight);
        
        const ambient = new THREE.AmbientLight(0x333344, 1.8);
        this.dashboard.add(ambient);
        
        // Interior cockpit accent light — cool-white, zero intensity until ignition
        // (avoids orange bleed into exterior view when dashboard.visible = false)
        this.dashLight = new THREE.PointLight(0xaaccff, 0, 40);
        this.dashLight.position.set(0, 2, -2);
        this.dashboard.add(this.dashLight);
        
        // Do not add to scene until dashboard is activated
        this.dashboard.visible = false;
    }

    getForward() {
        this._forward.set(0, 0, -1).applyQuaternion(this.quaternion);
        return this._forward;
    }

    getRight() {
        this._right.set(1, 0, 0).applyQuaternion(this.quaternion);
        return this._right;
    }

    getUp() {
        this._up.set(0, 1, 0).applyQuaternion(this.quaternion);
        return this._up;
    }

    update(dt, input, camera) {
        this.currentInput = input;
        const isFridayIntegrated = !!(this.state && (this.state.fridayIntegrated || (this.state.dialogueFlags && this.state.dialogueFlags.fridayIntegrated)));
        if (this.docked) {
            if (isFridayIntegrated && input) {
                if (input.isDown('KeyW') || input.isDown('KeyS') || input.isDown('KeyA') || input.isDown('KeyD') || input.isDown('Space')) {
                    this.docked = false;
                    if (input.mode !== 'flight') input.setMode('flight');
                }
            }
            if (this.docked) return;
        }
        
        // Auto-capture mouse on screen click
        if (input && input.mode === 'flight' && input.getClicks().length > 0 && !input.pointerLocked) {
            const canvas = document.getElementById('game-canvas');
            if (canvas) input.requestPointerLock(canvas);
        }
        
        // Handle Global View Toggle
        if (input && input.isPressed('KeyR')) {
            if (!this.rPressed) {
                this.rPressed = true;
                const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
                if (this.viewState === 'ship' || this.viewState === 'transition_out') {
                    this.viewState = 'transition_in';
                    this.mesh.visible = false;
                    this.scene.add(this.dashboard);
                    if (this.dashboard) this.dashboard.visible = true;
                    if (UI.hide && !isChapter0) UI.hide('controls-hint');
                    
                    // Dashboard FRIDAY Telemetry Render - only active when Friday AI is actually integrated
                    const isFridayActive = this.state && this.state.chapter >= 1 && (this.state.dialogueFlags && this.state.dialogueFlags.fridayIntegrated);
                    if (isFridayActive) {
                        const archiveDiv = document.createElement('div');
                        archiveDiv.id = 'friday-telemetry-archive';
                        archiveDiv.style.position = 'absolute';
                        archiveDiv.style.left = '40px';
                        archiveDiv.style.bottom = '120px';
                        archiveDiv.style.padding = '15px';
                        archiveDiv.style.backgroundColor = 'rgba(0, 15, 30, 0.85)';
                        archiveDiv.style.border = '1px solid #00d4ff';
                        archiveDiv.style.color = '#00d4ff';
                        archiveDiv.style.fontFamily = 'monospace';
                        archiveDiv.style.fontSize = '14px';
                        archiveDiv.style.pointerEvents = 'none';
                        archiveDiv.style.zIndex = '1000';
                        archiveDiv.style.boxShadow = '0 0 10px rgba(0, 212, 255, 0.3)';
                        
                        let telemetryData = null;
                        const scData = this.state && this.state.scannedPlanetTelemetry;
                        if (scData) {
                            const keys = Object.keys(scData);
                            if (keys.length > 0) {
                                telemetryData = scData[keys[keys.length - 1]];
                            }
                        }
                        
                        if (telemetryData) {
                            archiveDiv.innerHTML = `[FRIDAY TELEMETRY ARCHIVE: ${telemetryData.name}]<br/>
Classification: ${telemetryData.type}<br/>
Surface Gravity: ${telemetryData.gravity} m/s² | Mass: ${telemetryData.mass}<br/>
Escape Velocity: ${telemetryData.escapeVelocity} km/s<br/>
Recommended Insertion Burn: Vector Prograde @ ${telemetryData.recommendedOrbitalBurn} m/s`;
                        } else {
                            archiveDiv.innerHTML = `[FRIDAY TELEMETRY ARCHIVE]<br/>
No astronomical body targeted. Press [F] near a planet to record telemetry.`;
                        }
                        document.body.appendChild(archiveDiv);
                    }
                    
                } else if (this.viewState === 'dashboard' || this.viewState === 'transition_in') {
                    this.viewState = 'transition_out';
                    
                    const archiveDiv = document.getElementById('friday-telemetry-archive');
                    if (archiveDiv) archiveDiv.remove();
                    
                    if (this.dashboard) {
                        this.dashboard.visible = false;
                        this.scene.remove(this.dashboard);
                    }
                    this.mesh.visible = true;
                    if (UI.hide && !isChapter0) UI.hide('controls-hint');
                }
            }
        } else {
            this.rPressed = false;
        }

        this.systems.update(dt);

        // Autopilot
        if (this.autopilot) {
            this._updateAutopilot(dt, camera);
            return;
        }

        // Only process input in flight mode
        if (input.mode === 'flight') {
            this._processInput(dt, input);
        }

        this._updatePhysics(dt);
        this._updateMesh();
        this._updateTrails(dt);
        
        if (camera) {
            this._updateCamera(dt, camera, input);
            this._updateSpaceDust(dt, camera);
        }
        
        this._updateRunningLights(dt);

        // Update state
        this.state.ship.speed = this.velocity.length();
    }

    _processInput(dt, input) {
        // ── COCKPIT / DASHBOARD GUARD ──────────────────────────────────
        // When the player is inside the cockpit UI, disable all flight rotation
        // and thrust so that [E] (ignite), [SPACE] (arm), etc. are not
        // intercepted as ship roll/brake inputs.
        const isDashboardView = this.viewState === 'dashboard' ||
                                this.viewState === 'transition_in';
        if (isDashboardView) {
            // Still allow power-routing digit keys to work, but nothing else.
            if (input.isPressed('Digit1')) this.setPowerRouting('engine');
            if (input.isPressed('Digit2')) this.setPowerRouting('cooling');
            if (input.isPressed('Digit3')) this.setPowerRouting('sensors');
            if (input.isPressed('Digit4')) this.setPowerRouting('shields');
            return; // ← skip ALL thrust, rotation, and brake processing
        }

        // Power Routing
        if (input.isPressed('Digit1')) this.setPowerRouting('engine');
        if (input.isPressed('Digit2')) this.setPowerRouting('cooling');
        if (input.isPressed('Digit3')) this.setPowerRouting('sensors');
        if (input.isPressed('Digit4')) this.setPowerRouting('shields');

        const enginesOnline = this.systems.isOnline('engines');
        const hasFuel = this.state.ship.fuel > 0.5;
        // Boost is also locked when heat is too high
        const boostHeatThreshold = 85;
        const boostRecoverThreshold = 60;
        if (this.state.ship.heat >= boostHeatThreshold) {
            this.boostLocked = true;
        } else if (this.state.ship.heat < boostRecoverThreshold) {
            this.boostLocked = false;
        }
        const canThrust = enginesOnline && hasFuel && !this._inputLocked;

        this.thrusting = false;
        this.boosting = false;

        if (canThrust) {
            const forward = this.getForward();
            const right = this.getRight();
            const up = this.getUp();

            let thrust = 0;
            let lateralX = 0;
            let lateralY = 0;

            // Forward/backward
            if (input.isDown('KeyW')) { thrust = 1; this.thrusting = true; }
            if (input.isDown('KeyS')) { thrust = -0.5; this.thrusting = true; }

            // Strafe
            if (input.isDown('KeyA')) { lateralX = -0.5; }
            if (input.isDown('KeyD')) { lateralX = 0.5; }

            // Boost — only when heat allows
            if ((input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && !this.boostLocked) {
                this.boosting = true;
                thrust *= this.boostMultiplier;
                // Boost heat: 8/sec
                this.state.ship.heat = MU.clamp(this.state.ship.heat + dt * 8, 0, 100);
            } else if (this.thrusting) {
                // Normal thrust heat: 1.5/sec
                this.state.ship.heat = MU.clamp(this.state.ship.heat + dt * 1.5, 0, 100);
            }
            // Fuel is temporarily unlimited
            this.state.ship.fuel = 100;

            // Apply thrust
            const thrustForce = this.thrustPower * dt;
            this.velocity.addScaledVector(forward, thrust * thrustForce);
            this.velocity.addScaledVector(right, lateralX * thrustForce * 0.5);
            this.velocity.addScaledVector(up, lateralY * thrustForce * 0.3);
        }

        // Brake
        if (input.isDown('Space')) {
            const brakeForce = this.brakePower * dt;
            const speed = this.velocity.length();
            if (speed > 0.1) {
                this._tempV.copy(this.velocity).normalize().multiplyScalar(-brakeForce);
                this.velocity.add(this._tempV);
                if (this.velocity.dot(this._tempV) > 0) {
                    this.velocity.set(0, 0, 0);
                }
            }
        }

        // Rotation from mouse (only when pointer is locked)
        if (input.pointerLocked) {
            const sensitivity = 0.002 * this.rotationSpeed;
            // Pitch
            this._tempQ.setFromAxisAngle(this.getRight(), -input.mouse.dy * sensitivity);
            this.quaternion.premultiply(this._tempQ);
            // Yaw
            this._tempQ.setFromAxisAngle(this.getUp(), -input.mouse.dx * sensitivity);
            this.quaternion.premultiply(this._tempQ);
        }

        // Roll  (KeyQ = left roll, KeyE = right roll)
        if (input.isDown('KeyQ')) {
            this._tempQ.setFromAxisAngle(this.getForward(), this.rollSpeed * dt);
            this.quaternion.premultiply(this._tempQ);
        }
        if (input.isDown('KeyE')) {
            this._tempQ.setFromAxisAngle(this.getForward(), -this.rollSpeed * dt);
            this.quaternion.premultiply(this._tempQ);
        }

        // Explorer mode auto-stabilization
        if (this.controlMode === 'explorer') {
            // Auto-level roll
            const worldUp = new THREE.Vector3(0, 1, 0);
            const shipUp = this.getUp();
            const shipForward = this.getForward();
            // Project world up onto the plane perpendicular to forward
            const desiredUp = worldUp.clone().sub(shipForward.clone().multiplyScalar(worldUp.dot(shipForward))).normalize();
            const rollCorrection = shipUp.clone().cross(desiredUp).dot(shipForward);
            this._tempQ.setFromAxisAngle(shipForward, rollCorrection * dt * 0.5);
            this.quaternion.premultiply(this._tempQ);
        }

        this.quaternion.normalize();
    }

    _updatePhysics(dt) {
        // Clamp speed calibrated for cruise (220 m/s) and boost (780 m/s)
        const speed = this.velocity.length();
        let maxAllowed = this.boosting ? (this.boostSpeed || 780) : (this.maxSpeed || 220);
        if (this.frostSlowdown) {
            maxAllowed *= 0.4; // 60% speed reduction from cryogenic frost hazard
        }
        if (speed > maxAllowed) {
            this.velocity.normalize().multiplyScalar(maxAllowed);
        }

        // Apply dampening (space friction for gameplay)
        if (this.controlMode === 'explorer') {
            this.velocity.multiplyScalar(Math.pow(this.dampening, dt * 60));
        } else {
            // Less dampening in simulation mode
            this.velocity.multiplyScalar(Math.pow(0.998, dt * 60));
        }

        // Update position
        this.position.addScaledVector(this.velocity, dt);

        // Apply power routing logic
        const pr = this.state.ship.powerRouting;
        const coolingBonus = pr ? pr.cooling * 2.0 : 0;
        const shieldRegen = pr ? pr.shields * 0.5 : 0;
        const engineBonus = pr ? pr.engine * 5 : 0;

        // Clamp values
        this.state.ship.heat = MU.clamp(this.state.ship.heat - coolingBonus * dt, 0, 100);
        this.state.ship.shields = MU.clamp(this.state.ship.shields + shieldRegen * dt, 0, 100);
        this.state.ship.hull = MU.clamp(this.state.ship.hull, 0, 100);
        this.state.ship.power = MU.clamp(this.state.ship.power, 0, 100);
        this.state.ship.fuel = MU.clamp(this.state.ship.fuel, 0, 100);
    }

    setPowerRouting(system) {
        // Power routing keys [1, 2, 3, 4] unlock after Mission 1.3 Ranger Station refit
        const isUnlocked = this.powerRoutingUnlocked || (this.engine && this.engine.state && (
            this.engine.state.powerRoutingUnlocked ||
            ['1.4', '1.5', '1.8', '1.9', '2.0'].includes(this.engine.state.mission)
        ));

        if (!isUnlocked) {
            UI.notify('POWER ROUTING OFFLINE', 'Subsystem offline. Complete Ranger Outpost refit (Mission 1.3) to unlock.', 'warning', 2500);
            return;
        }

        const pr = this.state.ship.powerRouting;
        if (!pr) return;
        let currentLevel = pr[system] || 1;
        if (currentLevel >= 4) {
            pr[system] = 1;
        } else {
            pr[system]++;
        }
        
        // Notify user
        UI.notify('POWER ROUTING', `Power redirected to ${system.toUpperCase()} [LVL ${pr[system]}]`, 'info', 2000);
    }

    _updateMesh() {
        this.mesh.position.copy(this.position);
        this.mesh.quaternion.copy(this.quaternion);
        
        if (this.dashboard) {
            this.dashboard.position.copy(this.position);
            this.dashboard.quaternion.copy(this.quaternion);
        }
    }

    _updateTrails(dt) {
        if (!this.flameMeshes || this.flameMeshes.length === 0) return;

        const input = (this.engine && this.engine.input) || this.currentInput;
        const isForwardKey = !!(input && (input.isDown('KeyW') || input.isDown('ArrowUp')));
        const isReverseKey = !!(input && (input.isDown('KeyS') || input.isDown('ArrowDown')));
        const isThrusting = this.thrusting || isForwardKey || isReverseKey;
        const speed = this.velocity.length();
        const speedRatio = THREE.MathUtils.clamp(speed / (this.maxSpeed || 240), 0, 1);
        const time = performance.now() * 0.001;

        let targetScaleZ = 0.22;
        let targetScaleXY = 0.42;
        let targetOpacity = 0.28;
        let diamondOpacity = 0.0;
        let diamondScale = 0.1;
        let outerHex = 0xff4800;
        let innerHex = 0x00e5ff;

        if (this.boosting && (isThrusting || speed > 10)) {
            // High Boost: Colossal elongated roaring afterburner plume with shock diamonds
            targetScaleZ = 6.8 + Math.sin(time * 32.0) * 0.65 + (Math.random() * 0.35);
            targetScaleXY = 1.95 + Math.sin(time * 20.0) * 0.14;
            targetOpacity = 1.0;
            diamondOpacity = 0.94;
            diamondScale = 1.6;
            outerHex = 0xff2200;
            innerHex = 0xffffff;
        } else if (isThrusting || speed > 4) {
            // Normal Flight: Vibrant, steady, energized jet flames
            targetScaleZ = 2.6 + (speedRatio * 0.8) + Math.sin(time * 16.0) * 0.25 + (Math.random() * 0.15);
            targetScaleXY = 1.05 + Math.sin(time * 12.0) * 0.06;
            targetOpacity = 0.95;
            diamondOpacity = 0.18;
            diamondScale = 0.55;
            outerHex = 0xff4800;
            innerHex = 0x00e5ff;
        } else {
            // Idle: Gentle dormant standby nozzle glow at the engine bells
            targetScaleZ = 0.22 + Math.sin(time * 4.0) * 0.03;
            targetScaleXY = 0.42 + Math.sin(time * 3.0) * 0.02;
            targetOpacity = 0.28;
            diamondOpacity = 0.0;
            diamondScale = 0.1;
            outerHex = 0xff3b00;
            innerHex = 0x00aacc;
        }

        this.flameMeshes.forEach((mesh, idx) => {
            mesh.scale.z = THREE.MathUtils.lerp(mesh.scale.z, targetScaleZ, dt * 24.0);
            mesh.scale.x = THREE.MathUtils.lerp(mesh.scale.x, targetScaleXY, dt * 18.0);
            mesh.scale.y = mesh.scale.x;
            mesh.material.opacity = THREE.MathUtils.lerp(mesh.material.opacity, targetOpacity, dt * 18.0);
            mesh.material.color.setHex(outerHex);

            const inner = this.innerCores && this.innerCores[idx];
            if (inner) {
                inner.scale.z = mesh.scale.z * 0.85;
                inner.scale.x = mesh.scale.x * 0.65;
                inner.scale.y = inner.scale.x;
                inner.material.opacity = targetOpacity;
                inner.material.color.setHex(innerHex);
            }
        });

        // Update supersonic shock diamond rings
        if (this.shockDiamonds && this.shockDiamonds.length > 0) {
            this.shockDiamonds.forEach((ring, rIdx) => {
                const baseD = 1.0 - (rIdx % 4) * 0.15;
                const pulse = 1.0 + Math.sin(time * 26.0 + rIdx) * 0.08;
                ring.scale.setScalar(diamondScale * baseD * pulse);
                ring.material.opacity = THREE.MathUtils.lerp(ring.material.opacity, diamondOpacity, dt * 18.0);
            });
        }

        if (this.sparkPoints && this.sparkVelocities) {
            const posAttr = this.sparkPoints.geometry.attributes.position;
            const mult = (this.boosting && isThrusting) ? 3.5 : (isThrusting ? 1.0 : 0.1);

            for (let i = 0; i < this.sparkVelocities.length; i++) {
                const s = this.sparkVelocities[i];
                s.life -= dt * (2.6 * mult);

                if (s.life <= 0) {
                    s.life = 1.0;
                    const nPos = this.nozzlePositions[s.nozzleIdx];
                    this.sparkPositions[i * 3] = nPos.x + (Math.random() - 0.5) * 0.12;
                    this.sparkPositions[i * 3 + 1] = nPos.y + (Math.random() - 0.5) * 0.12;
                    this.sparkPositions[i * 3 + 2] = nPos.z + 0.1;
                } else {
                    this.sparkPositions[i * 3] += s.x * dt * 8.0;
                    this.sparkPositions[i * 3 + 1] += s.y * dt * 8.0;
                    this.sparkPositions[i * 3 + 2] += s.z * dt * (16.0 * mult);
                }
            }
            posAttr.needsUpdate = true;
            this.sparkPoints.material.opacity = isThrusting ? (this.boosting ? 1.0 : 0.92) : 0.15;
        }

        if (this.thrusterLight) {
            const lightTarget = this.boosting ? 5.5 : (isThrusting ? 2.2 : 0.3);
            this.thrusterLight.intensity = THREE.MathUtils.lerp(this.thrusterLight.intensity, lightTarget, dt * 15.0);
        }

        // Update engine glow intensity on ship materials if present
        const targetGlow = isThrusting ? (this.boosting ? 2.2 : 1.1) : 0.2;
        this.mesh.traverse(child => {
            if (child.name && child.name.startsWith('engine-glow') && child.material) {
                child.material.emissiveIntensity = THREE.MathUtils.lerp(
                    child.material.emissiveIntensity,
                    targetGlow,
                    0.14
                );
            }
        });
    }

    _updateExhaustSparks(dt, isThrusting) {
        if (!this.sparkPoints || !this.sparks) return;

        const forward = this.getForward();
        const speed = this.velocity.length();
        const positions = this.sparkPoints.geometry.attributes.position.array;
        const colors = this.sparkPoints.geometry.attributes.color.array;

        // Spawn new sparks strictly only when actively thrusting or boosting
        if (isThrusting || this.boosting) {
            const spawnRate = this.boosting ? 18 : 6;
            let spawned = 0;

            for (let i = 0; i < this.sparks.length && spawned < spawnRate; i++) {
                const s = this.sparks[i];
                if (!s.active) {
                    s.active = true;
                    s.life = 0;
                    s.maxLife = this.boosting ? 0.45 : 0.26;

                    // Choose a random nozzle position
                    const nozzle = this.nozzlePositions[Math.floor(Math.random() * this.nozzlePositions.length)];
                    s.pos.copy(nozzle).applyQuaternion(this.quaternion).add(this.position);

                    // Ejection velocity: backwards along ship nose + slight lateral turbulence
                    const ejectSpeed = this.boosting ? (speed + 190 + Math.random() * 70) : (speed + 60 + Math.random() * 25);
                    s.vel.copy(forward).multiplyScalar(-ejectSpeed)
                        .add(new THREE.Vector3(
                            (Math.random() - 0.5) * 12,
                            (Math.random() - 0.5) * 12,
                            (Math.random() - 0.5) * 12
                        ));

                    spawned++;
                }
            }
        }

        // Update active sparks
        for (let i = 0; i < this.sparks.length; i++) {
            const s = this.sparks[i];
            const i3 = i * 3;

            if (s.active) {
                s.life += dt;
                if (s.life >= s.maxLife) {
                    s.active = false;
                    positions[i3] = 0;
                    positions[i3 + 1] = -99999;
                    positions[i3 + 2] = 0;
                } else {
                    s.pos.addScaledVector(s.vel, dt);
                    positions[i3] = s.pos.x;
                    positions[i3 + 1] = s.pos.y;
                    positions[i3 + 2] = s.pos.z;

                    const lifeRatio = s.life / s.maxLife;
                    if (this.boosting) {
                        // Electric blue/cyan transition to white
                        colors[i3] = THREE.MathUtils.lerp(0.2, 0.0, lifeRatio);
                        colors[i3 + 1] = THREE.MathUtils.lerp(0.9, 0.5, lifeRatio);
                        colors[i3 + 2] = THREE.MathUtils.lerp(1.0, 0.8, lifeRatio);
                    } else {
                        // Fiery amber/orange transition to dark red
                        colors[i3] = THREE.MathUtils.lerp(1.0, 0.8, lifeRatio);
                        colors[i3 + 1] = THREE.MathUtils.lerp(0.7, 0.1, lifeRatio);
                        colors[i3 + 2] = THREE.MathUtils.lerp(0.2, 0.0, lifeRatio);
                    }
                }
            } else {
                positions[i3 + 1] = -99999;
            }
        }

        this.sparkPoints.geometry.attributes.position.needsUpdate = true;
        this.sparkPoints.geometry.attributes.color.needsUpdate = true;
    }

    _updateSpaceDust(dt, camera) {
        if (!this.spaceDustStreaks || !camera) return;
        const speed = this.velocity.length();

        // Subtle glowing streak lines rushing past camera at speeds > 15 m/s (opacity capped at 0.35)
        if (speed <= 15) {
            this.spaceDustStreaks.material.opacity = THREE.MathUtils.lerp(this.spaceDustStreaks.material.opacity, 0, dt * 6.0);
            return;
        }

        const targetOpacity = THREE.MathUtils.clamp((speed - 15) / 220, 0.08, 0.35);
        this.spaceDustStreaks.material.opacity = THREE.MathUtils.lerp(this.spaceDustStreaks.material.opacity, targetOpacity, dt * 8.0);

        const positions = this.spaceDustStreaks.geometry.attributes.position.array;
        const halfBox = this.dustBoxSize / 2;
        const camPos = camera.position;

        const velNorm = this._tempV.copy(this.velocity).normalize();
        // Controlled streak length: subtle at 20 m/s, max 26m at high boost without obscuring planets
        const streakLength = THREE.MathUtils.clamp(speed * 0.045, 1.0, 26.0);

        for (let i = 0; i < this.dustParticles.length; i++) {
            const p = this.dustParticles[i];
            const i6 = i * 6;

            // Move particle relative to velocity
            p.x -= this.velocity.x * dt;
            p.y -= this.velocity.y * dt;
            p.z -= this.velocity.z * dt;

            // Wrap around camera bounding box
            if (p.x - camPos.x > halfBox) p.x -= this.dustBoxSize;
            else if (p.x - camPos.x < -halfBox) p.x += this.dustBoxSize;

            if (p.y - camPos.y > halfBox) p.y -= this.dustBoxSize;
            else if (p.y - camPos.y < -halfBox) p.y += this.dustBoxSize;

            if (p.z - camPos.z > halfBox) p.z -= this.dustBoxSize;
            else if (p.z - camPos.z < -halfBox) p.z += this.dustBoxSize;

            // Head vertex
            positions[i6] = p.x;
            positions[i6 + 1] = p.y;
            positions[i6 + 2] = p.z;

            // Tail vertex stretched along negative velocity
            positions[i6 + 3] = p.x - velNorm.x * streakLength;
            positions[i6 + 4] = p.y - velNorm.y * streakLength;
            positions[i6 + 5] = p.z - velNorm.z * streakLength;
        }

        this.spaceDustStreaks.geometry.attributes.position.needsUpdate = true;
    }

    _updateCamera(arg1, arg2, input) {
        let dt, camera;
        if (arg1 && arg1.isCamera) {
            camera = arg1;
            dt = arg2 || 0.016;
        } else {
            dt = arg1 || 0.016;
            camera = arg2;
        }
        if (!camera) return;
        if (!this.dashboard) return; // Wait until loaded

        const dashPosOffset = new THREE.Vector3(0, 2, 8);
        const dashLookOffset = new THREE.Vector3(0, 0, -10);

        // Helper to safely apply world position to a potentially parented camera
        const setCameraWorldPos = (worldPos, lerpSpeed = null) => {
            let localPos = worldPos.clone();
            if (camera.parent) {
                camera.parent.worldToLocal(localPos);
            }
            if (lerpSpeed) {
                camera.position.lerp(localPos, lerpSpeed);
            } else {
                camera.position.copy(localPos);
            }
        };

        if (this.viewState === 'ship') {
            if (!camera.userData.cinematic) {
                // Spacious, comfortable third-person view (restores original perspective)
                const baseOffset = this.cameraOffset;
                const desiredPos = this._tempV.copy(baseOffset)
                    .applyQuaternion(this.quaternion)
                    .add(this.position);

                // Smooth follow
                setCameraWorldPos(desiredPos, Math.min(dt * 10.0, 1.0));

                // Look forward along ship trajectory with slight elevation
                const lookTarget = this.position.clone()
                    .add(this.getForward().multiplyScalar(35))
                    .add(new THREE.Vector3(0, 1.0, 0));
                camera.lookAt(lookTarget);

                // Controlled FOV (keeps ship framing steady on boost)
                const speed = this.velocity.length();
                const speedRatio = THREE.MathUtils.clamp(speed / (this.maxSpeed || 220), 0, 1);
                const targetFov = this.boosting ? 67.0 : (65.0 + speedRatio * 1.5);
                camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 5.0);
                camera.updateProjectionMatrix();

                // Subtle boost shake
                if (this.boosting && speedRatio > 0.3) {
                    camera.position.x += (Math.random() - 0.5) * 0.03 * speedRatio;
                    camera.position.y += (Math.random() - 0.5) * 0.03 * speedRatio;
                }
            }
        }
        else if (this.viewState === 'transition_in') {
            const camTargetPos = dashPosOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            setCameraWorldPos(camTargetPos, Math.min(1.0, 10.0 * dt));
            
            const lookTarget = dashLookOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            camera.lookAt(lookTarget);

            // Compute distance in world space for accuracy
            const worldCamPos = new THREE.Vector3();
            camera.getWorldPosition(worldCamPos);
            if (worldCamPos.distanceTo(camTargetPos) < 1.8) {
                this.viewState = 'dashboard';
                const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
                if (!isChapter0) {
                    UI.setText('controls-hint', '[ R ] RETURN TO SHIP');
                    document.getElementById('controls-hint').classList.add('neon-hud-text');
                    UI.show('controls-hint');
                }
            }
        }
        else if (this.viewState === 'dashboard') {
            const camTargetPos = dashPosOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            setCameraWorldPos(camTargetPos);

            const lookTarget = dashLookOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            camera.lookAt(lookTarget);
            
            // Allow Chapter0 or missions to override HUD prompts by not calling it every frame
        }
        else if (this.viewState === 'transition_out') {
            const camTargetPos = this._tempV.copy(this.cameraOffset)
                .applyQuaternion(this.quaternion)
                .add(this.position);
            setCameraWorldPos(camTargetPos, Math.min(1.0, 10.0 * dt));

            const lookTarget = this.position.clone()
                .addScaledVector(this.getForward(), this.cameraLookAhead);
            camera.lookAt(lookTarget);

            const worldCamPos = new THREE.Vector3();
            camera.getWorldPosition(worldCamPos);
            if (worldCamPos.distanceTo(camTargetPos) < 2.5) {
                this.viewState = 'ship';
                const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
                if (!isChapter0) {
                    UI.hide('controls-hint');
                    document.getElementById('controls-hint').classList.remove('neon-hud-text');
                }
            }
        }
    }

    _updateRunningLights(dt) {
        this.blinkTimer += dt;
        const blink = Math.sin(this.blinkTimer * 3) > 0.5;
        this.mesh.traverse(child => {
            if (child.name === 'running-light-red' || child.name === 'running-light-green') {
                child.visible = blink;
            }
        });
    }

    _updateAutopilot(dt, camera) {
        const target = this.autopilot.target;
        const dir = this._tempV.copy(target).sub(this.position);
        const dist = dir.length();

        if (dist < 5) {
            this.velocity.multiplyScalar(0.9);
            if (dist < 2 || this.velocity.length() < 0.5) {
                this.velocity.set(0, 0, 0);
                const cb = this.autopilot.callback;
                this.autopilot = null;
                if (cb) cb();
                return;
            }
        }

        dir.normalize();

        // Rotate toward target
        const targetQuat = new THREE.Quaternion();
        const lookMat = new THREE.Matrix4().lookAt(
            this.position,
            target,
            new THREE.Vector3(0, 1, 0)
        );
        targetQuat.setFromRotationMatrix(lookMat);
        this.quaternion.slerp(targetQuat, dt * 2);

        // Thrust toward target
        const forward = this.getForward();
        const alignment = forward.dot(dir);
        if (alignment > 0.8) {
            const speed = Math.min(dist * 0.5, 50);
            this.velocity.lerp(dir.multiplyScalar(speed), dt * 2);
            this.thrusting = true;
        }

        this._updatePhysics(dt);
        this._updateMesh();
        this._updateTrails(dt);
        this._updateCamera(dt, camera);
        if (camera) this._updateSpaceDust(dt, camera);
        this._updateRunningLights(dt);
        this.state.ship.speed = this.velocity.length();
    }

    setAutopilot(target, callback) {
        this.autopilot = { target: target.clone(), callback };
    }

    dock(dockPosition) {
        this.docked = true;
        this.velocity.set(0, 0, 0);
        this.state.ship.speed = 0;
        if (dockPosition) {
            this.position.copy(dockPosition);
            this._updateMesh();
        }
        if (this.mesh) this.mesh.visible = true; // Ship remains proudly visible on the pad!
        if (this.thrusterGroup) this.thrusterGroup.visible = false;
        if (this.trails && this.trails.mesh) this.trails.mesh.visible = false;
    }

    undock(position, quaternion) {
        this.docked = false;
        if (position) this.position.copy(position);
        if (quaternion) this.quaternion.copy(quaternion);
        if (this.mesh) this.mesh.visible = true;
        if (this.thrusterGroup) this.thrusterGroup.visible = true;
        if (this.trails && this.trails.mesh) this.trails.mesh.visible = true;
        this._updateMesh();
    }

    checkCollision(colliderPos, colliderRadius, damageAmount = 15, allowDockingBypass = false) {
        if (this.docked) return false;
        const dist = this.position.distanceTo(colliderPos);
        
        // Docking corridor bypass
        if (allowDockingBypass && dist < 70 && this.velocity.length() < 30) {
            return false;
        }
        
        const minSafeDist = colliderRadius + 6.0; // ship collision radius
        if (dist < minSafeDist) {
            // Calculate outward collision normal
            const normal = this.position.clone().sub(colliderPos).normalize();
            // Push ship out of the collider surface
            this.position.copy(colliderPos).addScaledVector(normal, minSafeDist);
            
            // Deflect and dampen velocity (bounce back)
            const incomingSpeed = this.velocity.length();
            this.velocity.reflect(normal).multiplyScalar(0.35);
            
            // Apply collision damage and camera shake
            if (incomingSpeed > 5.0) {
                this.takeDamage(damageAmount);
                if (this.engine) this.engine.flashDamage();
            }
            return true;
        }
        return false;
    }

    takeDamage(amount) {
        this.state.ship.hull -= amount;
        // Random system damage
        const moduleNames = Object.keys(this.state.ship.modules);
        const targetModule = moduleNames[Math.floor(Math.random() * moduleNames.length)];
        this.systems.damageModule(targetModule, amount * 0.5);
    }

    teleportTo(pos, quat) {
        this.position.copy(pos);
        if (quat) this.quaternion.copy(quat);
        this.velocity.set(0, 0, 0);
        this._updateMesh();
    }

    getPosition() { return this.position.clone(); }
    getQuaternion() { return this.quaternion.clone(); }
    getVelocity() { return this.velocity.clone(); }
    getSpeed() { return this.velocity.length(); }

    setDamaged(isDamaged) {
        // Toggle damage visuals
        this.mesh.traverse(child => {
            if (child.material && child.material.emissive) {
                if (isDamaged) {
                    child.material.emissive.multiplyScalar(0.5);
                }
            }
        });
    }

    removeFromScene() {
        if (this.mesh) this.scene.remove(this.mesh);
        if (this.shipGroup) this.scene.remove(this.shipGroup);
        if (this.trails && this.trails.mesh) this.scene.remove(this.trails.mesh);
    }

    addToScene(scene) {
        this.scene = scene;
        if (this.shipGroup) scene.add(this.shipGroup);
        else if (this.mesh) scene.add(this.mesh);
        if (this.trails && this.trails.mesh) scene.add(this.trails.mesh);
    }
}
