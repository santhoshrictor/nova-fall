// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Jumpchain System
// Gate mechanics, repair puzzle, jump sequence
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { MathUtils as MU, UI } from '../core/engine.js';
import { createMoon } from '../world/space.js?v=20261224-12';

// ── JUMPCHAIN GATE ─────────────────────────────────────────

export class JumpchainGate {
    constructor(scene, position, config = {}) {
        this.scene = scene;
        this.config = {
            name: 'Unknown Gate',
            radius: 30,
            state: 'dormant', // dormant, discovered, repairing, charged, active
            destination: null,
            ...config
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

        // Main ring structure
        const ringGeo = new THREE.TorusGeometry(r, r * 0.06, 8, 64);
        this.ringMat = new THREE.MeshStandardMaterial({
            color: 0x334455,
            metalness: 0.9,
            roughness: 0.3,
            emissive: 0x000000
        });
        this.ring = new THREE.Mesh(ringGeo, this.ringMat);
        this.group.add(this.ring);

        // Inner detail ring
        const innerRingGeo = new THREE.TorusGeometry(r * 0.85, r * 0.03, 6, 64);
        const innerRingMat = new THREE.MeshStandardMaterial({
            color: 0x445566,
            metalness: 0.8,
            roughness: 0.4,
            emissive: 0x111122
        });
        this.innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
        this.group.add(this.innerRing);

        // Structural supports (4 pylons)
        for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2;
            const pylonGeo = new THREE.BoxGeometry(r * 0.04, r * 0.2, r * 0.12);
            const pylon = new THREE.Mesh(pylonGeo, this.ringMat);
            pylon.position.set(
                Math.cos(angle) * r,
                Math.sin(angle) * r,
                0
            );
            pylon.lookAt(this.group.position);
            this.group.add(pylon);

            // Pylon energy nodes
            const nodeGeo = new THREE.SphereGeometry(r * 0.03, 8, 8);
            this.nodeMat = new THREE.MeshBasicMaterial({
                color: 0x443300,
                transparent: true,
                opacity: 0.5,
                blending: THREE.AdditiveBlending
            });
            const node = new THREE.Mesh(nodeGeo, this.nodeMat.clone());
            node.position.copy(pylon.position);
            node.name = `gate-node-${i}`;
            this.group.add(node);
        }

        // Energy field (dormant - invisible, active - visible)
        const fieldGeo = new THREE.CircleGeometry(r * 0.82, 32);
        this.fieldMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.field = new THREE.Mesh(fieldGeo, this.fieldMat);
        this.group.add(this.field);

        // Energy particles inside gate
        this.energyParticles = this._createEnergyParticles(r);
        this.group.add(this.energyParticles.mesh);

        // Gate light
        this.gateLight = new THREE.PointLight(0xe8f4ff, 0, r * 3);
        this.group.add(this.gateLight);

        // Approach detection sphere (invisible)
        this.approachRadius = r * 3;

        // Update visual state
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
        switch (this.state) {
            case 'dormant':
                this.ringMat.emissive.setHex(0x000000);
                this.fieldMat.opacity = 0;
                this.gateLight.intensity = 0;
                this.energyParticles.mesh.material.opacity = 0;
                break;

            case 'discovered':
                this.ringMat.emissive.setHex(0x111100);
                this.fieldMat.opacity = 0;
                this.gateLight.intensity = 0.3;
                this.gateLight.color.setHex(0x665500);
                this.energyParticles.mesh.material.opacity = 0.1;
                // Nodes glow dimly
                this.group.traverse(c => {
                    if (c.name && c.name.startsWith('gate-node')) {
                        c.material.color.setHex(0x665500);
                        c.material.opacity = 0.5;
                    }
                });
                break;

            case 'repairing':
                this.ringMat.emissive.setHex(0x332200);
                break;

            case 'charged':
                this.ringMat.emissive.setHex(0x223344);
                this.fieldMat.opacity = 0.05;
                this.gateLight.intensity = 1;
                this.gateLight.color.setHex(0xe8f4ff);
                this.energyParticles.mesh.material.opacity = 0.3;
                this.group.traverse(c => {
                    if (c.name && c.name.startsWith('gate-node')) {
                        c.material.color.setHex(0xffffff);
                        c.material.opacity = 0.8;
                    }
                });
                break;

            case 'active':
                this.ringMat.emissive.setHex(0x223344);
                this.fieldMat.opacity = 0.15;
                this.gateLight.intensity = 2;
                this.gateLight.color.setHex(0xe8f4ff);
                this.energyParticles.mesh.material.opacity = 0.5;
                this.group.traverse(c => {
                    if (c.name && c.name.startsWith('gate-node')) {
                        c.material.color.setHex(0xffffff);
                        c.material.opacity = 1;
                    }
                });
                break;
        }
    }

    setState(state) {
        this.state = state;
        this._updateVisualState();
    }

    update(dt) {
        this.energyPhase += dt;

        // Rotate inner ring
        this.innerRing.rotation.z += dt * 0.2;

        // Animate energy particles
        if (this.state !== 'dormant') {
            const pos = this.energyParticles.positions;
            const speeds = this.energyParticles.speeds;
            const r = this.energyParticles.radius;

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
            this.fieldMat.opacity = 0.1 + Math.sin(this.energyPhase * 2) * 0.05;
            this.gateLight.intensity = 2 + Math.sin(this.energyPhase * 3) * 0.5;
        }

        // Charging animation
        if (this.state === 'charged') {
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

        // Ramp up gate energy
        const t = MU.clamp(this.phase, 0, 1);
        this.gate.fieldMat.opacity = t * 0.2;
        this.gate.gateLight.intensity = 1 + t * 4;

        // Rings spin faster
        this.gate.innerRing.rotation.z += dt * (0.2 + t * 5);

        // Node glow intensifies
        this.gate.group.traverse(c => {
            if (c.name && c.name.startsWith('gate-node')) {
                c.material.opacity = 0.5 + t * 0.5;
                c.scale.setScalar(1 + t * 0.5);
            }
        });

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
