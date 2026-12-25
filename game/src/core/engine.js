// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Game Engine Core
// Game loop, scene management, input handling, global state
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// ── INPUT MANAGER ──────────────────────────────────────────

export class InputManager {
    constructor() {
        this.keys = {};
        this.keysPressed = {};
        this.keysReleased = {};
        this.mouse = { x: 0, y: 0, dx: 0, dy: 0, buttons: 0 };
        this.mouseMoved = false;
        this.scroll = 0;
        this.mode = 'ui'; // 'flight', 'ui', 'dialogue', 'disabled'
        this.pointerLocked = false;
        this._prevKeys = {};
        this._rawDx = 0;
        this._rawDy = 0;
        this._clicks = [];

        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onMouseMove = this._onMouseMove.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseUp = this._onMouseUp.bind(this);
        this._onWheel = this._onWheel.bind(this);
        this._onPointerLockChange = this._onPointerLockChange.bind(this);
        this._onClick = this._onClick.bind(this);

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        window.addEventListener('mousemove', this._onMouseMove);
        window.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mouseup', this._onMouseUp);
        window.addEventListener('wheel', this._onWheel, { passive: true });
        window.addEventListener('click', this._onClick);
        document.addEventListener('pointerlockchange', this._onPointerLockChange);
    }

    _onKeyDown(e) {
        if (e.repeat) return;
        if (e.altKey && e.code === 'KeyJ') return;
        this.keys[e.code] = true;
        this.keysPressed[e.code] = true;
    }

    _onKeyUp(e) {
        this.keys[e.code] = false;
        this.keysReleased[e.code] = true;
    }

    _onMouseMove(e) {
        this._rawDx += e.movementX || 0;
        this._rawDy += e.movementY || 0;
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
        this.mouseMoved = true;
    }

    _onMouseDown(e) {
        this.mouse.buttons = e.buttons;
    }

    _onMouseUp(e) {
        this.mouse.buttons = e.buttons;
    }

    _onWheel(e) {
        this.scroll += e.deltaY;
    }

    _onClick(e) {
        this._clicks.push({ x: e.clientX, y: e.clientY, button: e.button });
    }

    _onPointerLockChange() {
        this.pointerLocked = !!document.pointerLockElement;
    }

    update() {
        this.mouse.dx = this._rawDx;
        this.mouse.dy = this._rawDy;
        this._rawDx = 0;
        this._rawDy = 0;
    }

    postUpdate() {
        this.keysPressed = {};
        this.keysReleased = {};
        this.scroll = 0;
        this.mouseMoved = false;
        this._clicks = [];
    }

    isDown(code) { return !!this.keys[code]; }
    isPressed(code) { return !!this.keysPressed[code]; }
    isReleased(code) { return !!this.keysReleased[code]; }
    getClicks() { return this._clicks; }

    requestPointerLock(canvas) {
        if (!this.pointerLocked) {
            canvas.requestPointerLock();
        }
    }

    exitPointerLock() {
        if (this.pointerLocked || (typeof document !== 'undefined' && document.pointerLockElement)) {
            document.exitPointerLock();
        }
        this.pointerLocked = false;
    }

    setMode(mode) {
        this.mode = mode;
    }

    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('mousemove', this._onMouseMove);
        window.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mouseup', this._onMouseUp);
        window.removeEventListener('wheel', this._onWheel);
        window.removeEventListener('click', this._onClick);
        document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    }
}

// ── CHROMATIC ABERRATION SHADER ─────────────────────────────

const ChromaticAberrationShader = {
    uniforms: {
        tDiffuse: { value: null },
        intensity: { value: 0.0 },
        time: { value: 0.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float intensity;
        uniform float time;
        varying vec2 vUv;
        void main() {
            vec2 uv = vUv;
            float offset = intensity * 0.008;
            // Add subtle scan line jitter when damaged
            float jitter = intensity * sin(time * 50.0 + uv.y * 200.0) * 0.001;
            float r = texture2D(tDiffuse, uv + vec2(offset + jitter, 0.0)).r;
            float g = texture2D(tDiffuse, uv).g;
            float b = texture2D(tDiffuse, uv - vec2(offset + jitter, 0.0)).b;
            // Vignette (only when taking damage)
            vec2 vig = uv * (1.0 - uv);
            float vigFactor = pow(clamp(vig.x * vig.y * 16.0, 0.0, 1.0), 0.2);
            vec3 color = vec3(r, g, b) * mix(1.0, vigFactor, intensity * 0.6);
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

// ── GAME STATE ─────────────────────────────────────────────

export class GameState {
    constructor() {
        this.chapter = 0;
        this.scene = 'title'; // title, cockpitIntro, spaceFlight, station, observatory, jumping
        this.location = 'Unknown Sector';
        this.missionTime = 0;
        this.paused = false;

        // Ship
        this.ship = {
            name: 'VOID RUNNER',
            hull: 42, // Start damaged
            fuel: 28,
            heat: 65,
            power: 35,
            shields: 0,
            speed: 0,
            modules: {
                engines: { health: 40, online: false },
                reactor: { health: 30, online: false },
                scanner: { health: 55, online: false },
                navigation: { health: 20, online: false },
                jumpCore: { health: 10, online: false },
                shields: { health: 0, online: false },
                lifeSupport: { health: 60, online: true },
                communications: { health: 45, online: false },
                laboratory: { health: 0, online: false }
            },
            powerRouting: {
                engine: 2,
                cooling: 2,
                sensors: 2,
                shields: 2
            }
        };

        // Science
        this.discoveries = {};
        this.cosmicAtlas = {};
        this.scannedObjects = new Set();

        // Narrative
        this.chapter0Complete = false;
        this.chapter1Complete = false;
        this.choices = {};
        this.dialogueFlags = {};
        this.relationships = { elara: 0 };

        // Consequences
        this.consequences = [];
        this.factionReputation = {
            conservatory: 0,
            freebound: 0,
            synod: 0,
            openNetwork: 0
        };

        // World
        this.gateRepaired = false;
        this.coordinatesShared = null; // null = not decided, true/false
        this.observatoryUpgrades = [];
        this.visitedLocations = new Set();

        // Meta
        this.playtime = 0;
        this.saveSlot = 0;
    }

    serialize() {
        return JSON.stringify({
            ...this,
            scannedObjects: [...this.scannedObjects],
            visitedLocations: [...this.visitedLocations]
        });
    }

    static deserialize(json) {
        const data = JSON.parse(json);
        const state = new GameState();
        Object.assign(state, data);
        state.scannedObjects = new Set(data.scannedObjects || []);
        state.visitedLocations = new Set(data.visitedLocations || []);
        return state;
    }
}

// ── GAME ENGINE ────────────────────────────────────────────

export class GameEngine {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.input = new InputManager();
        this.state = new GameState();
        this.clock = new THREE.Clock();
        this.running = false;
        this.currentScene = null;
        this.scenes = {};
        this.listeners = {};

        // Three.js core
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.85;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.shadowMap.enabled = false;
        this.renderSuspended = false;

        // Default scene and camera (overridden by game scenes)
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(
            65, window.innerWidth / window.innerHeight, 0.1, 100000
        );
        this.camera.position.set(0, 0, 10);

        // Post-processing
        this.composer = new EffectComposer(this.renderer);
        this.renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(this.renderPass);

        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5)),
            0.55, // strength
            0.35, // radius
            0.85  // threshold
        );
        this.composer.addPass(this.bloomPass);

        this.chromaticPass = new ShaderPass(ChromaticAberrationShader);
        this.chromaticPass.uniforms.intensity.value = 0.0;
        this.composer.addPass(this.chromaticPass);

        // Damage effect intensity
        this.damageIntensity = 0;
        this.targetDamageIntensity = 0;

        // Resize handler
        this._onResize = this._onResize.bind(this);
        window.addEventListener('resize', this._onResize);

        // Elapsed time for shaders
        this.elapsed = 0;
    }

    _onResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
        this.composer.setSize(w, h);
        this.bloomPass.resolution.set(Math.floor(w * 0.5), Math.floor(h * 0.5));
    }

    setScene(scene, camera) {
        this.scene = scene;
        this.camera = camera;
        this.renderPass.scene = scene;
        this.renderPass.camera = camera;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
    }

    registerScene(name, sceneObj) {
        this.scenes[name] = sceneObj;
    }

    async switchScene(name) {
        if (this.currentScene && this.currentScene.onExit) {
            this.currentScene.onExit();
        }
        this.currentScene = this.scenes[name];
        if (this.currentScene && this.currentScene.onEnter) {
            await this.currentScene.onEnter(this);
        }
    }

    on(event, callback) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(callback);
    }

    emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(cb => cb(data));
        }
    }

    start() {
        this.running = true;
        this.clock.start();
        this._loop();
    }

    _loop() {
        if (!this.running) return;
        requestAnimationFrame(() => this._loop());

        const dt = Math.min(this.clock.getDelta(), 0.05); // Cap delta time
        this.elapsed += dt;

        if (this.state.paused) return;

        // Update input
        this.input.update();

        // Update mission time
        this.state.missionTime += dt;
        this.state.playtime += dt;

        // Update current scene
        if (this.currentScene && this.currentScene.update) {
            this.currentScene.update(dt, this);
        }

        // Update damage effect
        this.damageIntensity += (this.targetDamageIntensity - this.damageIntensity) * dt * 3;
        this.chromaticPass.uniforms.intensity.value = this.damageIntensity;
        this.chromaticPass.uniforms.time.value = this.elapsed;

        // Render (suspended cleanly during fullscreen opaque video cutscenes for lag-free playback)
        if (!this.renderSuspended) {
            this.composer.render();
        }

        // Post update input
        this.input.postUpdate();
    }

    setDamageEffect(intensity) {
        this.targetDamageIntensity = Math.max(0, Math.min(1, intensity));
    }

    flashDamage() {
        this.damageIntensity = 0.8;
        const overlay = document.getElementById('damage-overlay');
        overlay.classList.add('active');
        setTimeout(() => overlay.classList.remove('active'), 200);
    }

    setBloom(strength, radius, threshold) {
        this.bloomPass.strength = strength;
        this.bloomPass.radius = radius;
        this.bloomPass.threshold = threshold;
    }

    pause() {
        this.state.paused = true;
        document.getElementById('pause-menu').classList.add('visible');
    }

    resume() {
        this.state.paused = false;
        document.getElementById('pause-menu').classList.remove('visible');
    }

    destroy() {
        this.running = false;
        this.input.destroy();
        this.renderer.dispose();
        window.removeEventListener('resize', this._onResize);
    }
}

// ── UI HELPERS ─────────────────────────────────────────────

export const UI = {
    show(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('visible');
    },

    hide(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('visible');
    },

    hideImmediate(id) {
        const el = document.getElementById(id);
        if (el) {
            el.classList.add('hidden');
            el.classList.remove('visible');
        }
    },

    setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    },

    setHTML(id, html) {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    },

    setGauge(id, valueId, percent, thresholds = { warning: 30, critical: 15 }) {
        const fill = document.getElementById(id);
        const val = document.getElementById(valueId);
        if (fill) {
            fill.style.width = percent + '%';
            fill.classList.remove('warning', 'critical');
            if (percent <= thresholds.critical) fill.classList.add('critical');
            else if (percent <= thresholds.warning) fill.classList.add('warning');
        }
        if (val) val.textContent = Math.round(percent) + '%';
    },

    setHeatGauge(id, valueId, percent) {
        // Heat is inverted — high is bad
        const fill = document.getElementById(id);
        const val = document.getElementById(valueId);
        if (fill) {
            fill.style.width = percent + '%';
            fill.classList.remove('warning', 'critical');
            if (percent >= 85) fill.classList.add('critical');
            else if (percent >= 60) fill.classList.add('warning');
        }
        if (val) val.textContent = Math.round(percent) + '%';
    },

    showPrompt(text) {
        const el = document.getElementById('hud-prompt');
        if (el) {
            el.innerHTML = text;
            el.classList.add('visible');
        }
    },

    hidePrompt() {
        const el = document.getElementById('hud-prompt');
        if (el) el.classList.remove('visible');
    },

    showWarning(text) {
        const el = document.getElementById('hud-warning');
        if (el) {
            el.textContent = text;
            el.classList.add('visible');
        }
    },

    hideWarning() {
        const el = document.getElementById('hud-warning');
        if (el) el.classList.remove('visible');
    },

    notify(title, message, type = 'info', duration = 4000) {
        const container = document.getElementById('notification-container');
        const notif = document.createElement('div');
        notif.className = `notification ${type}`;
        notif.innerHTML = `
            <div class="notification-title">${title}</div>
            <div>${message}</div>
        `;
        container.appendChild(notif);
        setTimeout(() => {
            notif.style.opacity = '0';
            notif.style.transform = 'translateX(30px)';
            notif.style.transition = 'all 0.4s ease';
            setTimeout(() => notif.remove(), 400);
        }, duration);
    },

    showChapterTitle(number, name, duration = 4000) {
        return new Promise(resolve => {
            document.getElementById('chapter-number').textContent = number;
            document.getElementById('chapter-name').textContent = name;
            document.getElementById('chapter-title').classList.add('visible');
            setTimeout(() => {
                document.getElementById('chapter-title').classList.remove('visible');
                setTimeout(resolve, 1500);
            }, duration);
        });
    },

    showGameTitle() {
        return new Promise(resolve => {
            const el = document.getElementById('game-title-flash');
            el.classList.add('visible');
            setTimeout(() => {
                el.classList.remove('visible');
                resolve();
            }, 4200);
        });
    },

    showTransmission(text, source) {
        return new Promise(resolve => {
            document.getElementById('transmission-text').textContent = text;
            document.getElementById('transmission-source').textContent = source;
            const el = document.getElementById('transmission-overlay');
            el.classList.add('visible');

            const onClick = () => {
                el.classList.remove('visible');
                el.removeEventListener('click', onClick);
                setTimeout(resolve, 500);
            };
            // Auto-advance after delay or on click
            setTimeout(() => {
                el.addEventListener('click', onClick);
            }, 1000);
            setTimeout(onClick, 8000);
        });
    },

    showConsequence(text) {
        const el = document.getElementById('consequence-flash');
        el.textContent = text;
        el.classList.remove('visible');
        void el.offsetWidth; // reflow
        el.classList.add('visible');
        setTimeout(() => el.classList.remove('visible'), 4500);
    },

    triggerSlipstream() {
        const el = document.getElementById('slipstream-overlay');
        if (el) {
            el.classList.remove('active');
            void el.offsetWidth;
            el.classList.add('active');
            setTimeout(() => el.classList.remove('active'), 500);
        }
    },

    updateShipHUD(state) {
        this.setGauge('gauge-hull', 'val-hull', state.ship.hull);
        this.setGauge('gauge-fuel', 'val-fuel', state.ship.fuel);
        this.setHeatGauge('gauge-heat', 'val-heat', state.ship.heat);
        this.setGauge('gauge-power', 'val-power', state.ship.power);
        this.setGauge('gauge-shields', 'val-shields', state.ship.shields);
        this.setText('hud-speed', Math.round(state.ship.speed));
        this.setText('hud-location', state.location);

        // Power Routing UI
        if (state.ship.powerRouting) {
            const pr = state.ship.powerRouting;
            document.getElementById('power-routing-panel').classList.add('visible');
            const setBars = (id, val) => {
                const container = document.getElementById(id);
                if (container) {
                    Array.from(container.children).forEach((bar, i) => {
                        if (i < val) bar.classList.add('active');
                        else bar.classList.remove('active');
                    });
                }
            };
            setBars('power-bars-engine', pr.engine);
            setBars('power-bars-cooling', pr.cooling);
            setBars('power-bars-sensors', pr.sensors);
            setBars('power-bars-shields', pr.shields);
        } else {
            document.getElementById('power-routing-panel').classList.remove('visible');
        }

        // Format mission time
        const t = Math.floor(state.missionTime);
        const h = Math.floor(t / 3600);
        const m = Math.floor((t % 3600) / 60);
        const s = t % 60;
        this.setText('hud-time', `T+${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`);
    },

    _typewriterActive: null,

    typewriterText(elementId, text, speed = 30) {
        // If previous typewriter is active, finish it immediately
        if (this._typewriterActive) {
            this._typewriterActive.complete();
        }

        return new Promise(resolve => {
            const el = document.getElementById(elementId);
            if (!el) { resolve(); return; }
            el.innerHTML = '';
            let i = 0;
            let timerId = null;
            const cursor = document.createElement('span');
            cursor.className = 'typewriter-cursor';

            const complete = () => {
                if (timerId) clearTimeout(timerId);
                el.textContent = text;
                if (cursor.parentNode) cursor.remove();
                this._typewriterActive = null;
                resolve();
            };

            this._typewriterActive = { complete, elementId };

            const type = () => {
                if (!this._typewriterActive || this._typewriterActive.complete !== complete) return;
                if (i < text.length) {
                    el.textContent = text.substring(0, i + 1);
                    el.appendChild(cursor);
                    i++;
                    timerId = setTimeout(type, speed);
                } else {
                    complete();
                }
            };
            type();
        });
    },

    completeTypewriter() {
        if (this._typewriterActive) {
            this._typewriterActive.complete();
            return true;
        }
        return false;
    },

    isTypewriterActive() {
        return !!this._typewriterActive;
    },

    // ── MISSION TRACKER ─────────────────────────────────────
    updateMissionTracker(missionName, objectiveText, destName, distKm, navType = 'MISSION') {
        const panel = document.getElementById('mission-tracker');
        if (!panel) return;
        const mEl = document.getElementById('mt-mission-name');
        const oEl = document.getElementById('mt-objective-text');
        const dEl = document.getElementById('mt-dest-name');
        const distEl = document.getElementById('mt-dest-dist');
        if (mEl) mEl.textContent = missionName || '—';
        if (oEl) oEl.textContent = objectiveText || '—';
        if (dEl) {
            const typePrefix = navType === 'MANUAL' ? '[MANUAL NAV] ' : '';
            dEl.textContent = `${typePrefix}${destName || '—'}`;
        }
        if (distEl) {
            if (distKm !== null && distKm !== undefined) {
                const meters = Math.round(distKm * 1000);
                distEl.textContent = `${meters} M`;
                distEl.style.fontFamily = "'Share Tech Mono', monospace, 'Courier New'";
                distEl.style.fontWeight = '700';
                distEl.style.letterSpacing = '1px';
            } else {
                distEl.textContent = '';
            }
        }
        panel.classList.add('visible');
    },

    hideMissionTracker() {
        const panel = document.getElementById('mission-tracker');
        if (panel) panel.classList.remove('visible');
    },

    // ── FUEL ALERTS ─────────────────────────────────────────
    showFuelAlert(level) {
        // Disabled fuel alerts — fuel is temporarily unlimited
        const el = document.getElementById('fuel-alert');
        if (el) el.classList.remove('visible');
    },

    // ── HEAT ALERTS ─────────────────────────────────────────
    showHeatAlert(type) {
        // type: 'high' | 'locked' | null
        let el = document.getElementById('heat-alert');
        if (!el) return;
        el.className = 'heat-alert';
        if (type === 'locked') {
            el.textContent = '🔒 BOOST LOCKED — COOLING DOWN';
            el.classList.add('critical');
            el.classList.add('visible');
        } else if (type === 'high') {
            el.textContent = '🌡 ENGINE TEMP HIGH';
            el.classList.add('warning');
            el.classList.add('visible');
        } else {
            el.classList.remove('visible');
        }
    },

    // ── NAV ARROW ────────────────────────────────────────────
    updateNavArrow(screenX, screenY, label, distKm, visible) {
        const el = document.getElementById('nav-arrow');
        if (!el) return;
        if (!visible) {
            el.classList.remove('visible');
            return;
        }
        el.classList.add('visible');
        const labelEl = el.querySelector('.nav-arrow-label');
        const distEl = el.querySelector('.nav-arrow-dist');
        if (labelEl) labelEl.textContent = label || 'DESTINATION';
        if (distEl) {
            if (distKm !== null && distKm !== undefined) {
                const meters = Math.round(distKm * 1000);
                distEl.textContent = `${meters} M`;
                distEl.style.fontFamily = "'Share Tech Mono', monospace, 'Courier New'";
                distEl.style.fontWeight = '700';
            } else {
                distEl.textContent = '';
            }
        }
        el.style.left = `${screenX}px`;
        el.style.top = `${screenY}px`;
    }
};

// ── MATH UTILITIES ─────────────────────────────────────────

export const MathUtils = {
    lerp(a, b, t) { return a + (b - a) * t; },
    clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },
    smoothstep(edge0, edge1, x) {
        const t = MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
    },
    randomRange(min, max) { return min + Math.random() * (max - min); },
    randomInt(min, max) { return Math.floor(MathUtils.randomRange(min, max + 1)); },
    degToRad(deg) { return deg * Math.PI / 180; },
    radToDeg(rad) { return rad * 180 / Math.PI; }
};
