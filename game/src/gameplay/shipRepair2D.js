// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Open Ship-Outline Interior Repair (3D GLB + Among Us Tasks)
// Zero room boxes/walls: walk freely inside the spacecraft hull outline
// using TV Man (.glb), AC Vents (.glb), Industrial On/Off Switch (.glb),
// and interactive Among Us-style repair task popups.
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class ShipRepair2DMiniGame {
    /**
     * @param {Object} options
     * @param {Object} [options.audioManager]
     * @param {Function} options.onComplete
     * @param {Function} [options.onCancel]
     */
    constructor({ audioManager = null, onComplete, onCancel } = {}) {
        this.audioManager = audioManager;
        this.onComplete = onComplete;
        this.onCancel = onCancel;

        this.modal = document.getElementById('ship-repair-2d-modal');
        this.canvas = document.getElementById('ship-repair-2d-canvas');
        this.statusEl = document.getElementById('repair2d-task-label');
        this.usePromptEl = document.getElementById('repair2d-use-prompt');
        this.insightEl = document.getElementById('repair2d-insight-text');
        this.closeBtn = document.getElementById('close-repair2d-btn');

        this.popupEl = document.getElementById('repair2d-task-popup');
        this.popupTitleEl = document.getElementById('repair2d-popup-title');
        this.popupBodyEl = document.getElementById('repair2d-popup-body');
        this.popupCloseBtn = document.getElementById('repair2d-popup-close');

        this.width = 900;
        this.height = 440;
        this.running = false;
        this.finished = false;
        this.rafId = null;
        this.lastTime = 0;

        this.renderer = null;
        this.scene = null;
        this.camera = null;

        // Open spacecraft hull silhouette polygon (XZ plane, nose pointing +X)
        // Completely open inside — ZERO boxy room walls!
        this.hullPolygon = [
            [-11.2, -3.6],   // rear port tail
            [-4.0,  -3.6],   // rear port fuselage
            [-2.2,  -5.6],   // top swept wing outer tip
            [1.6,   -5.4],   // top wing leading edge
            [3.8,   -3.1],   // forward port shoulder
            [9.6,   -2.3],   // nose cone port
            [11.8,   0.0],   // ship bow tip
            [9.6,    2.3],   // nose cone starboard
            [3.8,    3.1],   // forward starboard shoulder
            [1.6,    5.4],   // bottom wing leading edge
            [-2.2,   5.6],   // bottom swept wing outer tip
            [-4.0,   3.6],   // rear starboard fuselage
            [-11.2,  3.6]    // rear starboard tail
        ];

        // Player state inside open ship hull (XZ plane)
        this.player = {
            x: -2.5,
            z: 0.0,
            yaw: Math.PI / 2,
            walkCycle: 0
        };
        this.playerRoot = null;
        this.bipedBones = {};

        this.keys = {};
        this.justPressedE = false;
        this.activePopup = null;

        // 4 sequential tasks placed openly inside the ship silhouette
        this.step = 0; // 0: pickup, 1: weld, 2: manifold switch, 3: fuel, 4: complete
        this.weldNodes = [false, false, false, false];
        this.manifoldValves = [
            { name: 'PORT THRUSTER', val: 230, dir: 1, speed: 120, locked: false },
            { name: 'MAIN CORE',     val: 390, dir: -1, speed: 145, locked: false },
            { name: 'STBD THRUSTER', val: 270, dir: 1, speed: 165, locked: false }
        ];
        this.fuelLevel = 22;
        this.isPumpingFuel = false;

        this.sparks = [];
        this.sparkGroup = null;
        this.pickupGroup = null;
        this.fractureBars = [];
        this.fractureLight = null;
        this.fuelFillMesh = null;
        this.switchToggleNode = null;
        this.beacons = {};

        this.stations = [
            { id: 'pickup',   step: 0, x: -0.3,  z: -3.6, label: 'GRAB PLASMA TORCH & ALLOY PATCH' },
            { id: 'weld',     step: 1, x:  2.2,  z:  0.2, label: 'WELD HULL FRACTURE SEAM' },
            { id: 'manifold', step: 2, x:  8.2,  z:  0.0, label: 'FLIP & CALIBRATE ENGINE SWITCH' },
            { id: 'fuel',     step: 3, x: -9.0,  z:  0.0, label: 'PUMP DEUTERIUM FUEL' }
        ];

        this.stepMeta = [
            {
                task: 'STEP 1/4: Walk up to the wing alcove and press [E] to grab the Plasma Torch & Patch.',
                insight: 'SHIP TECH: Jump-chain shear cracks outer titanium ribs; patching stops cabin air and heat leaks.'
            },
            {
                task: 'STEP 2/4: Walk to the glowing HULL FRACTURE in the center and press [E] to weld it.',
                insight: 'SHIP TECH: Welding hull fractures keeps high-G boost exhaust heat from tearing open the frame.'
            },
            {
                task: 'STEP 3/4: Walk to the nose ON/OFF SWITCH CONSOLE and press [E] to calibrate thruster pressure.',
                insight: 'SHIP TECH: Thruster manifolds must stay in the green 320–360 kPa safe band so attitude jets fire smoothly.'
            },
            {
                task: 'STEP 4/4: Walk to the rear DEUTERIUM FUEL CORE and press [E] to pump fuel to 100%.',
                insight: 'SHIP TECH: Deuterium propellant feeds both main boost chambers and 6DOF maneuvering thrusters.'
            },
            {
                task: 'ALL REPAIRS COMPLETE — Hull 100%, Fuel 100%, Power Routing Online!',
                insight: 'FRIDAY: "Nicely done! Your ship systems are fully restored."'
            }
        ];

        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onCloseClick = this._onCloseClick.bind(this);
        this._onPopupClose = this._onPopupClose.bind(this);
        this._onPromptClick = this._onPromptClick.bind(this);
        this._loop = this._loop.bind(this);
    }

    start() {
        if (!this.modal || !this.canvas) {
            if (this.onComplete) this.onComplete();
            return;
        }
        this.modal.style.display = 'block';
        this.running = true;

        this._initScene();
        this._updateUI();

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        if (this.closeBtn) this.closeBtn.addEventListener('click', this._onCloseClick);
        if (this.popupCloseBtn) this.popupCloseBtn.addEventListener('click', this._onPopupClose);
        if (this.usePromptEl) this.usePromptEl.addEventListener('click', this._onPromptClick);

        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame(this._loop);
    }

    destroy() {
        this.running = false;
        this.isPumpingFuel = false;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        if (this.closeBtn) this.closeBtn.removeEventListener('click', this._onCloseClick);
        if (this.popupCloseBtn) this.popupCloseBtn.removeEventListener('click', this._onPopupClose);
        if (this.usePromptEl) this.usePromptEl.removeEventListener('click', this._onPromptClick);
        if (this.popupEl) this.popupEl.style.display = 'none';
        if (this.modal) this.modal.style.display = 'none';

        if (this.scene) {
            this.scene.traverse((obj) => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                    else obj.material.dispose();
                }
            });
        }
        if (this.renderer) {
            this.renderer.dispose();
            this.renderer = null;
        }
    }

    _initScene() {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setSize(this.width, this.height, false);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x030812);

        // Top-down angled Among Us perspective camera looking straight onto the open ship floorplan
        this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.1, 120);
        this.camera.position.set(0, 15.8, 9.2);
        this.camera.lookAt(0, 0, 0.4);

        // Lighting
        this.scene.add(new THREE.AmbientLight(0x88aad8, 1.8));
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
        keyLight.position.set(6, 18, 10);
        this.scene.add(keyLight);
        const rimLight = new THREE.PointLight(0x00e5ff, 2.0, 35);
        rimLight.position.set(-6, 6, 3);
        this.scene.add(rimLight);

        // Starry space void around the ship outline
        const starCount = 260;
        const starPos = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            starPos[i * 3] = (Math.random() - 0.5) * 48;
            starPos[i * 3 + 1] = -2.5 - Math.random() * 4;
            starPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        this.scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcceeff, size: 0.15 })));

        // Sleek open ship hull outline (NO internal room boxes!)
        const shape = new THREE.Shape();
        this.hullPolygon.forEach(([hx, hz], idx) => {
            if (idx === 0) shape.moveTo(hx, -hz);
            else shape.lineTo(hx, -hz);
        });
        shape.closePath();

        const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false });
        deckGeo.rotateX(-Math.PI / 2);
        const deckMat = new THREE.MeshStandardMaterial({
            color: 0x162234,
            metalness: 0.65,
            roughness: 0.42
        });
        const deckMesh = new THREE.Mesh(deckGeo, deckMat);
        deckMesh.position.y = -0.35;
        this.scene.add(deckMesh);

        // Glowing cyan outer spacecraft hull outline border
        const borderPts = this.hullPolygon.map(([hx, hz]) => new THREE.Vector3(hx, 0.03, hz));
        borderPts.push(borderPts[0].clone());
        const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
        const borderLine = new THREE.Line(
            borderGeo,
            new THREE.LineBasicMaterial({ color: 0x00e5ff, linewidth: 2 })
        );
        this.scene.add(borderLine);

        // Subtle outer hull armor frame rim
        const outerPts = this.hullPolygon.map(([hx, hz]) => new THREE.Vector3(hx * 1.03, 0.01, hz * 1.04));
        outerPts.push(outerPts[0].clone());
        this.scene.add(new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(outerPts),
            new THREE.LineBasicMaterial({ color: 0x3b587a })
        ));

        // Load user's 3 uploaded GLB models
        const loader = new GLTFLoader();

        // 1. TV Man Character (assets/models/tv_man_super_realistic_model_by_mr_bruh.glb)
        this.playerRoot = new THREE.Group();
        this.playerRoot.position.set(this.player.x, 0, this.player.z);
        this.scene.add(this.playerRoot);

        loader.load('assets/models/tv_man_super_realistic_model_by_mr_bruh.glb', (gltf) => {
            const tvModel = gltf.scene;
            const box = new THREE.Box3().setFromObject(tvModel);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 2.3 / maxDim;
            tvModel.scale.setScalar(scale);

            const scaledBox = new THREE.Box3().setFromObject(tvModel);
            const center = scaledBox.getCenter(new THREE.Vector3());
            tvModel.position.set(-center.x, -scaledBox.min.y, -center.z);

            tvModel.traverse((node) => {
                if (node.name) {
                    const n = node.name;
                    if (n.includes('L_Thigh')) this.bipedBones.lThigh = node;
                    else if (n.includes('R_Thigh')) this.bipedBones.rThigh = node;
                    else if (n.includes('L_UpperArm')) this.bipedBones.lArm = node;
                    else if (n.includes('R_UpperArm')) this.bipedBones.rArm = node;
                }
            });
            this.playerRoot.add(tvModel);
        }, undefined, () => {
            // Simple clean fallback if GLB fails
            const body = new THREE.Mesh(
                new THREE.CapsuleGeometry(0.4, 0.9, 6, 12),
                new THREE.MeshStandardMaterial({ color: 0xe6f0ff })
            );
            body.position.y = 0.85;
            this.playerRoot.add(body);
        });

        // 2. AC Ceiling Vents (assets/models/low_poly_ac_ceiling_vent.glb) placed cleanly on deck edges
        loader.load('assets/models/low_poly_ac_ceiling_vent.glb', (gltf) => {
            const ventBase = gltf.scene;
            const box = new THREE.Box3().setFromObject(ventBase);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 1.6 / maxDim;
            ventBase.scale.setScalar(scale);

            const ventSpots = [
                { x: -4.5, z: -2.4, ry: 0 },
                { x:  4.2, z:  2.2, ry: Math.PI },
                { x: -0.2, z:  3.8, ry: Math.PI / 2 }
            ];
            ventSpots.forEach((vs) => {
                const v = ventBase.clone(true);
                v.position.set(vs.x, 0.05, vs.z);
                v.rotation.y = vs.ry;
                if (this.scene) this.scene.add(v);
            });
        }, undefined, () => {});

        // 3. Industrial ON/OFF Switch (assets/models/simple_industrial_onoff_switch.glb) at Manifold Station
        loader.load('assets/models/simple_industrial_onoff_switch.glb', (gltf) => {
            const sw = gltf.scene;
            const box = new THREE.Box3().setFromObject(sw);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 1.45 / maxDim;
            sw.scale.setScalar(scale);

            const sb = new THREE.Box3().setFromObject(sw);
            const sc = sb.getCenter(new THREE.Vector3());
            sw.position.set(8.8 - sc.x, -sb.min.y + 0.02, 0 - sc.z);
            sw.rotation.y = -Math.PI / 2;

            sw.traverse((n) => {
                if (n.name && n.name.includes('Switch')) {
                    this.switchToggleNode = n;
                }
            });
            if (this.scene) this.scene.add(sw);
        }, undefined, () => {});

        // Station 1: Plasma Torch & Alloy Patch Pickup (Top Wing Alcove)
        this.pickupGroup = new THREE.Group();
        this.pickupGroup.position.set(-0.3, 0.55, -3.6);
        const patchPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.85, 0.14, 0.65),
            new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x007766, metalness: 0.6, roughness: 0.25 })
        );
        const torchRod = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.12, 0.75, 10),
            new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0x773300 })
        );
        torchRod.rotation.z = Math.PI / 3;
        torchRod.position.y = 0.22;
        this.pickupGroup.add(patchPlate, torchRod);
        this.scene.add(this.pickupGroup);

        // Station 2: Glowing Hull Fracture Seam on the open Engineering floor
        const crackOffsets = [
            { x: -0.55, z: -0.45, ry: 0.45 },
            { x:  0.05, z:  0.05, ry: -0.55 },
            { x:  0.60, z:  0.45, ry: 0.35 }
        ];
        crackOffsets.forEach((o) => {
            const mat = new THREE.MeshStandardMaterial({
                color: 0xff5522,
                emissive: 0xff3300,
                emissiveIntensity: 1.6
            });
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.95), mat);
            bar.position.set(2.2 + o.x, 0.04, 0.2 + o.z);
            bar.rotation.y = o.ry;
            this.scene.add(bar);
            this.fractureBars.push(bar);
        });
        this.fractureLight = new THREE.PointLight(0xff4411, 2.0, 5.0);
        this.fractureLight.position.set(2.2, 0.8, 0.2);
        this.scene.add(this.fractureLight);

        // Station 4: Sleek Deuterium Fuel Core Tank (Rear Left Bay — no walls)
        const tankShell = new THREE.Mesh(
            new THREE.CylinderGeometry(0.85, 0.85, 1.9, 24, 1, true),
            new THREE.MeshStandardMaterial({ color: 0x66ccff, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
        );
        tankShell.position.set(-9.4, 0.95, 0);
        this.fuelFillMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.75, 1.75, 20),
            new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x0088bb, emissiveIntensity: 0.9 })
        );
        this.fuelFillMesh.position.set(-9.4, 0.1, 0);
        this.scene.add(tankShell, this.fuelFillMesh);

        // Floor ring beacons marking the current active station
        this.stations.forEach((st) => {
            const ring = new THREE.Mesh(
                new THREE.RingGeometry(0.95, 1.18, 28),
                new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(st.x, 0.06, st.z);
            this.scene.add(ring);
            this.beacons[st.id] = ring;
        });

        this.sparkGroup = new THREE.Group();
        this.scene.add(this.sparkGroup);
    }

    _isInsideHull(x, z) {
        // Standard ray-casting point-in-polygon check with slight interior inset
        let inside = false;
        const pts = this.hullPolygon;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const xi = pts[i][0] * 0.93, zi = pts[i][1] * 0.90;
            const xj = pts[j][0] * 0.93, zj = pts[j][1] * 0.90;
            const intersect = ((zi > z) !== (zj > z)) &&
                (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-6) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }

    _onCloseClick(e) {
        if (e) e.stopPropagation();
        this.destroy();
        if (this.onCancel) this.onCancel();
    }

    _onPopupClose(e) {
        if (e) e.stopPropagation();
        this.activePopup = null;
        this.isPumpingFuel = false;
        if (this.popupEl) this.popupEl.style.display = 'none';
    }

    _onPromptClick(e) {
        if (e) e.stopPropagation();
        this.justPressedE = true;
    }

    _onKeyDown(e) {
        if (!this.running) return;
        if (e.code === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (this.activePopup) this._onPopupClose();
            else this._onCloseClick();
            return;
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyE', 'KeyF'].includes(e.code)) {
            e.preventDefault();
        }
        if ((e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Space') && !e.repeat) {
            if (this.activePopup === 'manifold' && (e.code === 'KeyE' || e.code === 'Space')) {
                this._tryLockManifoldValve();
                return;
            }
        }
        if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
            this.justPressedE = true;
        }
        this.keys[e.code] = true;
    }

    _onKeyUp(e) {
        this.keys[e.code] = false;
    }

    _updateUI() {
        const meta = this.stepMeta[Math.min(this.step, this.stepMeta.length - 1)];
        if (this.statusEl) this.statusEl.textContent = meta.task;
        if (this.insightEl) this.insightEl.textContent = meta.insight;
    }

    _playClick() {
        if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playUIClick === 'function') {
            this.audioManager.playUIClick();
        }
    }

    _playSuccess() {
        if (this.audioManager && this.audioManager.initialized && typeof this.audioManager.playDiscoveryChime === 'function') {
            this.audioManager.playDiscoveryChime();
        }
    }

    _spawnSpark(x, z, colorHex = 0xffaa33, count = 3) {
        if (!this.sparkGroup) return;
        for (let i = 0; i < count; i++) {
            const m = new THREE.Mesh(
                new THREE.BoxGeometry(0.09, 0.09, 0.09),
                new THREE.MeshBasicMaterial({ color: colorHex })
            );
            m.position.set(x, 0.25, z);
            this.sparkGroup.add(m);
            this.sparks.push({
                mesh: m,
                vx: (Math.random() - 0.5) * 4.5,
                vy: 1.8 + Math.random() * 3.0,
                vz: (Math.random() - 0.5) * 4.5,
                life: 0.35 + Math.random() * 0.25
            });
        }
    }

    _openTaskPopup(taskId) {
        if (!this.popupEl || !this.popupBodyEl || !this.popupTitleEl) return;
        this.activePopup = taskId;
        this.popupEl.style.display = 'flex';
        this._playClick();

        if (taskId === 'weld') {
            this.popupTitleEl.textContent = 'HULL WELDING // DRAG ACROSS ALL 4 FRACTURE NODES';
            this.popupBodyEl.innerHTML = `
                <div style="font-size:11px; color:#9ec8ea; margin-bottom:10px;">Drag your plasma torch (click + drag, or hold [E]) across all 4 glowing nodes to weld the titanium hull seam.</div>
                <div id="weld-plate" style="position:relative; height:170px; background:linear-gradient(135deg,#122036,#1d304d); border:1px solid #355a85; border-radius:6px; overflow:hidden; user-select:none; cursor:crosshair;">
                    <svg viewBox="0 0 420 170" style="position:absolute; inset:0; width:100%; height:100%;">
                        <path id="weld-crack-path" d="M 45 125 L 145 78 L 265 110 L 368 48" fill="none" stroke="#ff5522" stroke-width="6" stroke-linecap="round"/>
                    </svg>
                    ${[
                        { idx: 0, left: '33px', top: '112px' },
                        { idx: 1, left: '133px', top: '65px' },
                        { idx: 2, left: '253px', top: '97px' },
                        { idx: 3, left: '356px', top: '35px' }
                    ].map(n => `
                        <div class="weld-node" data-idx="${n.idx}" style="position:absolute; left:${n.left}; top:${n.top}; width:26px; height:26px; border-radius:50%; background:${this.weldNodes[n.idx] ? '#00ff88' : '#ff5522'}; border:2px solid #fff; box-shadow:0 0 12px ${this.weldNodes[n.idx] ? '#00ff88' : '#ff5522'};"></div>
                    `).join('')}
                </div>
                <div id="weld-status-text" style="margin-top:10px; font-size:12px; color:#00ffcc; text-align:center;">WELDED: ${this.weldNodes.filter(Boolean).length} / 4 SEAMS</div>
            `;

            const plate = document.getElementById('weld-plate');
            let dragging = false;
            const markNode = (idx) => {
                if (this.weldNodes[idx]) return;
                this.weldNodes[idx] = true;
                this._playClick();
                const nodeEl = plate.querySelector(`.weld-node[data-idx="${idx}"]`);
                if (nodeEl) {
                    nodeEl.style.background = '#00ff88';
                    nodeEl.style.boxShadow = '0 0 14px #00ff88';
                }
                const count = this.weldNodes.filter(Boolean).length;
                const statusTxt = document.getElementById('weld-status-text');
                if (statusTxt) statusTxt.textContent = `WELDED: ${count} / 4 SEAMS`;
                if (count === 4) {
                    const pathEl = document.getElementById('weld-crack-path');
                    if (pathEl) pathEl.setAttribute('stroke', '#00ff88');
                    this._completeWeldTask();
                }
            };

            plate.addEventListener('pointerdown', (ev) => {
                dragging = true;
                const n = ev.target.closest('.weld-node');
                if (n) markNode(Number(n.dataset.idx));
            });
            window.addEventListener('pointerup', () => { dragging = false; }, { once: true });
            plate.addEventListener('pointermove', (ev) => {
                if (!dragging) return;
                const rect = plate.getBoundingClientRect();
                const mx = ev.clientX - rect.left;
                const my = ev.clientY - rect.top;
                plate.querySelectorAll('.weld-node').forEach((el) => {
                    const r = el.getBoundingClientRect();
                    const cx = (r.left - rect.left) + r.width / 2;
                    const cy = (r.top - rect.top) + r.height / 2;
                    if (Math.hypot(mx - cx, my - cy) < 28) markNode(Number(el.dataset.idx));
                });
            });
        } else if (taskId === 'manifold') {
            this.popupTitleEl.textContent = 'ENGINE SWITCH // LOCK ALL 3 VALVES IN GREEN (320–360 kPa)';
            this.popupBodyEl.innerHTML = `
                <div style="font-size:11px; color:#9ec8ea; margin-bottom:10px;">Click <b>LOCK VALVE</b> or press <b>[SPACE]</b> when the active gauge enters the green tolerance band.</div>
                <div id="manifold-bars" style="display:flex; flex-direction:column; gap:10px;">
                    ${this.manifoldValves.map((v, idx) => `
                        <div style="background:rgba(0,18,38,0.9); border:1px solid rgba(0,212,255,0.3); padding:8px 10px; border-radius:4px;">
                            <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px;">
                                <span style="color:${v.locked ? '#00ff88' : '#ffd700'}; font-weight:bold;">${v.name}</span>
                                <span id="valve-val-${idx}" style="color:#fff;">${Math.round(v.val)} kPa</span>
                            </div>
                            <div style="position:relative; height:16px; background:#071222; border-radius:3px; overflow:hidden;">
                                <div style="position:absolute; left:48%; width:16%; top:0; bottom:0; background:rgba(0,255,136,0.4); border-left:1px solid #00ff88; border-right:1px solid #00ff88;"></div>
                                <div id="valve-needle-${idx}" style="position:absolute; top:0; bottom:0; width:6px; background:${v.locked ? '#00ff88' : '#ffffff'}; left:${((v.val - 200) / 250) * 100}%;"></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <button id="btn-lock-valve" style="margin-top:14px; width:100%; background:linear-gradient(90deg,#ffd700,#ff9900); border:none; color:#000; font-weight:bold; padding:10px; border-radius:4px; cursor:pointer; font-family:inherit; font-size:12px;">LOCK ACTIVE VALVE [SPACE / E]</button>
                <div id="manifold-feedback" style="margin-top:8px; font-size:11px; color:#ff7777; text-align:center; min-height:16px;"></div>
            `;
            const lockBtn = document.getElementById('btn-lock-valve');
            if (lockBtn) lockBtn.onclick = () => this._tryLockManifoldValve();
        } else if (taskId === 'fuel') {
            this.popupTitleEl.textContent = 'DEUTERIUM FUEL BAY // HOLD TO PUMP PROPELLANT';
            this.popupBodyEl.innerHTML = `
                <div style="font-size:11px; color:#9ec8ea; margin-bottom:12px;">Hold the pump lever (or hold <b>[E]</b>) until Deuterium reaches <b>100%</b>.</div>
                <div style="display:flex; align-items:center; gap:18px; justify-content:center; margin-bottom:14px;">
                    <div style="width:74px; height:150px; background:#071222; border:2px solid #00e5ff; border-radius:6px; position:relative; overflow:hidden;">
                        <div id="popup-fuel-fill" style="position:absolute; left:0; right:0; bottom:0; height:${this.fuelLevel}%; background:linear-gradient(180deg,#00ffcc,#0088ff); transition:height 0.05s linear;"></div>
                        <div style="position:absolute; top:6px; left:0; right:0; border-top:1px dashed #00ff88;"></div>
                    </div>
                    <div style="text-align:left;">
                        <div style="font-size:11px; color:#88ccff;">RESERVOIR LEVEL</div>
                        <div id="popup-fuel-pct" style="font-size:28px; font-weight:bold; color:#00ffcc;">${Math.round(this.fuelLevel)}%</div>
                        <div style="font-size:10px; color:#ffd700; margin-top:4px;">GRADE: HIGH-PURITY D2</div>
                    </div>
                </div>
                <button id="btn-pump-fuel" style="width:100%; background:linear-gradient(90deg,#00d4ff,#00ffaa); border:none; color:#02101f; font-weight:bold; padding:11px; border-radius:4px; cursor:pointer; font-family:inherit; font-size:12px;">HOLD TO PUMP DEUTERIUM [E]</button>
            `;
            const pumpBtn = document.getElementById('btn-pump-fuel');
            if (pumpBtn) {
                pumpBtn.onpointerdown = () => { this.isPumpingFuel = true; };
                window.addEventListener('pointerup', () => { this.isPumpingFuel = false; });
                pumpBtn.onpointerleave = () => { this.isPumpingFuel = false; };
            }
        }
    }

    _completeWeldTask() {
        this.step = 2;
        this._playSuccess();
        this.fractureBars.forEach((b) => {
            b.material.color.setHex(0x00ff88);
            b.material.emissive.setHex(0x006633);
            b.material.emissiveIntensity = 0.7;
        });
        if (this.fractureLight) this.fractureLight.color.setHex(0x00ff88);
        setTimeout(() => {
            this._onPopupClose();
            this._updateUI();
        }, 500);
    }

    _tryLockManifoldValve() {
        const idx = this.manifoldValves.findIndex(v => !v.locked);
        if (idx === -1) return;
        const v = this.manifoldValves[idx];
        const fb = document.getElementById('manifold-feedback');
        if (v.val >= 320 && v.val <= 360) {
            v.locked = true;
            this._playSuccess();
            if (fb) { fb.style.color = '#00ff88'; fb.textContent = `${v.name} LOCKED IN SAFE BAND!`; }
            const needle = document.getElementById(`valve-needle-${idx}`);
            if (needle) needle.style.background = '#00ff88';
            if (this.manifoldValves.every(x => x.locked)) {
                this.step = 3;
                if (this.switchToggleNode) {
                    this.switchToggleNode.rotation.x = 0.55;
                }
                setTimeout(() => {
                    this._onPopupClose();
                    this._updateUI();
                }, 550);
            }
        } else {
            this._playClick();
            if (fb) { fb.style.color = '#ff7777'; fb.textContent = `${Math.round(v.val)} kPa out of range — aim for green (320–360)!`; }
        }
    }

    _loop(now) {
        if (!this.running) return;
        const dt = Math.min((now - this.lastTime) / 1000, 0.05);
        this.lastTime = now;

        this._update(dt, now * 0.001);
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }

        this.justPressedE = false;
        this.rafId = requestAnimationFrame(this._loop);
    }

    _update(dt, time) {
        const p = this.player;

        if (this.activePopup === 'weld') {
            if (this.keys['KeyE'] || this.keys['KeyF']) {
                const nextIdx = this.weldNodes.findIndex(v => !v);
                if (nextIdx !== -1 && Math.random() < dt * 2.5) {
                    this.weldNodes[nextIdx] = true;
                    this._playClick();
                    const nodeEl = document.querySelector(`.weld-node[data-idx="${nextIdx}"]`);
                    if (nodeEl) { nodeEl.style.background = '#00ff88'; nodeEl.style.boxShadow = '0 0 14px #00ff88'; }
                    const count = this.weldNodes.filter(Boolean).length;
                    const st = document.getElementById('weld-status-text');
                    if (st) st.textContent = `WELDED: ${count} / 4 SEAMS`;
                    if (count === 4) this._completeWeldTask();
                }
            }
        } else if (this.activePopup === 'manifold') {
            this.manifoldValves.forEach((v, idx) => {
                if (v.locked) return;
                v.val += v.dir * v.speed * dt;
                if (v.val >= 450) { v.val = 450; v.dir = -1; }
                if (v.val <= 200) { v.val = 200; v.dir = 1; }
                const n = document.getElementById(`valve-needle-${idx}`);
                const t = document.getElementById(`valve-val-${idx}`);
                if (n) n.style.left = `${((v.val - 200) / 250) * 100}%`;
                if (t) t.textContent = `${Math.round(v.val)} kPa`;
            });
        } else if (this.activePopup === 'fuel') {
            if (this.isPumpingFuel || this.keys['KeyE'] || this.keys['KeyF']) {
                this.fuelLevel = Math.min(100, this.fuelLevel + dt * 45);
                const fillEl = document.getElementById('popup-fuel-fill');
                const pctEl = document.getElementById('popup-fuel-pct');
                if (fillEl) fillEl.style.height = `${this.fuelLevel}%`;
                if (pctEl) pctEl.textContent = `${Math.round(this.fuelLevel)}%`;
                if (this.fuelLevel >= 100 && !this.finished) {
                    this.finished = true;
                    this.step = 4;
                    this.isPumpingFuel = false;
                    this._playSuccess();
                    this._updateUI();
                    setTimeout(() => {
                        this.destroy();
                        if (this.onComplete) this.onComplete();
                    }, 950);
                }
            }
        } else {
            // Free 360° movement anywhere inside the open ship outline
            let dx = 0, dz = 0;
            if (this.keys['KeyA'] || this.keys['ArrowLeft'])  dx -= 1;
            if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
            if (this.keys['KeyW'] || this.keys['ArrowUp'])    dz -= 1;
            if (this.keys['KeyS'] || this.keys['ArrowDown'])  dz += 1;

            const moving = (dx !== 0 || dz !== 0);
            if (moving) {
                const len = Math.hypot(dx, dz);
                dx /= len;
                dz /= len;
                const speed = 6.2;
                const nx = p.x + dx * speed * dt;
                const nz = p.z + dz * speed * dt;
                if (this._isInsideHull(nx, p.z)) p.x = nx;
                if (this._isInsideHull(p.x, nz)) p.z = nz;

                const targetYaw = Math.atan2(dx, dz);
                let diff = targetYaw - p.yaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                p.yaw += diff * Math.min(1, dt * 12);
                p.walkCycle += dt * 11;
            }

            // Station proximity check
            const activeSt = this.stations.find(s => s.step === this.step);
            const inRange = activeSt && Math.hypot(p.x - activeSt.x, p.z - activeSt.z) < 2.2;
            if (this.usePromptEl) {
                if (inRange) {
                    this.usePromptEl.style.display = 'block';
                    this.usePromptEl.textContent = `[E] ${activeSt.label}`;
                } else {
                    this.usePromptEl.style.display = 'none';
                }
            }

            if (inRange && this.justPressedE) {
                if (activeSt.id === 'pickup') {
                    this.step = 1;
                    this._playSuccess();
                    if (this.pickupGroup) this.pickupGroup.visible = false;
                    this._spawnSpark(activeSt.x, activeSt.z, 0x00ffcc, 14);
                    this._updateUI();
                } else {
                    this._openTaskPopup(activeSt.id);
                }
            }
        }

        // Update TV Man transform & walking animation
        if (this.playerRoot) {
            const moving = (this.keys['KeyA'] || this.keys['KeyD'] || this.keys['KeyW'] || this.keys['KeyS'] ||
                this.keys['ArrowLeft'] || this.keys['ArrowRight'] || this.keys['ArrowUp'] || this.keys['ArrowDown']) && !this.activePopup;
            this.playerRoot.position.set(p.x, moving ? Math.abs(Math.sin(p.walkCycle)) * 0.08 : 0, p.z);
            this.playerRoot.rotation.y = p.yaw;

            const sw = moving ? Math.sin(p.walkCycle) * 0.45 : 0;
            if (this.bipedBones.lThigh) this.bipedBones.lThigh.rotation.z = sw;
            if (this.bipedBones.rThigh) this.bipedBones.rThigh.rotation.z = -sw;
            if (this.bipedBones.lArm) this.bipedBones.lArm.rotation.z = -sw * 0.7;
            if (this.bipedBones.rArm) this.bipedBones.rArm.rotation.z = sw * 0.7;
        }

        // Subtle camera pan following player gently within the open hull
        if (this.camera) {
            const cx = THREE.MathUtils.clamp(p.x * 0.35, -3.8, 3.8);
            const cz = 9.2 + THREE.MathUtils.clamp(p.z * 0.35, -2.0, 2.0);
            this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, cx, dt * 4.0);
            this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, cz, dt * 4.0);
            this.camera.lookAt(this.camera.position.x * 0.5, 0, (this.camera.position.z - 9.2) * 0.5);
        }

        // Animate props & fuel gauge
        if (this.pickupGroup && this.pickupGroup.visible) {
            this.pickupGroup.rotation.y = time * 1.6;
            this.pickupGroup.position.y = 0.55 + Math.sin(time * 3.5) * 0.12;
        }
        if (this.fuelFillMesh) {
            const fFrac = Math.max(0.05, this.fuelLevel / 100);
            this.fuelFillMesh.scale.y = fFrac;
            this.fuelFillMesh.position.y = 0.08 + fFrac * 0.875;
            this.fuelFillMesh.material.color.setHex(this.fuelLevel >= 98 ? 0x00ff88 : 0x00e5ff);
        }
        if (this.step <= 1 && Math.random() < dt * 7) {
            this._spawnSpark(2.2, 0.2, 0xff6622, 1);
        }
        Object.keys(this.beacons).forEach((id) => {
            const b = this.beacons[id];
            const st = this.stations.find(s => s.id === id);
            const active = st && st.step === this.step;
            b.visible = !!active;
            if (active) {
                const s = 1 + Math.sin(time * 5) * 0.1;
                b.scale.set(s, s, 1);
            }
        });

        for (let i = this.sparks.length - 1; i >= 0; i--) {
            const s = this.sparks[i];
            s.vy -= 9.8 * dt;
            s.mesh.position.x += s.vx * dt;
            s.mesh.position.y += s.vy * dt;
            s.mesh.position.z += s.vz * dt;
            s.life -= dt;
            if (s.life <= 0) {
                this.sparkGroup.remove(s.mesh);
                s.mesh.geometry.dispose();
                s.mesh.material.dispose();
                this.sparks.splice(i, 1);
            }
        }
    }
}
