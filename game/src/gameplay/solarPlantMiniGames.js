// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Dyson Solar Power Plant 2D Calibration Mini-Games
// 3 Unique Mini-Games (Mirrors, Frequency Resonance, Grid Circuit)
// ═══════════════════════════════════════════════════════════

export class SolarPlantMiniGame {
    /**
     * @param {Object} opts
     * @param {'mirrors'|'frequency'|'circuit'} opts.type
     * @param {string} opts.plantName
     * @param {Object} [opts.audioManager]
     * @param {Function} opts.onComplete
     * @param {Function} [opts.onCancel]
     */
    constructor({ type = 'mirrors', plantName = 'SOLAR COLLECTOR', audioManager = null, onComplete, onCancel }) {
        this.type = type;
        this.plantName = plantName;
        this.audioManager = audioManager;
        this.onComplete = onComplete;
        this.onCancel = onCancel;
        this.running = false;
        this.completed = false;
        this._raf = null;
        this._modal = null;
    }

    start() {
        if (this.running) return;
        this.running = true;
        this._buildDOM();
        this._bindEvents();
        this._loop();
    }

    destroy() {
        this.running = false;
        if (this._raf) cancelAnimationFrame(this._raf);
        window.removeEventListener('keydown', this._onKeyDown, true);
        if (this._modal && this._modal.parentNode) {
            this._modal.parentNode.removeChild(this._modal);
        }
        this._modal = null;
    }

    _finish() {
        if (this.completed) return;
        this.completed = true;
        if (this.audioManager && this.audioManager.initialized) {
            this.audioManager.playDiscoveryChime();
        }
        setTimeout(() => {
            this.destroy();
            if (this.onComplete) this.onComplete();
        }, 750);
    }

    _cancel() {
        this.destroy();
        if (this.onCancel) this.onCancel();
    }

    _buildDOM() {
        const titles = {
            mirrors:   'HELIOSTAT MIRROR ALIGNMENT',
            frequency: 'SOLAR PLASMA RESONANCE SYNC',
            circuit:   'SUPERCONDUCTING GRID ROUTER'
        };
        const subtitles = {
            mirrors:   'Angle all 3 solar collector wings to focus Aurelia rays onto the central thermal core.',
            frequency: 'Match the collector frequency and phase sliders to Aurelia’s solar wave (> 92% lock).',
            circuit:   'Click conduit tiles to route a continuous power path from Solar Bus to Emitter.'
        };
        const lessons = {
            mirrors:   'SCIENCE BRIEF: Concentrated Solar Power uses law of reflection (θᵢ = θᵣ) to focus stellar flux.',
            frequency: 'SCIENCE BRIEF: Wireless microwave power beaming requires phase-locked resonance harmonics.',
            circuit:   'SCIENCE BRIEF: Closed superconducting buses deliver high current with near-zero resistive loss.'
        };

        const modal = document.createElement('div');
        modal.id = 'solar-plant-minigame-modal';
        modal.style.cssText = `
            position:fixed; inset:0; z-index:9500; display:flex; align-items:center; justify-content:center;
            background:rgba(4, 10, 22, 0.86); backdrop-filter:blur(8px); font-family:'Orbitron','Share Tech Mono',monospace;
        `;

        modal.innerHTML = `
            <div style="width:700px; max-width:94vw; background:linear-gradient(160deg,#081529,#040b18); border:1px solid #00e5ff; border-radius:10px; box-shadow:0 0 40px rgba(0,212,255,0.28); padding:22px 26px; color:#e6f6ff;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(0,212,255,0.25); padding-bottom:10px; margin-bottom:14px;">
                    <div>
                        <div style="font-size:11px; color:#ffaa00; letter-spacing:3px;">${this.plantName}</div>
                        <div style="font-size:19px; font-weight:700; color:#00f0ff; letter-spacing:1.5px; margin-top:2px;">${titles[this.type]}</div>
                    </div>
                    <button id="sp-close-btn" style="background:rgba(255,70,70,0.16); border:1px solid #ff5555; color:#ff8888; padding:6px 12px; cursor:pointer; font-family:inherit; border-radius:4px;">[ESC] EXIT</button>
                </div>
                <div style="font-size:12px; color:#a8d5f2; margin-bottom:12px; font-family:sans-serif;">${subtitles[this.type]}</div>
                <div id="sp-stage" style="display:flex; flex-direction:column; gap:12px;"></div>
                <div id="sp-status" style="margin-top:12px; font-size:13px; color:#ffd700; letter-spacing:1px; text-align:center;">CALIBRATING...</div>
                <div style="margin-top:10px; padding:8px 12px; background:rgba(0,212,255,0.08); border-left:3px solid #00e5ff; font-size:11px; color:#8cd8ff; font-family:sans-serif;">${lessons[this.type]}</div>
            </div>
        `;
        document.body.appendChild(modal);
        this._modal = modal;
        this._stage = modal.querySelector('#sp-stage');
        this._statusEl = modal.querySelector('#sp-status');

        if (this.type === 'mirrors') this._initMirrorsUI();
        else if (this.type === 'frequency') this._initFrequencyUI();
        else this._initCircuitUI();
    }

    _bindEvents() {
        this._onKeyDown = (e) => {
            if (e.code === 'Escape' || e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this._cancel();
            }
        };
        window.addEventListener('keydown', this._onKeyDown, true);
        const closeBtn = this._modal.querySelector('#sp-close-btn');
        if (closeBtn) closeBtn.onclick = () => this._cancel();
    }

    // ── MINI-GAME 1: HELIOSTAT MIRRORS ───────────────────────
    _initMirrorsUI() {
        this._mirrors = [
            { x: 110, y: 75,  target: 28,  angle: -20 },
            { x: 110, y: 170, target: 0,   angle: 35  },
            { x: 110, y: 265, target: -28, angle: 18  }
        ];
        this._receiver = { x: 540, y: 170 };

        this._stage.innerHTML = `
            <canvas id="sp-canvas" width="640" height="330" style="width:100%; background:#030812; border:1px solid rgba(0,212,255,0.3); border-radius:6px;"></canvas>
            <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:10px;">
                ${[0,1,2].map(i => `
                    <div style="background:rgba(0,30,60,0.45); padding:8px 10px; border-radius:6px; border:1px solid rgba(0,212,255,0.2);">
                        <div style="font-size:11px; color:#00e5ff; margin-bottom:4px;">MIRROR ${i+1}: <span id="m-val-${i}">0°</span></div>
                        <input id="m-slider-${i}" type="range" min="-60" max="60" value="${this._mirrors[i].angle}" style="width:100%; accent-color:#ffaa00;">
                    </div>
                `).join('')}
            </div>
        `;
        this._canvas = this._stage.querySelector('#sp-canvas');
        this._ctx = this._canvas.getContext('2d');
        [0,1,2].forEach(i => {
            const sl = this._stage.querySelector(`#m-slider-${i}`);
            const lbl = this._stage.querySelector(`#m-val-${i}`);
            lbl.textContent = `${sl.value}°`;
            sl.oninput = () => {
                this._mirrors[i].angle = Number(sl.value);
                lbl.textContent = `${sl.value}°`;
            };
        });
    }

    _drawMirrors() {
        const ctx = this._ctx;
        ctx.clearRect(0, 0, 640, 330);

        // Receiver Core
        ctx.save();
        ctx.fillStyle = '#00e5ff';
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(this._receiver.x, this._receiver.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#03121e';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CORE', this._receiver.x, this._receiver.y + 4);

        let alignedCount = 0;
        this._mirrors.forEach((m, idx) => {
            // Incoming sun ray from left
            ctx.strokeStyle = 'rgba(255, 200, 60, 0.75)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, m.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();

            // Mirror line
            const rad = (m.angle * Math.PI) / 180;
            const len = 34;
            ctx.save();
            ctx.translate(m.x, m.y);
            ctx.rotate(rad);
            ctx.strokeStyle = '#99e6ff';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(-len * 0.3, -len);
            ctx.lineTo(len * 0.3, len);
            ctx.stroke();
            ctx.restore();

            // Reflected ray angle: base direction to core corresponds to m.target
            const idealAngle = Math.atan2(this._receiver.y - m.y, this._receiver.x - m.x);
            const diffDeg = m.angle - m.target;
            const isAligned = Math.abs(diffDeg) <= 5;
            if (isAligned) alignedCount++;

            const actualRayAngle = idealAngle + (diffDeg * 1.4 * Math.PI) / 180;
            const rayDist = isAligned ? Math.hypot(this._receiver.x - m.x, this._receiver.y - m.y) : 520;
            ctx.strokeStyle = isAligned ? '#00ff88' : '#ffaa00';
            ctx.lineWidth = isAligned ? 4 : 2;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(m.x + Math.cos(actualRayAngle) * rayDist, m.y + Math.sin(actualRayAngle) * rayDist);
            ctx.stroke();
        });

        this._statusEl.textContent = alignedCount === 3
            ? 'ALL 3 SOLAR BEAMS FOCUSED — ACTIVATING POWER PLANT!'
            : `ALIGNED BEAMS: ${alignedCount} / 3 (AIM RAYS INTO CYAN CORE)`;
        if (alignedCount === 3) {
            this._statusEl.style.color = '#00ff88';
            this._finish();
        }
    }

    // ── MINI-GAME 2: SOLAR PLASMA FREQUENCY RESONANCE ────────
    _initFrequencyUI() {
        this._freqTarget = 3.2;
        this._phaseTarget = 1.4;
        this._freqUser = 1.8;
        this._phaseUser = 0.2;

        this._stage.innerHTML = `
            <canvas id="sp-canvas" width="640" height="290" style="width:100%; background:#030812; border:1px solid rgba(0,212,255,0.3); border-radius:6px;"></canvas>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
                <div style="background:rgba(0,30,60,0.45); padding:10px; border-radius:6px; border:1px solid rgba(0,212,255,0.2);">
                    <div style="font-size:11px; color:#00e5ff; margin-bottom:5px;">HARMONIC FREQUENCY: <span id="f-val">1.8</span></div>
                    <input id="f-slider" type="range" min="1.0" max="5.0" step="0.1" value="1.8" style="width:100%; accent-color:#00e5ff;">
                </div>
                <div style="background:rgba(0,30,60,0.45); padding:10px; border-radius:6px; border:1px solid rgba(0,212,255,0.2);">
                    <div style="font-size:11px; color:#ffaa00; margin-bottom:5px;">PHASE LOCK: <span id="p-val">0.2</span></div>
                    <input id="p-slider" type="range" min="0.0" max="3.1" step="0.1" value="0.2" style="width:100%; accent-color:#ffaa00;">
                </div>
            </div>
        `;
        this._canvas = this._stage.querySelector('#sp-canvas');
        this._ctx = this._canvas.getContext('2d');
        const fS = this._stage.querySelector('#f-slider');
        const pS = this._stage.querySelector('#p-slider');
        fS.oninput = () => {
            this._freqUser = parseFloat(fS.value);
            this._stage.querySelector('#f-val').textContent = this._freqUser.toFixed(1);
        };
        pS.oninput = () => {
            this._phaseUser = parseFloat(pS.value);
            this._stage.querySelector('#p-val').textContent = this._phaseUser.toFixed(1);
        };
    }

    _drawFrequency() {
        const ctx = this._ctx;
        const w = 640, h = 290, mid = h / 2;
        ctx.clearRect(0, 0, w, h);

        // Center grid
        ctx.strokeStyle = 'rgba(0,212,255,0.12)';
        ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();

        const t = performance.now() * 0.002;
        let errSum = 0;
        const samples = 120;

        // Gold target solar wave
        ctx.strokeStyle = '#ffaa00';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
            const x = (i / samples) * w;
            const nx = (i / samples) * Math.PI * 2;
            const y = mid - Math.sin(nx * this._freqTarget + this._phaseTarget + t) * 85;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Cyan user wave
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
            const x = (i / samples) * w;
            const nx = (i / samples) * Math.PI * 2;
            const yTarget = Math.sin(nx * this._freqTarget + this._phaseTarget + t);
            const yUser = Math.sin(nx * this._freqUser + this._phaseUser + t);
            errSum += Math.abs(yTarget - yUser);
            const y = mid - yUser * 85;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const matchPct = Math.max(0, Math.min(100, Math.round((1 - errSum / (samples * 1.1)) * 100)));
        if (matchPct >= 93) {
            this._statusEl.style.color = '#00ff88';
            this._statusEl.textContent = `RESONANCE LOCKED (${matchPct}%) — COLLECTOR ONLINE!`;
            this._finish();
        } else {
            this._statusEl.textContent = `WAVE SYNC: ${matchPct}% (NEED >= 93% TO IGNITE COLLECTOR)`;
        }
    }

    // ── MINI-GAME 3: SPIDER-MAN 2 INSPIRED DIRECTIONAL CIRCUIT TRACE ──
    _initCircuitUI() {
        // Simple 3x4 directional circuit (Top=1, Right=2, Bottom=4, Left=8)
        // Solvable in just 3–4 clicks with explicit yellow directional arrows!
        const baseMasks = {
            straight: [0b0101, 0b1010], // 0: vertical (↕), 1: horizontal (↔)
            corner:   [0b0011, 0b0110, 0b1100, 0b1001]
        };
        // Direct upper-path corridor: row 1 col 0 -> (1,1) -> (1,2) -> down to (2,2) -> (2,3) out!
        // Start with only 3 rotated conduit switches so it's fun, intuitive, and Spider-Man 2 inspired!
        this._grid = [
            [ {t:'corner',r:1, fixed:true},  {t:'straight',r:1, fixed:true}, {t:'corner',r:2, fixed:true},  {t:'corner',r:2, fixed:true} ],
            [ {t:'straight',r:1, fixed:true},{t:'straight',r:0},             {t:'corner',r:0},             {t:'straight',r:0, fixed:true} ],
            [ {t:'corner',r:0, fixed:true},  {t:'straight',r:1, fixed:true}, {t:'corner',r:2},             {t:'straight',r:1, fixed:true} ]
        ];
        this._baseMasks = baseMasks;

        this._stage.innerHTML = `<div style="display:flex; align-items:center; justify-content:center; gap:14px;">
            <div style="font-size:11px; color:#ffaa00; text-align:right; width:100px; font-weight:700;">SOLAR +<br/>INPUT →</div>
            <div id="sp-circuit-grid" style="display:grid; grid-template-columns:repeat(4,80px); gap:8px; background:#030812; padding:14px; border:1px solid rgba(0,212,255,0.35); border-radius:8px;"></div>
            <div style="font-size:11px; color:#00ff88; width:100px; font-weight:700;">→ GATE RX-7<br/>EMITTER</div>
        </div>`;

        this._gridEl = this._stage.querySelector('#sp-circuit-grid');
        this._renderCircuit();
    }

    _tileMask(tile) {
        const arr = this._baseMasks[tile.t];
        return arr[tile.r % arr.length];
    }

    _renderCircuit() {
        // BFS from (row=1, col=0) left input (8) -> reach (row=2, col=3) right output (2)
        const powered = Array.from({ length: 3 }, () => Array(4).fill(false));
        const q = [];
        if (this._tileMask(this._grid[1][0]) & 8) {
            powered[1][0] = true;
            q.push([1, 0]);
        }
        const dirs = [
            [-1, 0, 1, 4],
            [ 0, 1, 2, 8],
            [ 1, 0, 4, 1],
            [ 0,-1, 8, 2]
        ];
        while (q.length) {
            const [r, c] = q.shift();
            const m = this._tileMask(this._grid[r][c]);
            for (const [dr, dc, outBit, inBit] of dirs) {
                const nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < 3 && nc >= 0 && nc < 4 && !powered[nr][nc]) {
                    if ((m & outBit) && (this._tileMask(this._grid[nr][nc]) & inBit)) {
                        powered[nr][nc] = true;
                        q.push([nr, nc]);
                    }
                }
            }
        }

        const solved = powered[2][3] && (this._tileMask(this._grid[2][3]) & 2);
        this._gridEl.innerHTML = '';

        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 4; c++) {
                const tile = this._grid[r][c];
                const m = this._tileMask(tile);
                const isPow = powered[r][c];
                const color = solved ? '#00ff88' : (isPow ? '#00f0ff' : (tile.fixed ? '#243c58' : '#ffaa00'));
                const btn = document.createElement('button');
                btn.style.cssText = `width:80px; height:80px; background:${isPow ? 'rgba(0,220,255,0.14)' : (tile.fixed ? 'rgba(8,16,30,0.65)' : 'rgba(40,28,8,0.55)')}; border:2px solid ${isPow ? '#00e5ff' : (tile.fixed ? '#172a42' : '#ffaa00')}; border-radius:8px; cursor:${tile.fixed ? 'default' : 'pointer'}; padding:0; display:flex; align-items:center; justify-content:center;`;

                const top = (m & 1) ? `<line x1="40" y1="40" x2="40" y2="0" stroke="${color}" stroke-width="9"/>` : '';
                const right = (m & 2) ? `<line x1="40" y1="40" x2="80" y2="40" stroke="${color}" stroke-width="9"/>` : '';
                const bot = (m & 4) ? `<line x1="40" y1="40" x2="40" y2="80" stroke="${color}" stroke-width="9"/>` : '';
                const left = (m & 8) ? `<line x1="40" y1="40" x2="0" y2="40" stroke="${color}" stroke-width="9"/>` : '';
                const arrowHint = !tile.fixed ? `<circle cx="40" cy="40" r="9" fill="${color}" stroke="#040b18" stroke-width="2"/>` : `<circle cx="40" cy="40" r="5" fill="${color}"/>`;
                btn.innerHTML = `<svg width="80" height="80">${top}${right}${bot}${left}${arrowHint}</svg>`;

                if (!tile.fixed) {
                    btn.onclick = () => {
                        if (this.completed) return;
                        tile.r = (tile.r + 1) % 4;
                        this._renderCircuit();
                    };
                }
                this._gridEl.appendChild(btn);
            }
        }

        if (solved) {
            this._statusEl.style.color = '#00ff88';
            this._statusEl.textContent = 'CIRCUIT FLOW COMPLETE — TRANSMITTING POWER!';
            this._finish();
        } else {
            this._statusEl.textContent = 'CLICK THE 3 GOLD NODES TO ALIGN THE CURRENT FROM LEFT → RIGHT';
        }
    }

    _loop() {
        if (!this.running) return;
        if (this.type === 'mirrors') this._drawMirrors();
        else if (this.type === 'frequency') this._drawFrequency();
        this._raf = requestAnimationFrame(() => this._loop());
    }
}
