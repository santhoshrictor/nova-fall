// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Save & Consequence Systems
// Persistent state, consequence tracking
// ═══════════════════════════════════════════════════════════

import { UI } from './engine.js';

// ── SAVE SYSTEM ────────────────────────────────────────────

export class SaveSystem {
    constructor(engine) {
        this.engine = engine;
        this.storageKey = 'novafall-save';
        this.autoSaveInterval = 60; // seconds
        this.autoSaveTimer = 0;
    }

    save(slot = 0) {
        try {
            const saveData = {
                version: '0.1',
                slot,
                timestamp: Date.now(),
                playtime: this.engine.state.playtime,
                chapter: this.engine.state.chapter,
                location: this.engine.state.location,
                state: this.engine.state.serialize()
            };

            localStorage.setItem(`${this.storageKey}-${slot}`, JSON.stringify(saveData));
            UI.notify('SYSTEM', 'Game saved', 'info', 2000);
            return true;
        } catch (e) {
            console.error('Save failed:', e);
            UI.notify('ERROR', 'Save failed', 'danger', 3000);
            return false;
        }
    }

    load(slot = 0) {
        try {
            const raw = localStorage.getItem(`${this.storageKey}-${slot}`);
            if (!raw) return null;

            const saveData = JSON.parse(raw);
            return saveData;
        } catch (e) {
            console.error('Load failed:', e);
            return null;
        }
    }

    hasSave(slot = 0) {
        return !!localStorage.getItem(`${this.storageKey}-${slot}`);
    }

    deleteSave(slot = 0) {
        localStorage.removeItem(`${this.storageKey}-${slot}`);
    }

    getSaveInfo(slot = 0) {
        const data = this.load(slot);
        if (!data) return null;
        return {
            chapter: data.chapter,
            location: data.location,
            playtime: data.playtime,
            timestamp: new Date(data.timestamp).toLocaleString()
        };
    }

    update(dt) {
        this.autoSaveTimer += dt;
        if (this.autoSaveTimer >= this.autoSaveInterval) {
            this.autoSaveTimer = 0;
            this.save(0);
        }
    }
}

// ── CONSEQUENCE TRACKER ────────────────────────────────────

export class ConsequenceTracker {
    constructor(engine) {
        this.engine = engine;
        this.pendingConsequences = [];
        this.triggeredConsequences = new Set();
    }

    // Register a delayed consequence
    addDelayed(id, config) {
        this.pendingConsequences.push({
            id,
            condition: config.condition,     // function(state) => bool
            effect: config.effect,           // function(engine)
            message: config.message,         // string shown to player
            type: config.type || 'info',     // notification type
            delay: config.delay || 0,        // minimum delay in seconds
            elapsed: 0,
            triggered: false
        });
    }

    // Check and trigger pending consequences
    update(dt) {
        for (const consequence of this.pendingConsequences) {
            if (consequence.triggered) continue;

            consequence.elapsed += dt;
            if (consequence.elapsed < consequence.delay) continue;

            if (consequence.condition(this.engine.state)) {
                consequence.triggered = true;
                this.triggeredConsequences.add(consequence.id);

                // Apply effect
                if (consequence.effect) {
                    consequence.effect(this.engine);
                }

                // Show message
                if (consequence.message) {
                    UI.showConsequence(consequence.message);
                }
            }
        }
    }

    // Check if a consequence has been triggered
    hasTriggered(id) {
        return this.triggeredConsequences.has(id);
    }

    // Set up standard game consequences
    initializeGameConsequences() {
        // Consequence: Sharing coordinates changes Skyport
        this.addDelayed('coordinates-shared-effect', {
            condition: (state) => state.coordinatesShared === true,
            effect: (engine) => {
                engine.state.factionReputation.conservatory += 5;
                engine.state.factionReputation.openNetwork += 10;
            },
            message: 'Word has spread. Ships are mobilizing toward the unknown coordinates.',
            delay: 10
        });

        // Consequence: Keeping coordinates secret
        this.addDelayed('coordinates-secret-effect', {
            condition: (state) => state.coordinatesShared === false,
            effect: (engine) => {
                engine.state.factionReputation.freebound += 5;
                engine.state.relationships.elara -= 5;
            },
            message: 'Only you know where the gate leads. For now.',
            delay: 10
        });

        // Consequence: Elara relationship high
        this.addDelayed('elara-trusts-you', {
            condition: (state) => state.relationships.elara >= 30,
            message: 'Dr. Voss speaks of you with genuine respect.',
            delay: 30
        });

        // Consequence: Ship severely damaged
        this.addDelayed('ship-critical', {
            condition: (state) => state.ship.hull < 20,
            message: 'Your ship groans under the strain. Every jump could be your last.',
            type: 'warning',
            delay: 5
        });
    }
}
