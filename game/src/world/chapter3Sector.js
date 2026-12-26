// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Chapter 3: Galactic Core & Final Conclusion
// Milky Way Galaxy Space, Black Hole Slingshot, Relay & Main Gates,
// Scattered Planets, and Khyron's 50-Ship Allied Armada
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { JumpchainGate } from '../gameplay/jumpchain.js';
import { createStarfield } from './space.js?v=20261226-2';

export class Chapter3SectorSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'chapter3-galactic-core';
        this.time = 0;

        // Key Sector Coordinates
        this.blackHolePos = new THREE.Vector3(0, 0, 0);
        this.mainGatePos = new THREE.Vector3(0, 140, -6800);
        this.relayPositions = [
            new THREE.Vector3(-4200, 90, 2600),
            new THREE.Vector3(4500, -70, 2400),
            new THREE.Vector3(2100, 110, -4300)
        ];

        this.milkyWayGroup = new THREE.Group();
        this.blackHoleGroup = new THREE.Group();
        this.slingshotGuideGroup = new THREE.Group();
        this.sectorPlanets = [];
        this.relayGates = [];
        this.relayDestroyed = false;
        this.mainGate = null;

        // Khyron + 30 Allied Vanguard Armada (rises smoothly from bottom of screen!)
        this.armadaGroup = new THREE.Group();
        this.armadaGroup.visible = false;
        this.armadaShips = [];
        this._armadaInstancedMeshes = [];
        this._armadaCount = 30;
        this._armadaRiseTimer = 0;
        this._armadaRising = false;
        this._dummy = new THREE.Object3D();

        this._loader = new GLTFLoader();
        this._build();
        scene.add(this.group);
    }

    _build() {
        const loader = this._loader;

        // 0. Global crisp Chapter 3 lighting (neutral fill + warm Galactic Core light + cool rim)
        const hemi = new THREE.HemisphereLight(0x88ccff, 0x221833, 1.35);
        const dirKey = new THREE.DirectionalLight(0xfff2e0, 1.65);
        dirKey.position.set(1200, 1800, 1400);
        this.group.add(hemi, dirKey);

        // 1. OUTER SPACE MILKY WAY GALAXY BACKDROP (kept cleanly outside playfield so core stays crisp & clear!)
        this.milkyWayGroup.name = 'ch3-milky-way-space';
        this.group.add(this.milkyWayGroup);

        // Deep cosmic sky gradient shell + pinpoint inner starfield
        const skyGeo = new THREE.SphereGeometry(58000, 32, 24);
        const skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms: { uTime: { value: 0 } },
            vertexShader: `
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vDir;
                void main() {
                    float band = exp(-abs(vDir.y) * 5.8);
                    float swirl = 0.5 + 0.5 * sin(vDir.x * 5.0 + vDir.z * 4.0);
                    vec3 deepVoid = vec3(0.006, 0.009, 0.022);
                    vec3 coreGlow = mix(vec3(0.03, 0.07, 0.17), vec3(0.14, 0.07, 0.22), swirl);
                    vec3 col = mix(deepVoid, coreGlow, band * 0.52);
                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });
        this.milkyWayGroup.add(new THREE.Mesh(skyGeo, skyMat));
        this.milkyWayGroup.add(createStarfield(3200));

        // Soft tiny circular dot texture + sizeAttenuation=false (never expands into squares!)
        let starDotTex = null;
        if (typeof document !== 'undefined') {
            const dc = document.createElement('canvas');
            dc.width = 32; dc.height = 32;
            const dctx = dc.getContext('2d');
            const dg = dctx.createRadialGradient(16, 16, 1, 16, 16, 15);
            dg.addColorStop(0.0, 'rgba(255,255,255,1)');
            dg.addColorStop(0.45, 'rgba(255,255,255,0.55)');
            dg.addColorStop(1.0, 'rgba(0,0,0,0)');
            dctx.fillStyle = dg;
            dctx.fillRect(0, 0, 32, 32);
            starDotTex = new THREE.CanvasTexture(dc);
        }

        loader.load('assets/models/celestial/our_milky_way_galaxy.glb', (gltf) => {
            const m = gltf.scene;
            const box = new THREE.Box3().setFromObject(m);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 42000.0 / maxDim;
            m.scale.setScalar(scale);
            m.updateMatrixWorld(true);
            const ctr = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
            m.position.sub(ctr);
            // Position Milky Way Galaxy far out in outer space beyond the playable sector!
            m.position.set(11000, 12500, -34000);
            m.rotation.set(0.48, 0.32, -0.25);

            m.traverse((child) => {
                if (child.isPoints && child.material) {
                    const hasVColor = !!(child.geometry && child.geometry.attributes && child.geometry.attributes.color);
                    child.material = new THREE.PointsMaterial({
                        size: 2.6,
                        map: starDotTex,
                        alphaTest: 0.02,
                        sizeAttenuation: false,
                        vertexColors: hasVColor,
                        color: hasVColor ? 0xcfe2ff : 0x88bbff,
                        transparent: true,
                        opacity: 0.58,
                        blending: THREE.NormalBlending,
                        depthWrite: false
                    });
                } else if (child.isMesh && child.material) {
                    child.material.side = THREE.DoubleSide;
                    child.material.transparent = true;
                    child.material.opacity = Math.min(0.65, child.material.opacity || 0.6);
                    child.material.depthWrite = false;
                }
            });
            this.milkyWayModel = m;
            this.milkyWayGroup.add(m);
        }, undefined, (err) => console.warn('Milky Way galaxy load warn:', err));

        // 2. CENTRAL BLACK HOLE (assets/models/celestial/black_hole (1).glb)
        this.blackHoleGroup.position.copy(this.blackHolePos);
        this.blackHoleGroup.name = 'ch3-central-black-hole';
        this.group.add(this.blackHoleGroup);

        const bhLight = new THREE.PointLight(0xffaa44, 3.6, 8000, 0.48);
        this.blackHoleGroup.add(bhLight);

        loader.load('assets/models/celestial/black_hole (1).glb', (gltf) => {
            const m = gltf.scene;
            const box = new THREE.Box3().setFromObject(m);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 1200.0 / maxDim;
            m.scale.setScalar(scale);
            m.updateMatrixWorld(true);
            const ctr = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
            m.position.sub(ctr);
            m.rotation.set(0.22, 0, 0.14);
            m.updateMatrixWorld(true);

            // Measure ONLY the central black singularity sphere and hug a crisp yellowish photon rim tightly around it
            const centerSphere = m.getObjectByName('black hole_black hole center_0');
            let coreDiam = 128;
            if (centerSphere) {
                const cBox = new THREE.Box3().setFromObject(centerSphere);
                const cSz = cBox.getSize(new THREE.Vector3());
                coreDiam = Math.max(cSz.x, cSz.y, cSz.z) || 128;
            }
            if (typeof document !== 'undefined') {
                const c = document.createElement('canvas');
                c.width = 256; c.height = 256;
                const ctx = c.getContext('2d');
                const g = ctx.createRadialGradient(128, 128, 42, 128, 128, 128);
                g.addColorStop(0.0, 'rgba(0,0,0,0)');
                g.addColorStop(0.38, 'rgba(0,0,0,0)');
                g.addColorStop(0.56, 'rgba(255,190,65,0.88)');
                g.addColorStop(0.76, 'rgba(255,120,25,0.34)');
                g.addColorStop(1.0, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, 256, 256);
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: new THREE.CanvasTexture(c),
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    transparent: true
                }));
                const glowScale = coreDiam * 1.52; // Tight photon-ring halo strictly hugging the black ball!
                sp.scale.set(glowScale, glowScale, 1);
                this.blackHoleGroup.add(sp);
            }

            m.traverse((c) => {
                if (c.isMesh) {
                    c.castShadow = false;
                    c.receiveShadow = false;
                }
            });
            this.blackHoleMesh = m;
            this.blackHoleGroup.add(m);
        }, undefined, (err) => console.warn('Black hole model load warn:', err));

        // 2B. Gravitational Slingshot Guide Ring & Oberth Boost Vector (shown during Mission 3.5!)
        this.slingshotGuideGroup.position.copy(this.blackHolePos);
        this.slingshotGuideGroup.visible = false;
        const innerSafeRing = new THREE.Mesh(
            new THREE.RingGeometry(740, 765, 96),
            new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        innerSafeRing.rotation.x = Math.PI / 2;
        const outerSafeRing = new THREE.Mesh(
            new THREE.RingGeometry(1180, 1210, 96),
            new THREE.MeshBasicMaterial({ color: 0x00ffaa, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        outerSafeRing.rotation.x = Math.PI / 2;
        const horizonWarnRing = new THREE.Mesh(
            new THREE.RingGeometry(360, 385, 72),
            new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        horizonWarnRing.rotation.x = Math.PI / 2;

        // Gold Oberth launch arrow pointing straight toward Main Jump Gate MX-0!
        const gateDir = this.mainGatePos.clone().sub(this.blackHolePos).normalize();
        const beamGeo = new THREE.CylinderGeometry(18, 42, 4200, 12, 1, true);
        beamGeo.rotateX(Math.PI / 2);
        this.oberthVectorBeam = new THREE.Mesh(
            beamGeo,
            new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
        );
        this.oberthVectorBeam.position.copy(gateDir.clone().multiplyScalar(2850));
        this.oberthVectorBeam.lookAt(this.mainGatePos);

        this.slingshotGuideGroup.add(innerSafeRing, outerSafeRing, horizonWarnRing, this.oberthVectorBeam);
        this.group.add(this.slingshotGuideGroup);

        // 3. SIX SCATTERED PLANETS (non-overlapping, spaced across quadrants)
        const planetSpecs = [
            { id: 'ch3_alien',    name: 'ZORATH PRIME',      path: 'assets/models/celestial/alien_planet.glb',                  pos: new THREE.Vector3(-6200, 260, 5600),  size: 560,  colR: 260, spin: 0.03, color: '#8899ff' },
            { id: 'ch3_kepler',   name: 'VERIDIAN KEPLER',   path: 'assets/models/celestial/kepler-186f.glb',                   pos: new THREE.Vector3(6400, -180, 5100),  size: 480,  colR: 230, spin: 0.025, color: '#44dd88' },
            { id: 'ch3_mars',     name: 'KARAK RED RING',    path: 'assets/models/celestial/mars_future__ringed_red_planet.glb', pos: new THREE.Vector3(-6800, -240, -1800), size: 680, colR: 240, spin: -0.02, color: '#ff6644' },
            { id: 'ch3_neptune',  name: 'THALASSA ICE',      path: 'assets/models/celestial/neptune.glb',                       pos: new THREE.Vector3(7100, 240, -2100),  size: 520,  colR: 245, spin: 0.028, color: '#3399ff' },
            { id: 'ch3_serendip', name: 'AETHER SERENDIP',   path: 'assets/models/celestial/planet_serendip__free_sample.glb',  pos: new THREE.Vector3(-3400, 340, -6100), size: 460,  colR: 220, spin: 0.022, color: '#66ddee' },
            { id: 'ch3_lava',     name: 'PYROXIS CORE',      path: 'assets/models/celestial/lava_planet.glb',                   pos: new THREE.Vector3(3900, -310, -5900), size: 440,  colR: 210, spin: -0.03, color: '#ff7722' }
        ];

        planetSpecs.forEach((spec) => {
            const pGrp = new THREE.Group();
            pGrp.name = `ch3-planet-${spec.id}`;
            pGrp.position.copy(spec.pos);
            this.group.add(pGrp);

            const rec = { ...spec, group: pGrp, getPosition: () => pGrp.position.clone() };
            this.sectorPlanets.push(rec);

            loader.load(spec.path, (gltf) => {
                const m = gltf.scene;
                const box = new THREE.Box3().setFromObject(m);
                const sz = box.getSize(new THREE.Vector3());
                const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
                m.scale.setScalar(spec.size / maxD);
                m.updateMatrixWorld(true);
                const ctr = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
                m.position.sub(ctr);
                m.traverse((c) => {
                    if (c.isMesh) {
                        c.castShadow = false;
                        c.receiveShadow = false;
                        if (c.material && c.material.map) c.material.map.anisotropy = 1;
                    }
                });
                pGrp.add(m);
            }, undefined, () => {});
        });

        // 4. THREE RELAY JUMP GATES + 1 MASSIVE MAIN JUMP GATE (main_jumpgate.glb!)
        this.relayPositions.forEach((rPos, idx) => {
            const gate = new JumpchainGate(this.scene, rPos, {
                name: `Relay Gate C-${idx + 1}`,
                radius: 34,
                state: 'discovered',
                type: 'relay'
            });
            gate.group.lookAt(this.mainGatePos);
            this.relayGates.push(gate);
        });

        this.mainGate = new JumpchainGate(this.scene, this.mainGatePos, {
            name: 'SOLARA HOME GATE MX-0',
            radius: 66,
            state: 'dormant',
            type: 'main_gate',
            modelPath: 'assets/models/main_jumpgate.glb'
        });
        this.mainGate.group.lookAt(this.blackHolePos);

        // 5. PREPARE KHYRON'S 50-SHIP VANGUARD RESCUE ARMADA (InstancedMesh for crisp 60+ FPS!)
        this.armadaGroup.name = 'ch3-khyron-50-armada';
        this.group.add(this.armadaGroup);

        loader.load('assets/models/ships/jedi_star_fighter.glb', (gltf) => {
            const proto = gltf.scene;
            const box = new THREE.Box3().setFromObject(proto);
            const sz = box.getSize(new THREE.Vector3());
            const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
            const normScale = 14.0 / maxD;
            proto.scale.setScalar(normScale);
            proto.updateMatrixWorld(true);
            const ctr = new THREE.Box3().setFromObject(proto).getCenter(new THREE.Vector3());
            proto.position.sub(ctr);
            proto.updateMatrixWorld(true);

            // Lead Khyron Hero Fighter
            this.khyronLead = proto.clone(true);
            this.armadaGroup.add(this.khyronLead);

            // Extract submeshes to render 50 Vanguard wingmen cleanly with THREE.InstancedMesh!
            proto.traverse((child) => {
                if (!child.isMesh || !child.geometry) return;
                const im = new THREE.InstancedMesh(child.geometry, child.material, this._armadaCount);
                im.userData.localMatrix = child.matrixWorld.clone();
                im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
                im.frustumCulled = false;
                this.armadaGroup.add(im);
                this._armadaInstancedMeshes.push(im);
            });

            // Initialize 50 clean V-formation/echelon wingman states
            for (let i = 0; i < this._armadaCount; i++) {
                const row = Math.floor(i / 2) + 1;
                const side = (i % 2 === 0 ? -1 : 1);
                this.armadaShips.push({
                    pos: new THREE.Vector3(side * (45 + row * 28), ((i % 5) - 2) * 26, -3200 + row * 48),
                    phase: Math.random() * Math.PI * 2,
                    speed: 220 + Math.random() * 80,
                    orbitR: 380 + (i % 7) * 95
                });
            }
        }, undefined, (err) => console.warn('Khyron Armada model load warn:', err));
    }

    deployKhyronArmada(centerPos, targetPos, fwdDir = null) {
        this.armadaGroup.visible = true;
        this._armadaRising = true;
        this._armadaRiseTimer = 0;
        const dir = fwdDir ? fwdDir.clone().normalize() : targetPos.clone().sub(centerPos).normalize();
        const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
        const baseRiseOrigin = centerPos.clone().addScaledVector(dir, 140);

        if (this.khyronLead) {
            this.khyronLead.position.copy(baseRiseOrigin).add(new THREE.Vector3(0, -145, 0));
            this.khyronLead.lookAt(targetPos);
        }
        this.armadaShips.forEach((s, i) => {
            const row = Math.floor(i / 2);
            const side = (i % 2 === 0 ? -1 : 1);
            const spread = 24 + (row * 16);
            s.riseStart = baseRiseOrigin.clone()
                .addScaledVector(right, side * spread)
                .addScaledVector(dir, row * 22)
                .add(new THREE.Vector3(0, -180 - row * 12, 0));
            s.risePeak = baseRiseOrigin.clone()
                .addScaledVector(right, side * (spread * 1.15))
                .addScaledVector(dir, 190 + row * 18)
                .add(new THREE.Vector3(0, 48 + ((i % 3) - 1) * 18, 0));
            s.pos.copy(s.riseStart);
            s.target = targetPos.clone();
        });
    }

    destroyRelayGates() {
        if (this.relayDestroyed) return;
        this.relayDestroyed = true;
        this.relayGates.forEach((g) => {
            if (!g) return;
            g.setState('dormant');
            g.interactable = false;
            g.group.visible = false;
        });
    }

    update(dt, slingshotReady = false) {
        this.time += dt;

        if (this.blackHoleMesh) {
            this.blackHoleMesh.rotation.y += dt * 0.25;
        }
        for (const p of this.sectorPlanets) {
            if (p.group) p.group.rotation.y += dt * (p.spin || 0.02);
        }
        for (const g of this.relayGates) {
            if (g && g.group.visible) g.update(dt);
        }
        if (this.mainGate) this.mainGate.update(dt);

        if (this.slingshotGuideGroup.visible && this.oberthVectorBeam) {
            this.oberthVectorBeam.material.opacity = slingshotReady
                ? (0.36 + 0.20 * Math.sin(this.time * 6.0))
                : 0.04;
        }

        // Animate Khyron's 30-ship Allied Armada (Phase A: rise dramatically from bottom; Phase B: orbit Mothership!)
        if (this.armadaGroup.visible && this.armadaShips.length === this._armadaCount) {
            const mMat = new THREE.Matrix4();
            if (this._armadaRising) {
                this._armadaRiseTimer += dt;
                const rt = Math.min(1, this._armadaRiseTimer / 5.5);
                const ease = 1 - Math.pow(1 - rt, 3);
                if (this.khyronLead && this.armadaShips[0]?.riseStart) {
                    const lStart = this.armadaShips[0].riseStart.clone().add(new THREE.Vector3(0, 35, 0));
                    const lEnd = this.armadaShips[0].risePeak.clone().add(new THREE.Vector3(0, 18, 0));
                    this.khyronLead.position.lerpVectors(lStart, lEnd, ease);
                    this.khyronLead.lookAt(lEnd.clone().add(new THREE.Vector3(0, 15, -180)));
                }
                for (let i = 0; i < this._armadaCount; i++) {
                    const s = this.armadaShips[i];
                    if (s.riseStart && s.risePeak) {
                        s.pos.lerpVectors(s.riseStart, s.risePeak, ease);
                        this._dummy.position.copy(s.pos);
                        this._dummy.lookAt(s.risePeak.clone().add(new THREE.Vector3(0, 22, -120)));
                        this._dummy.updateMatrix();
                        for (const im of this._armadaInstancedMeshes) {
                            mMat.multiplyMatrices(this._dummy.matrix, im.userData.localMatrix);
                            im.setMatrixAt(i, mMat);
                        }
                    }
                }
                if (rt >= 1) this._armadaRising = false;
            } else {
                for (let i = 0; i < this._armadaCount; i++) {
                    const s = this.armadaShips[i];
                    const tPos = s.target || new THREE.Vector3(0, 100, -5200);
                    const ang = this.time * 0.65 + s.phase;
                    const patrolPt = new THREE.Vector3(
                        tPos.x + Math.cos(ang) * s.orbitR,
                        tPos.y + Math.sin(ang * 1.4) * 140,
                        tPos.z + Math.sin(ang) * s.orbitR
                    );
                    const step = patrolPt.clone().sub(s.pos);
                    if (step.length() > 8) {
                        step.normalize();
                        s.pos.addScaledVector(step, Math.min(s.speed * dt, patrolPt.distanceTo(s.pos)));
                        this._dummy.position.copy(s.pos);
                        this._dummy.lookAt(patrolPt);
                        this._dummy.rotateZ(Math.sin(this.time * 2 + i) * 0.25);
                        this._dummy.updateMatrix();
                        for (const im of this._armadaInstancedMeshes) {
                            mMat.multiplyMatrices(this._dummy.matrix, im.userData.localMatrix);
                            im.setMatrixAt(i, mMat);
                        }
                    }
                }
            }
            for (const im of this._armadaInstancedMeshes) {
                im.instanceMatrix.needsUpdate = true;
            }
        }
    }

    removeFromScene() {
        this.relayGates.forEach((g) => {
            if (g && g.group && g.group.parent) g.group.parent.remove(g.group);
        });
        if (this.mainGate && this.mainGate.group && this.mainGate.group.parent) {
            this.mainGate.group.parent.remove(this.mainGate.group);
        }
        this.scene.remove(this.group);
    }
}
