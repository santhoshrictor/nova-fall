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
        // Emergency solar trickle if nearly empty so player can limp to repair bays without soft-locking
        if (this.state.ship.fuel < 8) {
            this.state.ship.fuel = MU.clamp(this.state.ship.fuel + dt * 1.4, 0, 8);
        }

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

        // Control settings calibrated for 1.5m cruise (160 m/s), 1m boost (240 m/s), 45s boost+rings (330 m/s)
        this.thrustPower = 95;
        this.boostMultiplier = 1.65;
        this.brakePower = 60;
        this.rotationSpeed = 1.8;
        this.rollSpeed = 1.5;
        this.dampening = 0.982; // Space friction for responsive playability
        this.angularDampening = 0.92;
        this.maxSpeed = 160;
        this.boostSpeed = 240;
        this.glideBoostTimer = 0;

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
        this.attachedUpgrades = new Set();
        this._pendingUpgrades = [];
        this._upgradeGroups = {};
        this._setupDashboard(scene);
    }

    hasUpgrade(partKey) {
        return this.attachedUpgrades.has(partKey);
    }

    attachUpgradePart(partKey) {
        if (!partKey || this.attachedUpgrades.has(partKey)) return Promise.resolve(false);
        this.attachedUpgrades.add(partKey);

        if (!this.shipModel || !this.modelLoaded) {
            if (!this._pendingUpgrades.includes(partKey)) this._pendingUpgrades.push(partKey);
            return Promise.resolve(true);
        }

        const UPGRADE_MAP = {
            wingtips:     { path: 'assets/models/ships/upgrade_wingtips.glb', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1.0 },
            prow:         { path: 'assets/models/ships/upgrade_prow_lances.glb', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1.0 },
            dorsal:       { path: 'assets/models/ships/upgrade_dorsal_turret.glb', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1.0 },
            overdrive:    { path: 'assets/models/ships/upgrade_overdrive_engines.glb', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1.0 },
            plasma_belly: { path: 'assets/models/ships/plasma_model.glb', pos: [0, -0.46, -2.8], rot: [Math.PI, 0, 0], scale: 0.58 }
        };
        const spec = UPGRADE_MAP[partKey];
        if (!spec) return Promise.resolve(false);

        return new Promise((resolve) => {
            const loader = new GLTFLoader();
            loader.load(spec.path, (gltf) => {
                const part = gltf.scene;
                part.name = `milano-upgrade-${partKey}`;
                part.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
                part.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
                part.scale.setScalar(spec.scale);
                part.traverse((c) => {
                    if (c.isMesh) {
                        c.castShadow = false;
                        c.receiveShadow = false;
                        const mats = Array.isArray(c.material) ? c.material : [c.material];
                        mats.forEach((m) => {
                            if (!m) return;
                            // Aggressively dim cyan/blue neon glare & metallic specular reflections on attached upgrade parts
                            if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.02)) {
                                m.emissiveIntensity = Math.min(m.emissiveIntensity ?? 1.0, 0.06);
                                m.emissive.setRGB(
                                    Math.min(0.14, m.emissive.r),
                                    Math.min(0.22, m.emissive.g),
                                    Math.min(0.32, m.emissive.b)
                                );
                            }
                            if (m.color && (m.color.b > 0.45 || (m.color.r > 0.7 && m.color.g > 0.7 && m.color.b > 0.7))) {
                                m.color.multiplyScalar(0.38);
                            }
                            if (typeof m.roughness === 'number') {
                                m.roughness = Math.max(m.roughness, 0.56);
                            }
                            if (typeof m.metalness === 'number') {
                                m.metalness = Math.min(m.metalness, 0.65);
                            }
                        });
                    }
                });
                if (this._upgradeGroups[partKey]) {
                    this.shipModel.remove(this._upgradeGroups[partKey]);
                }
                this._upgradeGroups[partKey] = part;
                this.shipModel.add(part);

                if (partKey === 'overdrive') {
                    this.maxSpeed = Math.max(this.maxSpeed || 205, 245);
                    this.boostSpeed = Math.max(this.boostSpeed || 280, 345);
                }
                resolve(true);
            }, undefined, (err) => {
                console.warn(`Failed to attach upgrade ${partKey}:`, err);
                resolve(false);
            });
        });
    }

    _setupThrusterNozzles() {
        const existing = this.shipGroup.getObjectByName('reactive-jet-thrusters');
        if (existing) this.shipGroup.remove(existing);
        if (this.thrusterGroup) this.shipGroup.remove(this.thrusterGroup);

        // No circular cones, shock-diamond rings, or pixelated point sparks —
        // realistic wing-pod plasma plumes come exclusively from the 2 side thrusters during Shift Boost.
        this.thrusterGroup = new THREE.Group();
        this.thrusterGroup.name = 'reactive-jet-thrusters';
        this.flameMeshes = [];
        this.innerCores = [];
        this.shockDiamonds = [];
        this.sparkPoints = null;
        this.sparkPositions = null;
        this.sparkVelocities = [];
        this.boostVisualAmount = 0;

        this.thrusterLight = new THREE.PointLight(0x30d8ff, 0, 26);
        this.thrusterLight.position.set(0, 0.05, 7.2);
        this.thrusterGroup.add(this.thrusterLight);
        this.thrusterImbalance = false;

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
        this.blenderPlumes = [];
        // Load Blender-unified ship + panoramic Starfield cockpit + animated thruster model
        loader.load(
            'assets/models/ships/milano_unified.glb',
            (gltf) => {
                const root = gltf.scene;
                root.name = 'player-ship-milano-unified';

                const extHull = root.getObjectByName('ExteriorHull') || root;
                const cockpitNode = root.getObjectByName('CockpitInterior');

                extHull.traverse((child) => {
                    if (child.isMesh) {
                        if (child.name && child.name.startsWith('Thruster_')) {
                            child.geometry.computeBoundingBox();
                            const bb = child.geometry.boundingBox;
                            const lenZ = Math.abs(bb.max.z - bb.min.z);
                            const lenY = Math.abs(bb.max.y - bb.min.y);
                            const useZ = lenZ >= lenY;
                            const axisLen = Math.max(0.5, useZ ? lenZ : lenY);
                            const isCore = child.name.includes('_Core');
                            const isAura = child.name.includes('_Aura');
                            const layerType = isCore ? 0.0 : (isAura ? 2.0 : 1.0);

                            child.material = new THREE.ShaderMaterial({
                                transparent: true,
                                depthWrite: false,
                                blending: THREE.AdditiveBlending,
                                side: THREE.FrontSide,
                                uniforms: {
                                    uTime: { value: 0 },
                                    uIntensity: { value: 0 },
                                    uAxisLen: { value: axisLen },
                                    uUseZ: { value: useZ ? 1.0 : 0.0 },
                                    uLayerType: { value: layerType }
                                },
                                vertexShader: `
                                    varying vec2 vUv;
                                    varying vec3 vNormalW;
                                    varying vec3 vViewDirW;
                                    varying float vAxial;
                                    uniform float uAxisLen;
                                    uniform float uUseZ;
                                    void main() {
                                        vUv = uv;
                                        float ax = uUseZ > 0.5 ? abs(position.z) : abs(position.y);
                                        vAxial = clamp(ax / uAxisLen, 0.0, 1.0);
                                        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                                        vNormalW = normalize(normalMatrix * normal);
                                        vViewDirW = normalize(-mvPos.xyz);
                                        gl_Position = projectionMatrix * mvPos;
                                    }
                                `,
                                fragmentShader: `
                                    varying vec2 vUv;
                                    varying vec3 vNormalW;
                                    varying vec3 vViewDirW;
                                    varying float vAxial;
                                    uniform float uTime;
                                    uniform float uIntensity;
                                    uniform float uLayerType;

                                    float hash(vec2 p) {
                                        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                                    }
                                    float vnoise(vec2 p) {
                                        vec2 i = floor(p);
                                        vec2 f = fract(p);
                                        vec2 u = f * f * (3.0 - 2.0 * f);
                                        return mix(
                                            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                                            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
                                            u.y
                                        );
                                    }
                                    float fbm(vec2 p) {
                                        float v = 0.0;
                                        float a = 0.5;
                                        for (int i = 0; i < 3; i++) {
                                            v += a * vnoise(p);
                                            p = p * 2.05 + vec2(1.7, 9.2);
                                            a *= 0.5;
                                        }
                                        return v;
                                    }

                                    void main() {
                                        if (uIntensity <= 0.005) discard;
                                        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
                                        // Smooth silhouette fade ONLY near grazing rim (ndv < 0.25) so behind-ship view stays bright
                                        float rimSoft = smoothstep(0.01, 0.26, ndv);
                                        float bodyBoost = mix(0.65, 1.0, ndv);
                                        float edgeSoft = rimSoft * bodyBoost;

                                        // Smooth mouth entry & long graceful plasma lance tail fade
                                        float tailFade = 1.0 - smoothstep(0.22, 0.99, vAxial);
                                        float mouthFade = smoothstep(0.0, 0.03, vAxial);

                                        // Continuous silky longitudinal plasma flow (no pixels or dots)
                                        float flow = fbm(vec2(vUv.x * 6.0, vAxial * 4.2 - uTime * 9.0));
                                        float streak = 0.85 + 0.30 * flow;

                                        // Reference plasma palette: white core -> electric cyan -> cobalt blue -> indigo violet
                                        vec3 whiteHot = vec3(1.00, 0.99, 1.00);
                                        vec3 cyanGlow = vec3(0.06, 0.85, 1.00);
                                        vec3 cobalt   = vec3(0.10, 0.40, 1.00);
                                        vec3 violet   = vec3(0.26, 0.10, 0.92);

                                        vec3 col;
                                        float alpha;
                                        if (uLayerType < 0.5) {
                                            // Incandescent white-cyan inner core spear
                                            col = mix(whiteHot, cyanGlow, smoothstep(0.25, 0.92, vAxial));
                                            alpha = edgeSoft * tailFade * mouthFade * streak * 1.35;
                                        } else if (uLayerType < 1.5) {
                                            // Main electric cyan -> royal cobalt sheath
                                            col = mix(cyanGlow, cobalt, smoothstep(0.08, 0.65, vAxial));
                                            col = mix(col, violet, smoothstep(0.55, 1.0, vAxial));
                                            alpha = edgeSoft * tailFade * mouthFade * streak * 0.88;
                                        } else {
                                            // Outer soft indigo-violet volumetric halo
                                            col = mix(cobalt, violet, smoothstep(0.15, 0.85, vAxial));
                                            alpha = pow(rimSoft, 1.4) * tailFade * mouthFade * streak * 0.46;
                                        }

                                        gl_FragColor = vec4(col, clamp(alpha * uIntensity, 0.0, 1.0));
                                    }
                                `
                            });
                            child.visible = false;
                            child.renderOrder = isCore ? 1002 : (isAura ? 999 : 1001);
                            this.blenderPlumes.push(child);
                        } else {
                            child.castShadow = true;
                            child.receiveShadow = true;
                            if (child.material) {
                                child.material.roughness = Math.max(child.material.roughness || 0, 0.42);
                                child.material.metalness = Math.min(child.material.metalness || 0, 0.45);
                            }
                        }
                    }
                });

                this.shipModel = extHull;
                this.shipGroup.add(extHull);

                if (cockpitNode && this.dashboard) {
                    cockpitNode.traverse((child) => {
                        if (child.isMesh && child.material) {
                            const mats = Array.isArray(child.material) ? child.material : [child.material];
                            const newMats = mats.map((m) => {
                                const matN = (m?.name || '').toLowerCase();
                                if (matN.includes('glass') || matN.includes('window')) {
                                    return new THREE.MeshPhysicalMaterial({
                                        color: 0x88ccff,
                                        transparent: true,
                                        opacity: 0.02,
                                        roughness: 0.02,
                                        metalness: 0.0,
                                        depthWrite: false,
                                        side: THREE.DoubleSide
                                    });
                                }
                                return m;
                            });
                            child.material = Array.isArray(child.material) ? newMats : newMats[0];
                        }
                    });
                    this.dashboard.add(cockpitNode);
                }

                this.modelLoaded = true;
                this._setupThrusterNozzles();
                if (this._pendingUpgrades && this._pendingUpgrades.length) {
                    const pending = [...this._pendingUpgrades];
                    this._pendingUpgrades = [];
                    pending.forEach((k) => {
                        this.attachedUpgrades.delete(k);
                        this.attachUpgradePart(k);
                    });
                }
            },
            undefined,
            (err) => {
                console.error('Error loading assets/models/ships/milano_unified.glb, falling back:', err);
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
        this.dashboard = new THREE.Group();
        this.dashboard.name = 'milano-cockpit-root';

        const interiorLight = new THREE.PointLight(0xffeedd, 2.0, 60);
        interiorLight.position.set(0, 3, 2);
        this.dashboard.add(interiorLight);
        
        const ambient = new THREE.AmbientLight(0x3a4866, 2.0);
        this.dashboard.add(ambient);
        
        // Interior cockpit accent light
        this.dashLight = new THREE.PointLight(0xaaccff, 0, 40);
        this.dashLight.position.set(0, 1.5, -1);
        this.dashboard.add(this.dashLight);
        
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
        
        // Handle Global View Toggle (Cockpit <-> 3rd-Person Exterior)
        if (input && input.isPressed('KeyR')) {
            if (!this.rPressed) {
                this.rPressed = true;
                if (this.viewState === 'ship' || this.viewState === 'transition_out') {
                    this.enterCockpitView(false);
                } else if (this.viewState === 'dashboard' || this.viewState === 'transition_in') {
                    this.exitCockpitView(false);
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

        // Ensure thruster group stays visible in exterior flight after any docking/undocking transition
        if (this.thrusterGroup && !this.docked && this.mesh && this.mesh.visible) {
            this.thrusterGroup.visible = true;
        }
        if (this.glideBoostTimer > 0) {
            this.glideBoostTimer = Math.max(0, this.glideBoostTimer - dt);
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
        // ── COCKPIT / DASHBOARD GUARD (only locked during Chapter 0 prologue before ignition) ──
        const isChapter0Locked = (this.state && this.state.chapter === 0 && !this.shipIgnited);
        const isDashboardView = this.viewState === 'dashboard' ||
                                this.viewState === 'transition_in';
        if (isDashboardView && isChapter0Locked) {
            if (input.isPressed('Digit1')) this.setPowerRouting('engine');
            if (input.isPressed('Digit2')) this.setPowerRouting('cooling');
            if (input.isPressed('Digit3')) this.setPowerRouting('sensors');
            if (input.isPressed('Digit4')) this.setPowerRouting('shields');
            return;
        }

        if (this._inputLocked) {
            this.thrusting = false;
            this.boosting = false;
            return;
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
                // Boost heat: 8/sec & higher deuterium fuel consumption
                this.state.ship.heat = MU.clamp(this.state.ship.heat + dt * 8, 0, 100);
                this.state.ship.fuel = MU.clamp(this.state.ship.fuel - dt * 1.15, 0, 100);
            } else if (this.thrusting) {
                // Normal thrust heat: 1.5/sec & gentle fuel burn
                this.state.ship.heat = MU.clamp(this.state.ship.heat + dt * 1.5, 0, 100);
                this.state.ship.fuel = MU.clamp(this.state.ship.fuel - dt * 0.35, 0, 100);
            }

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

        // Mouse look pitch/yaw only — Q/E ship roll removed per user request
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
        // Clamp speed calibrated for cruise (160 m/s), boost (240 m/s), and glide-ring boost surge (330 m/s)
        const speed = this.velocity.length();
        let maxAllowed = this.boosting ? (this.boostSpeed || 240) : (this.maxSpeed || 160);
        if (this.glideBoostTimer > 0) {
            maxAllowed = Math.max(maxAllowed, 330);
        }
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
        const isShiftBoost = Boolean(this.boosting && !this.boostLocked);
        const time = performance.now() * 0.001;

        this.boostVisualAmount = THREE.MathUtils.lerp(
            this.boostVisualAmount || 0,
            isShiftBoost ? 1.0 : 0.0,
            dt * (isShiftBoost ? 12.0 : 14.0)
        );
        const active = this.boostVisualAmount > 0.015;

        if (this.blenderPlumes && this.blenderPlumes.length > 0) {
            const pulse = 0.95 + Math.sin(time * 28.0) * 0.05;
            this.blenderPlumes.forEach((bPlume) => {
                bPlume.visible = active;
                if (active) {
                    const lengthStretch = (0.45 + 0.85 * this.boostVisualAmount) * pulse;
                    const useZ = !bPlume.material?.uniforms?.uUseZ || bPlume.material.uniforms.uUseZ.value > 0.5;
                    if (useZ) bPlume.scale.set(1.0, 1.0, lengthStretch);
                    else bPlume.scale.set(1.0, lengthStretch, 1.0);
                    if (bPlume.material && bPlume.material.uniforms) {
                        bPlume.material.uniforms.uTime.value = time;
                        bPlume.material.uniforms.uIntensity.value = this.boostVisualAmount;
                    }
                } else if (bPlume.material && bPlume.material.uniforms) {
                    bPlume.material.uniforms.uIntensity.value = 0.0;
                }
            });
        }

        if (this.thrusterLight) {
            this.thrusterLight.intensity = active ? (2.2 * this.boostVisualAmount) : 0.0;
        }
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

        const dashPosOffset = new THREE.Vector3(0, 0.08, 0.0);
        const dashLookOffset = new THREE.Vector3(0, -0.45, -35);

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
            setCameraWorldPos(camTargetPos, Math.min(1.0, 12.0 * dt));
            
            const lookTarget = dashLookOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            camera.lookAt(lookTarget);

            // Compute distance in world space for accuracy
            const worldCamPos = new THREE.Vector3();
            camera.getWorldPosition(worldCamPos);
            if (worldCamPos.distanceTo(camTargetPos) < 2.2) {
                this.viewState = 'dashboard';
                if (this.dashLight) this.dashLight.intensity = 1.6;
                const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
                if (!isChapter0) {
                    UI.setText('controls-hint', '[ R ] 3RD PERSON VIEW | [W/A/S/D] FLY | [SHIFT] BOOST');
                    const hintEl = document.getElementById('controls-hint');
                    if (hintEl) hintEl.classList.add('neon-hud-text');
                    UI.show('controls-hint');
                }
            }
        }
        else if (this.viewState === 'dashboard') {
            const camTargetPos = dashPosOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            setCameraWorldPos(camTargetPos);

            const lookTarget = dashLookOffset.clone().applyQuaternion(this.quaternion).add(this.position);
            camera.lookAt(lookTarget);

            // Wide-angle Starfield cockpit FOV + boost panoramic expansion
            const speed = this.velocity.length();
            const speedRatio = THREE.MathUtils.clamp(speed / (this.maxSpeed || 160), 0, 1);
            const targetFov = (this.boosting || this.glideBoostTimer > 0) ? 84.0 : (72.0 + speedRatio * 2.0);
            camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 6.0);
            camera.updateProjectionMatrix();
        }
        else if (this.viewState === 'transition_out') {
            const camTargetPos = this._tempV.copy(this.cameraOffset)
                .applyQuaternion(this.quaternion)
                .add(this.position);
            setCameraWorldPos(camTargetPos, Math.min(1.0, 12.0 * dt));

            const lookTarget = this.position.clone()
                .addScaledVector(this.getForward(), this.cameraLookAhead);
            camera.lookAt(lookTarget);

            const worldCamPos = new THREE.Vector3();
            camera.getWorldPosition(worldCamPos);
            if (worldCamPos.distanceTo(camTargetPos) < 2.5) {
                this.viewState = 'ship';
                if (this.dashLight) this.dashLight.intensity = 0;
                const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
                if (!isChapter0) {
                    UI.setText('controls-hint', '[W/A/S/D] FLY | [SHIFT] BOOST | [R] COCKPIT VIEW');
                    const hintEl = document.getElementById('controls-hint');
                    if (hintEl) hintEl.classList.remove('neon-hud-text');
                }
            }
        }
    }

    enterCockpitView(instant = false) {
        if (!this.dashboard) return;
        this.viewState = instant ? 'dashboard' : 'transition_in';
        this.mesh.visible = false;
        if (this.dashboard.parent !== this.scene) this.scene.add(this.dashboard);
        this.dashboard.visible = true;
        if (this.dashLight) this.dashLight.intensity = 1.6;
        const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
        if (!isChapter0) {
            UI.setText('controls-hint', '[ R ] 3RD PERSON VIEW | [W/A/S/D] FLY | [SHIFT] BOOST');
            UI.show('controls-hint');
        }
        const isFridayActive = this.state && this.state.chapter >= 1 && (this.state.dialogueFlags && this.state.dialogueFlags.fridayIntegrated);
        if (isFridayActive && !document.getElementById('friday-telemetry-archive')) {
            const archiveDiv = document.createElement('div');
            archiveDiv.id = 'friday-telemetry-archive';
            archiveDiv.style.cssText = 'position:absolute;left:24px;bottom:270px;padding:10px 14px;background:rgba(0,15,30,0.82);border:1px solid #00d4ff;color:#00d4ff;font-family:monospace;font-size:12px;pointer-events:none;z-index:1000;box-shadow:0 0 10px rgba(0,212,255,0.28);';
            const scData = this.state && this.state.scannedPlanetTelemetry;
            const keys = scData ? Object.keys(scData) : [];
            const telemetryData = keys.length > 0 ? scData[keys[keys.length - 1]] : null;
            archiveDiv.innerHTML = telemetryData
                ? `[FRIDAY TELEMETRY ARCHIVE: ${telemetryData.name}]<br/>Classification: ${telemetryData.type}<br/>Surface Gravity: ${telemetryData.gravity} m/s² | Mass: ${telemetryData.mass}`
                : `[FRIDAY TELEMETRY ARCHIVE]<br/>Cockpit flight online. Press [R] anytime for 3rd-person view.`;
            document.body.appendChild(archiveDiv);
        }
    }

    exitCockpitView(instant = false) {
        this.viewState = instant ? 'ship' : 'transition_out';
        const archiveDiv = document.getElementById('friday-telemetry-archive');
        if (archiveDiv) archiveDiv.remove();
        if (this.dashboard) {
            this.dashboard.visible = false;
            this.scene.remove(this.dashboard);
        }
        if (this.dashLight) this.dashLight.intensity = 0;
        this.mesh.visible = true;
        const isChapter0 = (!this.engine || !this.engine.chapter0 || (this.state && this.state.chapter === 0));
        if (!isChapter0) {
            UI.setText('controls-hint', '[W/A/S/D] FLY | [SHIFT] BOOST | [R] COCKPIT VIEW');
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
        if (this.docked || this._inputLocked) return false;
        const dist = this.position.distanceTo(colliderPos);
        
        // Docking corridor bypass (only when gliding gently onto a landing zone)
        if (allowDockingBypass && dist < 85 && this.velocity.length() < 42) {
            return false;
        }
        
        const minSafeDist = colliderRadius + 7.0; // ship collision radius
        if (dist < minSafeDist) {
            // Safe outward collision normal (never zero-length NaN)
            const normal = dist > 0.001
                ? this.position.clone().sub(colliderPos).normalize()
                : new THREE.Vector3(0, 1, 0);
            // Push ship cleanly outside collider surface so it never gets stuck inside
            this.position.copy(colliderPos).addScaledVector(normal, minSafeDist + 1.2);
            this._updateMesh();
            
            const incomingSpeed = this.velocity.length();
            const vDotN = this.velocity.dot(normal);
            if (vDotN < 0) {
                this.velocity.addScaledVector(normal, -vDotN * 1.45);
            }
            if (this.velocity.length() < 16) {
                this.velocity.addScaledVector(normal, 18);
            } else {
                this.velocity.multiplyScalar(0.55);
            }
            
            // Apply proportional hull impact damage, flash, sound & throttled warning
            if (incomingSpeed > 6.0) {
                const scaledDmg = Math.max(2, Math.min(damageAmount, Math.round(incomingSpeed * 0.09)));
                this.takeDamage(scaledDmg);
                if (this.engine) {
                    this.engine.flashDamage();
                    if (this.engine.gameInstance && this.engine.gameInstance.audioManager && this.engine.gameInstance.audioManager.initialized) {
                        if (typeof this.engine.gameInstance.audioManager.playDamageAlarm === 'function') {
                            this.engine.gameInstance.audioManager.playDamageAlarm();
                        }
                    }
                }
                const now = performance.now();
                if (!this._lastImpactNotify || now - this._lastImpactNotify > 1800) {
                    this._lastImpactNotify = now;
                    UI.notify('HULL IMPACT', `Collision detected! Shields & Hull took ${scaledDmg}% impact shock.`, 'warning', 2200);
                }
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
