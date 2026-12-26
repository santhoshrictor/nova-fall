// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Jumpchain System
// Gate mechanics, repair puzzle, jump sequence
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MathUtils as MU, UI } from '../core/engine.js';
import { createMoon } from '../world/space.js?v=20261225-7';

const _gateTemplateCache = {};
function loadStargateTemplate(modelPath = 'assets/models/stargate.glb') {
    if (!_gateTemplateCache[modelPath]) {
        const loader = new GLTFLoader();
        _gateTemplateCache[modelPath] = new Promise((resolve, reject) => {
            loader.load(
                modelPath,
                (gltf) => resolve(gltf.scene),
                undefined,
                (err) => {
                    delete _gateTemplateCache[modelPath];
                    reject(err);
                }
            );
        });
    }
    return _gateTemplateCache[modelPath];
}

// ── JUMPCHAIN GATE ─────────────────────────────────────────

export class JumpchainGate {
    constructor(scene, position, config = {}) {
        const cfg = (typeof config === 'string') ? { name: config } : (config || {});
        this.scene = scene;
        this.config = {
            name: 'Unknown Gate',
            radius: 30,
            state: 'dormant', // dormant, discovered, repairing, charged, active
            destination: null,
            ...cfg
        };

        this.state = this.config.state;
        this.chargeLevel = 0;
        this.energyPhase = 0;
        this.group = new THREE.Group();
        this.group.position.copy(position);
        this.interactable = true;

        this._build();
        scene.add(this.group);
    }

    _build() {
        const r = this.config.radius;

        // Lightweight temporary fallback group removed automatically once stargate.glb loads
        this._fallbackGroup = new THREE.Group();
        const ringGeo = new THREE.TorusGeometry(r, r * 0.06, 8, 64);
        this.ringMat = new THREE.MeshStandardMaterial({
            color: 0x334455,
            metalness: 0.9,
            roughness: 0.3,
            emissive: 0x000000
        });
        this.ring = new THREE.Mesh(ringGeo, this.ringMat);
        this._fallbackGroup.add(this.ring);

        const innerRingGeo = new THREE.TorusGeometry(r * 0.85, r * 0.03, 6, 64);
        const innerRingMat = new THREE.MeshStandardMaterial({
            color: 0x445566,
            metalness: 0.8,
            roughness: 0.4,
            emissive: 0x111122
        });
        this.innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
        this._fallbackGroup.add(this.innerRing);
        this.group.add(this._fallbackGroup);

        // Energy particles inside gate
        this.energyParticles = this._createEnergyParticles(r);
        this.group.add(this.energyParticles.mesh);

        // Gate light (slightly forward along +Z so portal energy illuminates the front ring)
        this.gateLight = new THREE.PointLight(0x88dcff, 0, r * 3.5);
        this.gateLight.position.set(0, 0, r * 0.65);
        this.group.add(this.gateLight);

        // Approach detection sphere (invisible)
        this.approachRadius = r * 3;

        // Load real 3D stargate.glb asset and replace procedural torus rings
        this.stargateModel = null;
        this.stargatePortal = null;
        this.stargateInnerRing = null;
        this._gateMats = [];
        const modelPath = this.config.modelPath || 'assets/models/stargate.glb';
        loadStargateTemplate(modelPath)
            .then((template) => this._attachStargateModel(template))
            .catch((err) => console.warn(`Could not load ${modelPath}, keeping fallback gate:`, err));

        // Update visual state
        this._updateVisualState();
    }

    _attachStargateModel(template) {
        const r = this.config.radius;
        const model = template.clone(true);
        model.name = 'stargate-3d-model';

        // Clone materials per gate instance so dormant/active states stay independent across gates
        model.traverse((child) => {
            if (!child.isMesh) return;
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material) {
                const cloned = Array.isArray(child.material)
                    ? child.material.map(m => m.clone())
                    : child.material.clone();
                child.material = cloned;
            }
            const cname = (child.name || '').toLowerCase();
            if (cname.includes('portal')) {
                this.stargatePortal = child;
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((m) => {
                    if (!m) return;
                    m.transparent = true;
                    m.side = THREE.DoubleSide;
                    m.depthWrite = false;
                });
            } else {
                if (cname.includes('ring_02')) {
                    this.stargateInnerRing = child;
                }
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((m) => {
                    if (m) this._gateMats.push(m);
                });
            }
        });

        // Scale uniformly so gate diameter fits ~2.25 * radius cleanly
        // stargate.glb's open blue portal faces local +Z; solid back wall faces -Z
        model.rotation.y = 0;
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = (r * 2.25) / maxDim;
        model.scale.multiplyScalar(scale);

        model.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        box2.getCenter(center);
        model.position.sub(center);

        this.stargateModel = model;
        this.group.add(model);

        // If custom gate GLB (e.g. main_jumpgate.glb) doesn't include a built-in portal disc, attach a glowing plasma horizon!
        if (!this.stargatePortal) {
            const pRadius = this.config.type === 'main_gate' ? r * 0.72 : r * 0.78;
            const pGeo = new THREE.CircleGeometry(pRadius, 48);
            const pMat = new THREE.MeshBasicMaterial({
                color: this.config.type === 'main_gate' ? 0x1888ff : 0x44ccff,
                transparent: true,
                opacity: 0.75,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const pMesh = new THREE.Mesh(pGeo, pMat);
            this.stargatePortal = pMesh;
            this.group.add(pMesh);

            if (this.config.type === 'main_gate') {
                // Streaming blue slipstream rays matching Reference Image 1
                const rayMat = new THREE.MeshBasicMaterial({
                    color: 0x33aaff,
                    transparent: true,
                    opacity: 0.24,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                const rayGeo = new THREE.CylinderGeometry(0.9, 2.2, r * 2.6, 8, 1, true);
                rayGeo.rotateX(Math.PI / 2);
                [[-r * 0.28, r * 0.22], [r * 0.26, -r * 0.24], [0, r * 0.36]].forEach(([rx, ry]) => {
                    const ray = new THREE.Mesh(rayGeo, rayMat);
                    ray.position.set(rx, ry, 0);
                    this.group.add(ray);
                });
            }
        }

        if (this._fallbackGroup) {
            this.group.remove(this._fallbackGroup);
            this._fallbackGroup = null;
        }
        this._updateVisualState();
    }

    _createEnergyParticles(radius) {
        const count = 300;
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const speeds = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const r2 = Math.random() * radius * 0.8;
            positions[i * 3] = Math.cos(angle) * r2;
            positions[i * 3 + 1] = Math.sin(angle) * r2;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 2;
            speeds[i] = MU.randomRange(0.5, 2);
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.8,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true
        });

        return {
            mesh: new THREE.Points(geo, mat),
            positions,
            speeds,
            count,
            radius
        };
    }

    _updateVisualState() {
        const setPortalOpacity = (op, visible = op > 0.01) => {
            if (!this.stargatePortal) return;
            this.stargatePortal.visible = visible;
            const mats = Array.isArray(this.stargatePortal.material)
                ? this.stargatePortal.material : [this.stargatePortal.material];
            mats.forEach((m) => { if (m) m.opacity = op; });
        };

        switch (this.state) {
            case 'dormant':
                if (this.ringMat) this.ringMat.emissive.setHex(0x000000);
                setPortalOpacity(0.0, false);
                this.gateLight.intensity = 0;
                this.energyParticles.mesh.material.opacity = 0;
                break;

            case 'discovered':
                if (this.ringMat) this.ringMat.emissive.setHex(0x111100);
                setPortalOpacity(0.22, true);
                this.gateLight.intensity = 0.4;
                this.gateLight.color.setHex(0x6688aa);
                this.energyParticles.mesh.material.opacity = 0.12;
                break;

            case 'repairing':
                if (this.ringMat) this.ringMat.emissive.setHex(0x332200);
                setPortalOpacity(0.40, true);
                this.gateLight.intensity = 0.8;
                break;

            case 'charged':
                if (this.ringMat) this.ringMat.emissive.setHex(0x223344);
                setPortalOpacity(0.82, true);
                this.gateLight.intensity = 1.4;
                this.gateLight.color.setHex(0x88dcff);
                this.energyParticles.mesh.material.opacity = 0.35;
                break;

            case 'active':
                if (this.ringMat) this.ringMat.emissive.setHex(0x223344);
                setPortalOpacity(0.95, true);
                this.gateLight.intensity = 2.4;
                this.gateLight.color.setHex(0x88dcff);
                this.energyParticles.mesh.material.opacity = 0.55;
                break;
        }
    }

    setState(state) {
        this.state = state;
        this._updateVisualState();
    }

    update(dt) {
        this.energyPhase += dt;

        // Rotate inner ring (Stargate Ring_02 when active/charged, or fallback ring)
        if (this.stargateInnerRing && this.state !== 'dormant') {
            this.stargateInnerRing.rotation.z += dt * (this.state === 'active' ? 0.25 : 0.08);
        } else if (this.innerRing && this._fallbackGroup) {
            this.innerRing.rotation.z += dt * 0.2;
        }

        // Animate energy particles
        if (this.state !== 'dormant') {
            const pos = this.energyParticles.positions;
            const speeds = this.energyParticles.speeds;

            for (let i = 0; i < this.energyParticles.count; i++) {
                const angle = Math.atan2(pos[i * 3 + 1], pos[i * 3]) + dt * speeds[i];
                const dist = Math.sqrt(pos[i * 3] ** 2 + pos[i * 3 + 1] ** 2);
                pos[i * 3] = Math.cos(angle) * dist;
                pos[i * 3 + 1] = Math.sin(angle) * dist;
                pos[i * 3 + 2] = Math.sin(this.energyPhase * 2 + i) * 1.5;
            }
            this.energyParticles.mesh.geometry.attributes.position.needsUpdate = true;
        }

        // Active gate pulsing
        if (this.state === 'active') {
            if (this.stargatePortal && this.stargatePortal.visible) {
                const op = 0.85 + Math.sin(this.energyPhase * 2.5) * 0.10;
                const mats = Array.isArray(this.stargatePortal.material)
                    ? this.stargatePortal.material : [this.stargatePortal.material];
                mats.forEach((m) => { if (m) m.opacity = op; });
            }
            this.gateLight.intensity = 2.2 + Math.sin(this.energyPhase * 3) * 0.5;
        }

        // Charging animation
        if (this.state === 'charged' && this.ringMat) {
            const pulse = Math.sin(this.energyPhase * 4) * 0.5 + 0.5;
            this.ringMat.emissiveIntensity = 0.3 + pulse * 0.3;
        }
    }

    getPosition() { return this.group.position.clone(); }
    getRadius() { return this.config.radius; }

    distanceTo(point) {
        return this.group.position.distanceTo(point);
    }

    isInApproachRange(point) {
        return this.distanceTo(point) < this.approachRadius;
    }

    isInGateCenter(point) {
        return this.distanceTo(point) < this.config.radius * 0.5;
    }

    removeFromScene() {
        this.scene.remove(this.group);
    }
}

// ── JUMP SEQUENCE ──────────────────────────────────────────

export class JumpSequence {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 5000);
        this.camera.position.set(0, 0, 0);

        this.state = 'idle'; // idle, entering, traveling, chrono-echo, exiting, complete
        this.phase = 0;
        this.duration = 12; // seconds
        this.elapsed = 0;
        this.onComplete = null;
        this.chronoEcho = false;

        this._build();
    }

    _build() {
        // Tunnel walls — elongated cylinder
        const tunnelGeo = new THREE.CylinderGeometry(15, 15, 2000, 32, 1, true);
        this.tunnelMat = new THREE.MeshBasicMaterial({
            color: 0x110800,
            side: THREE.BackSide,
            transparent: true,
            opacity: 0.8
        });
        this.tunnel = new THREE.Mesh(tunnelGeo, this.tunnelMat);
        this.tunnel.rotation.x = Math.PI / 2;
        this.scene.add(this.tunnel);

        // Energy streaks
        this.streaks = this._createStreaks(500);
        this.scene.add(this.streaks.mesh);
        
        // Add Moon in the deep background of the tunnel (so it is visible through the jump sequence)
        this.moon = createMoon(2000);
        this.moon.position.set(0, 0, -8000); // Far ahead in the tunnel
        this.scene.add(this.moon);

        // Golden energy rings along tunnel
        this.rings = [];
        for (let i = 0; i < 20; i++) {
            const ringGeo = new THREE.TorusGeometry(12 + Math.random() * 5, 0.15, 6, 32);
            const ringMat = new THREE.MeshBasicMaterial({
                color: 0xffcc00,
                transparent: true,
                opacity: 0.4,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.position.z = -50 - i * 100;
            ring.rotation.x = Math.random() * 0.3;
            ring.rotation.y = Math.random() * 0.3;
            this.rings.push(ring);
            this.scene.add(ring);
        }

        // Central glow
        const glowGeo = new THREE.SphereGeometry(2, 16, 16);
        const glowMat = new THREE.MeshBasicMaterial({
            color: 0xffeedd,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.centralGlow = new THREE.Mesh(glowGeo, glowMat);
        this.centralGlow.position.z = -1;
        this.scene.add(this.centralGlow);

        // Ambient light inside tunnel
        this.scene.add(new THREE.AmbientLight(0x221100, 0.5));

        // Dynamic light
        this.jumpLight = new THREE.PointLight(0xffcc44, 2, 100);
        this.jumpLight.position.set(0, 0, -5);
        this.scene.add(this.jumpLight);
    }

    _createStreaks(count) {
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 6); // line pairs
        const colors = new Float32Array(count * 6);
        const speeds = [];

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const r = 3 + Math.random() * 12;
            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r;
            const z = -Math.random() * 1000;
            const len = 2 + Math.random() * 8;

            positions[i * 6] = x;
            positions[i * 6 + 1] = y;
            positions[i * 6 + 2] = z;
            positions[i * 6 + 3] = x;
            positions[i * 6 + 4] = y;
            positions[i * 6 + 5] = z + len;

            // Gold/white color
            const brightness = 0.5 + Math.random() * 0.5;
            const isGold = Math.random() > 0.3;
            colors[i * 6] = isGold ? brightness : brightness;
            colors[i * 6 + 1] = isGold ? brightness * 0.8 : brightness;
            colors[i * 6 + 2] = isGold ? brightness * 0.2 : brightness;
            colors[i * 6 + 3] = colors[i * 6] * 0.3;
            colors[i * 6 + 4] = colors[i * 6 + 1] * 0.3;
            colors[i * 6 + 5] = colors[i * 6 + 2] * 0.3;

            speeds.push(50 + Math.random() * 150);
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        return {
            mesh: new THREE.LineSegments(geo, mat),
            positions,
            speeds,
            count
        };
    }

    start(onComplete, chronoEcho = false) {
        this.state = 'entering';
        this.elapsed = 0;
        this.phase = 0;
        this.onComplete = onComplete;
        this.chronoEcho = chronoEcho;
    }

    update(dt, engine) {
        if (this.state === 'idle' || this.state === 'complete') return;

        this.elapsed += dt;
        this.phase = this.elapsed / this.duration;

        // Move streaks toward camera
        const pos = this.streaks.positions;
        for (let i = 0; i < this.streaks.count; i++) {
            const speed = this.streaks.speeds[i] * (1 + this.phase * 3);
            pos[i * 6 + 2] += speed * dt;
            pos[i * 6 + 5] += speed * dt;

            // Wrap around
            if (pos[i * 6 + 2] > 20) {
                const offset = pos[i * 6 + 5] - pos[i * 6 + 2];
                pos[i * 6 + 2] = -800 - Math.random() * 200;
                pos[i * 6 + 5] = pos[i * 6 + 2] + offset;
            }
        }
        this.streaks.mesh.geometry.attributes.position.needsUpdate = true;

        // Move rings toward camera
        for (const ring of this.rings) {
            ring.position.z += (80 + this.phase * 200) * dt;
            ring.rotation.z += dt * 2;
            if (ring.position.z > 20) {
                ring.position.z = -1800 - Math.random() * 200;
            }
        }

        // Camera shake — increases with phase
        const shake = this.phase * 0.3;
        this.camera.position.x = (Math.random() - 0.5) * shake;
        this.camera.position.y = (Math.random() - 0.5) * shake;

        // Central glow pulsing
        this.centralGlow.scale.setScalar(1 + Math.sin(this.elapsed * 5) * 0.3 + this.phase * 2);
        this.centralGlow.material.opacity = 0.3 + this.phase * 0.4;

        // Light intensity
        this.jumpLight.intensity = 2 + this.phase * 5;

        // FOV change
        this.camera.fov = 75 + this.phase * 30;
        this.camera.updateProjectionMatrix();

        // Tunnel color shift
        const hue = 0.08 + this.phase * 0.02; // gold to amber
        this.tunnelMat.color.setHSL(hue, 0.8, 0.05 + this.phase * 0.03);

        // Streak opacity
        this.streaks.mesh.material.opacity = 0.4 + this.phase * 0.5;

        // Phase states
        if (this.phase < 0.1) {
            this.state = 'entering';
        } else if (this.phase < 0.85) {
            this.state = 'traveling';

            // Chrono-echo event at midpoint
            if (this.chronoEcho && this.phase > 0.4 && this.phase < 0.45) {
                // Brief flash and distortion
                if (!this._echoTriggered) {
                    this._echoTriggered = true;
                    engine.flashDamage();
                    UI.notify('ANOMALY', 'Chrono-Echo detected in corridor', 'discovery', 3000);
                }
            }
        } else if (this.phase < 1.0) {
            this.state = 'exiting';
            // White flash at exit
            const exitPhase = (this.phase - 0.85) / 0.15;
            this.centralGlow.scale.setScalar(5 + exitPhase * 50);
            this.centralGlow.material.opacity = 0.5 + exitPhase * 0.5;
        } else {
            this.state = 'complete';
            this._echoTriggered = false;
            if (this.onComplete) {
                this.onComplete();
                this.onComplete = null;
            }
        }

        // Render using engine's composer
        engine.setScene(this.scene, this.camera);
    }

    getState() { return this.state; }
    isActive() { return this.state !== 'idle' && this.state !== 'complete'; }
}

// ── GATE ACTIVATION SEQUENCE ───────────────────────────────

export class GateActivation {
    constructor(gate) {
        this.gate = gate;
        this.phase = 0;
        this.duration = 5;
        this.active = false;
        this.onComplete = null;
    }

    start(onComplete) {
        this.active = true;
        this.phase = 0;
        this.onComplete = onComplete;
        this.gate.setState('charged');
    }

    update(dt) {
        if (!this.active) return;

        this.phase += dt / this.duration;

        // Ramp up gate energy safely across stargate.glb and fallback meshes
        const t = MU.clamp(this.phase, 0, 1);
        if (this.gate.fieldMat) this.gate.fieldMat.opacity = t * 0.2;
        if (this.gate.stargatePortal) {
            this.gate.stargatePortal.visible = true;
            const mats = Array.isArray(this.gate.stargatePortal.material)
                ? this.gate.stargatePortal.material : [this.gate.stargatePortal.material];
            mats.forEach((m) => { if (m) m.opacity = 0.45 + t * 0.5; });
        }
        if (this.gate.gateLight) this.gate.gateLight.intensity = 1 + t * 4;

        // Rings spin faster
        if (this.gate.stargateInnerRing) {
            this.gate.stargateInnerRing.rotation.z += dt * (0.2 + t * 5);
        }
        if (this.gate.innerRing) {
            this.gate.innerRing.rotation.z += dt * (0.2 + t * 5);
        }

        // Node glow intensifies
        if (this.gate.group) {
            this.gate.group.traverse(c => {
                if (c.name && c.name.startsWith('gate-node') && c.material) {
                    c.material.opacity = 0.5 + t * 0.5;
                    c.scale.setScalar(1 + t * 0.5);
                }
            });
        }

        if (this.phase >= 1) {
            this.active = false;
            this.gate.setState('active');
            if (this.onComplete) {
                this.onComplete();
            }
        }
    }

    isActive() { return this.active; }
}
