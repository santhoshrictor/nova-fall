// ═══════════════════════════════════════════════════════════
// NOVA//FALL — World Systems
// Aurelia Skyport, Observatory, Interaction System
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { MathUtils as MU, UI } from '../core/engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ── AURELIA SKYPORT ────────────────────────────────────────

export class AureliaSkyport {
    constructor(scene, position) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.position.copy(position);
        this.group.name = 'aurelia-skyport';
        this.dockingPosition = new THREE.Vector3().copy(position).add(new THREE.Vector3(0, 10, 60));
        this.approachRadius = 120;
        this.dockRadius = 30;
        this.interactable = true;

        this._build();
        scene.add(this.group);
    }

    _build() {
        // Load the new GLB visual model
        const loader = new GLTFLoader();
        loader.load('assets/models/stations/port2.glb', (gltf) => {
            const portModel = gltf.scene;
            
            // Adjust scale to match the existing Skyport bounds (roughly 80-100 units across)
            const box = new THREE.Box3().setFromObject(portModel);
            const size = box.getSize(new THREE.Vector3());
            const maxDimension = Math.max(size.x, size.y, size.z);
            
            const targetSize = 240; // Double the size (was 120) for massive scale
            const scaleFactor = targetSize / maxDimension;
            portModel.scale.setScalar(scaleFactor);
            
            // Center the model
            const center = box.getCenter(new THREE.Vector3());
            portModel.position.sub(center.multiplyScalar(scaleFactor));
            
            // Purge giant cylinder/cone and tame emissive intensity
            portModel.traverse((child) => {
                if (child.isMesh) {
                    const name = child.name.toLowerCase();
                    if (name.includes('cylinder') || name.includes('cone') || name.includes('beam') || name.includes('glare')) {
                        child.visible = false;
                    }
                    if (child.material && child.material.emissiveIntensity > 0.5) {
                        child.material.emissiveIntensity = 0.5;
                    }
                }
            });
            
            this.group.add(portModel);
        }, undefined, (error) => {
            console.error('Error loading port2.glb:', error);
        });

        // Radiant Station Halo Lights — clamped to <= 1.5 to prevent bloom flare blowout
        const mainCyanLight = new THREE.PointLight(0x00f0ff, 1.4, 200);
        mainCyanLight.position.set(0, 25, 0);
        this.group.add(mainCyanLight);

        const goldFillLight = new THREE.PointLight(0xffb833, 1.2, 180);
        goldFillLight.position.set(0, -25, 0);
        this.group.add(goldFillLight);

        const dockLight = new THREE.PointLight(0x00ffaa, 1.5, 100);
        dockLight.position.set(0, 10, 60);
        this.group.add(dockLight);

        // Approach beacon timer
        this.beaconTime = 0;
        this.rotationSpeed = 0.03;
    }

    update(dt) {
        // Slow rotation
        this.group.rotation.y += this.rotationSpeed * dt;

        // Blink beacons
        this.beaconTime += dt;
        const blink = Math.sin(this.beaconTime * 2) > 0.7;
        this.group.traverse(c => {
            if (c.name && c.name.startsWith('beacon')) {
                c.visible = blink;
            }
        });
    }

    getPosition() { return this.group.position.clone(); }
    getDockingPosition() { return this.dockingPosition.clone(); }

    distanceTo(point) { return this.group.position.distanceTo(point); }
    isInApproachRange(point) { return this.distanceTo(point) < this.approachRadius; }
    isInDockRange(point) { return this.distanceTo(point) < this.dockRadius; }

    removeFromScene() { this.scene.remove(this.group); }
}

// ── OBSERVATORY (Player's Base) ────────────────────────────

export class Observatory {
    constructor(scene, position) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'observatory-station';
        this.group.position.copy(position);
        this.interactable = true;
        // Collision radius reduced to 12.0 to eliminate the invisible wall at 63m
        this.collisionRadius = 12.0;
        this.dockingRange = 160.0;
        this.modelLoaded = false;

        this._loadModel();
        scene.add(this.group);
    }

    _loadModel() {
        const loader = new GLTFLoader();
        loader.load(
            'assets/models/stations/observatory.glb',
            (gltf) => {
                const model = gltf.scene;
                const box = new THREE.Box3().setFromObject(model);
                const size = box.getSize(new THREE.Vector3());
                const center = box.getCenter(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);

                const targetSize = 110.0;
                const scale = targetSize / maxDim;
                model.scale.setScalar(scale);
                model.position.copy(center).multiplyScalar(-scale);

                this.group.add(model);
                this.modelLoaded = true;

                const beacon = new THREE.PointLight(0x00ff88, 2.5, 250);
                beacon.position.set(0, 30, 0);
                this.group.add(beacon);
            },
            undefined,
            (err) => {
                console.error('Failed to load assets/models/stations/observatory.glb:', err);
            }
        );
    }

    update(dt) {
        this.group.rotation.y += dt * 0.02;
    }

    getPosition() {
        return this.group.position.clone();
    }

    getDockingPosition() {
        return this.group.position.clone().add(new THREE.Vector3(0, 15, 45));
    }
}

// ── INTERACTION SYSTEM ─────────────────────────────────────

export class InteractionSystem {
    constructor(engine) {
        this.engine = engine;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.interactables = [];
        this.currentTarget = null;
        this.interactionRange = 100;
        this.cooldown = 0;
    }

    register(object, config) {
        this.interactables.push({
            object,
            name: config.name || 'Object',
            action: config.action || 'Interact',
            key: config.key || 'E',
            callback: config.callback,
            range: config.range || this.interactionRange,
            condition: config.condition || (() => true),
            oneShot: config.oneShot || false,
            used: false
        });
    }

    unregister(object) {
        if (!object) return;
        this.interactables = this.interactables.filter(item => item.object !== object);
        if (this.currentTarget && this.currentTarget.object === object) {
            this.currentTarget = null;
            UI.hidePrompt();
        }
    }

    update(dt, shipPosition, camera) {
        if (!shipPosition) return;

        if (this.cooldown > 0) {
            this.cooldown -= dt;
            if (this.currentTarget) {
                this.currentTarget = null;
                UI.hidePrompt();
            }
            return;
        }

        let nearest = null;
        let nearestDist = Infinity;

        for (const item of this.interactables) {
            // Skip any object flagged as not interactable (e.g., Skyport after AI transfer)
            if (item.object && item.object.interactable === false) continue;
            if (item.used && item.oneShot) continue;
            if (!item.condition()) continue;

            const pos = item.object.position
                ? item.object.position
                : (item.object.getPosition
                    ? item.object.getPosition()
                    : null);

            if (!pos) continue;

            const dist = shipPosition.distanceTo(pos);
            if (dist <= item.range && dist < nearestDist) {
                nearest = item;
                nearestDist = dist;
            }
        }

        if (nearest !== this.currentTarget) {
            this.currentTarget = nearest;
            if (nearest) {
                UI.showPrompt(`Press <kbd>${nearest.key}</kbd> to ${nearest.action} — ${nearest.name}`);
            } else {
                UI.hidePrompt();
            }
        }

        // Check for interaction
        if (this.currentTarget && this.engine.input.isPressed(`Key${this.currentTarget.key}`)) {
            this.currentTarget.callback();
            if (this.currentTarget.oneShot) {
                this.currentTarget.used = true;
            }
            UI.hidePrompt();
            this.currentTarget = null;
        }
    }

    clear() {
        this.interactables = [];
        this.currentTarget = null;
        UI.hidePrompt();
    }
}

// ── STATION INTERIOR (UI-based interaction) ────────────────

export class StationInterior {
    constructor(engine, stationName) {
        this.engine = engine;
        this.stationName = stationName;
        this.areas = [];
        this.currentArea = null;
        this.active = false;
    }

    addArea(config) {
        this.areas.push({
            name: config.name,
            description: config.description,
            actions: config.actions || [], // { label, callback }
            npcs: config.npcs || []
        });
    }

    enter(areaName) {
        this.active = true;
        this.currentArea = this.areas.find(a => a.name === areaName) || this.areas[0];
        this._renderUI();
    }

    _renderUI() {
        if (!this.currentArea) return;

        // Use the dialogue panel area for station UI
        const content = document.getElementById('dialogue-text');
        const speaker = document.getElementById('dialogue-speaker');
        const choices = document.getElementById('dialogue-choices');
        const panel = document.getElementById('dialogue-panel');
        const cont = document.getElementById('dialogue-continue');

        speaker.textContent = `${this.stationName} — ${this.currentArea.name}`;
        content.textContent = this.currentArea.description;
        cont.style.display = 'none';

        // Build action buttons
        choices.innerHTML = '';
        for (const action of this.currentArea.actions) {
            const btn = document.createElement('button');
            btn.className = 'dialogue-choice';
            btn.textContent = action.label;
            btn.addEventListener('click', () => {
                action.callback();
            });
            choices.appendChild(btn);
        }

        // Navigation to other areas
        for (const area of this.areas) {
            if (area !== this.currentArea) {
                const btn = document.createElement('button');
                btn.className = 'dialogue-choice';
                btn.textContent = `Go to ${area.name}`;
                btn.addEventListener('click', () => {
                    this.currentArea = area;
                    this._renderUI();
                });
                choices.appendChild(btn);
            }
        }

        // Prominent Undock action button
        const undockBtn = document.createElement('button');
        undockBtn.className = 'holo-button gold';
        undockBtn.style.marginTop = '10px';
        undockBtn.style.width = '100%';
        undockBtn.style.textAlign = 'center';
        undockBtn.textContent = '🚀 LAUNCH SHIP / UNDOCK';
        undockBtn.addEventListener('click', () => {
            this.exit();
            this.engine.emit('undock');
        });
        choices.appendChild(undockBtn);

        panel.classList.add('visible');
    }

    exit() {
        this.active = false;
        document.getElementById('dialogue-panel').classList.remove('visible');
        document.getElementById('dialogue-continue').style.display = '';
    }

    isActive() { return this.active; }
}

// ── ABANDONED RANGER OUTPOST ────────────────────────────────

export class RangerOutpostStation {
    constructor(scene, position) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'ranger-outpost-station';
        this.group.position.copy(position);
        this.interactable = true;
        this.dockingRange = 140.0;
        this.collisionRadius = 32.0;

        this._build();
        scene.add(this.group);
    }

    _build() {
        this.modelGroup = new THREE.Group();
        this.group.add(this.modelGroup);

        // Load assets/models/stations/i.s.f_space_station.glb
        const loader = new GLTFLoader();
        loader.load('assets/models/stations/i.s.f_space_station.glb', (gltf) => {
            const model = gltf.scene;
            model.name = 'ranger-outpost-isf';

            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;

            // Scale to realistic outpost dimensions (~90-110 units across)
            const targetDim = 100.0;
            const scale = targetDim / maxDim;
            model.scale.setScalar(scale);

            // Center pivot accurately
            model.position.sub(center.multiplyScalar(scale));

            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            // Remove procedural placeholder once GLB is loaded
            if (this.proceduralMesh) {
                this.modelGroup.remove(this.proceduralMesh);
                this.proceduralMesh = null;
            }

            this.modelGroup.add(model);
            this.stationModel = model;
        }, undefined, (err) => {
            console.warn('Could not load assets/models/stations/i.s.f_space_station.glb, fallback to procedural:', err);
            this._buildProceduralFallback();
        });

        // Procedural fallback while loading
        this._buildProceduralFallback();

        // Docking Clamps & Amber Guidance Beacon
        this.beaconLight = new THREE.PointLight(0xffaa00, 2.8, 220);
        this.beaconLight.position.set(0, 15, 35);
        this.group.add(this.beaconLight);

        this.time = 0;
    }

    _buildProceduralFallback() {
        if (this.proceduralMesh) return;
        this.proceduralMesh = new THREE.Group();

        // Main cylindrical industrial hub
        const hubGeo = new THREE.CylinderGeometry(14, 16, 45, 12);
        const hubMat = new THREE.MeshStandardMaterial({
            color: 0x2c353d,
            metalness: 0.85,
            roughness: 0.45
        });
        const hub = new THREE.Mesh(hubGeo, hubMat);
        hub.rotation.z = Math.PI / 2;
        this.proceduralMesh.add(hub);

        // Habitation Ring
        const ringGeo = new THREE.TorusGeometry(32, 3.5, 8, 24);
        const ringMat = new THREE.MeshStandardMaterial({
            color: 0x1e2730,
            metalness: 0.9,
            roughness: 0.35
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        this.proceduralMesh.add(ring);

        // Solar Array Wings
        const panelGeo = new THREE.BoxGeometry(65, 0.8, 12);
        const panelMat = new THREE.MeshStandardMaterial({
            color: 0x0a2244,
            metalness: 0.6,
            roughness: 0.2,
            emissive: 0x001833
        });
        const panel1 = new THREE.Mesh(panelGeo, panelMat);
        panel1.position.set(0, 26, 0);
        this.proceduralMesh.add(panel1);

        const panel2 = new THREE.Mesh(panelGeo, panelMat);
        panel2.position.set(0, -26, 0);
        this.proceduralMesh.add(panel2);

        this.modelGroup.add(this.proceduralMesh);
    }

    update(dt) {
        this.group.rotation.y += dt * 0.03;
        this.time += dt;
        if (this.beaconLight) {
            this.beaconLight.intensity = 1.8 + Math.sin(this.time * 4) * 0.7;
        }
    }

    getPosition() {
        return this.group.position.clone();
    }

    getDockingPosition() {
        return this.group.position.clone().add(new THREE.Vector3(0, 15, 45));
    }
}

// ── COMMUNICATION RELAY SATELLITE ──────────────────────────

export class CommunicationRelaySatellite {
    constructor(scene, position) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'communication-relay-satellite';
        this.group.position.copy(position);
        this.initialPosition = position.clone();
        
        // Designated Glowing Orbital Target Bracket (radius: 22 units)
        this.targetSlot = position.clone().add(new THREE.Vector3(50, 15, -40));
        this.slotRadius = 22.0;
        this.velocity = new THREE.Vector3();
        
        this.interactable = true;
        this.aligned = false;
        this.inAlignmentSlot = false;
        this.remotePiloting = false;
        this.energized = false;
        this.time = 0;
        this.shockwaveActive = false;
        this.shockwaveProgress = 0;

        this._build();
        this._buildOrbitalBracket();
        scene.add(this.group);
    }

    _build() {
        this.satelliteModelGroup = new THREE.Group();
        this.group.add(this.satelliteModelGroup);

        // Load assets/models/stations/satellite.glb
        const loader = new GLTFLoader();
        loader.load('assets/models/stations/satellite.glb', (gltf) => {
            const model = gltf.scene;
            model.name = 'satellite-glb';

            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;

            // Scaled to 26 units (visibly larger than the 13.5 unit player ship)
            const targetSize = 26.0;
            const scale = targetSize / maxDim;
            model.scale.setScalar(scale);
            model.position.copy(center).multiplyScalar(-scale);

            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            // Remove procedural placeholder if present
            if (this.proceduralMesh) {
                this.satelliteModelGroup.remove(this.proceduralMesh);
                this.proceduralMesh = null;
            }

            this.satelliteModelGroup.add(model);
            this.satelliteGLB = model;
            this.modelLoaded = true;
        }, undefined, (err) => {
            console.warn('Could not load assets/models/stations/satellite.glb, using procedural satellite:', err);
            this._buildProceduralFallback();
        });

        // Create fallback immediately so satellite is never invisible
        this._buildProceduralFallback();

        // Warning / Status Beacon
        this.beaconLight = new THREE.PointLight(0xff3300, 2.8, 120);
        this.beaconLight.position.set(0, 4, 0);
        this.group.add(this.beaconLight);

        // Signal Aura Rings (pulsing when online)
        const ringGeo = new THREE.RingGeometry(8, 10, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        this.signalPulse = new THREE.Mesh(ringGeo, ringMat);
        this.signalPulse.position.set(0, 0, 9);
        this.group.add(this.signalPulse);
    }

    _buildProceduralFallback() {
        if (this.proceduralMesh) return;
        this.proceduralMesh = new THREE.Group();

        // Satellite Bus Body
        const bodyGeo = new THREE.BoxGeometry(6, 6, 8);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0xdaa520,
            metalness: 0.95,
            roughness: 0.25
        });
        const bus = new THREE.Mesh(bodyGeo, bodyMat);
        this.proceduralMesh.add(bus);

        // Parabolic Dish
        const dishGeo = new THREE.SphereGeometry(7, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.35);
        const dishMat = new THREE.MeshStandardMaterial({
            color: 0xe0e8f0,
            metalness: 0.9,
            roughness: 0.2,
            side: THREE.DoubleSide
        });
        const dish = new THREE.Mesh(dishGeo, dishMat);
        dish.rotation.x = Math.PI;
        dish.position.set(0, 0, 7);
        this.proceduralMesh.add(dish);

        // Solar Wings
        const solarGeo = new THREE.BoxGeometry(26, 0.4, 5);
        const solarMat = new THREE.MeshStandardMaterial({
            color: 0x0a1e3f,
            metalness: 0.8,
            roughness: 0.2,
            emissive: 0x002255
        });
        const wings = new THREE.Mesh(solarGeo, solarMat);
        this.proceduralMesh.add(wings);

        this.satelliteModelGroup.add(this.proceduralMesh);
    }

    _buildOrbitalBracket() {
        // Glowing Orbital Target Bracket (radius: 25 units)
        this.bracketGroup = new THREE.Group();
        this.bracketGroup.name = 'satellite-orbital-target-bracket';
        this.bracketGroup.position.copy(this.targetSlot);

        // 1. Sleek Holographic Docking Crosshair Reticle (No spherical placeholder mesh)
        const reticleGeo = new THREE.RingGeometry(this.slotRadius * 0.35, this.slotRadius * 0.38, 32);
        this.bracketMat = new THREE.MeshBasicMaterial({
            color: 0x00d4ff,
            transparent: true,
            opacity: 0.5,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        this.bracketSphere = new THREE.Mesh(reticleGeo, this.bracketMat);
        this.bracketSphere.rotation.x = Math.PI / 2;
        this.bracketGroup.add(this.bracketSphere);

        // 2. Equatorial Rotating Target Ring
        const ringGeo = new THREE.RingGeometry(this.slotRadius - 1.2, this.slotRadius + 1.2, 48);
        this.bracketRingMat = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.65,
            blending: THREE.AdditiveBlending
        });
        this.bracketRing = new THREE.Mesh(ringGeo, this.bracketRingMat);
        this.bracketRing.rotation.x = Math.PI / 2;
        this.bracketGroup.add(this.bracketRing);

        // 3. Central Alignment Reticle Beacon
        const centerGeo = new THREE.OctahedronGeometry(3.5, 0);
        this.centerBeaconMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            wireframe: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        this.centerBeacon = new THREE.Mesh(centerGeo, this.centerBeaconMat);
        this.bracketGroup.add(this.centerBeacon);

        // 4. Bracket Light
        this.bracketLight = new THREE.PointLight(0x00d4ff, 2.0, 90);
        this.bracketGroup.add(this.bracketLight);

        this.scene.add(this.bracketGroup);
    }

    applyRemotePiloting(dx, dy, dz, dt) {
        if (this.aligned) return;
        this.remotePiloting = true;

        // If called with (dx, dz, dt) legacy signature
        if (dt === undefined) {
            dt = dz;
            dz = dy;
            dy = 0;
        }

        const accel = 42.0;
        const maxSpeed = 38.0;
        const drag = 0.90;

        if (dx !== 0 || dy !== 0 || dz !== 0) {
            this.velocity.x += dx * accel * dt;
            this.velocity.y += dy * accel * dt;
            this.velocity.z += dz * accel * dt;
            if (this.velocity.length() > maxSpeed) {
                this.velocity.normalize().multiplyScalar(maxSpeed);
            }
        }

        this.group.position.addScaledVector(this.velocity, dt);
        this.velocity.multiplyScalar(Math.pow(drag, dt * 60.0));

        // Smooth flight banking and pitch tilt
        const targetRoll = -dx * 0.35;
        const targetPitch = dz * 0.35;
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, targetRoll, dt * 6.0);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, targetPitch, dt * 6.0);
    }

    energize() {
        if (this.energized) return;
        this.energized = true;
        this.aligned = true;
        this.remotePiloting = false;

        // Turn beacon cyan & restore stability
        this.beaconLight.color.setHex(0x00ffff);
        this.beaconLight.intensity = 4.0;

        // Hide or lock bracket into aligned state
        if (this.bracketMat) {
            this.bracketMat.color.setHex(0x00ff88);
            this.bracketRingMat.color.setHex(0x00ff88);
            this.centerBeaconMat.color.setHex(0x00ff88);
        }

        // Initialize Expansive Spherical Shockwave Animation radiating across the system
        this.shockwaveActive = true;
        this.shockwaveProgress = 0;

        const shockGeo = new THREE.SphereGeometry(1, 32, 24);
        const shockMat = new THREE.MeshBasicMaterial({
            color: 0x44ddff,
            wireframe: true,
            transparent: true,
            opacity: 0.95,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.shockwaveMesh = new THREE.Mesh(shockGeo, shockMat);
        this.shockwaveMesh.position.copy(this.group.position);
        this.scene.add(this.shockwaveMesh);

        // Secondary inner energetic shock core
        const coreGeo = new THREE.SphereGeometry(0.8, 24, 18);
        const coreMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.85,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.shockwaveCore = new THREE.Mesh(coreGeo, coreMat);
        this.shockwaveCore.position.copy(this.group.position);
        this.scene.add(this.shockwaveCore);
    }

    update(dt) {
        this.time += dt;

        // Check distance to designated orbital bracket (radius 25 units)
        const distToSlot = this.group.position.distanceTo(this.targetSlot);
        this.inAlignmentSlot = distToSlot <= this.slotRadius;

        // Update target bracket visual state
        if (this.bracketGroup) {
            this.bracketRing.rotation.z += dt * (this.inAlignmentSlot ? 3.0 : 0.8);
            this.centerBeacon.rotation.x += dt * 1.2;
            this.centerBeacon.rotation.y += dt * 1.5;

            if (this.inAlignmentSlot) {
                // Bracket locked in slot: bright energetic green
                this.bracketMat.color.setHex(0x00ff66);
                this.bracketRingMat.color.setHex(0x00ffaa);
                this.centerBeaconMat.color.setHex(0x00ff88);
                this.bracketMat.opacity = 0.6 + Math.sin(this.time * 8.0) * 0.25;
                this.bracketLight.color.setHex(0x00ff66);
                this.bracketLight.intensity = 3.5;
            } else {
                // Pending alignment: cyan/blue scanner pulse
                this.bracketMat.color.setHex(0x00d4ff);
                this.bracketRingMat.color.setHex(0x00ffff);
                this.centerBeaconMat.color.setHex(0x00f0ff);
                this.bracketMat.opacity = 0.35 + Math.sin(this.time * 3.0) * 0.15;
                this.bracketLight.color.setHex(0x00d4ff);
                this.bracketLight.intensity = 2.0;
            }
        }

        if (!this.aligned) {
            if (!this.remotePiloting) {
                // Drifting out-of-orbit tumble when not being piloted
                this.group.rotation.x += dt * 0.25;
                this.group.rotation.y += dt * 0.35;
                this.group.rotation.z += dt * 0.15;
            }
            this.beaconLight.color.setHex(this.inAlignmentSlot ? 0x00ff88 : 0xff3300);
            this.beaconLight.intensity = Math.sin(this.time * 6) > 0 ? 2.5 : 0.2;
            if (this.signalPulse) this.signalPulse.material.opacity = 0;
        } else {
            // Stabilized smooth orbital tracking
            this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, dt * 2.0);
            this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, dt * 2.0);
            this.group.rotation.y += dt * 0.08;

            this.beaconLight.color.setHex(0x00f0ff);
            this.beaconLight.intensity = 2.0 + Math.sin(this.time * 2.5) * 0.5;

            // Pulsing transmission ring
            if (this.signalPulse) {
                const s = 1.0 + (this.time % 2.0) * 1.5;
                this.signalPulse.scale.set(s, s, s);
                this.signalPulse.material.opacity = Math.max(0, 0.8 - (this.time % 2.0) * 0.4);
            }
        }

        // Animate expansive spherical pulse shockwave animation
        if (this.shockwaveActive && this.shockwaveMesh) {
            this.shockwaveProgress += dt * 0.25; // 4 seconds total expansion
            const p = this.shockwaveProgress;
            // Exponential expansion from 10 to 12,000 units
            const currentRadius = 10.0 + Math.pow(p, 2.2) * 12000.0;
            this.shockwaveMesh.scale.setScalar(currentRadius);
            this.shockwaveCore.scale.setScalar(currentRadius * 0.85);

            const alpha = Math.max(0, 1.0 - p);
            this.shockwaveMesh.material.opacity = alpha * 0.85;
            this.shockwaveCore.material.opacity = alpha * 0.65;

            if (p >= 1.0) {
                this.shockwaveActive = false;
                this.scene.remove(this.shockwaveMesh);
                this.scene.remove(this.shockwaveCore);
                this.shockwaveMesh = null;
                this.shockwaveCore = null;
            }
        }
    }

    align() {
        this.energize();
    }

    getPosition() {
        return this.group.position.clone();
    }

    getSlotPosition() {
        return this.targetSlot.clone();
    }
}

export { CommunicationRelaySatellite as RelaySatellite };
