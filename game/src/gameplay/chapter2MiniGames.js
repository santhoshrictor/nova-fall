// ═══════════════════════════════════════════════════════════
// NOVA//FALL — CHAPTER 2 INTERACTIVE UPGRADE & REPAIR MINI-GAMES
// Chapter-1-Grade Multi-Stage 2D Canvas Puzzles (3 Outpost + 3 Foundry)
// ═══════════════════════════════════════════════════════════

export class Chapter2MiniGame {
    constructor(audioManager = null) {
        this.audioManager = audioManager;
        this.active = false;
        this._rafId = null;
        this._keyHandler = null;
        this._overlay = null;
    }

    open(partKey, onSuccess, onCancel = null) {
        if (this.active) this.close(false);
        this.active = true;

        const meta = this._getMetadata(partKey);
        const overlay = document.createElement('div');
        overlay.id = 'ch2-minigame-modal';
        overlay.style.cssText = `
            position:fixed;inset:0;z-index:10120;display:flex;align-items:center;justify-content:center;
            background:rgba(3,9,20,0.88);backdrop-filter:blur(8px);font-family:'Orbitron','Share Tech Mono',monospace;color:#e6f6ff;
        `;

        overlay.innerHTML = `
            <div style="width:min(730px,95vw);background:linear-gradient(160deg,#08162a,#040b18);
                border:1px solid ${meta.accent};border-radius:10px;padding:20px 24px;box-shadow:0 0 44px ${meta.glow};">
                <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(0,212,255,0.25);padding-bottom:10px;margin-bottom:12px;">
                    <div>
                        <div style="font-size:10px;color:#ffaa00;letter-spacing:3px;">${meta.subtitle}</div>
                        <h3 style="margin:3px 0 0;font-size:18px;color:${meta.accent};letter-spacing:1.5px;">${meta.title}</h3>
                    </div>
                    <button id="ch2-mg-close" type="button" style="background:rgba(255,70,70,0.16);border:1px solid #ff5555;color:#ff9999;padding:6px 12px;border-radius:4px;font-family:inherit;font-size:11px;cursor:pointer;">[ESC] EXIT</button>
                </div>
                <p style="font-family:sans-serif;font-size:13px;line-height:1.45;color:#b2d7f0;margin:0 0 12px;">${meta.instruction}</p>
                <div id="ch2-mg-stage" style="display:flex;flex-direction:column;gap:10px;"></div>
                <div id="ch2-mg-status" style="margin-top:10px;font-size:13px;color:#ffd700;letter-spacing:1px;text-align:center;">INITIALIZING SUBSYSTEM...</div>
                <div style="margin-top:10px;padding:8px 12px;background:rgba(0,212,255,0.08);border-left:3px solid ${meta.accent};font-family:sans-serif;font-size:11.5px;color:#8cd8ff;">
                    <b>SCIENCE BRIEF:</b> ${meta.science}
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        this._overlay = overlay;

        let completed = false;
        const finishSuccess = () => {
            if (!this.active || completed) return;
            completed = true;
            const stEl = document.getElementById('ch2-mg-status');
            if (stEl) {
                stEl.textContent = 'SYSTEM CALIBRATED & HARDPOINT LOCKED ✓';
                stEl.style.color = '#00ff88';
            }
            if (this.audioManager && this.audioManager.initialized) {
                this.audioManager.playDiscoveryChime();
            }
            setTimeout(() => {
                this.close(false);
                if (onSuccess) onSuccess();
            }, 680);
        };

        const cancel = () => {
            this.close(false);
            if (onCancel) onCancel();
        };

        const closeBtn = document.getElementById('ch2-mg-close');
        if (closeBtn) closeBtn.onclick = cancel;

        this._keyHandler = (e) => {
            if (e.code === 'Escape' || e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                cancel();
            }
        };
        window.addEventListener('keydown', this._keyHandler, true);

        const stage = document.getElementById('ch2-mg-stage');
        const statusEl = document.getElementById('ch2-mg-status');

        switch (partKey) {
            case 'wingtips': this._runWingtipsGame(stage, statusEl, finishSuccess); break;
            case 'prow': this._runProwGame(stage, statusEl, finishSuccess); break;
            case 'dorsal': this._runDorsalGame(stage, statusEl, finishSuccess); break;
            case 'plasma_belly': this._runPlasmaBellyGame(stage, statusEl, finishSuccess); break;
            case 'overdrive': this._runOverdriveGame(stage, statusEl, finishSuccess); break;
            case 'khyron_repair': this._runKhyronRepairGame(stage, statusEl, finishSuccess); break;
            default: finishSuccess(); break;
        }
    }

    close() {
        this.active = false;
        if (this._rafId) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        if (this._keyHandler) {
            window.removeEventListener('keydown', this._keyHandler, true);
            this._keyHandler = null;
        }
        if (this._overlay && this._overlay.parentNode) {
            this._overlay.parentNode.removeChild(this._overlay);
        }
        this._overlay = null;
    }

    _getMetadata(key) {
        const map = {
            wingtips: {
                title: 'WINGTIP ROTATIONAL INERTIA & GYRO BALANCE',
                subtitle: 'SECTOR SPACE OUTPOST // HARDPOINT BAY 01',
                accent: '#00f0ff',
                glow: 'rgba(0,212,255,0.28)',
                instruction: 'Balance Port Ballast, Starboard Ballast, and Harmonic Trim sliders to level the Milano wing horizon (±1.5°) and phase-lock both cyan plasma curves (>=93%).',
                science: 'Moment of inertia scales with r² (I = Σmr²). Asymmetric mass at wide wingtips creates severe uncommanded roll torque during maneuvers.'
            },
            prow: {
                title: 'PROW KINETIC LANCE OPTICAL COLLIMATION',
                subtitle: 'SECTOR SPACE OUTPOST // HARDPOINT BAY 02',
                accent: '#00f0ff',
                glow: 'rgba(0,212,255,0.28)',
                instruction: 'Tune Port Coil, Nose Coil, and Starboard Coil deflection angles so all three particle lance beams converge straight into the target emitter ring.',
                science: 'Collimating off-axis accelerators along the center-of-mass vector maximizes forward kinetic impulse without pitching the hull.'
            },
            dorsal: {
                title: 'DORSAL TURRET POWER BUS + 360° GYRO TRACKING',
                subtitle: 'SECTOR SPACE OUTPOST // HARDPOINT BAY 03',
                accent: '#00f0ff',
                glow: 'rgba(0,212,255,0.28)',
                instruction: 'Step 1: Route power across the 3x4 Dorsal Turret Bus from INPUT → SERVO. Step 2: Intercept 5 evasive rogue drone pings on the 360° radar sweep.',
                science: 'Dual-axis gyro-stabilized gimbals isolate turret azimuth/elevation from spacecraft attitude changes via angular momentum conservation.'
            },
            plasma_belly: {
                title: 'BELLY QUAD PLASMA MAGNETIC PINCH & IGNITION',
                subtitle: 'MECHANICAL PLANET FOUNDRY // HEAVY BAY 01',
                accent: '#ffaa33',
                glow: 'rgba(255,170,51,0.30)',
                instruction: 'Step 1: Sync Cyan Containment Frequency & Phase to the Gold Plasma Wave (>=91%). Step 2: Fire all 4 Quad Cannon chambers while containment stays locked!',
                science: 'Magnetic pinch confinement bends ionized plasma inward via Lorentz forces (F = qv × B), insulating barrel walls from 12,000 K heat.'
            },
            overdrive: {
                title: 'OVERDRIVE TWIN POD FUEL CIRCUIT & VECTOR RIGGING',
                subtitle: 'MECHANICAL PLANET FOUNDRY // PROPULSION BAY 02',
                accent: '#00f0ff',
                glow: 'rgba(0,212,255,0.30)',
                instruction: 'Step 1: Route the 3x4 Deuterium Fuel Manifold to feed the twin pods. Step 2: Align Port & Starboard exhaust plumes straight along center thrust axis.',
                science: 'Symmetric multi-nozzle vectoring aligns net thrust directly through the vehicle barycenter, maximizing Δv without parasitic yaw.'
            },
            khyron_repair: {
                title: 'KHYRON STARFIGHTER BUS ROUTING & WING WELDING',
                subtitle: 'MECHANICAL PLANET FOUNDRY // ALLY DRYDOCK 03',
                accent: '#00ff88',
                glow: 'rgba(0,255,136,0.30)',
                instruction: 'Step 1: Click rotatable tiles to restore Starfighter Hyperdrive Bus continuity. Step 2: Hold mouse & drag steadily across all 6 glowing wing fracture seams to weld hull.',
                science: 'Closing jagged conductive fractures restores monocoque skin load paths and stops ionized propellant arcing across avionics.'
            }
        };
        return map[key] || map.wingtips;
    }

    // Helper: Spider-Man 2 style rotatable 3x4 circuit component
    _mountCircuitPuzzle(container, opts) {
        const { leftLabel, rightLabel, grid, entryRow = 1, entryBit = 8, exitRow = 2, exitBit = 2, onSolved } = opts;
        const baseMasks = {
            straight: [0b0101, 0b1010],
            corner:   [0b0011, 0b0110, 0b1100, 0b1001]
        };
        const tileMask = (t) => baseMasks[t.t][t.r % baseMasks[t.t].length];

        container.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;gap:14px;">
            <div style="font-size:11px;color:#ffaa00;text-align:right;width:105px;font-weight:700;">${leftLabel}</div>
            <div class="mg-circ-grid" style="display:grid;grid-template-columns:repeat(4,74px);gap:7px;background:#030812;padding:12px;border:1px solid rgba(0,212,255,0.35);border-radius:8px;"></div>
            <div style="font-size:11px;color:#00ff88;width:105px;font-weight:700;">${rightLabel}</div>
        </div>`;

        const gridEl = container.querySelector('.mg-circ-grid');
        let alreadySolved = false;

        const render = () => {
            const powered = Array.from({ length: 3 }, () => Array(4).fill(false));
            const q = [];
            if (tileMask(grid[entryRow][0]) & entryBit) {
                powered[entryRow][0] = true;
                q.push([entryRow, 0]);
            }
            const dirs = [[-1, 0, 1, 4], [0, 1, 2, 8], [1, 0, 4, 1], [0, -1, 8, 2]];
            while (q.length) {
                const [r, c] = q.shift();
                const m = tileMask(grid[r][c]);
                for (const [dr, dc, outB, inB] of dirs) {
                    const nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < 3 && nc >= 0 && nc < 4 && !powered[nr][nc]) {
                        if ((m & outB) && (tileMask(grid[nr][nc]) & inB)) {
                            powered[nr][nc] = true;
                            q.push([nr, nc]);
                        }
                    }
                }
            }

            const solved = powered[exitRow][3] && (tileMask(grid[exitRow][3]) & exitBit);
            gridEl.innerHTML = '';
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 4; c++) {
                    const tile = grid[r][c];
                    const m = tileMask(tile);
                    const isPow = powered[r][c];
                    const color = solved ? '#00ff88' : (isPow ? '#00f0ff' : (tile.fixed ? '#243c58' : '#ffaa00'));
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.style.cssText = `width:74px;height:74px;background:${isPow ? 'rgba(0,220,255,0.14)' : (tile.fixed ? 'rgba(8,16,30,0.65)' : 'rgba(40,28,8,0.55)')};border:2px solid ${isPow ? '#00e5ff' : (tile.fixed ? '#172a42' : '#ffaa00')};border-radius:8px;cursor:${tile.fixed ? 'default' : 'pointer'};padding:0;display:flex;align-items:center;justify-content:center;`;
                    const top = (m & 1) ? `<line x1="37" y1="37" x2="37" y2="0" stroke="${color}" stroke-width="8"/>` : '';
                    const right = (m & 2) ? `<line x1="37" y1="37" x2="74" y2="37" stroke="${color}" stroke-width="8"/>` : '';
                    const bot = (m & 4) ? `<line x1="37" y1="37" x2="37" y2="74" stroke="${color}" stroke-width="8"/>` : '';
                    const left = (m & 8) ? `<line x1="37" y1="37" x2="0" y2="37" stroke="${color}" stroke-width="8"/>` : '';
                    const dot = !tile.fixed ? `<circle cx="37" cy="37" r="8" fill="${color}" stroke="#040b18" stroke-width="2"/>` : `<circle cx="37" cy="37" r="4" fill="${color}"/>`;
                    btn.innerHTML = `<svg width="74" height="74">${top}${right}${bot}${left}${dot}</svg>`;
                    if (!tile.fixed) {
                        btn.onclick = () => {
                            if (alreadySolved || !this.active) return;
                            tile.r = (tile.r + 1) % 4;
                            if (this.audioManager && this.audioManager.initialized) this.audioManager.playHoverSound?.();
                            render();
                        };
                    }
                    gridEl.appendChild(btn);
                }
            }

            if (solved && !alreadySolved) {
                alreadySolved = true;
                setTimeout(() => { if (this.active && onSolved) onSolved(); }, 350);
            }
        };
        render();
    }

    // ── OUTPOST 1: WINGTIPS ROTATIONAL INERTIA & DUAL HARMONIC WAVE LOCK ──
    _runWingtipsGame(stage, statusEl, onWin) {
        let portMass = 22, stbdMass = 84, harmonic = 1.6;
        const targetMass = 50, targetHarm = 3.2;
        let holdLock = 0;

        stage.innerHTML = `
            <canvas id="mg-wing-cv" width="660" height="285" style="width:100%;background:#030812;border:1px solid rgba(0,212,255,0.3);border-radius:6px;"></canvas>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
                <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                    <div style="font-size:11px;color:#00e5ff;margin-bottom:4px;">PORT BALLAST: <span id="mg-wt-p">22</span> kg</div>
                    <input id="mg-wt-ps" type="range" min="10" max="90" value="22" style="width:100%;accent-color:#00e5ff;">
                </div>
                <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                    <div style="font-size:11px;color:#ffaa00;margin-bottom:4px;">STBD BALLAST: <span id="mg-wt-s">84</span> kg</div>
                    <input id="mg-wt-ss" type="range" min="10" max="90" value="84" style="width:100%;accent-color:#ffaa00;">
                </div>
                <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                    <div style="font-size:11px;color:#00ff88;margin-bottom:4px;">HARMONIC SYNC: <span id="mg-wt-h">1.6</span></div>
                    <input id="mg-wt-hs" type="range" min="1.0" max="5.0" step="0.1" value="1.6" style="width:100%;accent-color:#00ff88;">
                </div>
            </div>
        `;

        const cv = stage.querySelector('#mg-wing-cv');
        const ctx = cv.getContext('2d');
        const ps = stage.querySelector('#mg-wt-ps');
        const ss = stage.querySelector('#mg-wt-ss');
        const hs = stage.querySelector('#mg-wt-hs');
        ps.oninput = () => { portMass = Number(ps.value); stage.querySelector('#mg-wt-p').textContent = portMass; };
        ss.oninput = () => { stbdMass = Number(ss.value); stage.querySelector('#mg-wt-s').textContent = stbdMass; };
        hs.oninput = () => { harmonic = parseFloat(hs.value); stage.querySelector('#mg-wt-h').textContent = harmonic.toFixed(1); };

        let last = performance.now();
        const loop = (now) => {
            if (!this.active) return;
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const t = now * 0.0025;

            ctx.clearRect(0, 0, cv.width, cv.height);

            // Top section: Milano Wing Horizon Attitude Schematic
            const rollDeg = (stbdMass - portMass) * 0.45 + ((portMass + stbdMass) * 0.5 - targetMass) * 0.15;
            const rollRad = (rollDeg * Math.PI) / 180;
            const sx = 330, sy = 92;

            ctx.strokeStyle = 'rgba(0,229,255,0.18)';
            ctx.beginPath(); ctx.moveTo(80, sy); ctx.lineTo(580, sy); ctx.stroke();

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(rollRad);
            // Fuselage & Wide Wings
            ctx.strokeStyle = Math.abs(rollDeg) <= 2.2 ? '#00ff88' : '#00e5ff';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(-165, 0); ctx.lineTo(165, 0); ctx.stroke();
            ctx.fillStyle = '#ff9933';
            ctx.fillRect(-172, -11, 22, 22);
            ctx.fillRect(150, -11, 22, 22);
            ctx.fillStyle = '#183858';
            ctx.beginPath(); ctx.ellipse(0, 0, 34, 15, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#7ce8ff';
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = '#a8d5f2';
            ctx.font = '11px Share Tech Mono, monospace';
            ctx.fillText(`NET ROLL TORQUE: ${rollDeg >= 0 ? '+' : ''}${rollDeg.toFixed(1)}° (TARGET: ±2.2° @ ~50kg)`, 18, 22);

            // Bottom section: Phase Harmonic Oscilloscope
            const wy = 212;
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.beginPath(); ctx.moveTo(30, wy); ctx.lineTo(630, wy); ctx.stroke();

            let errSum = 0;
            const samples = 110;
            ctx.strokeStyle = '#ffaa00';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            for (let i = 0; i <= samples; i++) {
                const x = 30 + (i / samples) * 600;
                const nx = (i / samples) * Math.PI * 2;
                const y = wy - Math.sin(nx * targetHarm + t) * 44;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();

            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            for (let i = 0; i <= samples; i++) {
                const x = 30 + (i / samples) * 600;
                const nx = (i / samples) * Math.PI * 2;
                const yt = Math.sin(nx * targetHarm + t);
                const yu = Math.sin(nx * harmonic + t);
                errSum += Math.abs(yt - yu);
                const y = wy - yu * 44;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();

            const syncPct = Math.max(0, Math.min(100, Math.round((1 - errSum / (samples * 1.1)) * 100)));
            const massOk = Math.abs(portMass - targetMass) <= 5 && Math.abs(stbdMass - targetMass) <= 5;
            const rollOk = Math.abs(rollDeg) <= 2.2;

            if (massOk && rollOk && syncPct >= 93) {
                holdLock = Math.min(100, holdLock + dt * 95);
                statusEl.style.color = '#00ff88';
                statusEl.textContent = `INERTIA & WAVE LOCKED (${Math.round(holdLock)}%)...`;
                if (holdLock >= 100) { onWin(); return; }
            } else {
                holdLock = Math.max(0, holdLock - dt * 35);
                statusEl.style.color = '#ffd700';
                statusEl.textContent = `ROLL: ${rollDeg.toFixed(1)}° | BALLAST AVG: ${Math.round((portMass + stbdMass) / 2)}/50 kg | WAVE SYNC: ${syncPct}%`;
            }

            this._rafId = requestAnimationFrame(loop);
        };
        this._rafId = requestAnimationFrame(loop);
    }

    // ── OUTPOST 2: PROW KINETIC LANCE OPTICAL COLLIMATION (MIRROR STYLE) ──
    _runProwGame(stage, statusEl, onWin) {
        const lances = [
            { x: 105, y: 70,  target: 24,  angle: -24, label: 'PORT LANCE' },
            { x: 105, y: 155, target: 0,   angle: 28,  label: 'NOSE LANCE' },
            { x: 105, y: 240, target: -24, angle: 19,  label: 'STBD LANCE' }
        ];
        const targetCore = { x: 545, y: 155 };

        stage.innerHTML = `
            <canvas id="mg-prow-cv" width="660" height="305" style="width:100%;background:#030812;border:1px solid rgba(0,212,255,0.3);border-radius:6px;"></canvas>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
                ${lances.map((l, i) => `
                    <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                        <div style="font-size:11px;color:#00e5ff;margin-bottom:4px;">${l.label}: <span id="mg-pr-v-${i}">${l.angle}°</span></div>
                        <input id="mg-pr-s-${i}" type="range" min="-55" max="55" value="${l.angle}" style="width:100%;accent-color:#ffaa00;">
                    </div>
                `).join('')}
            </div>
        `;

        const cv = stage.querySelector('#mg-prow-cv');
        const ctx = cv.getContext('2d');
        lances.forEach((l, i) => {
            const sl = stage.querySelector(`#mg-pr-s-${i}`);
            sl.oninput = () => {
                l.angle = Number(sl.value);
                stage.querySelector(`#mg-pr-v-${i}`).textContent = `${sl.value}°`;
            };
        });

        const draw = () => {
            if (!this.active) return;
            ctx.clearRect(0, 0, cv.width, cv.height);

            // Magnetic Flux Grid Background
            ctx.strokeStyle = 'rgba(0,212,255,0.08)';
            for (let x = 60; x < 620; x += 55) { ctx.beginPath(); ctx.moveTo(x, 15); ctx.lineTo(x, 290); ctx.stroke(); }

            // Aperture Core
            ctx.save();
            ctx.fillStyle = '#00e5ff';
            ctx.shadowColor = '#00e5ff';
            ctx.shadowBlur = 18;
            ctx.beginPath(); ctx.arc(targetCore.x, targetCore.y, 26, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.fillStyle = '#03121e';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('FOCUS', targetCore.x, targetCore.y + 4);
            ctx.textAlign = 'left';

            let aligned = 0;
            lances.forEach((l) => {
                ctx.strokeStyle = 'rgba(0,212,255,0.65)';
                ctx.lineWidth = 4;
                ctx.beginPath(); ctx.moveTo(0, l.y); ctx.lineTo(l.x, l.y); ctx.stroke();

                const rad = (l.angle * Math.PI) / 180;
                ctx.save();
                ctx.translate(l.x, l.y);
                ctx.rotate(rad);
                ctx.fillStyle = '#88d8ff';
                ctx.fillRect(-10, -24, 20, 48);
                ctx.restore();

                const ideal = Math.atan2(targetCore.y - l.y, targetCore.x - l.x);
                const diff = l.angle - l.target;
                const ok = Math.abs(diff) <= 4;
                if (ok) aligned++;

                const actualRay = ideal + (diff * 1.45 * Math.PI) / 180;
                const len = ok ? Math.hypot(targetCore.x - l.x, targetCore.y - l.y) : 540;
                ctx.strokeStyle = ok ? '#00ff88' : '#ffaa00';
                ctx.lineWidth = ok ? 4.5 : 2.5;
                ctx.beginPath(); ctx.moveTo(l.x, l.y);
                ctx.lineTo(l.x + Math.cos(actualRay) * len, l.y + Math.sin(actualRay) * len);
                ctx.stroke();
            });

            if (aligned === 3) {
                statusEl.style.color = '#00ff88';
                statusEl.textContent = 'ALL 3 PROW LANCES COLLIMATED ON CORE — LOCKING HARDPOINT!';
                onWin();
                return;
            }
            statusEl.style.color = '#ffd700';
            statusEl.textContent = `CONVERGED LANCES: ${aligned} / 3 (AIM ALL 3 BEAMS INTO CYAN APERTURE)`;
            this._rafId = requestAnimationFrame(draw);
        };
        this._rafId = requestAnimationFrame(draw);
    }

    // ── OUTPOST 3: DORSAL TURRET 3x4 POWER BUS + 360 RADAR INTERCEPT ──
    _runDorsalGame(stage, statusEl, onWin) {
        statusEl.textContent = 'STAGE 1/2: ROUTE DORSAL POWER BUS FROM INPUT → SERVO';
        const grid = [
            [{ t: 'corner', r: 1, fixed: true }, { t: 'straight', r: 1, fixed: true }, { t: 'corner', r: 2, fixed: true }, { t: 'corner', r: 2, fixed: true }],
            [{ t: 'straight', r: 1, fixed: true }, { t: 'straight', r: 0 }, { t: 'corner', r: 0 }, { t: 'straight', r: 0, fixed: true }],
            [{ t: 'corner', r: 0, fixed: true }, { t: 'straight', r: 1, fixed: true }, { t: 'corner', r: 2 }, { t: 'straight', r: 1, fixed: true }]
        ];

        this._mountCircuitPuzzle(stage, {
            leftLabel: 'MILANO +<br/>BUS →',
            rightLabel: '→ DORSAL<br/>SERVO',
            grid,
            onSolved: () => {
                if (!this.active) return;
                statusEl.textContent = 'STAGE 2/2: INTERCEPT 5 ROGUE DRONE PINGS ON 360° RADAR';
                stage.innerHTML = `<canvas id="mg-dorsal-cv" width="640" height="275" style="width:100%;background:#030b16;border:1px solid rgba(0,212,255,0.35);border-radius:6px;cursor:crosshair;"></canvas>`;
                const cv = stage.querySelector('#mg-dorsal-cv');
                const ctx = cv.getContext('2d');
                const cx = cv.width / 2, cy = cv.height / 2;
                const targets = [0, 1, 2, 3, 4].map(i => ({
                    ang: i * 1.25 + 0.3,
                    rad: 48 + (i % 3) * 32,
                    speed: (i % 2 === 0 ? 0.95 : -0.82),
                    hit: false
                }));
                let hits = 0;

                cv.onclick = (e) => {
                    if (!this.active) return;
                    const r = cv.getBoundingClientRect();
                    const mx = (e.clientX - r.left) * (cv.width / r.width);
                    const my = (e.clientY - r.top) * (cv.height / r.height);
                    for (const t of targets) {
                        if (t.hit) continue;
                        const tx = cx + Math.cos(t.ang) * t.rad;
                        const ty = cy + Math.sin(t.ang) * t.rad;
                        if (Math.hypot(mx - tx, my - ty) <= 24) {
                            t.hit = true;
                            hits++;
                            if (this.audioManager && this.audioManager.initialized) this.audioManager.playHoverSound?.();
                            statusEl.textContent = `ROGUE DRONE LOCKS: ${hits} / 5`;
                            if (hits >= 5) { onWin(); return; }
                            break;
                        }
                    }
                };

                let sweep = 0;
                let last = performance.now();
                const drawRadar = (now) => {
                    if (!this.active) return;
                    const dt = Math.min(0.05, (now - last) / 1000);
                    last = now;
                    sweep += dt * 2.1;
                    ctx.clearRect(0, 0, cv.width, cv.height);

                    [38, 76, 114].forEach(rad => {
                        ctx.strokeStyle = 'rgba(0,229,255,0.22)';
                        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
                    });
                    ctx.strokeStyle = 'rgba(0,255,150,0.5)';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * 118, cy + Math.sin(sweep) * 118); ctx.stroke();

                    targets.forEach(t => {
                        t.ang += dt * t.speed;
                        const tx = cx + Math.cos(t.ang) * t.rad;
                        const ty = cy + Math.sin(t.ang) * t.rad;
                        ctx.fillStyle = t.hit ? '#00ff88' : '#ff5544';
                        ctx.beginPath(); ctx.arc(tx, ty, t.hit ? 6 : 11, 0, Math.PI * 2); ctx.fill();
                        if (!t.hit) {
                            ctx.strokeStyle = '#ffaa55';
                            ctx.beginPath(); ctx.arc(tx, ty, 16, 0, Math.PI * 2); ctx.stroke();
                        }
                    });
                    this._rafId = requestAnimationFrame(drawRadar);
                };
                this._rafId = requestAnimationFrame(drawRadar);
            }
        });
    }

    // ── FOUNDRY 1: BELLY QUAD PLASMA FREQUENCY CONFINEMENT + 4-BARREL IGNITION ──
    _runPlasmaBellyGame(stage, statusEl, onWin) {
        let freqUser = 1.9, phaseUser = 0.3;
        const freqTarget = 3.4, phaseTarget = 1.7;
        let barrels = 0;

        stage.innerHTML = `
            <canvas id="mg-pb-cv" width="660" height="255" style="width:100%;background:#0a0604;border:1px solid rgba(255,170,51,0.35);border-radius:6px;"></canvas>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div style="background:rgba(32,18,6,0.55);padding:8px 10px;border-radius:6px;border:1px solid rgba(255,170,51,0.25);">
                    <div style="font-size:11px;color:#ffaa33;margin-bottom:4px;">MAGNETIC FREQUENCY: <span id="mg-pb-f">1.9</span></div>
                    <input id="mg-pb-fs" type="range" min="1.0" max="5.0" step="0.1" value="1.9" style="width:100%;accent-color:#ffaa33;">
                </div>
                <div style="background:rgba(32,18,6,0.55);padding:8px 10px;border-radius:6px;border:1px solid rgba(255,170,51,0.25);">
                    <div style="font-size:11px;color:#00e5ff;margin-bottom:4px;">PINCH PHASE LOCK: <span id="mg-pb-p">0.3</span></div>
                    <input id="mg-pb-ps" type="range" min="0.0" max="3.1" step="0.1" value="0.3" style="width:100%;accent-color:#00e5ff;">
                </div>
            </div>
            <button id="mg-pb-fire" type="button" style="width:100%;padding:11px;background:rgba(255,160,40,0.22);border:1px solid #ffaa33;color:#fff;font-family:inherit;font-size:12px;font-weight:700;cursor:pointer;border-radius:5px;">IGNITE QUAD BARREL CHAMBER (<span id="mg-pb-cnt">0</span> / 4)</button>
        `;

        const cv = stage.querySelector('#mg-pb-cv');
        const ctx = cv.getContext('2d');
        const fs = stage.querySelector('#mg-pb-fs');
        const ps = stage.querySelector('#mg-pb-ps');
        const fireBtn = stage.querySelector('#mg-pb-fire');
        fs.oninput = () => { freqUser = parseFloat(fs.value); stage.querySelector('#mg-pb-f').textContent = freqUser.toFixed(1); };
        ps.oninput = () => { phaseUser = parseFloat(ps.value); stage.querySelector('#mg-pb-p').textContent = phaseUser.toFixed(1); };

        let curSync = 0;
        fireBtn.onclick = () => {
            if (!this.active) return;
            if (curSync >= 91) {
                barrels++;
                stage.querySelector('#mg-pb-cnt').textContent = barrels;
                if (this.audioManager && this.audioManager.initialized) this.audioManager.playHoverSound?.();
                if (barrels >= 4) { onWin(); return; }
            } else {
                statusEl.style.color = '#ff6644';
                statusEl.textContent = `SYNC TOO LOW (${curSync}%) — LOCK WAVE >=91% BEFORE FIRING CHAMBER!`;
            }
        };

        const draw = (now) => {
            if (!this.active) return;
            const t = now * 0.0025;
            ctx.clearRect(0, 0, cv.width, cv.height);

            // Quad Barrel Status Strip
            for (let b = 0; b < 4; b++) {
                const bx = 55 + b * 150;
                const lit = b < barrels;
                ctx.fillStyle = lit ? 'rgba(0,255,136,0.2)' : 'rgba(255,150,40,0.08)';
                ctx.strokeStyle = lit ? '#00ff88' : '#ff9933';
                ctx.lineWidth = 2;
                ctx.fillRect(bx, 14, 110, 34);
                ctx.strokeRect(bx, 14, 110, 34);
                ctx.fillStyle = lit ? '#00ff88' : '#ffd080';
                ctx.font = 'bold 11px Share Tech Mono, monospace';
                ctx.fillText(lit ? `BARREL ${b + 1}: ARMED` : `BARREL ${b + 1}: IDLE`, bx + 10, 35);
            }

            // Dual Harmonic Wave Match
            const mid = 158;
            let errSum = 0;
            const samples = 115;
            ctx.strokeStyle = '#ffaa00';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let i = 0; i <= samples; i++) {
                const x = 25 + (i / samples) * 610;
                const nx = (i / samples) * Math.PI * 2;
                const y = mid - Math.sin(nx * freqTarget + phaseTarget + t) * 72;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();

            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let i = 0; i <= samples; i++) {
                const x = 25 + (i / samples) * 610;
                const nx = (i / samples) * Math.PI * 2;
                const yt = Math.sin(nx * freqTarget + phaseTarget + t);
                const yu = Math.sin(nx * freqUser + phaseUser + t);
                errSum += Math.abs(yt - yu);
                const y = mid - yu * 72;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();

            curSync = Math.max(0, Math.min(100, Math.round((1 - errSum / (samples * 1.1)) * 100)));
            statusEl.style.color = curSync >= 91 ? '#00ff88' : '#ffd700';
            statusEl.textContent = curSync >= 91
                ? `PINCH STABLE (${curSync}%) — CLICK IGNITE BARREL (${barrels}/4)!`
                : `MAGNETIC PINCH SYNC: ${curSync}% (MATCH GOLD WAVE >=91%)`;
            this._rafId = requestAnimationFrame(draw);
        };
        this._rafId = requestAnimationFrame(draw);
    }

    // ── FOUNDRY 2: OVERDRIVE FUEL MANIFOLD ROUTER + TWIN NOZZLE PLUME ALIGN ──
    _runOverdriveGame(stage, statusEl, onWin) {
        statusEl.textContent = 'STAGE 1/2: ROUTE OVERDRIVE DEUTERIUM MANIFOLD CIRCUIT';
        const grid = [
            [{ t: 'corner', r: 1, fixed: true }, { t: 'straight', r: 1, fixed: true }, { t: 'corner', r: 2, fixed: true }, { t: 'corner', r: 2, fixed: true }],
            [{ t: 'straight', r: 1, fixed: true }, { t: 'corner', r: 0 }, { t: 'corner', r: 3, fixed: true }, { t: 'straight', r: 0, fixed: true }],
            [{ t: 'corner', r: 0, fixed: true }, { t: 'corner', r: 2 }, { t: 'straight', r: 0 }, { t: 'straight', r: 1, fixed: true }]
        ];

        this._mountCircuitPuzzle(stage, {
            leftLabel: 'CORE TANK<br/>DEUTERIUM →',
            rightLabel: '→ OVERDRIVE<br/>INJECTORS',
            grid,
            onSolved: () => {
                if (!this.active) return;
                statusEl.textContent = 'STAGE 2/2: ALIGN PORT & STBD NOZZLE VECTORS (±2°) & BOOST >=92%';
                let portDeg = -22, stbdDeg = 19, flow = 42;

                stage.innerHTML = `
                    <canvas id="mg-ov-cv" width="660" height="235" style="width:100%;background:#030812;border:1px solid rgba(0,212,255,0.3);border-radius:6px;"></canvas>
                    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
                        <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                            <div style="font-size:11px;color:#00e5ff;margin-bottom:4px;">PORT GIMBAL: <span id="mg-ov-p">-22°</span></div>
                            <input id="mg-ov-ps" type="range" min="-28" max="28" value="-22" style="width:100%;accent-color:#00e5ff;">
                        </div>
                        <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                            <div style="font-size:11px;color:#ffaa00;margin-bottom:4px;">STBD GIMBAL: <span id="mg-ov-s">+19°</span></div>
                            <input id="mg-ov-ss" type="range" min="-28" max="28" value="19" style="width:100%;accent-color:#ffaa00;">
                        </div>
                        <div style="background:rgba(0,30,60,0.45);padding:8px 10px;border-radius:6px;border:1px solid rgba(0,212,255,0.2);">
                            <div style="font-size:11px;color:#00ff88;margin-bottom:4px;">THRUST INJECTOR: <span id="mg-ov-f">42%</span></div>
                            <input id="mg-ov-fs" type="range" min="10" max="100" value="42" style="width:100%;accent-color:#00ff88;">
                        </div>
                    </div>
                `;

                const cv = stage.querySelector('#mg-ov-cv');
                const ctx = cv.getContext('2d');
                const ps = stage.querySelector('#mg-ov-ps');
                const ss = stage.querySelector('#mg-ov-ss');
                const fs = stage.querySelector('#mg-ov-fs');
                ps.oninput = () => { portDeg = Number(ps.value); stage.querySelector('#mg-ov-p').textContent = `${portDeg}°`; };
                ss.oninput = () => { stbdDeg = Number(ss.value); stage.querySelector('#mg-ov-s').textContent = `${stbdDeg}°`; };
                fs.oninput = () => { flow = Number(fs.value); stage.querySelector('#mg-ov-f').textContent = `${flow}%`; };

                const drawVector = () => {
                    if (!this.active) return;
                    ctx.clearRect(0, 0, cv.width, cv.height);

                    const pods = [
                        { x: 185, y: 76, deg: portDeg, label: 'PORT POD' },
                        { x: 185, y: 162, deg: stbdDeg, label: 'STARBOARD POD' }
                    ];
                    pods.forEach(p => {
                        ctx.strokeStyle = 'rgba(0,255,150,0.22)';
                        ctx.setLineDash([5, 5]);
                        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(610, p.y); ctx.stroke();
                        ctx.setLineDash([]);

                        ctx.fillStyle = '#18385a';
                        ctx.strokeStyle = '#7ce8ff';
                        ctx.fillRect(p.x - 65, p.y - 18, 65, 36);
                        ctx.strokeRect(p.x - 65, p.y - 18, 65, 36);
                        ctx.fillStyle = '#cceeff';
                        ctx.font = '10px Share Tech Mono, monospace';
                        ctx.fillText(p.label, p.x - 60, p.y + 4);

                        const aligned = Math.abs(p.deg) <= 2 && flow >= 92;
                        const rad = (p.deg * Math.PI) / 180;
                        const plumeLen = 80 + flow * 2.4;
                        ctx.save();
                        ctx.translate(p.x, p.y);
                        ctx.rotate(rad);
                        const grd = ctx.createLinearGradient(0, 0, plumeLen, 0);
                        grd.addColorStop(0, aligned ? 'rgba(0,255,170,0.95)' : 'rgba(0,220,255,0.9)');
                        grd.addColorStop(1, 'rgba(0,0,0,0)');
                        ctx.fillStyle = grd;
                        ctx.beginPath();
                        ctx.moveTo(0, -14);
                        ctx.lineTo(plumeLen, 0);
                        ctx.lineTo(0, 14);
                        ctx.closePath();
                        ctx.fill();
                        ctx.restore();
                    });

                    if (Math.abs(portDeg) <= 2 && Math.abs(stbdDeg) <= 2 && flow >= 92) {
                        statusEl.style.color = '#00ff88';
                        statusEl.textContent = 'SYMMETRIC OVERDRIVE VECTOR LOCKED — SEATING PODS!';
                        onWin();
                        return;
                    }
                    this._rafId = requestAnimationFrame(drawVector);
                };
                this._rafId = requestAnimationFrame(drawVector);
            }
        });
    }

    // ── FOUNDRY 3: KHYRON HYPERDRIVE BUS + HOLD-DRAG PLASMA WING WELDING ──
    _runKhyronRepairGame(stage, statusEl, onWin) {
        statusEl.textContent = 'STAGE 1/2: RECONNECT KHYRON HYPERDRIVE POWER BUS';
        const grid = [
            [{ t: 'corner', r: 1, fixed: true }, { t: 'straight', r: 1, fixed: true }, { t: 'corner', r: 2, fixed: true }, { t: 'corner', r: 2, fixed: true }],
            [{ t: 'straight', r: 1, fixed: true }, { t: 'straight', r: 0 }, { t: 'corner', r: 0 }, { t: 'straight', r: 0, fixed: true }],
            [{ t: 'corner', r: 0, fixed: true }, { t: 'straight', r: 1, fixed: true }, { t: 'corner', r: 2 }, { t: 'straight', r: 1, fixed: true }]
        ];

        this._mountCircuitPuzzle(stage, {
            leftLabel: 'DRY DOCK<br/>POWER →',
            rightLabel: '→ KHYRON<br/>IGNITION',
            grid,
            onSolved: () => {
                if (!this.active) return;
                statusEl.textContent = 'STAGE 2/2: HOLD MOUSE & DRAG ACROSS ALL 6 WING FRACTURES (WATCH TORCH HEAT)';
                stage.innerHTML = `<canvas id="mg-kh-cv" width="660" height="275" style="width:100%;background:#041214;border:1px solid rgba(0,255,136,0.35);border-radius:6px;cursor:crosshair;"></canvas>`;
                const cv = stage.querySelector('#mg-kh-cv');
                const ctx = cv.getContext('2d');

                const seams = [
                    { x: 110, y: 195, welded: false },
                    { x: 205, y: 155, welded: false },
                    { x: 295, y: 175, welded: false },
                    { x: 390, y: 120, welded: false },
                    { x: 475, y: 138, welded: false },
                    { x: 560, y: 88,  welded: false }
                ];
                let dragging = false;
                let pointerX = 0, pointerY = 0;

                const checkAt = (clientX, clientY) => {
                    const r = cv.getBoundingClientRect();
                    pointerX = (clientX - r.left) * (cv.width / r.width);
                    pointerY = (clientY - r.top) * (cv.height / r.height);
                    for (const s of seams) {
                        if (!s.welded && Math.hypot(pointerX - s.x, pointerY - s.y) <= 28) {
                            s.welded = true;
                            if (this.audioManager && this.audioManager.initialized) this.audioManager.playHoverSound?.();
                        }
                    }
                    const cnt = seams.filter(s => s.welded).length;
                    statusEl.textContent = `WELDED WING FRACTURE NODES: ${cnt} / 6`;
                    if (cnt >= seams.length) onWin();
                };

                cv.onmousedown = (e) => { dragging = true; checkAt(e.clientX, e.clientY); };
                cv.onmousemove = (e) => { if (dragging) checkAt(e.clientX, e.clientY); };
                window.addEventListener('mouseup', () => { dragging = false; }, { once: false });

                const drawWeld = () => {
                    if (!this.active) return;
                    ctx.clearRect(0, 0, cv.width, cv.height);

                    // Damaged Jedi Starfighter Wing Silhouette
                    ctx.fillStyle = 'rgba(20,42,46,0.75)';
                    ctx.strokeStyle = 'rgba(0,255,150,0.28)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(60, 225); ctx.lineTo(590, 55); ctx.lineTo(610, 145); ctx.lineTo(130, 245); ctx.closePath();
                    ctx.fill(); ctx.stroke();

                    // Fracture Seam Line
                    const allDone = seams.every(s => s.welded);
                    ctx.strokeStyle = allDone ? '#00ff88' : '#ff6622';
                    ctx.lineWidth = 5;
                    ctx.beginPath();
                    seams.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
                    ctx.stroke();

                    seams.forEach((s, i) => {
                        ctx.fillStyle = s.welded ? '#00ff88' : '#ff9922';
                        ctx.beginPath(); ctx.arc(s.x, s.y, s.welded ? 13 : 16, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = '#031214';
                        ctx.font = 'bold 11px Orbitron, monospace';
                        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                        ctx.fillText(String(i + 1), s.x, s.y);
                    });
                    ctx.textAlign = 'left';

                    if (dragging) {
                        ctx.fillStyle = 'rgba(255,220,120,0.75)';
                        ctx.beginPath(); ctx.arc(pointerX, pointerY, 10, 0, Math.PI * 2); ctx.fill();
                    }
                    this._rafId = requestAnimationFrame(drawWeld);
                };
                this._rafId = requestAnimationFrame(drawWeld);
            }
        });
    }
}
