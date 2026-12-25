// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Audio & Music System
// Procedural audio synthesis via Web Audio API
// ═══════════════════════════════════════════════════════════

// ── AUDIO MANAGER ──────────────────────────────────────────

export class AudioManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.ambienceGain = null;
        this.initialized = false;
        this.activeSounds = {};
        this.volume = 0.5;
    }

    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.volume;
            this.masterGain.connect(this.ctx.destination);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0.3;
            this.musicGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = 0.5;
            this.sfxGain.connect(this.masterGain);

            this.ambienceGain = this.ctx.createGain();
            this.ambienceGain.gain.value = 0.25;
            this.ambienceGain.connect(this.masterGain);

            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not available:', e);
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // ── ENGINE HUM ─────────────────────────────────────────

    startEngineHum() {
        if (!this.initialized || this.activeSounds.engineHum) return;

        const ctx = this.ctx;

        // Low frequency oscillator
        const osc1 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.value = 55;

        // Sub bass
        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 35;

        // Filter
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 200;
        filter.Q.value = 2;

        // Gain
        const gain = ctx.createGain();
        gain.gain.value = 0.08;

        // LFO for subtle wobble
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.3;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 5;
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.ambienceGain);

        osc1.start();
        osc2.start();
        lfo.start();

        this.activeSounds.engineHum = { osc1, osc2, filter, gain, lfo, lfoGain };
    }

    setEngineThrust(intensity, isBoosting = false) {
        if (!this.initialized) return;
        if (!this.activeSounds.engineHum) {
            this.startEngineHum();
        }

        const hum = this.activeSounds.engineHum;
        if (hum) {
            const t = Math.max(0, Math.min(1, intensity));
            // When boosting, push the main engine hum to higher frequency
            const freqMultiplier = isBoosting ? 1.8 : 1.0;
            hum.filter.frequency.setTargetAtTime((220 + t * 450) * freqMultiplier, this.ctx.currentTime, 0.08);
            hum.gain.gain.setTargetAtTime((0.06 + t * 0.16) * (isBoosting ? 1.4 : 1.0), this.ctx.currentTime, 0.08);
            hum.osc1.frequency.setTargetAtTime((55 + t * 45) * freqMultiplier, this.ctx.currentTime, 0.08);
        }

        if (isBoosting) {
            this.startBoostSound();
        } else {
            this.stopBoostSound();
        }
    }

    startBoostSound() {
        if (!this.initialized || this.activeSounds.boostRoar) return;
        const ctx = this.ctx;

        try {
            // Low sub-bass roar
            const subOsc = ctx.createOscillator();
            subOsc.type = 'sawtooth';
            subOsc.frequency.setValueAtTime(42, ctx.currentTime);
            subOsc.frequency.exponentialRampToValueAtTime(85, ctx.currentTime + 0.35);

            const subGain = ctx.createGain();
            subGain.gain.setValueAtTime(0.01, ctx.currentTime);
            subGain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 0.15);

            subOsc.connect(subGain);
            subGain.connect(this.sfxGain);
            subOsc.start();

            // High-speed jet plasma rush (filtered white noise)
            const bufferSize = ctx.sampleRate * 2;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * 0.18;
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            noise.loop = true;

            const noiseFilter = ctx.createBiquadFilter();
            noiseFilter.type = 'bandpass';
            noiseFilter.frequency.setValueAtTime(650, ctx.currentTime);
            noiseFilter.frequency.linearRampToValueAtTime(1250, ctx.currentTime + 0.4);
            noiseFilter.Q.value = 1.6;

            const noiseGain = ctx.createGain();
            noiseGain.gain.setValueAtTime(0.01, ctx.currentTime);
            noiseGain.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 0.15);

            noise.connect(noiseFilter);
            noiseFilter.connect(noiseGain);
            noiseGain.connect(this.sfxGain);
            noise.start();

            this.activeSounds.boostRoar = { subOsc, subGain, noise, noiseGain, noiseFilter };
        } catch (e) {
            console.warn('Boost sound init error:', e);
        }
    }

    stopBoostSound() {
        const b = this.activeSounds.boostRoar;
        if (!b) return;
        const ctx = this.ctx;
        try {
            b.noiseGain.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
            b.subGain.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
            setTimeout(() => {
                try {
                    b.subOsc.stop();
                    b.noise.stop();
                } catch (e) {}
            }, 250);
        } catch (e) {}
        this.activeSounds.boostRoar = null;
    }

    stopEngineHum() {
        const hum = this.activeSounds.engineHum;
        if (hum) {
            hum.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5);
            setTimeout(() => {
                try {
                    hum.osc1.stop();
                    hum.osc2.stop();
                    hum.lfo.stop();
                } catch (e) {}
            }, 1000);
            this.activeSounds.engineHum = null;
        }
        this.stopBoostSound();
    }

    // ── COCKPIT AMBIENCE ───────────────────────────────────

    startCockpitAmbience() {
        if (!this.initialized || this.activeSounds.cockpit) return;

        const ctx = this.ctx;

        // White noise for ventilation
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.01;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 400;
        filter.Q.value = 0.5;

        const gain = ctx.createGain();
        gain.gain.value = 0.15;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ambienceGain);
        noise.start();

        // Occasional beep
        this._startBeepLoop();

        this.activeSounds.cockpit = { noise, filter, gain };
    }

    _startBeepLoop() {
        if (!this.initialized) return;

        const beep = () => {
            if (!this.initialized) return;
            const ctx = this.ctx;
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = 800 + Math.random() * 600;

            const gain = ctx.createGain();
            gain.gain.value = 0;
            gain.gain.setTargetAtTime(0.03, ctx.currentTime, 0.01);
            gain.gain.setTargetAtTime(0, ctx.currentTime + 0.08, 0.02);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start();
            osc.stop(ctx.currentTime + 0.15);

            // Schedule next beep
            if (this.activeSounds.cockpit) {
                this.activeSounds.beepTimeout = setTimeout(beep, 3000 + Math.random() * 8000);
            }
        };

        this.activeSounds.beepTimeout = setTimeout(beep, 2000);
    }

    stopCockpitAmbience() {
        if (this.activeSounds.cockpit) {
            this.activeSounds.cockpit.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
            setTimeout(() => {
                try { this.activeSounds.cockpit.noise.stop(); } catch(e) {}
            }, 500);
            this.activeSounds.cockpit = null;
        }
        if (this.activeSounds.beepTimeout) {
            clearTimeout(this.activeSounds.beepTimeout);
        }
    }

    // ── ALARM ──────────────────────────────────────────────

    playAlarm(duration = 2) {
        if (!this.initialized) return;
        const ctx = this.ctx;

        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 440;

        // Frequency sweep for alarm effect
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 4;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 100;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        const gain = ctx.createGain();
        gain.gain.value = 0.06;

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        lfo.start();

        // Fade out
        gain.gain.setTargetAtTime(0, ctx.currentTime + duration - 0.5, 0.2);
        osc.stop(ctx.currentTime + duration);
        lfo.stop(ctx.currentTime + duration);
    }

    playDamageAlarm(duration = 2.5) {
        if (!this.initialized) return;
        this.playAlarm(duration);
    }

    playAlert(duration = 2) {
        if (!this.initialized) return;
        this.playAlarm(duration);
    }

    playExplosionSound() {
        if (!this.initialized) return;
        try {
            const ctx = this.ctx;
            const bufferSize = Math.floor(ctx.sampleRate * 1.5);
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.35));
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;

            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(350, ctx.currentTime);
            filter.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 1.2);

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.18, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.4);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain || this.masterGain);
            noise.start();
            noise.stop(ctx.currentTime + 1.5);
        } catch (e) {}
    }

    playGlideRingBoost() {
        if (!this.initialized) return;
        try {
            const ctx = this.ctx;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.35);

            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

            osc.connect(gain);
            gain.connect(this.sfxGain || this.masterGain);
            osc.start();
            osc.stop(ctx.currentTime + 0.4);
        } catch (e) {}
    }

    // ── SCAN SOUND ─────────────────────────────────────────

    playScanSound() {
        if (!this.initialized) return;
        const ctx = this.ctx;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 1200;
        osc.frequency.setTargetAtTime(2400, ctx.currentTime, 0.5);

        const gain = ctx.createGain();
        gain.gain.value = 0.04;
        gain.gain.setTargetAtTime(0, ctx.currentTime + 1.5, 0.3);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(ctx.currentTime + 2);
    }

    // ── DISCOVERY CHIME ────────────────────────────────────

    playDiscoveryChime() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6

        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;

            const gain = ctx.createGain();
            gain.gain.value = 0;
            const startTime = ctx.currentTime + i * 0.15;
            gain.gain.setTargetAtTime(0.06, startTime, 0.01);
            gain.gain.setTargetAtTime(0, startTime + 0.3, 0.15);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(startTime);
            osc.stop(startTime + 0.8);
        });
    }

    // ── UI CLICK ───────────────────────────────────────────

    playUIClick() {
        if (!this.initialized) return;
        const ctx = this.ctx;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 1400;

        const gain = ctx.createGain();
        gain.gain.value = 0.03;
        gain.gain.setTargetAtTime(0, ctx.currentTime + 0.05, 0.01);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    }

    playBlip() {
        if (!this.initialized) return;
        try {
            const ctx = this.ctx;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.08);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
            osc.connect(gain);
            gain.connect(this.sfxGain || this.masterGain);
            osc.start();
            osc.stop(ctx.currentTime + 0.08);
        } catch (e) {}
    }

    // ── JUMP SEQUENCE AUDIO ────────────────────────────────

    startJumpAudio() {
        if (!this.initialized) return;
        const ctx = this.ctx;

        // Building energy drone
        const osc1 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.value = 40;

        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 60;

        // Noise for "whoosh"
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1);
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.value = 200;
        noiseFilter.Q.value = 1;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 100;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        // Ramp up over 12 seconds
        gain.gain.setTargetAtTime(0.15, ctx.currentTime, 2);
        filter.frequency.setTargetAtTime(2000, ctx.currentTime, 4);
        osc1.frequency.setTargetAtTime(100, ctx.currentTime, 5);
        noiseFilter.frequency.setTargetAtTime(1000, ctx.currentTime, 4);

        osc1.connect(filter);
        osc2.connect(filter);
        noise.connect(noiseFilter);
        noiseFilter.connect(gain);
        filter.connect(gain);
        gain.connect(this.sfxGain);

        osc1.start();
        osc2.start();
        noise.start();

        this.activeSounds.jump = { osc1, osc2, noise, filter, gain, noiseFilter };
    }

    stopJumpAudio() {
        const jump = this.activeSounds.jump;
        if (!jump) return;

        // Quick fade
        jump.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
        setTimeout(() => {
            try {
                jump.osc1.stop();
                jump.osc2.stop();
                jump.noise.stop();
            } catch(e) {}
        }, 600);
        this.activeSounds.jump = null;
    }

    // ── TRANSMISSION STATIC ────────────────────────────────

    playTransmissionStatic(duration = 3) {
        if (!this.initialized) return;
        const ctx = this.ctx;

        const bufferSize = ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.3;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1500;
        filter.Q.value = 3;

        const gain = ctx.createGain();
        gain.gain.value = 0.06;
        gain.gain.setTargetAtTime(0, ctx.currentTime + duration - 0.5, 0.2);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start();
    }

    // ── DOCKING SOUND ──────────────────────────────────────

    playDockingSound() {
        if (!this.initialized) return;
        const ctx = this.ctx;

        // Mechanical clunk + hiss
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 120;
        osc.frequency.setTargetAtTime(60, ctx.currentTime + 0.1, 0.05);

        const gain = ctx.createGain();
        gain.gain.value = 0.1;
        gain.gain.setTargetAtTime(0, ctx.currentTime + 0.3, 0.1);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);

        // Pressurization hiss
        setTimeout(() => {
            const bufferSize = ctx.sampleRate;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.3));
            }
            const hiss = ctx.createBufferSource();
            hiss.buffer = buffer;
            const hissFilter = ctx.createBiquadFilter();
            hissFilter.type = 'highpass';
            hissFilter.frequency.value = 3000;
            const hissGain = ctx.createGain();
            hissGain.gain.value = 0.04;
            hiss.connect(hissFilter);
            hissFilter.connect(hissGain);
            hissGain.connect(this.sfxGain);
            hiss.start();
        }, 300);
    }

    // ── GLIDE RING BOOST / SLIPSTREAM SOUND ────────────────
    playGlideRingBoost() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;

        // 1. Resonant slipstream rush/whoosh
        const bufferSize = Math.floor(ctx.sampleRate * 0.35);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.12));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(500, now);
        noiseFilter.frequency.exponentialRampToValueAtTime(2800, now + 0.22);
        noiseFilter.Q.value = 4.5;

        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.09, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.35);

        // 2. High-tech harmonic crystalline chime (Spider-Man 2 ring fly-through chime)
        const freqs = [880, 1320, 1760]; // A5, E6, A6 harmonics
        freqs.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.025);

            const chimeGain = ctx.createGain();
            const startTime = now + idx * 0.025;
            chimeGain.gain.setValueAtTime(0.045 / (idx + 1), startTime);
            chimeGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.4);

            osc.connect(chimeGain);
            chimeGain.connect(this.sfxGain);
            osc.start(startTime);
            osc.stop(startTime + 0.45);
        });
    }

    setMasterVolume(v) {
        this.volume = v;
        if (this.masterGain) this.masterGain.gain.value = v;
    }

    stopAll() {
        this.stopEngineHum();
        this.stopCockpitAmbience();
        this.stopJumpAudio();
    }
}

// ── MUSIC SYSTEM ───────────────────────────────────────────

export class MusicSystem {
    constructor(audioManager) {
        this.audio = audioManager;
        this.playing = false;
        this.currentMood = 'silence';
        this.layers = {};
    }

    startAmbientMusic(mood = 'exploration') {
        if (!this.audio.initialized) return;
        if (this.playing) this.stopMusic();

        this.currentMood = mood;
        this.playing = true;

        const ctx = this.audio.ctx;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(this.audio.musicGain);

        // Pad layer — sustained chords
        const padNotes = this._getMoodNotes(mood);
        const pads = [];

        for (const freq of padNotes) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;

            // Detune for thickness
            const osc2 = ctx.createOscillator();
            osc2.type = 'sine';
            osc2.frequency.value = freq * 1.002;

            const padGain = ctx.createGain();
            padGain.gain.value = 0.02;

            osc.connect(padGain);
            osc2.connect(padGain);
            padGain.connect(gain);
            osc.start();
            osc2.start();

            pads.push({ osc, osc2, gain: padGain });
        }

        // Slow fade in
        gain.gain.setTargetAtTime(1, ctx.currentTime, 3);

        // Subtle LFO filter sweep
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.05; // Very slow
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 100;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 800;
        filter.Q.value = 1;

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();

        // Reconnect pads through filter
        for (const pad of pads) {
            pad.gain.disconnect();
            pad.gain.connect(filter);
        }
        filter.connect(gain);

        this.layers = { pads, gain, lfo, lfoGain, filter };

        // Start melodic layer after a moment
        this._startMelodicLayer(mood);
    }

    _getMoodNotes(mood) {
        switch (mood) {
            case 'exploration':
                return [130.81, 196.00, 261.63, 329.63]; // C3, G3, C4, E4 — open, wondering
            case 'tension':
                return [123.47, 155.56, 185.00, 233.08]; // B2, Eb3, F#3, Bb3 — dissonant
            case 'wonder':
                return [146.83, 220.00, 293.66, 369.99]; // D3, A3, D4, F#4 — major, bright
            case 'danger':
                return [110.00, 138.59, 164.81, 207.65]; // A2, C#3, E3, G#3 — diminished
            case 'chapter0':
                return [98.00, 130.81, 164.81, 196.00]; // G2, C3, E3, G3 — sparse, uncertain
            default:
                return [130.81, 196.00, 261.63];
        }
    }

    _startMelodicLayer(mood) {
        if (!this.audio.initialized || !this.playing) return;

        const ctx = this.audio.ctx;
        const melodyNotes = this._getMelodyNotes(mood);
        let noteIndex = 0;

        const playNote = () => {
            if (!this.playing) return;

            const note = melodyNotes[noteIndex % melodyNotes.length];
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.value = note.freq;

            const gain = ctx.createGain();
            gain.gain.value = 0;
            gain.gain.setTargetAtTime(0.025, ctx.currentTime, 0.1);
            gain.gain.setTargetAtTime(0, ctx.currentTime + note.dur - 0.3, 0.2);

            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 2000;

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.audio.musicGain);
            osc.start();
            osc.stop(ctx.currentTime + note.dur + 0.5);

            noteIndex++;
            this.layers.melodyTimeout = setTimeout(playNote, note.dur * 1000 + Math.random() * 2000);
        };

        // Start after initial pad
        this.layers.melodyTimeout = setTimeout(playNote, 4000);
    }

    _getMelodyNotes(mood) {
        switch (mood) {
            case 'exploration':
                return [
                    { freq: 523.25, dur: 2.5 }, // C5
                    { freq: 587.33, dur: 1.8 }, // D5
                    { freq: 659.25, dur: 3.0 }, // E5
                    { freq: 784.00, dur: 2.0 }, // G5
                    { freq: 659.25, dur: 2.5 }, // E5
                    { freq: 523.25, dur: 3.5 }, // C5
                ];
            case 'chapter0':
                return [
                    { freq: 392.00, dur: 4.0 }, // G4
                    { freq: 329.63, dur: 3.0 }, // E4
                    { freq: 293.66, dur: 5.0 }, // D4
                    { freq: 261.63, dur: 3.5 }, // C4
                ];
            case 'wonder':
                return [
                    { freq: 659.25, dur: 2.0 },
                    { freq: 783.99, dur: 2.5 },
                    { freq: 880.00, dur: 1.5 },
                    { freq: 1046.50, dur: 3.0 },
                    { freq: 880.00, dur: 2.0 },
                ];
            default:
                return [
                    { freq: 440, dur: 3 },
                    { freq: 523, dur: 2 },
                    { freq: 392, dur: 4 },
                ];
        }
    }

    changeMood(mood) {
        if (mood === this.currentMood) return;
        this.stopMusic();
        setTimeout(() => this.startAmbientMusic(mood), 1000);
    }

    stopMusic() {
        this.playing = false;

        if (this.layers.gain) {
            this.layers.gain.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 1);
        }

        if (this.layers.melodyTimeout) {
            clearTimeout(this.layers.melodyTimeout);
        }

        // Stop oscillators after fade
        setTimeout(() => {
            if (this.layers.pads) {
                for (const pad of this.layers.pads) {
                    try { pad.osc.stop(); pad.osc2.stop(); } catch(e) {}
                }
            }
            if (this.layers.lfo) {
                try { this.layers.lfo.stop(); } catch(e) {}
            }
            this.layers = {};
        }, 2000);
    }
}

// ── FRIDAY AI VOICE SYNTHESIS ──────────────────────────────
export const FridayVoice = {
    currentUtterance: null,
    currentAudio: null,
    voice: null,
    maleVoice: null,
    speaking: false,
    manifest: null,
    _manifestLoading: false,

    init() {
        if (!this._manifestLoading && !this.manifest && typeof fetch === 'function') {
            this._manifestLoading = true;
            fetch('assets/audio/voices/manifest.json')
                .then(res => (res.ok ? res.json() : null))
                .then(data => {
                    if (data) this.manifest = data;
                })
                .catch(() => {});
        }

        if (!('speechSynthesis' in window)) return;
        const updateVoice = () => {
            try {
                const voices = window.speechSynthesis.getVoices();
                if (!voices || voices.length === 0) return;
                
                // Prioritize crisp, modern female English AI voices (UK / US / Natural)
                const preferred = [
                    'Google UK English Female',
                    'Microsoft Libby Online (Natural)',
                    'Microsoft Sonia Online (Natural)',
                    'Microsoft Zira',
                    'Samantha',
                    'Victoria',
                    'Karen',
                    'Fiona',
                    'en-GB',
                    'en-US'
                ];
                for (const name of preferred) {
                    const found = voices.find(v => (v.name && v.name.includes(name)) || (v.lang && v.lang.includes(name)));
                    if (found) {
                        this.voice = found;
                        break;
                    }
                }
                if (!this.voice) {
                    this.voice = voices.find(v => v.lang && v.lang.startsWith('en')) || voices[0];
                }

                // Male authoritative voice for Commander Vance & Eliron fallback
                const malePreferred = [
                    'Google UK English Male',
                    'Microsoft David',
                    'Microsoft Mark',
                    'Microsoft George',
                    'Daniel',
                    'Alex',
                    'Fred'
                ];
                for (const name of malePreferred) {
                    const found = voices.find(v => v.name && v.name.includes(name));
                    if (found) {
                        this.maleVoice = found;
                        break;
                    }
                }
                if (!this.maleVoice) {
                    this.maleVoice = voices.find(v => v.name && (v.name.includes('Male') || v.name.includes('David') || v.name.includes('George'))) || this.voice;
                }
            } catch (e) {
                console.warn('Voice init error:', e);
            }
        };

        updateVoice();
        if (window.speechSynthesis.onvoiceschanged !== undefined) {
            window.speechSynthesis.onvoiceschanged = updateVoice;
        }
    },

    stop() {
        if (this.currentAudio) {
            try {
                this.currentAudio.pause();
                this.currentAudio.currentTime = 0;
            } catch (e) {}
            this.currentAudio = null;
        }
        if ('speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
            } catch (e) {}
        }
        this.currentUtterance = null;
        this.speaking = false;
    },

    speak(rawText, speakerOrOptions = null, onEnd = null) {
        if (!rawText) return;
        this.stop();

        // Support optional callback as second parameter if string not provided
        if (typeof speakerOrOptions === 'function') {
            onEnd = speakerOrOptions;
            speakerOrOptions = null;
        }

        // Clean text: strip bracketed tags e.g. [AI], markdown asterisks, em-dashes, arrows
        let clean = rawText
            .replace(/\[.*?\]/g, '')
            .replace(/\(.*?\)/g, '')
            .replace(/[\*_~#`]/g, '')
            .replace(/—/g, ', ')
            .replace(/➔/g, ' to ')
            .replace(/◈/g, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!clean) return;

        if (!this.voice && !this._manifestLoading) {
            this.init();
        }

        let speaker = '';
        if (typeof speakerOrOptions === 'string') {
            speaker = speakerOrOptions.toUpperCase();
        } else if (speakerOrOptions && speakerOrOptions.speaker) {
            speaker = speakerOrOptions.speaker.toUpperCase();
        }

        const role = (speaker.includes('VANCE') || speaker.includes('COMMANDER'))
            ? 'vance'
            : (speaker.includes('KHYRON'))
                ? 'khyron'
                : (speaker.includes('ELIRON') || speaker.includes('ELYRAAN') || speaker.includes('RANGER'))
                    ? 'eliron'
                    : 'friday';

        const clipPath = this.manifest && (this.manifest[`${role}|${clean}`] || this.manifest[clean]);
        if (clipPath) {
            try {
                const audio = new Audio(clipPath);
                audio.volume = role === 'friday' ? 0.92 : 1.0;
                this.currentAudio = audio;
                this.speaking = true;

                audio.onended = () => {
                    this.speaking = false;
                    if (this.currentAudio === audio) this.currentAudio = null;
                    if (onEnd) onEnd();
                };
                audio.onerror = () => {
                    this.speaking = false;
                    if (this.currentAudio === audio) this.currentAudio = null;
                    this._speakSynthesisFallback(clean, speaker, onEnd);
                };

                const playPromise = audio.play();
                if (playPromise && typeof playPromise.catch === 'function') {
                    playPromise.catch(() => {
                        if (this.currentAudio === audio) this.currentAudio = null;
                        this._speakSynthesisFallback(clean, speaker, onEnd);
                    });
                }
                return;
            } catch (e) {
                this.currentAudio = null;
            }
        }

        this._speakSynthesisFallback(clean, speaker, onEnd);
    },

    _speakSynthesisFallback(clean, speaker, onEnd = null) {
        if (!('speechSynthesis' in window) || !clean) return;
        try {
            const utter = new SpeechSynthesisUtterance(clean);

            if (speaker.includes('VANCE') || speaker.includes('COMMANDER')) {
                // Authoritative, deep military commander cadence
                if (this.maleVoice) utter.voice = this.maleVoice;
                else if (this.voice) utter.voice = this.voice;
                utter.pitch = 0.80;
                utter.rate = 0.96;
                utter.volume = 1.0;
            } else if (speaker.includes('KHYRON')) {
                // Seasoned, battle-weary allied wingman cadence
                if (this.maleVoice) utter.voice = this.maleVoice;
                else if (this.voice) utter.voice = this.voice;
                utter.pitch = 0.88;
                utter.rate = 0.98;
                utter.volume = 1.0;
            } else if (speaker.includes('ELIRON') || speaker.includes('ELYRAAN') || speaker.includes('RANGER')) {
                // Determined, crisp young male ranger cadence (uses maleVoice!)
                if (this.maleVoice) utter.voice = this.maleVoice;
                else if (this.voice) utter.voice = this.voice;
                utter.pitch = 1.04;
                utter.rate = 1.02;
                utter.volume = 1.0;
            } else {
                // Clear, futuristic, confident AI assistant cadence (FRIDAY)
                if (this.voice) utter.voice = this.voice;
                utter.pitch = 1.14;
                utter.rate = 1.04;
                utter.volume = 1.0;
            }

            utter.onstart = () => {
                this.speaking = true;
            };

            utter.onend = () => {
                this.speaking = false;
                if (this.currentUtterance === utter) this.currentUtterance = null;
                if (onEnd) onEnd();
            };

            utter.onerror = () => {
                this.speaking = false;
                if (this.currentUtterance === utter) this.currentUtterance = null;
            };

            this.currentUtterance = utter;
            window.speechSynthesis.resume();
            window.speechSynthesis.speak(utter);
        } catch (e) {
            console.warn('Speech synthesis error:', e);
        }
    }
};

// Auto-initialize voices on startup
if (typeof window !== 'undefined') {
    FridayVoice.init();
}


