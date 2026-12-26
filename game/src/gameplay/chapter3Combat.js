// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Chapter 3 Relay Gate Puzzles & Action Combat
// 3 Quick Gate Sync Puzzles, Wave 1 (10 Small Ships),
// Wave 2 (6 Heavy Ships), Wave 3 (Mothership Weak Points + Escort),
// Left-Click Blue Plasma, FRIDAY Auto-Turret, Right-Click 30s Belly Blast
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { UI } from '../core/engine.js';

// ── QUICK SINGLE-STAGE RELAY GATE SYNC MINI-GAMES ──────────
export class Chapter3GateMiniGame {
    constructor(audioManager) {
        this.audioManager = audioManager;
        this.active = false;
        this.rafId = null;
        this.onSuccess = null;
    }

    open(gateIndex, gateName, onSuccess) {
        this.close();
        this.active = true;
        this.onSuccess = onSuccess;

        const modal = document.getElementById('ch3-gate-mg-modal');
        const titleEl = document.getElementById('ch3-mg-title');
        const descEl = document.getElementById('ch3-mg-desc');
        const stageEl = document.getElementById('ch3-mg-stage');
        const statusEl = document.getElementById('ch3-mg-status');
        const closeBtn = document.getElementById('ch3-mg-close');
        if (!modal || !stageEl) return;

        const titles = [
            `RELAY ${gateName.toUpperCase()} // PHASE VECTOR LOCK`,
            `RELAY ${gateName.toUpperCase()} // CARRIER HARMONIC SYNC`,
            `RELAY ${gateName.toUpperCase()} // HYPER-LATTICE TUNING`
        ];
        if (titleEl) titleEl.textContent = titles[gateIndex % 3];
        if (descEl) descEl.textContent = 'Align the relay ring into the luminous cyan window and hold steady to unlock Main Gate transit.';
        if (statusEl) {
            statusEl.textContent = 'DRAG SLIDER TO LOCK GATE PHASE';
            statusEl.style.color = '#7ce8ff';
        }

        stageEl.innerHTML = '';
        modal.style.display = 'flex';
        if (closeBtn) closeBtn.onclick = () => this.close();

        const cv = document.createElement('canvas');
        cv.width = 560;
        cv.height = 220;
        cv.style.cssText = 'display:block;width:100%;max-width:560px;height:auto;border-radius:6px;background:#040a14;border:1px solid rgba(0,229,255,0.28);margin:0 auto 12px;';
        stageEl.appendChild(cv);
        const ctx = cv.getContext('2d');

        const targets = [68, 34, 78];
        const targetVal = targets[gateIndex % 3];
        const slider = document.createElement('input');
        slider.id = 'ch3-mg-slider';
        slider.type = 'range';
        slider.min = '0';
        slider.max = '100';
        slider.step = '0.5';
        slider.value = '12';
        slider.style.cssText = 'width:100%;accent-color:#00e5ff;cursor:pointer;';
        stageEl.appendChild(slider);

        let lockProgress = 0;
        let done = false;
        let lastTs = performance.now();

        const frame = (now) => {
            if (!this.active || done) return;
            const dt = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;

            const v = parseFloat(slider.value) || 0;
            const diff = Math.abs(v - targetVal);
            const inZone = diff <= 4.5;

            if (inZone) {
                lockProgress = Math.min(1, lockProgress + dt / 0.55);
                if (statusEl) {
                    statusEl.textContent = `PHASE SYNCHRONIZING... ${Math.round(lockProgress * 100)}%`;
                    statusEl.style.color = '#00ffaa';
                }
            } else {
                lockProgress = Math.max(0, lockProgress - dt * 0.4);
                if (statusEl) {
                    statusEl.textContent = v < targetVal ? 'PHASE LOW — SLIDE RIGHT →' : 'PHASE HIGH — SLIDE LEFT ←';
                    statusEl.style.color = '#ffd080';
                }
            }

            ctx.clearRect(0, 0, cv.width, cv.height);
            // Draw carrier waves matching vs target
            const freq = 0.025 + gateIndex * 0.006;
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
            ctx.beginPath();
            for (let x = 0; x <= cv.width; x += 4) {
                const y = 110 + Math.sin(x * freq + targetVal * 0.14 + now * 0.003) * 58;
                x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.stroke();

            ctx.strokeStyle = inZone ? '#00ffaa' : '#ffd700';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let x = 0; x <= cv.width; x += 4) {
                const y = 110 + Math.sin(x * freq + v * 0.14 + now * 0.003) * 58;
                x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.stroke();

            // Target reticle & progress ring on right
            ctx.strokeStyle = inZone ? '#00ffaa' : '#00e5ff';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(495, 110, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockProgress);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px Orbitron, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${Math.round(lockProgress * 100)}%`, 495, 115);

            if (lockProgress >= 1.0) {
                done = true;
                if (this.audioManager && this.audioManager.initialized) {
                    this.audioManager.playDiscoveryChime();
                }
                const cb = this.onSuccess;
                setTimeout(() => {
                    this.close();
                    if (cb) cb();
                }, 180);
                return;
            }
            this.rafId = requestAnimationFrame(frame);
        };
        this.rafId = requestAnimationFrame(frame);
    }

    close() {
        this.active = false;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        this.rafId = null;
        const modal = document.getElementById('ch3-gate-mg-modal');
        if (modal) modal.style.display = 'none';
    }
}

// ── CHAPTER 3 ACTION COMBAT & ROGUE ARMADA SYSTEM ─────────
export class Chapter3CombatSystem {
    constructor(engine, scene, ship) {
        this.engine = engine;
        this.scene = scene;
        this.ship = ship;
        this.group = new THREE.Group();
        this.group.name = 'ch3-combat-group';
        this.scene.add(this.group);

        this.active = false;
        this.cutsceneShowcase = false;
        this.wave = 0; // 1 = 10 Small, 2 = 6 Heavy, 3 = Mothership + Escort + Weak Points
        this.waveComplete = false;
        this.mothershipDefeated = false;

        this.enemies = [];
        this.weakPoints = [];
        this.mothership = null;
        this.projectiles = [];
        this.impacts = [];
        this._enemyPlumes = [];
        this._mothershipPlumes = [];
        this._mothershipNozzles = null;

        this.primaryCooldown = 0;
        this.turretCooldown = 0;
        this.bellyCooldown = 0;
        this.bellyMaxCooldown = 30.0; // Strict 30s belly heavy cannon cooldown!
        this.shieldRegenDelay = 0;
        this.dodgeTimer = 0;
        this.dodgeCooldown = 0;
        this.dodgeInvuln = 0;
        this.dodgeDir = 1;
        this._time = 0;

        this.templates = {};
        this._loader = new GLTFLoader();
        this._buildSharedProjectileAssets();
        this._preloadShipModels();

        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseUp = this._onMouseUp.bind(this);
        this._onContextMenu = this._onContextMenu.bind(this);
        this._onKeyDown = this._onKeyDown.bind(this);
        this._leftHeld = false;
    }

    _buildSharedProjectileAssets() {
        // Tapered streamlined laser bolts matching Image 2 (Blue = Good, Red/Magenta = Evil)
        this._boltGeo = new THREE.CylinderGeometry(0.28, 0.72, 16.0, 8);
        this._boltGeo.rotateX(Math.PI / 2);

        this._blueCoreMat = new THREE.MeshBasicMaterial({ color: 0xe6ffff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
        this._blueHaloMat = new THREE.MeshBasicMaterial({ color: 0x00aaff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
        this._redCoreMat  = new THREE.MeshBasicMaterial({ color: 0xffd0e0, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
        this._redHaloMat  = new THREE.MeshBasicMaterial({ color: 0xff1e4d, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false });

        // Heavy Belly Plasma Blast matching Image 3 (Magenta/Violet-Blue Plasma Shockwave Cannon)
        this._bellyGeo = new THREE.SphereGeometry(4.2, 20, 16);
        this._bellyTailGeo = new THREE.ConeGeometry(4.8, 28, 16, 1, true);
        this._bellyTailGeo.rotateX(-Math.PI / 2);
        this._bellyCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false });
        this._bellyPinkMat = new THREE.MeshBasicMaterial({ color: 0xe055ff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        this._bellyBlueMat = new THREE.MeshBasicMaterial({ color: 0x38c8ff, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

        // Black exhaust smoke texture for Rogue fighters
        const sc = document.createElement('canvas');
        sc.width = 64; sc.height = 64;
        const ctx = sc.getContext('2d');
        const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        gr.addColorStop(0, 'rgba(35, 30, 35, 0.85)');
        gr.addColorStop(0.55, 'rgba(20, 20, 25, 0.45)');
        gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, 64, 64);
        this._smokeTex = new THREE.CanvasTexture(sc);
    }

    _makeBoltMesh(kind = 'blue') {
        const g = new THREE.Group();
        if (kind === 'belly') {
            const core = new THREE.Mesh(this._bellyGeo, this._bellyCoreMat);
            const pink = new THREE.Mesh(this._bellyTailGeo, this._bellyPinkMat);
            pink.position.z = -12;
            const halo = new THREE.Mesh(new THREE.SphereGeometry(6.8, 16, 12), this._bellyBlueMat);
            g.add(core, pink, halo);
            return g;
        }
        const core = new THREE.Mesh(this._boltGeo, kind === 'blue' ? this._blueCoreMat : this._redCoreMat);
        core.scale.set(0.55, 0.55, 1.0);
        const halo = new THREE.Mesh(this._boltGeo, kind === 'blue' ? this._blueHaloMat : this._redHaloMat);
        halo.scale.set(1.55, 1.55, 1.25);
        g.add(core, halo);
        return g;
    }

    _preloadShipModels() {
        const loadNormalized = (key, path, targetSpan) => {
            this._loader.load(path, (gltf) => {
                const m = gltf.scene;
                const box = new THREE.Box3().setFromObject(m);
                const sz = box.getSize(new THREE.Vector3());
                const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
                const s = targetSpan / maxD;
                m.scale.setScalar(s);
                if (key === 'mothership') {
                    // Align rebuilt mothership bow (-Z ProwRamTip) to +Z forward and stern (+Z bells) to -Z
                    m.rotation.y = Math.PI;
                }
                m.updateMatrixWorld(true);
                const ctr = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
                m.position.sub(ctr);
                m.updateMatrixWorld(true);

                if (key === 'mothership') {
                    const bellNames = ['Cylinder.009', 'Cylinder.011', 'Cylinder.013', 'Cylinder.015', 'Cylinder.017', 'Cylinder.019'];
                    const nozzles = [];
                    const wp = new THREE.Vector3();
                    bellNames.forEach((bn) => {
                        const node = m.getObjectByName(bn);
                        if (node) {
                            node.getWorldPosition(wp);
                            nozzles.push(wp.clone());
                        }
                    });
                    if (nozzles.length === 6) this._mothershipNozzles = nozzles;
                }
                m.traverse((c) => {
                    if (c.isMesh) {
                        c.castShadow = false;
                        c.receiveShadow = false;
                        if (c.material && c.material.map) c.material.map.anisotropy = 1;
                    }
                });
                const wrap = new THREE.Group();
                wrap.add(m);
                this.templates[key] = wrap;
            }, undefined, (err) => console.warn(`Chapter 3 ship model (${key}) load warn:`, err));
        };

        // 1. Small Interceptor ('space_ship (1).glb') -> smaller than Milano!
        loadNormalized('small', 'assets/models/ships/space_ship (1).glb', 9.5);
        // 2. Heavy Escort ('space_ship.glb') -> matched to Milano scale!
        loadNormalized('heavy', 'assets/models/ships/space_ship.glb', 16.5);
        // 3. Giant Helveta Mothership ('mothership_helveta.glb') -> massive warship!
        loadNormalized('mothership', 'assets/models/ships/mothership_helveta.glb', 290.0);
    }

    // Builds layered volumetric FBM shader plasma thrusters matching Milano's ship.js plumes, scaled to host hull
    _attachShaderThrusters(host, nozzlePositions, radius, length, intensity = 1.0, trackArr = this._enemyPlumes) {
        const layers = [
            { rScale: 0.42, lenScale: 0.78, type: 0.0, order: 1002 },
            { rScale: 0.88, lenScale: 1.00, type: 1.0, order: 1001 },
            { rScale: 1.38, lenScale: 1.12, type: 2.0, order: 999 }
        ];

        const vShader = `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vViewDirW;
            varying float vAxial;
            uniform float uAxisLen;
            void main() {
                vUv = uv;
                vAxial = clamp(abs(position.z) / max(0.01, uAxisLen), 0.0, 1.0);
                vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                vNormalW = normalize(normalMatrix * normal);
                vViewDirW = normalize(-mvPos.xyz);
                gl_Position = projectionMatrix * mvPos;
            }
        `;
        const fShader = `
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
                float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
                float rimSoft = smoothstep(0.01, 0.26, ndv);
                float bodyBoost = mix(0.65, 1.0, ndv);
                float edgeSoft = rimSoft * bodyBoost;

                float tailFade = 1.0 - smoothstep(0.22, 0.99, vAxial);
                float mouthFade = smoothstep(0.0, 0.03, vAxial);
                float flow = fbm(vec2(vUv.x * 6.0, vAxial * 4.2 - uTime * 9.0));
                float streak = 0.85 + 0.30 * flow;

                vec3 whiteHot = vec3(1.00, 0.98, 0.94);
                vec3 amberHot = vec3(1.00, 0.52, 0.10);
                vec3 crimson  = vec3(0.95, 0.10, 0.18);
                vec3 violet   = vec3(0.42, 0.04, 0.45);

                vec3 col;
                float alpha;
                if (uLayerType < 0.5) {
                    col = mix(whiteHot, amberHot, smoothstep(0.22, 0.92, vAxial));
                    alpha = edgeSoft * tailFade * mouthFade * streak * 1.35;
                } else if (uLayerType < 1.5) {
                    col = mix(amberHot, crimson, smoothstep(0.08, 0.65, vAxial));
                    col = mix(col, violet, smoothstep(0.55, 1.0, vAxial));
                    alpha = edgeSoft * tailFade * mouthFade * streak * 0.90;
                } else {
                    col = mix(crimson, violet, smoothstep(0.15, 0.85, vAxial));
                    alpha = pow(rimSoft, 1.4) * tailFade * mouthFade * streak * 0.48;
                }
                gl_FragColor = vec4(col, clamp(alpha * uIntensity, 0.0, 1.0));
            }
        `;

        layers.forEach((L) => {
            const lLen = length * L.lenScale;
            const mouthR = radius * L.rScale;
            const tipR = mouthR * 0.16;
            const geo = new THREE.CylinderGeometry(tipR, mouthR, lLen, 18, 6, true);
            geo.rotateX(-Math.PI / 2);
            geo.translate(0, 0, -lLen * 0.5);

            const mat = new THREE.ShaderMaterial({
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.FrontSide,
                uniforms: {
                    uTime: { value: this._time },
                    uIntensity: { value: intensity },
                    uAxisLen: { value: lLen },
                    uLayerType: { value: L.type }
                },
                vertexShader: vShader,
                fragmentShader: fShader
            });

            nozzlePositions.forEach((np) => {
                const m = new THREE.Mesh(geo, mat);
                m.position.copy(np);
                m.renderOrder = L.order;
                host.add(m);
            });
            trackArr.push({ mat, baseIntensity: intensity, meshes: nozzlePositions.length });
        });
    }

    _attachBlackSmoke(host) {
        const count = 16;
        const pos = new Float32Array(count * 3);
        const vel = [];
        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 1.4;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 1.0;
            pos[i * 3 + 2] = -3 - Math.random() * 6;
            vel.push({ z: -(5 + Math.random() * 5), life: Math.random() });
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const pts = new THREE.Points(geo, new THREE.PointsMaterial({
            map: this._smokeTex,
            size: 3.4,
            transparent: true,
            opacity: 0.72,
            depthWrite: false
        }));
        pts.userData.vel = vel;
        host.add(pts);
        return pts;
    }

    _spawnMothershipEntity(pos, lookTarget) {
        if (this.mothership) return this.mothership;
        const grp = new THREE.Group();
        grp.position.copy(pos);
        if (lookTarget) grp.lookAt(lookTarget);

        if (this.templates.mothership) {
            const clone = this.templates.mothership.clone(true);
            grp.add(clone);
        } else {
            const fb = new THREE.Mesh(
                new THREE.BoxGeometry(120, 40, 260),
                new THREE.MeshStandardMaterial({ color: 0x3a2028, metalness: 0.8, roughness: 0.3 })
            );
            grp.add(fb);
        }

        // 6 Scaled Volumetric Shader Thruster Plumes aligned to Helveta Mothership's 6 real stern engine bells (-Z)
        const msNozzles = this._mothershipNozzles || [
            new THREE.Vector3(-19, 4, -126),
            new THREE.Vector3(19, 4, -126),
            new THREE.Vector3(0, 3, -126),
            new THREE.Vector3(-19, -6, -126),
            new THREE.Vector3(19, -6, -126),
            new THREE.Vector3(0, -7, -126)
        ];
        this._attachShaderThrusters(grp, msNozzles, 4.4, 48.0, 0.78, this._mothershipPlumes);

        // Balanced multi-angle lighting so rebuilt armored textures render crisply without specular glare
        const keyLight = new THREE.PointLight(0xeef6ff, 4.8, 2600, 0.18);
        keyLight.position.set(240, 260, 260);
        const bowLight = new THREE.PointLight(0xd8e8ff, 4.2, 2400, 0.20);
        bowLight.position.set(-240, 220, 280);
        const rimLight = new THREE.PointLight(0xff8855, 3.6, 2200, 0.22);
        rimLight.position.set(-220, 160, -240);
        const underLight = new THREE.PointLight(0x99ccff, 3.2, 2000, 0.25);
        underLight.position.set(0, -220, 120);
        grp.add(keyLight, bowLight, rimLight, underLight);

        // 6 Destructible Weak Points: 3 Port (left) + 3 Starboard (right) Reactor Nodes on Helveta hull
        this.weakPoints = [];
        const wpOffsets = [
            new THREE.Vector3(-96, 2, -52), // Port Aft
            new THREE.Vector3(-96, 2, -4),  // Port Mid
            new THREE.Vector3(-96, 2, 44),  // Port Fore
            new THREE.Vector3(96, 2, -52),  // Starboard Aft
            new THREE.Vector3(96, 2, -4),   // Starboard Mid
            new THREE.Vector3(96, 2, 44)    // Starboard Fore
        ];
        wpOffsets.forEach((off, idx) => {
            const wpMat = new THREE.MeshBasicMaterial({
                color: 0xff3b1f,
                transparent: true,
                opacity: 0.92,
                blending: THREE.AdditiveBlending
            });
            const wpMesh = new THREE.Mesh(new THREE.SphereGeometry(10.5, 16, 12), wpMat);
            wpMesh.position.copy(off);
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(14, 1.35, 8, 24),
                new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0.85 })
            );
            wpMesh.add(ring);
            wpMesh.visible = false; // Lit & targetable once Wave 3 starts
            grp.add(wpMesh);
            this.weakPoints.push({
                id: idx,
                side: idx < 3 ? 'PORT' : 'STARBOARD',
                mesh: wpMesh,
                hp: 260,
                maxHp: 260,
                destroyed: false
            });
        });

        this.group.add(grp);
        this.mothership = grp;
        return grp;
    }

    spawnShowcaseArmada(anchorPos, lookPos) {
        this.cutsceneShowcase = true;
        this.clearEntities();
        const dir = lookPos.clone().sub(anchorPos).normalize();
        const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();

        // Spawn Mothership looming ahead + 6 Medium Escorts around + 10 Small Interceptors vanguard
        const msPos = anchorPos.clone().addScaledVector(dir, 1150).add(new THREE.Vector3(0, 95, 0));
        this._spawnMothershipEntity(msPos, lookPos);

        for (let i = 0; i < 6; i++) {
            const side = (i % 2 === 0 ? -1 : 1) * (150 + Math.floor(i / 2) * 85);
            const pos = msPos.clone().addScaledVector(right, side).addScaledVector(dir, -160 - i * 25).add(new THREE.Vector3(0, ((i % 3) - 1) * 45, 0));
            this._spawnEnemy('heavy', pos, 120, false);
        }
        for (let i = 0; i < 10; i++) {
            const side = ((i - 4.5) * 48);
            const pos = anchorPos.clone().addScaledVector(dir, 680 + (i % 2) * 65).addScaledVector(right, side).add(new THREE.Vector3(0, ((i % 4) - 1.5) * 28, 0));
            this._spawnEnemy('small', pos, 45, false);
        }
    }

    _spawnEnemy(kind, pos, hp, aggressive = true) {
        const grp = new THREE.Group();
        grp.position.copy(pos);
        const tpl = kind === 'small' ? this.templates.small : this.templates.heavy;
        if (tpl) {
            grp.add(tpl.clone(true));
        } else {
            grp.add(new THREE.Mesh(
                new THREE.ConeGeometry(kind === 'small' ? 3 : 6, kind === 'small' ? 9 : 16, 6),
                new THREE.MeshStandardMaterial({ color: kind === 'small' ? 0x662222 : 0x441122, emissive: 0x330808 })
            ));
        }
        const smoke = this._attachBlackSmoke(grp);
        // Scaled-down volumetric shader thrusters matching Milano's plasma thruster look on baby & heavy ships
        if (kind === 'small') {
            this._attachShaderThrusters(grp, [
                new THREE.Vector3(-0.75, 0.0, -4.4),
                new THREE.Vector3(0.75, 0.0, -4.4)
            ], 0.52, 7.2, 0.92, this._enemyPlumes);
        } else {
            this._attachShaderThrusters(grp, [
                new THREE.Vector3(-1.75, 0.2, -7.6),
                new THREE.Vector3(1.75, 0.2, -7.6),
                new THREE.Vector3(0.0, -0.35, -7.9)
            ], 0.92, 12.0, 0.98, this._enemyPlumes);
        }
        this.group.add(grp);

        const rec = {
            kind,
            mesh: grp,
            smoke,
            hp,
            maxHp: hp,
            speed: kind === 'small' ? 145 : 175,
            hitRadius: kind === 'small' ? 11 : 16,
            fireTimer: 0.9 + Math.random() * 1.8,
            strafePhase: Math.random() * Math.PI * 2,
            aggressive
        };
        this.enemies.push(rec);
        return rec;
    }

    startCombat() {
        this.cutsceneShowcase = false;
        this.active = true;
        this.mothershipDefeated = false;
        this.bellyCooldown = 0;
        this.dodgeTimer = 0;
        this.dodgeCooldown = 0;
        this.dodgeInvuln = 0;
        this.clearEntities();

        window.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mouseup', this._onMouseUp);
        window.addEventListener('contextmenu', this._onContextMenu);
        window.addEventListener('keydown', this._onKeyDown);

        const hud = document.getElementById('ch3-combat-hud');
        if (hud) hud.style.display = 'block';
        const scope = document.getElementById('ch3-targeting-scope');
        if (scope) scope.style.display = 'flex';

        this.startWave(1);
    }

    stopCombat() {
        this.active = false;
        this._leftHeld = false;
        this.dodgeTimer = 0;
        this.dodgeInvuln = 0;
        if (this.ship && this.ship.shipModel) this.ship.shipModel.rotation.z = 0;
        window.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mouseup', this._onMouseUp);
        window.removeEventListener('contextmenu', this._onContextMenu);
        window.removeEventListener('keydown', this._onKeyDown);
        const hud = document.getElementById('ch3-combat-hud');
        if (hud) hud.style.display = 'none';
        const scope = document.getElementById('ch3-targeting-scope');
        if (scope) {
            scope.style.display = 'none';
            scope.classList.remove('locked');
        }
    }

    startWave(waveNum) {
        this.wave = waveNum;
        this.clearFightersOnly();
        if (this.engine.storyManager && typeof this.engine.storyManager.setMission3_2Objectives === 'function') {
            this.engine.storyManager.setMission3_2Objectives(waveNum);
        }

        const shipPos = this.ship.getPosition();
        const fwd = this.ship.getForward();
        const right = this.ship.getRight();

        if (waveNum === 1) {
            UI.notify('WAVE 1 // ROGUE SWARM (10)', 'Destroy the 10 black-smoke interceptors! [L-Click] Laser | [R-Click / B] Belly Blast | [Y] Dodge', 'danger', 5500);
            for (let i = 0; i < 10; i++) {
                const ang = (i / 10) * Math.PI * 1.4 - Math.PI * 0.7;
                const pos = shipPos.clone()
                    .addScaledVector(fwd, 380 + Math.cos(ang) * 160)
                    .addScaledVector(right, Math.sin(ang) * 320)
                    .add(new THREE.Vector3(0, ((i % 3) - 1) * 42, 0));
                this._spawnEnemy('small', pos, 75, true);
            }
        } else if (waveNum === 2) {
            UI.notify('WAVE 2 // HEAVY VANGUARDS (6)', '6 Heavy Cruisers incoming! Aim through your Targeting Scope & trigger [Y] Dodge Drift!', 'danger', 5500);
            for (let i = 0; i < 6; i++) {
                const ang = (i / 6) * Math.PI * 1.5 - Math.PI * 0.75;
                const pos = shipPos.clone()
                    .addScaledVector(fwd, 440 + (i % 2) * 120)
                    .addScaledVector(right, Math.sin(ang) * 360)
                    .add(new THREE.Vector3(0, ((i % 3) - 1) * 55, 0));
                this._spawnEnemy('heavy', pos, 185, true);
            }
        } else if (waveNum === 3) {
            UI.notify('WAVE 3 // MOTHERSHIP HELVETA & ESCORT', 'Destroy escort & shatter all 6 Reactor Weak Points (3 Port + 3 Starboard)!', 'danger', 6500);
            const msPos = shipPos.clone().addScaledVector(fwd, 720).add(new THREE.Vector3(0, 75, 0));
            this._spawnMothershipEntity(msPos, shipPos);
            this.weakPoints.forEach((wp) => {
                wp.hp = wp.maxHp;
                wp.destroyed = false;
                wp.mesh.visible = true;
            });
            // Flanking heavy escorts on Port & Starboard
            this._spawnEnemy('heavy', msPos.clone().addScaledVector(right, 190).add(new THREE.Vector3(0, -14, 95)), 140, true);
            this._spawnEnemy('heavy', msPos.clone().addScaledVector(right, -190).add(new THREE.Vector3(0, 14, 95)), 140, true);
        }
        this._updateCombatHUD();
    }

    _onKeyDown(e) {
        if (!this.active || this.ship._inputLocked || this.ship.docked || this.engine.input.mode !== 'flight') return;
        if (e.code === 'KeyY' && !e.repeat) {
            this.triggerDodge();
        } else if (e.code === 'KeyB' && !e.repeat) {
            this.fireBellyPlasmaBlast();
        }
    }

    triggerDodge() {
        if (!this.active || this.dodgeCooldown > 0) return;
        const leftHeld = this.engine.input.isDown('KeyA') || this.engine.input.isDown('ArrowLeft');
        const rightHeld = this.engine.input.isDown('KeyD') || this.engine.input.isDown('ArrowRight');
        if (leftHeld && !rightHeld) this.dodgeDir = -1;
        else if (rightHeld && !leftHeld) this.dodgeDir = 1;
        else this.dodgeDir *= -1;

        this.dodgeTimer = 0.42;
        this.dodgeCooldown = 1.6;
        this.dodgeInvuln = 0.65;

        const right = this.ship.getRight();
        this.ship.velocity.addScaledVector(right, this.dodgeDir * 135);
        UI.notify('DODGE DRIFT [Y]', 'Evasive lateral roll engaged — incoming fire evaded!', 'info', 1400);
        if (this.engine.audioManager && this.engine.audioManager.initialized && typeof this.engine.audioManager.playScanSound === 'function') {
            this.engine.audioManager.playScanSound();
        }
    }

    _onMouseDown(e) {
        if (!this.active || this.ship._inputLocked || this.ship.docked || this.engine.input.mode !== 'flight') return;
        if (e.button === 0) {
            this._leftHeld = true;
            this.firePrimaryBlue();
        } else if (e.button === 2) {
            this.fireBellyPlasmaBlast();
        }
    }

    _onMouseUp(e) {
        if (e.button === 0) this._leftHeld = false;
    }

    _onContextMenu(e) {
        if (this.active) e.preventDefault();
    }

    _getAimDirection(spawnOrigin) {
        const fwd = this.ship.getForward().clone().normalize();
        let bestTarget = null;
        let bestDot = 0.90; // Gentle cone magnetic aim-assist toward reticle so dogfighting feels snappy!

        if (this.wave === 3 && this.mothership) {
            for (const wp of this.weakPoints) {
                if (wp.destroyed) continue;
                const wPos = new THREE.Vector3();
                wp.mesh.getWorldPosition(wPos);
                const dir = wPos.clone().sub(spawnOrigin).normalize();
                const dot = dir.dot(fwd);
                if (dot > bestDot && wPos.distanceTo(spawnOrigin) < 1600) {
                    bestDot = dot;
                    bestTarget = wPos;
                }
            }
        }
        for (const en of this.enemies) {
            const dir = en.mesh.position.clone().sub(spawnOrigin).normalize();
            const dot = dir.dot(fwd);
            if (dot > bestDot && en.mesh.position.distanceTo(spawnOrigin) < 1400) {
                bestDot = dot;
                bestTarget = en.mesh.position;
            }
        }
        return bestTarget ? bestTarget.clone().sub(spawnOrigin).normalize() : fwd;
    }

    firePrimaryBlue() {
        if (this.primaryCooldown > 0) return;
        this.primaryCooldown = 0.16;

        const pos = this.ship.getPosition();
        const fwd = this.ship.getForward();
        const right = this.ship.getRight();

        [-5.2, 5.2].forEach((rx) => {
            const origin = pos.clone().addScaledVector(fwd, 9).addScaledVector(right, rx);
            const aim = this._getAimDirection(origin);
            const mesh = this._makeBoltMesh('blue');
            mesh.position.copy(origin);
            mesh.lookAt(origin.clone().add(aim));
            this.group.add(mesh);

            this.projectiles.push({
                kind: 'player_blue',
                mesh,
                vel: aim.multiplyScalar(780),
                damage: 28,
                splash: 0,
                life: 2.1
            });
        });

        if (this.engine.audioManager && this.engine.audioManager.initialized && typeof this.engine.audioManager.playScanSound === 'function') {
            this.engine.audioManager.playScanSound();
        }
    }

    fireBellyPlasmaBlast() {
        if (this.bellyCooldown > 0) return;
        this.bellyCooldown = this.bellyMaxCooldown;

        const pos = this.ship.getPosition();
        const fwd = this.ship.getForward();
        const up = this.ship.getUp();
        const origin = pos.clone().addScaledVector(fwd, 8).addScaledVector(up, -3.5);
        const aim = this._getAimDirection(origin);

        const mesh = this._makeBoltMesh('belly');
        mesh.position.copy(origin);
        mesh.lookAt(origin.clone().add(aim));
        this.group.add(mesh);

        this.projectiles.push({
            kind: 'player_belly',
            mesh,
            vel: aim.multiplyScalar(640),
            damage: 260,
            splash: 75,
            life: 2.8
        });

        UI.notify('BELLY PLASMA FIRED!', 'Heavy violet-cyan plasma blast launched! Recharging 30s...', 'discovery', 2400);
        if (this.engine.audioManager && this.engine.audioManager.initialized && typeof this.engine.audioManager.playDiscoveryChime === 'function') {
            this.engine.audioManager.playDiscoveryChime();
        }
    }

    _fireFridayTurret() {
        if (this.enemies.length === 0 && !this.weakPoints.some(w => !w.destroyed)) return;
        const pos = this.ship.getPosition();
        let targetPos = null;
        let bestDist = 720;

        for (const en of this.enemies) {
            const d = en.mesh.position.distanceTo(pos);
            if (d < bestDist) {
                bestDist = d;
                targetPos = en.mesh.position;
            }
        }
        if (!targetPos && this.wave === 3) {
            const wp = this.weakPoints.find(w => !w.destroyed);
            if (wp) {
                const v = new THREE.Vector3();
                wp.mesh.getWorldPosition(v);
                if (v.distanceTo(pos) < 880) targetPos = v;
            }
        }
        if (!targetPos) return;

        const origin = pos.clone().add(new THREE.Vector3(0, 4.5, 0));
        const aim = targetPos.clone().sub(origin).normalize();
        const mesh = this._makeBoltMesh('blue');
        mesh.scale.setScalar(0.75);
        mesh.position.copy(origin);
        mesh.lookAt(origin.clone().add(aim));
        this.group.add(mesh);

        this.projectiles.push({
            kind: 'player_blue',
            mesh,
            vel: aim.multiplyScalar(760),
            damage: 16,
            splash: 0,
            life: 1.7
        });
    }

    _spawnExplosionBurst(pos, color = 0xff7722, radius = 16) {
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(1, 14, 10),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        mesh.position.copy(pos);
        this.group.add(mesh);
        this.impacts.push({ mesh, radius, life: 0.45, maxLife: 0.45 });
    }

    update(dt, onMothershipWeakened) {
        this._time += dt;

        // Animate realistic volumetric shader thrusters on Mothership & enemy baby/heavy fighters
        const pulse = 0.94 + Math.sin(this._time * 26.0) * 0.06;
        for (const tp of this._mothershipPlumes) {
            tp.mat.uniforms.uTime.value = this._time;
            tp.mat.uniforms.uIntensity.value = tp.baseIntensity * pulse;
        }
        for (const tp of this._enemyPlumes) {
            tp.mat.uniforms.uTime.value = this._time;
            tp.mat.uniforms.uIntensity.value = tp.baseIntensity * pulse;
        }

        // Animate idle smoke particles even during Wave Showcase Cutscene
        for (const en of this.enemies) {
            if (en.smoke) {
                const attr = en.smoke.geometry.attributes.position;
                const vels = en.smoke.userData.vel;
                for (let i = 0; i < vels.length; i++) {
                    vels[i].life += dt * 1.1;
                    if (vels[i].life >= 1) {
                        vels[i].life = 0;
                        attr.setXYZ(i, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.8, -2.5);
                    } else {
                        attr.setZ(i, attr.getZ(i) + vels[i].z * dt);
                    }
                }
                attr.needsUpdate = true;
            }
        }

        // Update transient impact explosions
        for (let i = this.impacts.length - 1; i >= 0; i--) {
            const im = this.impacts[i];
            im.life -= dt;
            const prog = 1 - Math.max(0, im.life / im.maxLife);
            im.mesh.scale.setScalar(1 + prog * im.radius);
            im.mesh.material.opacity = Math.max(0, (1 - prog) * 0.9);
            if (im.life <= 0) {
                this.group.remove(im.mesh);
                this.impacts.splice(i, 1);
            }
        }

        if (!this.active) return;

        this.primaryCooldown = Math.max(0, this.primaryCooldown - dt);
        this.bellyCooldown = Math.max(0, this.bellyCooldown - dt);
        this.turretCooldown = Math.max(0, this.turretCooldown - dt);
        this.shieldRegenDelay = Math.max(0, this.shieldRegenDelay - dt);
        this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
        this.dodgeInvuln = Math.max(0, this.dodgeInvuln - dt);

        if (this.dodgeTimer > 0) {
            this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
            const right = this.ship.getRight();
            this.ship.velocity.addScaledVector(right, this.dodgeDir * 240 * dt);
            if (this.ship.shipModel) {
                const prog = 1 - (this.dodgeTimer / 0.42);
                this.ship.shipModel.rotation.z = this.dodgeDir * Math.sin(prog * Math.PI) * 1.15;
            }
        } else if (this.ship.shipModel && Math.abs(this.ship.shipModel.rotation.z) > 0.002) {
            this.ship.shipModel.rotation.z = THREE.MathUtils.lerp(this.ship.shipModel.rotation.z, 0, Math.min(1, dt * 10));
        }

        if (this.shieldRegenDelay <= 0 && this.engine.state.ship.shields < 100) {
            this.engine.state.ship.shields = Math.min(100, this.engine.state.ship.shields + dt * 8.5);
        }

        if (this._leftHeld && this.engine.input.mode === 'flight' && !this.ship._inputLocked) {
            this.firePrimaryBlue();
        }
        if (this.turretCooldown <= 0) {
            this.turretCooldown = 0.72;
            this._fireFridayTurret();
        }

        const shipPos = this.ship.getPosition();

        // Update Enemies & AI
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const en = this.enemies[i];
            const toPlayer = shipPos.clone().sub(en.mesh.position);
            const dist = toPlayer.length();
            const dir = dist > 0.1 ? toPlayer.clone().normalize() : new THREE.Vector3(0, 0, 1);

            if (en.aggressive) {
                if (dist > 280) en.mesh.position.addScaledVector(dir, en.speed * dt);
                else if (dist < 130) en.mesh.position.addScaledVector(dir, -en.speed * 0.65 * dt);

                const perp = new THREE.Vector3(-dir.z, 0, dir.x);
                const orbitSign = (i % 2 === 0 ? 1 : -1);
                en.mesh.position.addScaledVector(perp, orbitSign * Math.sin(this._time * 1.4 + en.strafePhase) * (en.kind === 'heavy' ? 68 : 42) * dt);
                en.mesh.position.y += Math.cos(this._time * 1.8 + en.strafePhase) * 26 * dt;
                en.mesh.lookAt(shipPos);

                en.fireTimer -= dt;
                if (en.fireTimer <= 0 && dist < 850) {
                    en.fireTimer = en.kind === 'small' ? (1.85 + Math.random() * 1.1) : (1.15 + Math.random() * 0.65);
                    const bOrigin = en.mesh.position.clone().addScaledVector(dir, 9);
                    const spread = en.kind === 'small' ? 0.08 : 0.045;
                    const aim = dir.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)).normalize();
                    const bolt = this._makeBoltMesh('red');
                    bolt.position.copy(bOrigin);
                    bolt.lookAt(bOrigin.clone().add(aim));
                    this.group.add(bolt);
                    this.projectiles.push({
                        kind: 'enemy_red',
                        mesh: bolt,
                        vel: aim.multiplyScalar(en.kind === 'heavy' ? 390 : 320),
                        damage: en.kind === 'heavy' ? 12 : 6,
                        life: 2.6
                    });
                }
            }
        }

        // Mothership Weak Points Pulse + Covering Red Fire in Wave 3
        if (this.wave === 3 && this.mothership && !this.mothershipDefeated) {
            // Subtle slow drift rotation so 3 Port + 3 Starboard Weak Points stay intuitive to flank
            this.mothership.rotation.y += dt * 0.015;
            this.weakPoints.forEach((wp) => {
                if (!wp.destroyed && wp.mesh) {
                    const pulse = 1.0 + 0.14 * Math.sin(this._time * 5 + wp.id);
                    wp.mesh.scale.setScalar(pulse);
                }
            });
            // Occasional mothership plasma volley if player is far
            this._bossFireCd = (this._bossFireCd || 1.6) - dt;
            if (this._bossFireCd <= 0) {
                this._bossFireCd = 1.9;
                const dir = shipPos.clone().sub(this.mothership.position).normalize();
                const bOrigin = this.mothership.position.clone().addScaledVector(dir, 95);
                const bolt = this._makeBoltMesh('red');
                bolt.scale.setScalar(1.8);
                bolt.position.copy(bOrigin);
                bolt.lookAt(shipPos);
                this.group.add(bolt);
                this.projectiles.push({
                    kind: 'enemy_red',
                    mesh: bolt,
                    vel: dir.multiplyScalar(410),
                    damage: 14,
                    life: 3.0
                });
            }
        }

        // Update Projectiles & Hits
        const wpWorld = new THREE.Vector3();
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.mesh.position.addScaledVector(p.vel, dt);
            p.life -= dt;
            if (p.life <= 0) {
                this.group.remove(p.mesh);
                this.projectiles.splice(i, 1);
                continue;
            }

            if (p.kind === 'player_blue' || p.kind === 'player_belly') {
                let hit = false;
                // Check fighter collisions
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const en = this.enemies[j];
                    const hitR = en.hitRadius + (p.kind === 'player_belly' ? 10 : 2);
                    if (p.mesh.position.distanceTo(en.mesh.position) <= hitR) {
                        hit = true;
                        en.hp -= p.damage;
                        if (p.splash > 0) {
                            this.enemies.forEach((other) => {
                                if (other !== en && other.mesh.position.distanceTo(p.mesh.position) <= p.splash) {
                                    other.hp -= p.damage * 0.7;
                                }
                            });
                        }
                        this._spawnExplosionBurst(p.mesh.position, p.kind === 'player_belly' ? 0xe066ff : 0x33ddff, p.kind === 'player_belly' ? 32 : 8);
                        break;
                    }
                }
                // Check Mothership weak points in Wave 3
                if (!hit && this.wave === 3 && this.mothership) {
                    for (const wp of this.weakPoints) {
                        if (wp.destroyed) continue;
                        wp.mesh.getWorldPosition(wpWorld);
                        if (p.mesh.position.distanceTo(wpWorld) <= (p.kind === 'player_belly' ? 30 : 22)) {
                            hit = true;
                            wp.hp -= p.damage;
                            this._spawnExplosionBurst(wpWorld, p.kind === 'player_belly' ? 0xe066ff : 0xffaa33, p.kind === 'player_belly' ? 34 : 14);
                            if (wp.hp <= 0 && !wp.destroyed) {
                                wp.destroyed = true;
                                wp.mesh.visible = false;
                                this._spawnExplosionBurst(wpWorld, 0xff5500, 40);
                                UI.notify('WEAK POINT DESTROYED', `${this.weakPoints.filter(w => !w.destroyed).length} reactor nodes left on Mothership!`, 'discovery', 2800);
                            }
                            break;
                        }
                    }
                }

                // Prune destroyed enemies
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    if (this.enemies[j].hp <= 0) {
                        this._spawnExplosionBurst(this.enemies[j].mesh.position, 0xff6622, this.enemies[j].kind === 'heavy' ? 24 : 16);
                        this.group.remove(this.enemies[j].mesh);
                        this.enemies.splice(j, 1);
                    }
                }

                if (hit) {
                    this.group.remove(p.mesh);
                    this.projectiles.splice(i, 1);
                }
            } else {
                // Enemy Red Plasma hitting Milano (evaded during [Y] Dodge Drift, no harsh red screen flash)
                if (this.dodgeInvuln <= 0 && p.mesh.position.distanceTo(shipPos) <= 13.5) {
                    const shields = this.engine.state.ship.shields;
                    let dmg = p.damage;
                    if (shields > 0) {
                        const absorbed = Math.min(shields, dmg * 0.8);
                        this.engine.state.ship.shields -= absorbed;
                        dmg -= absorbed;
                    }
                    this.engine.state.ship.hull = Math.max(15, this.engine.state.ship.hull - dmg);
                    this.shieldRegenDelay = 3.2;
                    this._spawnExplosionBurst(shipPos, 0xff4433, 6);
                    this.group.remove(p.mesh);
                    this.projectiles.splice(i, 1);
                }
            }
        }

        // Advance Waves / Complete Combat
        if (this.wave === 1 && this.enemies.length === 0) {
            this.startWave(2);
        } else if (this.wave === 2 && this.enemies.length === 0) {
            this.startWave(3);
        } else if (this.wave === 3 && !this.mothershipDefeated) {
            const allWeakGone = this.weakPoints.every(w => w.destroyed);
            if (this.enemies.length === 0 && allWeakGone) {
                this.mothershipDefeated = true;
                this.stopCombat();
                if (onMothershipWeakened) onMothershipWeakened();
            }
        }

        this._updateCombatHUD();
        this._updateScopeReticle(shipPos);
    }

    _updateScopeReticle(shipPos) {
        const scopeEl = document.getElementById('ch3-targeting-scope');
        const tagEl = document.getElementById('ch3-scope-tag');
        if (!scopeEl) return;

        const fwd = this.ship.getForward().clone().normalize();
        let lockedLabel = '';
        let bestDot = 0.94;

        if (this.wave === 3 && this.mothership) {
            const wPos = new THREE.Vector3();
            for (const wp of this.weakPoints) {
                if (wp.destroyed) continue;
                wp.mesh.getWorldPosition(wPos);
                const d = wPos.distanceTo(shipPos);
                if (d < 1600) {
                    const dot = wPos.clone().sub(shipPos).normalize().dot(fwd);
                    if (dot > bestDot) {
                        bestDot = dot;
                        lockedLabel = `LOCK // ${wp.side} NODE (${Math.round(wp.hp)})`;
                    }
                }
            }
        }
        for (const en of this.enemies) {
            const d = en.mesh.position.distanceTo(shipPos);
            if (d < 1400) {
                const dot = en.mesh.position.clone().sub(shipPos).normalize().dot(fwd);
                if (dot > bestDot) {
                    bestDot = dot;
                    lockedLabel = en.kind === 'heavy'
                        ? `LOCK // HEAVY (${Math.round(en.hp)})`
                        : `LOCK // INTERCEPTOR (${Math.round(en.hp)})`;
                }
            }
        }

        if (lockedLabel) {
            scopeEl.classList.add('locked');
            if (tagEl) tagEl.textContent = lockedLabel;
        } else {
            scopeEl.classList.remove('locked');
            if (tagEl) tagEl.textContent = 'SCOPE READY';
        }
    }

    _updateCombatHUD() {
        const waveEl = document.getElementById('ch3-wave-label');
        const hostilesEl = document.getElementById('ch3-hostiles-label');
        const bellyFill = document.getElementById('ch3-belly-fill');
        const bellyStatus = document.getElementById('ch3-belly-status');
        const dodgeStatus = document.getElementById('ch3-dodge-status');

        if (waveEl) {
            waveEl.textContent = this.wave === 1
                ? 'WAVE 1 / 3 // LIGHT SWARM'
                : (this.wave === 2 ? 'WAVE 2 / 3 // HEAVY VANGUARDS' : 'WAVE 3 / 3 // HELVETA MOTHERSHIP');
        }
        if (hostilesEl) {
            const wpRem = this.wave === 3 ? this.weakPoints.filter(w => !w.destroyed).length : 0;
            hostilesEl.textContent = this.wave === 3
                ? `ESCORT: ${this.enemies.length} | WEAK POINTS: ${wpRem}/6`
                : `HOSTILES REMAINING: ${this.enemies.length}`;
        }
        const pct = Math.round(((this.bellyMaxCooldown - this.bellyCooldown) / this.bellyMaxCooldown) * 100);
        if (bellyFill) bellyFill.style.height = `${pct}%`;
        if (bellyStatus) {
            bellyStatus.textContent = this.bellyCooldown <= 0
                ? 'READY [RMB / B]'
                : `${Math.ceil(this.bellyCooldown)}S`;
            bellyStatus.style.color = this.bellyCooldown <= 0 ? '#e066ff' : '#ffd080';
        }
        if (dodgeStatus) {
            dodgeStatus.textContent = this.dodgeCooldown <= 0
                ? 'DODGE [Y]: READY'
                : `DODGE [Y]: ${this.dodgeCooldown.toFixed(1)}S`;
            dodgeStatus.style.color = this.dodgeCooldown <= 0 ? '#00ffaa' : '#ffd080';
        }
    }

    clearFightersOnly() {
        this.enemies.forEach(e => this.group.remove(e.mesh));
        this.enemies = [];
        this._enemyPlumes = [];
    }

    clearEntities() {
        this.clearFightersOnly();
        this.projectiles.forEach(p => this.group.remove(p.mesh));
        this.projectiles = [];
        this.impacts.forEach(im => this.group.remove(im.mesh));
        this.impacts = [];
        this._mothershipPlumes = [];
        if (this.mothership) {
            this.group.remove(this.mothership);
            this.mothership = null;
        }
        this.weakPoints = [];
    }

    dispose() {
        this.stopCombat();
        this.clearEntities();
        this.scene.remove(this.group);
    }
}
