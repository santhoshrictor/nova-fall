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
        this.landingPadLocal = new THREE.Vector3(0, 18, 52);
        this.dockingPosition = new THREE.Vector3().copy(position).add(this.landingPadLocal);
        this.approachRadius = 320;
        this.dockRadius = 260;
        this.interactable = true;

        this._build();
        scene.add(this.group);
    }

    _build() {
        // Load the new GLB visual model
        const loader = new GLTFLoader();
        loader.load('assets/models/stations/port2.glb', (gltf) => {
            const portModel = gltf.scene;
            
            const box = new THREE.Box3().setFromObject(portModel);
            const size = box.getSize(new THREE.Vector3());
            const maxDimension = Math.max(size.x, size.y, size.z);
            
            const targetSize = 340; // Monumental scale relative to 13.5u ship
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

            // Bind landing position onto the built-in Skyport deck inside the GLB model
            portModel.updateMatrixWorld(true);
            const scaledBox = new THREE.Box3().setFromObject(portModel);
            this.landingPadLocal.set(0, scaledBox.max.y * 0.28 + 3.0, scaledBox.max.z * 0.42);
        }, undefined, (error) => {
            console.error('Error loading port2.glb:', error);
        });

        // Radiant Station Halo Lights — clamped to <= 1.5 to prevent bloom flare blowout
        const mainCyanLight = new THREE.PointLight(0x00f0ff, 1.4, 240);
        mainCyanLight.position.set(0, 35, 0);
        this.group.add(mainCyanLight);

        const goldFillLight = new THREE.PointLight(0xffb833, 1.2, 220);
        goldFillLight.position.set(0, -35, 0);
        this.group.add(goldFillLight);

        // Approach beacon timer
        this.beaconTime = 0;
        this.rotationSpeed = 0.018;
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
    getLandingPadWorldPos() {
        return this.group.localToWorld(this.landingPadLocal.clone());
    }
    getLandingApproachWorldPos() {
        return this.group.localToWorld(this.landingPadLocal.clone().add(new THREE.Vector3(0, 26, 48)));
    }
    getDockingPosition() { return this.getLandingPadWorldPos(); }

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
        this.collisionRadius = 35.0;
        this.dockingRange = 220.0;
        this.landingPadLocal = new THREE.Vector3(0, 18, 42);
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

                const targetSize = 240.0;
                const scale = targetSize / maxDim;
                model.scale.setScalar(scale);
                model.position.copy(center).multiplyScalar(-scale);

                this.group.add(model);
                this.modelLoaded = true;

                // Target built-in upper Observatory deck
                model.updateMatrixWorld(true);
                const scaledBox = new THREE.Box3().setFromObject(model);
                this.landingPadLocal.set(0, scaledBox.max.y * 0.35 + 3.0, scaledBox.max.z * 0.38);

                const beacon = new THREE.PointLight(0x00ff88, 2.5, 300);
                beacon.position.set(0, 40, 0);
                this.group.add(beacon);
            },
            undefined,
            (err) => {
                console.error('Failed to load assets/models/stations/observatory.glb:', err);
            }
        );
    }

    update(dt) {
        this.group.rotation.y += dt * 0.015;
    }

    getPosition() {
        return this.group.position.clone();
    }

    getLandingPadWorldPos() {
        return this.group.localToWorld(this.landingPadLocal.clone());
    }

    getLandingApproachWorldPos() {
        return this.group.localToWorld(this.landingPadLocal.clone().add(new THREE.Vector3(0, 24, 42)));
    }

    getDockingPosition() {
        return this.getLandingPadWorldPos();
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
                const dispKey = String(nearest.key || 'E').replace(/^Key/, '');
                UI.showPrompt(`Press <kbd>${dispKey}</kbd> to ${nearest.action} — ${nearest.name}`);
            } else {
                UI.hidePrompt();
            }
        }

        // Check for interaction (supports both 'E' and 'KeyE')
        if (this.currentTarget) {
            const k = String(this.currentTarget.key || 'E');
            const code = k.startsWith('Key') ? k : `Key${k}`;
            if (this.engine.input.isPressed(code)) {
                this.currentTarget.callback();
                if (this.currentTarget.oneShot) {
                    this.currentTarget.used = true;
                }
                UI.hidePrompt();
                this.currentTarget = null;
            }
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
        this.dockingRange = 240.0;
        this.collisionRadius = 42.0;
        this.landingPadLocal = new THREE.Vector3(0, 12, 48);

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

            // Scale up to monumental station dimensions (~280 units across)
            const targetDim = 280.0;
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

            // Locate the built-in circular landing deck inside i.s.f_space_station.glb (Cylinder018_demirzmn_0 / Cylinder018)
            model.updateMatrixWorld(true);
            const builtInDeck = model.getObjectByName('Cylinder018_demirzmn_0') || model.getObjectByName('Cylinder018');
            if (builtInDeck) {
                const deckBox = new THREE.Box3().setFromObject(builtInDeck);
                const deckCenter = deckBox.getCenter(new THREE.Vector3());
                // Convert from world/model space into this.group local coordinates
                const localTarget = this.group.worldToLocal(new THREE.Vector3(deckCenter.x, deckBox.max.y + 3.2, deckCenter.z));
                this.landingPadLocal.copy(localTarget);
            }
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
        this.group.rotation.y += dt * 0.015;
        this.time += dt;
        if (this.beaconLight) {
            this.beaconLight.intensity = 1.8 + Math.sin(this.time * 4) * 0.7;
        }
    }

    getPosition() {
        return this.group.position.clone();
    }

    getLandingPadWorldPos() {
        return this.group.localToWorld(this.landingPadLocal.clone());
    }

    getLandingApproachWorldPos() {
        return this.group.localToWorld(this.landingPadLocal.clone().add(new THREE.Vector3(0, 26, 48)));
    }

    getDockingPosition() {
        return this.getLandingPadWorldPos();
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
        
        // Designated Glowing Orbital Target Bracket (clear visual orbit slot)
        this.targetSlot = position.clone().add(new THREE.Vector3(75, 16, -75));
        this.slotRadius = 24.0;
        this.velocity = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion();
        this._tempQ = new THREE.Quaternion();
        this._tempV = new THREE.Vector3();
        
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
        // Multi-angle 3D Orbital Target Bracket + Beacon + Sightline (visible from every angle)
        this.bracketGroup = new THREE.Group();
        this.bracketGroup.name = 'satellite-orbital-target-bracket';
        this.bracketGroup.position.copy(this.targetSlot);

        // 1. Primary 3D Equatorial Torus Ring (always visible edge-on too)
        const mainTorusGeo = new THREE.TorusGeometry(this.slotRadius, 0.75, 12, 56);
        this.bracketMat = new THREE.MeshBasicMaterial({
            color: 0x00d4ff,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending
        });
        this.bracketSphere = new THREE.Mesh(mainTorusGeo, this.bracketMat);
        this.bracketSphere.rotation.x = Math.PI / 2;
        this.bracketGroup.add(this.bracketSphere);

        // 2. Vertical Gyro Torus Ring so target depth is unmistakable from behind satellite
        const gyroTorusGeo = new THREE.TorusGeometry(this.slotRadius * 0.78, 0.55, 10, 48);
        this.bracketRingMat = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending
        });
        this.bracketRing = new THREE.Mesh(gyroTorusGeo, this.bracketRingMat);
        this.bracketGroup.add(this.bracketRing);

        // 3. Tall Vertical Glowing Orbit Beacon Column
        const pillarGeo = new THREE.CylinderGeometry(1.1, 1.1, 150, 12, 1, true);
        this.beaconPillarMat = new THREE.MeshBasicMaterial({
            color: 0x00e5ff,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.beaconPillar = new THREE.Mesh(pillarGeo, this.beaconPillarMat);
        this.bracketGroup.add(this.beaconPillar);

        // 4. Central Alignment Reticle Core
        const centerGeo = new THREE.OctahedronGeometry(4.8, 0);
        this.centerBeaconMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            wireframe: true,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending
        });
        this.centerBeacon = new THREE.Mesh(centerGeo, this.centerBeaconMat);
        this.bracketGroup.add(this.centerBeacon);

        // 5. Bracket Light
        this.bracketLight = new THREE.PointLight(0x00d4ff, 2.5, 120);
        this.bracketGroup.add(this.bracketLight);

        this.scene.add(this.bracketGroup);

        // 6. Direct glowing guide line from Satellite -> Orbital Target Slot
        const linePositions = new Float32Array([
            this.group.position.x, this.group.position.y, this.group.position.z,
            this.targetSlot.x, this.targetSlot.y, this.targetSlot.z
        ]);
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
        this.guideLineMat = new THREE.LineBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending
        });
        this.guideLine = new THREE.Line(lineGeo, this.guideLineMat);
        this.scene.add(this.guideLine);
    }

    getForward() {
        return new THREE.Vector3(0, 0, -1).applyQuaternion(this.quaternion).normalize();
    }

    getRight() {
        return new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion).normalize();
    }

    getUp() {
        return new THREE.Vector3(0, 1, 0).applyQuaternion(this.quaternion).normalize();
    }

    initRemotePiloting() {
        this.remotePiloting = true;
        this.velocity.set(0, 0, 0);

        // Face satellite cleanly toward the orbital target slot with level horizon
        const lookMat = new THREE.Matrix4().lookAt(
            this.group.position,
            this.targetSlot,
            new THREE.Vector3(0, 1, 0)
        );
        this.quaternion.setFromRotationMatrix(lookMat).normalize();
        this.group.quaternion.copy(this.quaternion);
    }

    applyShipControls(dt, input) {
        if (this.aligned || !input) return;
        this.remotePiloting = true;

        // Gentle, easy ship-identical controls (NO Boost)
        const thrustPower = 30.0;
        const maxSpeed = 28.0;
        const brakePower = 48.0;
        const rotationSpeed = 1.45;
        const dampening = 0.92;

        // Mouse look steering (same Explorer mode feel as ship)
        if (input.pointerLocked) {
            const sensitivity = 0.0018 * rotationSpeed;
            this._tempQ.setFromAxisAngle(this.getRight(), -input.mouse.dy * sensitivity);
            this.quaternion.premultiply(this._tempQ);
            this._tempQ.setFromAxisAngle(this.getUp(), -input.mouse.dx * sensitivity);
            this.quaternion.premultiply(this._tempQ);
        }

        // Auto-level roll just like Ship Explorer mode so controls never flip upside-down
        const worldUp = new THREE.Vector3(0, 1, 0);
        const satUp = this.getUp();
        const satFwd = this.getForward();
        const desiredUp = worldUp.clone().sub(satFwd.clone().multiplyScalar(worldUp.dot(satFwd)));
        if (desiredUp.lengthSq() > 0.001) {
            desiredUp.normalize();
            const rollCorrection = satUp.clone().cross(desiredUp).dot(satFwd);
            this._tempQ.setFromAxisAngle(satFwd, rollCorrection * dt * 2.5);
            this.quaternion.premultiply(this._tempQ);
        }
        this.quaternion.normalize();

        const forward = this.getForward();
        const right = this.getRight();

        let thrust = 0;
        let lateralX = 0;

        if (input.isDown('KeyW') || input.isDown('ArrowUp')) thrust += 1;
        if (input.isDown('KeyS') || input.isDown('ArrowDown')) thrust -= 0.85;
        if (input.isDown('KeyA') || input.isDown('ArrowLeft')) lateralX -= 0.85;
        if (input.isDown('KeyD') || input.isDown('ArrowRight')) lateralX += 0.85;

        const force = thrustPower * dt;
        this.velocity.addScaledVector(forward, thrust * force);
        this.velocity.addScaledVector(right, lateralX * force);

        // Space brake (stops smoothly)
        if (input.isDown('Space')) {
            const speed = this.velocity.length();
            if (speed > 0.1) {
                this._tempV.copy(this.velocity).normalize().multiplyScalar(-brakePower * dt);
                this.velocity.add(this._tempV);
                if (this.velocity.dot(this._tempV) > 0) {
                    this.velocity.set(0, 0, 0);
                }
            }
        }

        // Clamp gentle easy max speed (no boost)
        if (this.velocity.length() > maxSpeed) {
            this.velocity.normalize().multiplyScalar(maxSpeed);
        }

        // Apply position + crisp dampening so satellite doesn't drift wildly
        this.group.position.addScaledVector(this.velocity, dt);
        this.velocity.multiplyScalar(Math.pow(dampening, dt * 60.0));
        this.group.quaternion.copy(this.quaternion);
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
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, targetPitch ? targetRoll : 0, dt * 6.0);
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

        // Hide guide line once locked in
        if (this.guideLine) {
            this.scene.remove(this.guideLine);
            this.guideLine = null;
        }

        // Hide or lock bracket into aligned state
        if (this.bracketMat) {
            this.bracketMat.color.setHex(0x00ff88);
            this.bracketRingMat.color.setHex(0x00ff88);
            this.centerBeaconMat.color.setHex(0x00ff88);
            if (this.beaconPillarMat) this.beaconPillarMat.color.setHex(0x00ff88);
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
            this.bracketRing.rotation.y += dt * (this.inAlignmentSlot ? 2.8 : 0.9);
            this.centerBeacon.rotation.x += dt * 1.2;
            this.centerBeacon.rotation.y += dt * 1.5;

            if (this.inAlignmentSlot) {
                // Bracket locked in slot: bright energetic green
                this.bracketMat.color.setHex(0x00ff66);
                this.bracketRingMat.color.setHex(0x00ffaa);
                this.centerBeaconMat.color.setHex(0x00ff88);
                if (this.beaconPillarMat) {
                    this.beaconPillarMat.color.setHex(0x00ff66);
                    this.beaconPillarMat.opacity = 0.45;
                }
                this.bracketMat.opacity = 0.75 + Math.sin(this.time * 8.0) * 0.2;
                this.bracketLight.color.setHex(0x00ff66);
                this.bracketLight.intensity = 3.5;
            } else {
                // Pending alignment: cyan/blue scanner pulse
                this.bracketMat.color.setHex(0x00d4ff);
                this.bracketRingMat.color.setHex(0x00ffff);
                this.centerBeaconMat.color.setHex(0x00f0ff);
                if (this.beaconPillarMat) {
                    this.beaconPillarMat.color.setHex(0x00e5ff);
                    this.beaconPillarMat.opacity = 0.28 + Math.sin(this.time * 3.0) * 0.08;
                }
                this.bracketMat.opacity = 0.65 + Math.sin(this.time * 3.0) * 0.15;
                this.bracketLight.color.setHex(0x00d4ff);
                this.bracketLight.intensity = 2.5;
            }
        }

        // Update live guide beam from satellite to orbit slot
        if (this.guideLine && this.guideLine.geometry) {
            const attr = this.guideLine.geometry.attributes.position;
            attr.setXYZ(0, this.group.position.x, this.group.position.y, this.group.position.z);
            attr.setXYZ(1, this.targetSlot.x, this.targetSlot.y, this.targetSlot.z);
            attr.needsUpdate = true;
            this.guideLineMat.color.setHex(this.inAlignmentSlot ? 0x00ff88 : 0x00f0ff);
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

// ── DYSON SOLAR COLLECTOR POWER PLANT ──────────────────────

export class SolarPowerPlant {
    constructor(scene, position, config = {}) {
        this.scene = scene;
        this.config = {
            id: 'alpha',
            name: 'SOLAR COLLECTOR ALPHA',
            miniGameType: 'mirrors',
            ...config
        };
        this.group = new THREE.Group();
        this.group.name = `solar-power-plant-${this.config.id}`;
        this.group.position.copy(position);
        this.activated = false;
        this.interactable = true;
        this.time = 0;

        this._build();
        scene.add(this.group);
    }

    _build() {
        this.modelGroup = new THREE.Group();
        this.group.add(this.modelGroup);

        const loader = new GLTFLoader();
        loader.load('assets/models/stations/solar_power_plant.glb', (gltf) => {
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 96.0 / maxDim; // Double Vesper scale for unmistakable orbital presence
            model.scale.setScalar(scale);
            model.position.copy(center).multiplyScalar(-scale);

            model.traverse((child) => {
                if (child.isMesh && child.material) {
                    child.material = child.material.clone();
                    if (child.material.emissiveIntensity !== undefined && child.material.emissiveIntensity > 1) {
                        child.material.userData.baseEmissive = child.material.emissiveIntensity;
                        child.material.emissiveIntensity = 0.25; // Dim until activated
                    }
                }
            });

            if (this.fallbackRing) {
                this.modelGroup.remove(this.fallbackRing);
                this.fallbackRing = null;
            }
            this.modelGroup.add(model);
            this.plantModel = model;
        }, undefined, (err) => {
            console.warn('Could not load solar_power_plant.glb:', err);
        });

        // Subtle placeholder beacon ring while GLB streams
        const fbGeo = new THREE.TorusGeometry(26, 2, 10, 32);
        const fbMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.65 });
        this.fallbackRing = new THREE.Mesh(fbGeo, fbMat);
        this.fallbackRing.rotation.x = Math.PI / 2;
        this.modelGroup.add(this.fallbackRing);

        // Status Beacon Light
        this.beaconLight = new THREE.PointLight(0xff8800, 3.2, 260);
        this.beaconLight.position.set(0, 28, 0);
        this.group.add(this.beaconLight);

        // Docking approach halo ring
        const haloGeo = new THREE.RingGeometry(46, 49, 48);
        this.haloMat = new THREE.MeshBasicMaterial({
            color: 0xffaa00,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending
        });
        this.haloRing = new THREE.Mesh(haloGeo, this.haloMat);
        this.haloRing.rotation.x = Math.PI / 2;
        this.group.add(this.haloRing);
    }

    activate() {
        if (this.activated) return;
        this.activated = true;
        this.interactable = false;
        this.beaconLight.color.setHex(0x00f0ff);
        this.beaconLight.intensity = 6.0;
        if (this.haloMat) {
            this.haloMat.color.setHex(0x00ffaa);
            this.haloMat.opacity = 0.85;
        }
        if (this.plantModel) {
            this.plantModel.traverse((child) => {
                if (child.isMesh && child.material && child.material.userData.baseEmissive) {
                    child.material.emissiveIntensity = child.material.userData.baseEmissive * 1.4;
                }
            });
        }
    }

    getPosition() {
        return this.group.position.clone();
    }

    getEmitterWorldPos() {
        return this.group.position.clone().add(new THREE.Vector3(0, 24, 0));
    }

    update(dt) {
        this.time += dt;
        this.group.rotation.y += dt * (this.activated ? 0.35 : 0.08);
        if (this.beaconLight) {
            this.beaconLight.intensity = this.activated
                ? 5.0 + Math.sin(this.time * 4.0) * 1.2
                : 2.0 + Math.sin(this.time * 3.0) * 1.0;
        }
    }
}

export { CommunicationRelaySatellite as RelaySatellite };
