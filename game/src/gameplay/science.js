// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Science Systems
// Scanning, Cosmic Atlas, Scientific Discovery
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { UI } from '../core/engine.js';

// ── SCANNING SYSTEM ────────────────────────────────────────

export class ScanningSystem {
    constructor(engine) {
        this.engine = engine;
        this.scanning = false;
        this.scanProgress = 0;
        this.scanTarget = null;
        this.scanDuration = 3; // seconds
        this.scanRange = 300;
        this.scanCooldown = 0;
        this.scannableObjects = [];
    }

    registerScannable(object, data) {
        this.scannableObjects.push({
            object,
            name: data.name,
            type: data.type || 'Unknown',
            data: data.scanData || {},
            scanned: false,
            atlasEntry: data.atlasEntry || null,
            getPosition: data.getPosition || (() => object.position ? object.position.clone() : null)
        });
    }

    startScan(shipPosition) {
        if (this.scanning || this.scanCooldown > 0) return;

        // Find nearest scannable in range
        let nearest = null;
        let nearestDist = Infinity;

        let currentScanRange = this.engine.state.ship.hasSpectralScanner ? 2500 : this.scanRange;

        for (const obj of this.scannableObjects) {
            if (obj.scanned) continue;
            const pos = obj.getPosition();
            if (!pos) continue;
            const dist = shipPosition.distanceTo(pos);
            if (dist < currentScanRange && dist < nearestDist) {
                nearest = obj;
                nearestDist = dist;
            }
        }

        if (!nearest) {
            UI.notify('SCANNER', 'No scannable objects in range', 'info', 2000);
            return;
        }

        this.scanning = true;
        this.scanProgress = 0;
        this.scanTarget = nearest;

        // Show scan overlay
        document.getElementById('scan-overlay').classList.add('active');
        this._updateScanDisplay();
    }

    update(dt, shipPosition) {
        if (this.scanCooldown > 0) {
            this.scanCooldown -= dt;
        }

        if (!this.scanning) return;

        this.scanProgress += dt / this.scanDuration;

        // Update progress circle
        const circle = document.getElementById('scan-progress-circle');
        if (circle) {
            const circumference = 2 * Math.PI * 85;
            circle.style.strokeDasharray = circumference;
            circle.style.strokeDashoffset = circumference * (1 - this.scanProgress);
        }

        // Update data readout
        this._updateScanDisplay();

        if (this.scanProgress >= 1) {
            this._completeScan();
        }
    }

    _updateScanDisplay() {
        if (!this.scanTarget) return;

        const data = this.scanTarget.data;
        const progress = Math.floor(this.scanProgress * 100);
        let html = `SCANNING: ${this.scanTarget.name}\n`;
        html += `PROGRESS: ${progress}%\n`;

        if (this.scanProgress > 0.2 && data.type) html += `TYPE: ${data.type}\n`;
        if (this.scanProgress > 0.35 && data.mass) html += `MASS: ${data.mass}\n`;
        if (this.scanProgress > 0.5 && (data.composition || data.atmosphere)) html += `${data.composition ? 'MINERALS' : 'ATMO'}: ${data.composition || data.atmosphere}\n`;
        if (this.scanProgress > 0.65 && (data.surfaceTemp || data.temperature)) html += `TEMP: ${data.surfaceTemp || data.temperature}\n`;
        if (this.scanProgress > 0.75 && data.surfaceGravity) html += `GRAV: ${data.surfaceGravity}\n`;
        if (this.scanProgress > 0.82 && data.orbitalPeriod) html += `ORBIT: ${data.orbitalPeriod}\n`;
        if (this.scanProgress > 0.88 && data.sciFiVector) html += `SECTOR: ${data.sciFiVector}\n`;
        if (this.scanProgress > 0.94 && data.note) html += `SPECTRA: ${data.note}\n`;

        document.getElementById('scan-data').textContent = html;
    }

    _completeScan() {
        this.scanning = false;
        this.scanCooldown = 1;
        this.scanTarget.scanned = true;

        // Hide scan overlay
        document.getElementById('scan-overlay').classList.remove('active');

        // Add to scanned set
        this.engine.state.scannedObjects.add(this.scanTarget.name);

        // Notification
        UI.notify('SCAN COMPLETE', `${this.scanTarget.name} — Data recorded to Cosmic Atlas`, 'discovery', 4000);

        // Unlock atlas entry if applicable
        if (this.scanTarget.atlasEntry) {
            this.engine.emit('atlas-discovery', this.scanTarget.atlasEntry);
        }

        // Emit scan event
        this.engine.emit('scan-complete', {
            name: this.scanTarget.name,
            data: this.scanTarget.data
        });

        // Add telemetry calculations
        if (this.scanTarget.data && !['Structure', 'Anomaly', 'Artificial EM Emission', 'Old Communication Relay'].includes(this.scanTarget.data.type)) {
            this.engine.state.scannedPlanetTelemetry = this.engine.state.scannedPlanetTelemetry || {};
            
            let massVal = 1.0;
            let radiusKm = 6000;
            
            if (this.scanTarget.name === 'Tempest') { massVal = 317.8; radiusKm = 69911; }
            else if (this.scanTarget.name === 'Meridia') { massVal = 1.05; radiusKm = 6400; }
            else if (this.scanTarget.name === 'Frost') { massVal = 0.8; radiusKm = 5200; }
            else if (this.scanTarget.name === 'AURELIA STAR') { massVal = 333000; radiusKm = 696340; }
            
            const G = 6.674e-11;
            const M = massVal * 5.972e24; // in kg
            const R = radiusKm * 1000; // in meters
            
            const gravity = (G * M) / (R * R);
            const escapeVel = Math.sqrt(2 * G * M / R) / 1000; // in km/s
            const orbitalBurn = Math.sqrt(G * M / R); // in m/s
            
            this.engine.state.scannedPlanetTelemetry[this.scanTarget.name] = {
                name: this.scanTarget.name,
                type: this.scanTarget.data.type || 'Celestial Body',
                mass: `${massVal.toFixed(2)} Earth Masses`,
                gravity: gravity.toFixed(2),
                escapeVelocity: escapeVel.toFixed(2),
                recommendedOrbitalBurn: orbitalBurn.toFixed(0)
            };
        }

        // Slide out Scanned Telemetry Dossier Panel & archive to database
        const coordsStr = this.scanTarget.getPosition ? (() => {
            const p = this.scanTarget.getPosition();
            return p ? `[${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}]` : '[---, ---, ---]';
        })() : '[---, ---, ---]';

        const dossierData = {
            name: this.scanTarget.name,
            type: (this.scanTarget.data && this.scanTarget.data.type) || this.scanTarget.type || 'Celestial Body',
            mass: (this.scanTarget.data && this.scanTarget.data.mass) || (this.engine.state.scannedPlanetTelemetry && this.engine.state.scannedPlanetTelemetry[this.scanTarget.name] ? this.engine.state.scannedPlanetTelemetry[this.scanTarget.name].mass : 'Calibrating...'),
            gravity: (this.scanTarget.data && (this.scanTarget.data.surfaceGravity || this.scanTarget.data.gravity)) || (this.engine.state.scannedPlanetTelemetry && this.engine.state.scannedPlanetTelemetry[this.scanTarget.name] ? `${this.engine.state.scannedPlanetTelemetry[this.scanTarget.name].gravity} m/s²` : '0.98 g'),
            temperature: (this.scanTarget.data && (this.scanTarget.data.surfaceTemp || this.scanTarget.data.temperature)) || '42 K',
            atmosphere: (this.scanTarget.data && (this.scanTarget.data.composition || this.scanTarget.data.atmosphere || this.scanTarget.data.radiation)) || 'Stable Ambient Radiation',
            coordinates: (this.scanTarget.data && this.scanTarget.data.sciFiVector) || coordsStr,
            orbitalPeriod: (this.scanTarget.data && this.scanTarget.data.orbitalPeriod) || 'Synchronous',
            lore: (this.scanTarget.data && (this.scanTarget.data.note || this.scanTarget.data.lore || this.scanTarget.data.composition)) || 'Telemetry synchronized with ship mainframe.'
        };

        this.showScannedDossier(dossierData);

        // Trigger Chapter 2/3 narrative events based on scan
        if (this.scanTarget.name === 'Vesper') {
            this.engine.storyManager.completeObjective('scan_vesper');
            if (this.engine.aureliaSystem) this.engine.aureliaSystem.setNodeActive('Vesper');
        } else if (this.scanTarget.name === 'Lyra') {
            this.engine.storyManager.completeObjective('scan_lyra');
            if (this.engine.aureliaSystem) this.engine.aureliaSystem.setNodeActive('Lyra');
        } else if (this.scanTarget.name === 'Noctis') {
            this.engine.storyManager.completeObjective('scan_noctis');
            if (this.engine.aureliaSystem) this.engine.aureliaSystem.setNodeActive('Noctis');
        }

        // Chapter 1 narrative scan triggers
        const ch1Mission = this.engine.state.mission;
        if (this.scanTarget.name === 'Unknown Signal Source' && ch1Mission === '1.2') {
            this.engine.emit('ch1-scan', { name: 'strange_signal' });
        } else if (this.scanTarget.name === 'Abandoned Relay' && ch1Mission === '1.3') {
            this.engine.emit('ch1-scan', { name: 'abandoned_relay' });
        } else if (this.scanTarget.name === 'Aurellia Anomaly' && ch1Mission === '1.4') {
            this.engine.emit('ch1-scan', { name: 'first_anomaly' });
        }

        this.scanTarget = null;
    }

    cancelScan() {
        this.scanning = false;
        this.scanProgress = 0;
        this.scanTarget = null;
        document.getElementById('scan-overlay').classList.remove('active');
    }

    isScanning() { return this.scanning; }

    showScannedDossier(dossierData) {
        if (!dossierData) return;

        // Archive scanned telemetry into engine.state.scannedDatabase for cockpit viewing
        this.engine.state.scannedDatabase = this.engine.state.scannedDatabase || {};
        this.engine.state.scannedDatabase[dossierData.name] = dossierData;

        const panel = document.getElementById('scanner-dossier-panel');
        if (!panel) return;

        const titleEl = document.getElementById('dossier-title');
        const typeEl = document.getElementById('dossier-type');
        const massEl = document.getElementById('dossier-mass');
        const gravEl = document.getElementById('dossier-gravity');
        const tempEl = document.getElementById('dossier-temp');
        const atmoEl = document.getElementById('dossier-atmosphere');
        const coordsEl = document.getElementById('dossier-coordinates');
        const loreEl = document.getElementById('dossier-lore');

        if (titleEl) titleEl.textContent = (dossierData.name || 'UNKNOWN').toUpperCase();
        if (typeEl) typeEl.textContent = (dossierData.type || 'CELESTIAL ENTITY').toUpperCase();
        if (massEl) massEl.textContent = `Mass: ${dossierData.mass || 'Calibrating...'}`;
        if (gravEl) gravEl.textContent = `Surface Gravity: ${dossierData.gravity || '1.00 g'}`;
        if (tempEl) tempEl.textContent = `Temperature: ${dossierData.temperature || '---'}`;
        if (atmoEl) {
            const isAsteroid = (dossierData.type && dossierData.type.toLowerCase().includes('asteroid')) || (dossierData.name && dossierData.name.toLowerCase().includes('asteroid'));
            atmoEl.textContent = `${isAsteroid ? 'Mineral Matrix' : 'Atmosphere / Radiation'}: ${dossierData.atmosphere || 'Standard Stellar Flux'}`;
        }
        if (coordsEl) {
            const orbitInfo = dossierData.orbitalPeriod ? ` | Orbit: ${dossierData.orbitalPeriod}` : '';
            coordsEl.textContent = `Vector: ${dossierData.coordinates || '[0, 0, 0]'}${orbitInfo}`;
        }
        if (loreEl) loreEl.textContent = dossierData.lore || 'Telemetry data synchronized with ship mainframe.';

        panel.style.display = 'block';

        const loreBtn = document.getElementById('dossier-lore-btn');
        if (loreBtn) {
            loreBtn.onclick = (e) => {
                e.stopPropagation();
                if (this.engine.game && typeof this.engine.game.triggerHelixLoreAnalysis === 'function') {
                    this.engine.game.triggerHelixLoreAnalysis(dossierData);
                } else {
                    this.engine.emit('open-lore-analysis', dossierData);
                }
            };
        }

        const closeBtn = document.getElementById('close-dossier-btn');
        if (closeBtn) {
            closeBtn.onclick = () => {
                panel.style.display = 'none';
            };
        }
    }
}

// ── COSMIC ATLAS ───────────────────────────────────────────

export class CosmicAtlas {
    constructor(engine) {
        this.engine = engine;
        this.entries = {};
        this.visible = false;
        this.selectedEntry = null;

        this._initializeEntries();
        this._setupUI();

        // Listen for discoveries
        engine.on('atlas-discovery', (entryKey) => this.discover(entryKey));
    }

    _initializeEntries() {
        // All possible atlas entries — locked by default
        this.entries = {
            // ESTABLISHED SCIENCE
            orbitalMechanics: {
                name: 'Orbital Mechanics',
                category: 'Established Science',
                scienceType: 'established',
                stage: 'locked', // locked, observed, used, understood
                observeText: 'Objects in space follow predictable curved paths determined by gravity. Planets orbit stars, moons orbit planets — all governed by the same fundamental force.',
                useText: 'Understanding orbits allows you to predict where celestial bodies will be, plan fuel-efficient trajectories using gravity assists, and time your approaches to stations and planets.',
                understandText: 'Johannes Kepler discovered that planetary orbits are ellipses (1609). Isaac Newton unified these observations with his law of universal gravitation (1687). Any two masses attract each other with a force proportional to their masses and inversely proportional to the square of the distance between them.\n\nThis is ESTABLISHED SCIENCE — verified by centuries of observation and space missions.',
            },
            timeDilation: {
                name: 'Time Dilation',
                category: 'Established Science',
                scienceType: 'established',
                stage: 'locked',
                observeText: 'Near extremely massive objects, time passes differently. Clocks closer to a massive body tick slower relative to clocks farther away. This is not a mechanical error — time itself flows at different rates.',
                useText: 'When approaching high-gravity environments (black holes, neutron stars), be aware that time outside may pass faster than time you experience. Hours near a black hole could mean months or years elsewhere.',
                understandText: 'Albert Einstein\'s General Theory of Relativity (1915) predicts that spacetime curves around massive objects. Clocks in stronger gravitational fields tick slower — this has been confirmed by atomic clocks on aircraft, satellites, and GPS systems.\n\nGPS satellites must account for relativistic time dilation to maintain accuracy. Without corrections, GPS would drift by ~10 km per day.\n\nThis is ESTABLISHED SCIENCE — directly measured and essential for modern technology.',
            },
            spectroscopy: {
                name: 'Spectroscopy',
                category: 'Established Science',
                scienceType: 'established',
                stage: 'locked',
                observeText: 'Light from stars and planets contains hidden information. By splitting light into its component wavelengths, you can determine what elements are present — even from across the galaxy.',
                useText: 'Scan objects to reveal their chemical composition. Different elements absorb and emit light at specific wavelengths, creating unique spectral signatures. Use this to identify materials, atmospheres, and anomalies.',
                understandText: 'Every chemical element produces a unique pattern of spectral lines when it absorbs or emits light. By analyzing these patterns in starlight, astronomers can determine the composition, temperature, density, and motion of distant objects.\n\nThis technique has been used since the 19th century and is responsible for the discovery of helium (first detected in the Sun before being found on Earth).\n\nThis is ESTABLISHED SCIENCE — the primary tool of modern astrophysics.',
            },
            stellarEvolution: {
                name: 'Stellar Evolution',
                category: 'Established Science',
                scienceType: 'established',
                stage: 'locked',
                observeText: 'Stars are not eternal. They are born in nebulae, live by fusing hydrogen into heavier elements, and eventually die — sometimes violently. A star\'s mass determines its entire life story.',
                useText: 'Understanding a star\'s evolutionary stage lets you predict its behavior, identify hazards (radiation, instability), and estimate the age of surrounding systems.',
                understandText: 'Stars form from collapsing clouds of gas and dust. Main sequence stars fuse hydrogen into helium. More massive stars burn hotter and die faster. Stars below ~8 solar masses become red giants, then white dwarfs. Stars above this threshold may explode as supernovae, leaving neutron stars or black holes.\n\nOur Sun is ~4.6 billion years old and is roughly halfway through its main sequence lifetime.\n\nThis is ESTABLISHED SCIENCE.',
            },
            radiation: {
                name: 'Radiation',
                category: 'Established Science',
                scienceType: 'established',
                stage: 'locked',
                observeText: 'Space is filled with radiation — electromagnetic energy at various wavelengths. Some is visible light, but most is invisible: radio waves, infrared, ultraviolet, X-rays, and gamma rays. High-energy radiation is dangerous to living tissue.',
                useText: 'Monitor radiation levels when approaching stars, nebulae, and high-energy objects. Shield your ship appropriately. Some radiation can be used for scanning and communication.',
                understandText: 'Electromagnetic radiation spans a continuous spectrum from low-energy radio waves to high-energy gamma rays. In space, significant radiation sources include stars, pulsars, magnetars, and cosmic rays. Earth\'s magnetic field and atmosphere protect surface life from most harmful radiation.\n\nThis is ESTABLISHED SCIENCE.',
            },
            // THEORETICAL SCIENCE
            gravitationalLensing: {
                name: 'Gravitational Lensing',
                category: 'Established Science',
                scienceType: 'established',
                stage: 'locked',
                observeText: 'Massive objects bend light passing near them, acting like cosmic lenses. This effect can magnify, distort, or create multiple images of distant objects.',
                useText: 'Near black holes or neutron stars, use gravitational lensing to observe objects that would normally be hidden behind massive bodies.',
                understandText: 'Predicted by Einstein\'s General Relativity and first observed during a solar eclipse in 1919. Massive objects curve spacetime, and light follows these curves. Galaxies and galaxy clusters commonly act as gravitational lenses, allowing astronomers to see objects billions of light-years away.\n\nThis is ESTABLISHED SCIENCE.',
            },
            // FICTIONAL TECHNOLOGY
            jumpchainTechnology: {
                name: 'Jumpchain Technology',
                category: 'Fictional Technology',
                scienceType: 'fictional',
                stage: 'locked',
                observeText: 'The Jumpchain is a network of massive structures that create stable corridors through spacetime, allowing travel between distant star systems. The technology is far beyond current human science.',
                useText: 'Navigate the Jumpchain by discovering gates, charging your jump core, and managing ship systems during transit. Not all jumps are safe — corridor stability varies.',
                understandText: 'The Jumpchain creates artificially stabilized spacetime corridors using principles that extend far beyond established physics. While wormholes and spacetime manipulation are theoretically discussed in physics, no known technology can create or stabilize them.\n\nThe Jumpchain\'s origin remains unknown. Its architecture suggests a civilization with deep understanding of spacetime geometry.\n\n⚠ This is FICTIONAL TECHNOLOGY invented for NOVA//FALL — it does not represent real or currently theorized physics.',
            },
            chronoEchoes: {
                name: 'Chrono-Echoes',
                category: 'Fictional Technology',
                scienceType: 'fictional',
                stage: 'locked',
                observeText: 'Occasionally during Jumpchain transit, fragments of information appear that seem to originate from different time states. These "Chrono-Echoes" are incomplete, unreliable, and deeply unsettling.',
                useText: 'Do not treat Chrono-Echoes as reliable predictions. They may represent possible futures, corrupted data, or deliberate manipulation. Investigate each echo carefully.',
                understandText: 'Chrono-Echoes occur when information becomes partially encoded within unstable Jumpchain corridors. They may contain warnings, visual fragments, coordinates, or evidence of events that have not yet occurred.\n\nThe scientific community is divided on whether echoes represent genuine temporal information leakage or artifacts of corridor degradation.\n\n⚠ This is FICTIONAL TECHNOLOGY invented for NOVA//FALL.',
            },
            theChoir: {
                name: 'The Choir',
                category: 'Fictional Technology',
                scienceType: 'fictional',
                stage: 'locked',
                observeText: 'Multiple sources reference an intelligence distributed across the Jumpchain network. Every active gate may function as part of its computational structure.',
                useText: 'Be cautious. If the Choir exists, it may be aware of your actions, your discoveries, and your intentions.',
                understandText: 'The Choir is described as an ancient distributed intelligence created by a vanished civilization called the Architects. Its original purpose may have been to prevent civilizations from self-destruction.\n\nIts relationship to the Jumpchain suggests the travel network itself may be a computational substrate.\n\n⚠ This is FICTIONAL TECHNOLOGY.',
            },
        };
    }

    _setupUI() {
        document.getElementById('btn-close-atlas').addEventListener('click', () => this.hide());
    }

    discover(entryKey) {
        if (this.entries[entryKey] && this.entries[entryKey].stage === 'locked') {
            this.entries[entryKey].stage = 'observed';
            this.engine.state.cosmicAtlas[entryKey] = 'observed';
        }
    }

    advance(entryKey) {
        const entry = this.entries[entryKey];
        if (!entry) return;
        const stages = ['locked', 'observed', 'used', 'understood'];
        const idx = stages.indexOf(entry.stage);
        if (idx < stages.length - 1) {
            entry.stage = stages[idx + 1];
            this.engine.state.cosmicAtlas[entryKey] = entry.stage;
        }
    }

    show() {
        this.visible = true;
        this._renderSidebar();
        document.getElementById('cosmic-atlas').classList.add('visible');
        this.engine.input.setMode('ui');
    }

    hide() {
        this.visible = false;
        document.getElementById('cosmic-atlas').classList.remove('visible');
        this.engine.input.setMode('flight');
    }

    toggle() {
        if (this.visible) this.hide();
        else this.show();
    }

    _renderSidebar() {
        const list = document.getElementById('atlas-entries-list');
        list.innerHTML = '';

        const categories = {};
        for (const [key, entry] of Object.entries(this.entries)) {
            if (!categories[entry.category]) categories[entry.category] = [];
            categories[entry.category].push({ key, ...entry });
        }

        for (const [catName, entries] of Object.entries(categories)) {
            const catDiv = document.createElement('div');
            catDiv.className = 'atlas-category';
            catDiv.innerHTML = `<div class="atlas-category-title">${catName}</div>`;

            for (const entry of entries) {
                const div = document.createElement('div');
                div.className = `atlas-entry ${entry.stage === 'locked' ? 'locked' : ''} ${this.selectedEntry === entry.key ? 'selected' : ''}`;
                div.innerHTML = `
                    <div class="atlas-entry-dot ${entry.stage}"></div>
                    <span>${entry.stage === 'locked' ? '???' : entry.name}</span>
                `;
                if (entry.stage !== 'locked') {
                    div.addEventListener('click', () => {
                        this.selectedEntry = entry.key;
                        this._renderSidebar();
                        this._renderDetail(entry.key);
                    });
                }
                catDiv.appendChild(div);
            }

            list.appendChild(catDiv);
        }
    }

    _renderDetail(key) {
        const entry = this.entries[key];
        if (!entry) return;

        const content = document.getElementById('atlas-detail-content');
        const stageLabels = {
            observed: 'OBSERVED',
            used: 'APPLIED',
            understood: 'UNDERSTOOD'
        };

        let html = `
            <div class="atlas-detail-title">${entry.name}</div>
            <span class="atlas-detail-stage ${entry.stage}">${stageLabels[entry.stage] || entry.stage}</span>
            <span class="atlas-science-type ${entry.scienceType}">${entry.scienceType.toUpperCase()}</span>
            <div class="holo-divider"></div>
        `;

        if (entry.stage === 'observed' || entry.stage === 'used' || entry.stage === 'understood') {
            html += `<div class="atlas-description" style="margin-bottom:20px"><strong>OBSERVATION:</strong><br>${entry.observeText}</div>`;
        }
        if (entry.stage === 'used' || entry.stage === 'understood') {
            html += `<div class="atlas-description" style="margin-bottom:20px"><strong>APPLICATION:</strong><br>${entry.useText}</div>`;
        }
        if (entry.stage === 'understood') {
            html += `<div class="atlas-description" style="white-space:pre-line"><strong>UNDERSTANDING:</strong><br>${entry.understandText}</div>`;
        }

        content.innerHTML = html;
    }

    isVisible() { return this.visible; }
}

// ── DEEP-SPACE TELESCOPE SYSTEM ────────────────────────────

export class TelescopeSystem {
    constructor(engine) {
        this.engine = engine;
        this.isOpen = false;
        this.currentTargetKey = 'sun';
        this.scanning = false;
        this.decoded = false;

        this.targets = {
            sun: {
                id: 'sun',
                name: 'AURELIA PRIMARY STAR',
                classification: 'G2V YELLOW DWARF',
                mass: '1.04 Solar Masses',
                surfaceTemp: '5,780 K',
                luminosity: '1.02 L☉',
                distanceStr: '2,240 M · OPTICAL MAG: 400X',
                coordsAzEl: 'AZ: 184.2° | EL: +14.6° | FOV: 2.4°',
                vector: new THREE.Vector3(0, 0, 0)
            },
            belt: {
                id: 'belt',
                name: 'OUTER ASTEROID BELT & GATE AX-7',
                classification: 'CIRCUMSTELLAR DEBRIS & JUMP GATE AX-7',
                mass: '0.0004 Earth Masses (Aggregated)',
                surfaceTemp: '142 K',
                luminosity: '0.001 L☉ (Reflected)',
                distanceStr: '3,800 M · OPTICAL MAG: 400X',
                coordsAzEl: 'AZ: 042.8° | EL: -03.2° | FOV: 1.8°',
                vector: new THREE.Vector3(-100, 20, 3800)
            }
        };

        this._setupEvents();
    }

    _setupEvents() {
        const btnClose = document.getElementById('btn-close-telescope');
        if (btnClose) btnClose.addEventListener('click', () => this.close());

        const btnSun = document.getElementById('btn-target-sun');
        if (btnSun) btnSun.addEventListener('click', () => this.selectTarget('sun'));

        const btnBelt = document.getElementById('btn-target-belt');
        if (btnBelt) btnBelt.addEventListener('click', () => this.selectTarget('belt'));

        const btnScan = document.getElementById('btn-telescope-scan');
        if (btnScan) btnScan.addEventListener('click', () => this.scanCurrentTarget());
    }

    open() {
        this.isOpen = true;
        const overlay = document.getElementById('telescope-overlay');
        if (overlay) overlay.classList.add('visible');
        this.engine.input.setMode('ui');
        this.engine.input.exitPointerLock();

        // Target sun by default
        this.selectTarget(this.currentTargetKey || 'sun');

        // Play audio if available
        try {
            const am = this.engine && this.engine.gameInstance && this.engine.gameInstance.audioManager;
            if (am && am.initialized) {
                if (typeof am.playBlip === 'function') am.playBlip();
                else if (typeof am.playUIClick === 'function') am.playUIClick();
            }
        } catch (e) {}
    }

    close() {
        this.isOpen = false;
        const overlay = document.getElementById('telescope-overlay');
        if (overlay) overlay.classList.remove('visible');
        if (this.engine.state.ship && this.engine.state.ship.docked) {
            this.engine.input.setMode('ui');
        } else {
            this.engine.input.setMode('flight');
        }
    }

    selectTarget(key) {
        if (!this.targets[key]) return;
        this.currentTargetKey = key;
        const target = this.targets[key];

        // Update target buttons active state
        document.querySelectorAll('.telescope-target-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-target') === key);
        });

        // Update UI
        const nameEl = document.getElementById('telescope-target-name');
        if (nameEl) nameEl.textContent = `TARGET: ${target.name}`;

        const distEl = document.getElementById('telescope-target-dist');
        if (distEl) distEl.textContent = `RANGE: ${target.distanceStr}`;

        const coordsEl = document.getElementById('telescope-coords');
        if (coordsEl) coordsEl.textContent = target.coordsAzEl;

        const classEl = document.getElementById('spec-class');
        if (classEl) classEl.textContent = target.classification;

        const massEl = document.getElementById('spec-mass');
        if (massEl) massEl.textContent = target.mass;

        const tempEl = document.getElementById('spec-temp');
        if (tempEl) tempEl.textContent = target.surfaceTemp;

        const lumEl = document.getElementById('spec-lum');
        if (lumEl) lumEl.textContent = target.luminosity;
    }

    scanCurrentTarget() {
        if (this.scanning) return;
        this.scanning = true;

        const target = this.targets[this.currentTargetKey];
        const btnScan = document.getElementById('btn-telescope-scan');
        if (btnScan) {
            btnScan.disabled = true;
            btnScan.innerHTML = '<span class="pulse-dot"></span> ANALYZING SPECTRAL EMISSIONS...';
        }

        const decodedPanel = document.getElementById('telescope-decoded-coords');
        if (decodedPanel) {
            decodedPanel.innerHTML = `
                <div class="decode-row"><span class="decode-tag cyan">PROCESSING:</span> DECODING SUB-BAND STELLAR REFLECTIONS...</div>
            `;
        }

        try {
            const am = this.engine && this.engine.gameInstance && this.engine.gameInstance.audioManager;
            if (am && am.initialized) {
                if (typeof am.playScanSound === 'function') am.playScanSound();
                else if (typeof am.playUIClick === 'function') am.playUIClick();
            }
        } catch (e) {}

        setTimeout(() => {
            this.scanning = false;
            this.decoded = true;

            if (btnScan) {
                btnScan.disabled = false;
                btnScan.innerHTML = '✓ TELEMETRY DECODED';
                btnScan.classList.remove('pulse-btn');
                btnScan.style.borderColor = '#00ff88';
                btnScan.style.color = '#00ff88';
            }

            if (decodedPanel) {
                decodedPanel.innerHTML = `
                    <div class="decode-row"><span class="decode-tag gold">MASS:</span> ${target.mass} &nbsp;|&nbsp; <span class="decode-tag cyan">SURFACE TEMP:</span> ${target.surfaceTemp}</div>
                    <div class="decode-row"><span class="decode-tag green">✓ DECODED:</span> Abandoned Ranger Outpost <span class="decode-coords">[3810, 40, -2200]</span></div>
                    <div class="decode-row"><span class="decode-tag green">✓ DECODED:</span> Jump Gate AX-7 <span class="decode-coords">[-4915, 20, -3442]</span></div>
                `;
            }

            // Discover in Cosmic Atlas
            if (this.engine.gameInstance && this.engine.gameInstance.cosmicAtlas) {
                this.engine.gameInstance.cosmicAtlas.discover('spectroscopy');
                this.engine.gameInstance.cosmicAtlas.discover('stellarEvolution');
            }

            // Complete scan and trigger game progression
            if (this.engine.gameInstance && typeof this.engine.gameInstance.completeTelescopeSequence === 'function') {
                setTimeout(() => {
                    this.close();
                    this.engine.gameInstance.completeTelescopeSequence();
                }, 2200);
            }
        }, 1800);
    }
}

