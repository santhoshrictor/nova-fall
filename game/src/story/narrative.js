// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Narrative Systems
// Dialogue, Story Manager, Characters
// ═══════════════════════════════════════════════════════════

import { UI } from '../core/engine.js';
import { FridayVoice } from '../core/audio.js';

// ── DIALOGUE SYSTEM ────────────────────────────────────────

export class DialogueSystem {
    constructor(engine) {
        this.engine = engine;
        this.active = false;
        this.currentConversation = null;
        this.currentNodeIndex = 0;
        this.typing = false;
        this.typewriterResolve = null;

        this._setupListeners();
    }

    _setupListeners() {
        // Click to advance dialogue
        const panel = document.getElementById('dialogue-panel');
        if (panel) {
            panel.addEventListener('click', (e) => {
                if (e.target.closest('.dialogue-choice') || e.target.closest('#btn-dialogue-skip')) return;
                this.skipLine();
            });
        }

        // Skip/Advance Button (advances current beat/line)
        const skipBtn = document.getElementById('btn-dialogue-skip');
        if (skipBtn) {
            skipBtn.textContent = '[T] ADVANCE';
            skipBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.skipLine();
            });
        }

        // Keyboard Shortcut (T, Space, Enter advances single line - ESC remains Pause Menu)
        window.addEventListener('keydown', (e) => {
            if (!this.active) return;
            if (e.code === 'KeyT' || e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                this.skipLine();
            }
        });
    }

    skipLine() {
        if (!this.active || !this.currentConversation) return;

        if (UI.isTypewriterActive()) {
            // Immediately finish typing the current line
            UI.completeTypewriter();
            this.typing = false;
        } else if (!this.typing) {
            FridayVoice.stop();
            // Advance to next line/beat
            this._advance();
        }
    }

    async startConversation(conversation) {
        // conversation = { speaker, portrait, nodes: [ { text, choices?, consequence?, onShow? } ] }
        FridayVoice.stop();
        this.active = true;
        this.currentConversation = conversation;
        this.currentNodeIndex = 0;
        this.engine.input.setMode('dialogue');

        document.getElementById('dialogue-speaker').textContent = conversation.speaker;
        document.getElementById('dialogue-portrait').textContent = conversation.portrait || '◆';

        await this._showNode(this.currentNodeIndex);
    }

    async _showNode(index) {
        const nodes = this.currentConversation.nodes;
        if (index >= nodes.length) {
            this.endConversation();
            return;
        }

        const node = nodes[index];

        // onShow callback
        if (node.onShow) {
            node.onShow(this.engine);
        }

        // Notify conversation listener of node change (e.g. for camera transitions)
        if (this.currentConversation && this.currentConversation.onNodeChange) {
            try {
                this.currentConversation.onNodeChange(index, node);
            } catch (e) {
                console.warn('Dialogue onNodeChange error:', e);
            }
        }

        const panel = document.getElementById('dialogue-panel');
        const choices = document.getElementById('dialogue-choices');
        const cont = document.getElementById('dialogue-continue');

        panel.classList.add('visible');
        choices.innerHTML = '';

        // Update speaker if changed
        if (node.speaker) {
            document.getElementById('dialogue-speaker').textContent = node.speaker;
        }
        if (node.portrait) {
            document.getElementById('dialogue-portrait').textContent = node.portrait;
        }

        // Trigger Voice synthesis with speaker identity (Commander Vance, Elyraan, FRIDAY)
        const currentSpeaker = (node.speaker || (this.currentConversation && this.currentConversation.speaker) || '').toUpperCase();
        if (node.text) {
            FridayVoice.speak(node.text, currentSpeaker);
        } else {
            FridayVoice.stop();
        }

        // Typewriter effect
        this.typing = true;
        await UI.typewriterText('dialogue-text', node.text, 25);
        this.typing = false;

        // Show choices or continue prompt
        if (node.choices && node.choices.length > 0) {
            cont.style.display = 'none';
            for (const choice of node.choices) {
                const btn = document.createElement('button');
                btn.className = 'dialogue-choice';
                btn.textContent = choice.text;
                btn.addEventListener('click', () => {
                    FridayVoice.stop();
                    // Record choice
                    if (choice.flag) {
                        this.engine.state.choices[choice.flag] = choice.value !== undefined ? choice.value : true;
                    }
                    if (choice.consequence) {
                        choice.consequence(this.engine);
                    }
                    if (choice.consequenceText) {
                        setTimeout(() => UI.showConsequence(choice.consequenceText), 500);
                    }
                    // Navigate to next node
                    if (choice.nextNode !== undefined) {
                        this.currentNodeIndex = choice.nextNode;
                    } else {
                        this.currentNodeIndex++;
                    }
                    this._showNode(this.currentNodeIndex);
                });
                choices.appendChild(btn);
            }
        } else {
            cont.style.display = '';
        }

        // Apply consequences
        if (node.consequence) {
            node.consequence(this.engine);
        }
    }

    _advance() {
        if (!this.currentConversation) return;
        const node = this.currentConversation.nodes[this.currentNodeIndex];

        // Don't advance if there are choices — player must choose
        if (node && node.choices && node.choices.length > 0) return;

        this.currentNodeIndex++;
        if (this.currentNodeIndex >= this.currentConversation.nodes.length) {
            this.endConversation();
        } else {
            this._showNode(this.currentNodeIndex);
        }
    }

    endConversation() {
        if (!this.active) return;
        FridayVoice.stop();
        this.active = false;
        
        const panel = document.getElementById('dialogue-panel');
        if (panel) panel.classList.remove('visible');

        const prevConversation = this.currentConversation;
        this.currentConversation = null;

        // FORCE input mode to 'flight' unconditionally so player controls always restore
        this.engine.input.setMode('flight');
        this.engine.input.exitPointerLock();

        // Fire onEnd callback before emitting event
        if (prevConversation && prevConversation.onEnd) {
            try { prevConversation.onEnd(this.engine); } catch (e) { console.error('Dialogue onEnd error:', e); }
        }

        this.engine.emit('dialogue-end');
    }

    isActive() { return this.active; }
}

// ── CHARACTERS ─────────────────────────────────────────────


export const Characters = {
    commanderVance: {
        name: 'COMMANDER VANCE',
        role: 'High Command Officer',
        portrait: '🎖️',
        personality: 'Authoritative, veteran commander of Solara Fleet Operations.'
    },
    elyraan: {
        name: 'Eliron',
        role: 'Space Ranger',
        portrait: '👨‍🚀',
        personality: 'Rookie Space Ranger — eager, resourceful, survival-focused.'
    },
    friday: {
        name: 'FRIDAY',
        role: 'Sentinel AI',
        portrait: '💠',
        personality: 'Cold, precise, analytical, abandoned.',
        getSkyportEncounter(engine) {
            return {
                speaker: 'FRIDAY [SENTINEL AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Dormant Skyport core awakened... Primary power restored at 4%. Scanning docked vessel... Biological signature confirmed: Space Ranger Elyraan."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Identify yourself. Who is in command of this station? Where is the sector outpost crew?"
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "I am FRIDAY, Aurelia Skyport Sentinel AI. There is no biological crew aboard. This outpost was abandoned 30 years ago."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Abandoned? What happened to the Rangers stationed here?"
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "Skyport auxiliary power is failing. Station blackout in progress. Transfer my core subroutines directly into the Milano's mainframe."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Initiating AI core migration to ship computer now."
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "Core transfer 100% complete. I am now hardwired into your telemetry and scanning grid. Releasing docking clamps. We have no further need of this station."
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "To find the inactive Jump Gate, we need star-charts. Plot an intercept vector to The Observatory.",
                        onEnd: (engine) => {
                            engine.state.dialogueFlags = engine.state.dialogueFlags || {};
                            engine.state.dialogueFlags.fridayIntegrated = true;
                            engine.state.fridayIntegrated = true;
                            engine.state.mapUnlocked = true;
                            engine.state.mission = '1.2';

                            // Directly invoke the unfreeze and progression routine on the active game instance
                            if (engine.gameInstance) {
                                if (typeof engine.gameInstance.completeSkyportEncounter === 'function') {
                                    engine.gameInstance.completeSkyportEncounter();
                                } else if (typeof engine.gameInstance.finishSkyportAndLaunch === 'function') {
                                    engine.gameInstance.finishSkyportAndLaunch();
                                }
                            }
                            engine.emit('friday-integrated');
                            engine.emit('undock');
                        }
                    }
                ]
            };
        },
        getObservatoryEncounter(engine) {
            return {
                speaker: 'FRIDAY [SENTINEL AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Docking clamp lock confirmed. Observatory auxiliary power online. Long-range electro-mechanical telescope array is operational."
                    },
                    {
                        speaker: 'FRIDAY [SENTINEL AI]',
                        portrait: '💠',
                        text: "Ranger Elyraan: deploy the electro-mechanical telescope array by pressing [U]. Scan the sector celestial bodies to decode transit telemetry."
                    }
                ],
                onEnd: (engine) => {
                    if (engine.gameInstance && typeof engine.gameInstance.onObservatoryDialogueComplete === 'function') {
                        engine.gameInstance.onObservatoryDialogueComplete();
                    }
                }
            };
        },
        getRangerOutpostEncounter(engine) {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Scavenge bay docking confirmed. Outpost emergency power reserves accessible."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Look at this hardware—Mark-IV military boost capacitors, titanium alloy plates, and high-purity deuterium fuel."
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Synchronize the salvaged modules with our damaged ship components to restore hull integrity and boost capacity to 100%."
                    }
                ]
            };
        },
        getRelaySatelliteEncounter(engine) {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Drifting Communication Relay Satellite in proximity. Establishing direct remote quantum uplink..."
                    },
                    {
                        text: "Telemetry synced. Thruster gyros fired. Orbital precession stabilized. Aurelia sector relay network is now 100% ONLINE."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "Did the relay network ping the Jump Gate?"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Affirmative. Jump Gate AX-7 has received the reactivation handshake. Power grid active. Plotting transit course to Gate AX-7."
                    }
                ]
            };
        },
        getGateAX7Encounter(engine) {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "We have entered Gate AX-7 activation perimeter. Ring stabilization fields are at maximum output."
                    },
                    {
                        speaker: 'ELYRAAN',
                        portrait: '👨‍🚀',
                        text: "All systems green. Engines primed. Engaging Jumpchain transit into Solara system!"
                    }
                ]
            };
        }
    },

    khyron: {
        getBinaryArrival() {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Transit complete, but... something does not feel right about this sector. We are orbiting a restless Binary Star pair with severe mass-transfer turbulence."
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Wait — why are we stopping here? We need to open the next Jumpchain and head home."
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Look ahead at the Sector Space Outpost. The next Jumpchain leg is massive—your ship will not survive the deep crossing without combat upgrades, armor, and stronger propulsion. Dock at the Space Outpost first."
                    }
                ]
            };
        },
        getKhyronEncounter(onChoiceMade) {
            return {
                speaker: 'KHYRON',
                portrait: '⚔',
                nodes: [
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Whoa—watch it! You nearly slammed straight into my hull!"
                    },
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "Easy, Ranger... My flight thrusters are dead. Our strike squadron got ambushed by Rogue raiders—I am the only survivor who made it out. Can you help pull me to a repair dock?"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Warning, Eliron. Towing his fighter to the Mechanical Planet will burn extra deuterium, drain power reserves, and cost precious time. What are your orders?",
                        choices: [
                            {
                                text: '[OPTION A] Engage Tow Tether & Rescue Khyron (Costs Time & Fuel)',
                                flag: 'helpedKhyron',
                                value: true,
                                consequence: (engine) => {
                                    engine.state.choices.helpedKhyron = true;
                                    if (onChoiceMade) onChoiceMade(true);
                                },
                                consequenceText: 'Khyron is tethered! Tow him safely to the Mechanical Planet cavern bay.'
                            },
                            {
                                text: '[OPTION B] Prioritize Escape & Fuel — Leave Him Behind',
                                flag: 'helpedKhyron',
                                value: false,
                                nextNode: 4,
                                consequence: (engine) => {
                                    engine.state.choices.helpedKhyron = false;
                                    if (onChoiceMade) onChoiceMade(false);
                                },
                                consequenceText: 'Solo escape selected — proceed directly to Mechanical Planet for final upgrades.'
                            }
                        ]
                    },
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "You're taking a real risk for a stranger, kid. Lead the way to that Mechanical Planet—I owe you one."
                    }
                ]
            };
        },
        getKhyronLeaveNode() {
            return {
                speaker: 'KHYRON',
                portrait: '⚔',
                nodes: [
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "I understand... Fuel is scarce out here. Good luck making it home, Ranger."
                    }
                ]
            };
        },
        getWhiteDwarfInstabilityAlert() {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "ALERT! Massive UV spikes and erratic plasma pulses surging from the sector edge!"
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "FRIDAY—scan the source right now!"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Telemetry locked: the nearby White Dwarf has crossed its critical Chandrasekhar threshold! It will detonate in ten minutes—and plasma shockwaves will sweep this sector every two minutes until collapse!"
                    }
                ]
            };
        },
        getPostRepairDebrief(helpedKhyron) {
            return {
                speaker: 'KHYRON',
                portrait: '⚔',
                nodes: [
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Hyperdrive relays are green—your starfighter is flightworthy again! Tell me, Khyron: who ambushed your strike squadron, and where are you heading next?"
                    },
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "Dark Smoke Ships... Rogue heavy interceptors cloaked in black thruster exhaust. They tore right through our formation without hailing! You'll run straight into them past the next Jumpchain."
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Black Smoke Ships. I'll warn the Solar System Command once I make it back. What about your Jump Gate?"
                    },
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "My exit vector is locked onto Gate KS-4, right near your BX-9 gate! Since my Jumpchain link is fried, you'll have to power up KS-4 for me first before taking BX-9 home!"
                    }
                ]
            };
        },
        getGateKS4ActivatedDialogue() {
            return {
                speaker: 'KHYRON',
                portrait: '⚔',
                nodes: [
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "Gate KS-4 horizon is open! Thank you for pulling me out of the fire, Eliron—I owe you my life. Punching into hyperspace now—now race to Gate BX-9 before the White Dwarf blows!"
                    }
                ]
            };
        },
        getGateBX9Farewell(helpedKhyron) {
            return {
                speaker: helpedKhyron ? 'KHYRON' : 'FRIDAY [AI]',
                portrait: helpedKhyron ? '⚔' : '💠',
                nodes: helpedKhyron ? [
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "Gate BX-9 is locked for your vector, and KS-4 is open for me! I am heading back to regroup our fleet. We will meet again, Eliron—go!"
                    }
                ] : [
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Jump Gate BX-9 event horizon stabilized! Engaging Jumpchain before the White Dwarf shockwave hits!"
                    }
                ]
            };
        }
    },

    chapter3: {
        getGalacticArrival() {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "Jumpchain transit complete. Look around us, Eliron — we have entered the Galactic Core, inside the spiral dust lanes of the Milky Way!"
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Incredible... Look at that massive Black Hole anchoring the center. Is our Solara Home Jump Gate MX-0 out here?"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Detected at the far rim — SOLARA HOME GATE MX-0! However, its main capacitor requires all three orbital Relay Jump Gates powered first. Energize Relay Gates C-1, C-2, and C-3 to unlock the corridor home."
                    }
                ]
            };
        },
        getRogueAmbushAlert() {
            return {
                speaker: 'FRIDAY [AI]',
                portrait: '💠',
                nodes: [
                    {
                        text: "WARNING! Hyper-signatures dropping out of dark space—that is the Rogue Helveta Mothership flanked by Dark-Smoke interceptors!"
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Those are the ships Khyron warned us about! [Left-Click] rapid blue plasma bolts, [Right-Click / B] 30-second Belly Plasma Blast, and [Y] Tactical Dodge Drift!"
                    }
                ]
            };
        },
        getKhyronArmadaRescue() {
            return {
                speaker: 'KHYRON',
                portrait: '⚔',
                nodes: [
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Our thrusters are sputtering... that final shock-blast from the Helveta Mothership knocked us miles past the Black Hole!"
                    },
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "Do you need any help, Eliron?! Thirty Vanguard Jedi starfighters coming up from below your flank—didn't expect to pay back our Binary Sector debt this soon, did you?"
                    },
                    {
                        speaker: 'ELIRON',
                        portrait: '👨‍🚀',
                        text: "Khyron! Seeing your squadron rise through the dust lanes is the best sight in the galaxy! Wait—check radar: all three Relay Gates behind us just vaporized!"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Confirmed, Ranger. Conventional thrust cannot reach SOLARA HOME GATE MX-0 in time—without Relay capacitors, the portal event horizon will collapse in ONE MINUTE!"
                    },
                    {
                        speaker: 'KHYRON',
                        portrait: '⚔',
                        text: "We'll pin down Helveta's dreadnought fleet and jam their targeting grid! Use the Galactic Core Black Hole in front of you—let its gravity curve your trajectory into an Oberth slingshot!"
                    },
                    {
                        speaker: 'FRIDAY [AI]',
                        portrait: '💠',
                        text: "Power to Engine Drive [1]! Orbit cleanly around the Black Hole ONCE without boosting, then ignite [SHIFT] at periapsis to rocket straight into MX-0 before 01:00 expires!"
                    }
                ]
            };
        }
    }
};

// ── STORY MANAGER ──────────────────────────────────────────

export class StoryManager {
    constructor(engine, dialogue) {
        this.engine = engine;
        this.dialogue = dialogue;
        this.currentChapter = 0;
        this.storyFlags = {};
        this.missionObjectives = [];
        this.objectiveCallbacks = {};
    }

    setObjectives(objectives) {
        this.missionObjectives = objectives;
        this._renderObjectives();
    }

    setMission1_1Objectives() {
        this.missionObjectives = [
            { 
                id: '1.1', 
                text: 'Dock at Aurelia Skyport to integrate FRIDAY AI', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    setMission1_2Objectives() {
        this.missionObjectives = [
            { 
                id: '1.1', 
                text: 'Dock at Aurelia Skyport to integrate FRIDAY AI', 
                active: false, 
                complete: true 
            },
            { 
                id: '1.2', 
                text: 'Fly to Abandoned Ranger Outpost to repair your ship & refill fuel', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    setMission1_3Objectives() {
        this.missionObjectives = [
            { 
                id: '1.2', 
                text: 'Fly to Abandoned Ranger Outpost to repair your ship & refill fuel', 
                active: false, 
                complete: true 
            },
            { 
                id: '1.3', 
                text: 'Locate the Drifted Relay Satellite and pilot it back into orbit', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    setMission1_4Objectives() {
        this.missionObjectives = [
            { 
                id: '1.3', 
                text: 'Locate the Drifted Relay Satellite and pilot it back into orbit', 
                active: false, 
                complete: true 
            },
            { 
                id: '1.4', 
                text: 'Activate all 3 Dyson Solar Power Plants orbiting Aurelia Star', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    setMission1_5Objectives() {
        this.missionObjectives = [
            { 
                id: '1.4', 
                text: 'Activate all 3 Dyson Solar Power Plants orbiting Aurelia Star', 
                active: false, 
                complete: true 
            },
            { 
                id: '1.5', 
                text: 'Fly to Power Relay Gate RX-7 & synchronize sector power grid', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    setMission1_6Objectives() {
        this.missionObjectives = [
            { 
                id: '1.5', 
                text: 'Fly to Power Relay Gate RX-7 & synchronize sector power grid', 
                active: false, 
                complete: true 
            },
            { 
                id: '1.6', 
                text: 'Dock at The Observatory & scan Aurelia system to unlock Star Map', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    setMission1_7Objectives() {
        this.missionObjectives = [
            { 
                id: '1.6', 
                text: 'Dock at The Observatory & scan Aurelia system to unlock Star Map', 
                active: false, 
                complete: true 
            },
            { 
                id: '1.7', 
                text: 'Use Star Map [M] to reach Jump Gate AX-7 & warp to Chapter 2', 
                active: true, 
                complete: false 
            }
        ];
        this._renderObjectives();
    }

    getActiveObjective() {
        if (!this.missionObjectives || this.missionObjectives.length === 0) return null;
        return this.missionObjectives.find(o => o.active && !o.complete) || this.missionObjectives.find(o => !o.complete) || this.missionObjectives[this.missionObjectives.length - 1];
    }

    completeObjective(id) {
        const obj = this.missionObjectives.find(o => o.id === id);
        if (obj && !obj.complete) {
            obj.complete = true;
            this._renderObjectives();
            if (typeof UI !== 'undefined') {
                UI.notify('OBJECTIVE', `Completed: ${obj.text}`, 'discovery', 3000);
            }

            if (this.objectiveCallbacks[id]) {
                this.objectiveCallbacks[id]();
            }
        }
    }

    _renderObjectives() {
        // Render hook
    }

    showMissionLog() {
        // Render hook
    }

    startChapter1() {
        this.currentChapter = 1;
        this.engine.state.chapter = 1;
        this.engine.state.mission = '1.1';
        this.setMission1_1Objectives();
    }

    startChapter1Mission1_1() {
        this.startChapter1();
    }
    
    startChapter1Mission1_2() {
        this.engine.state.mission = '1.2';
        this.engine.state.mapUnlocked = false;
        this.setMission1_2Objectives();
    }

    startChapter1Mission1_3() {
        this.engine.state.mission = '1.3';
        this.engine.state.mapUnlocked = false;
        this.setMission1_3Objectives();
    }

    startChapter1Mission1_4() {
        this.engine.state.mission = '1.4';
        this.engine.state.mapUnlocked = false;
        this.setMission1_4Objectives();
    }

    startChapter1Mission1_5() {
        this.engine.state.mission = '1.5';
        this.engine.state.mapUnlocked = false;
        this.setMission1_5Objectives();
    }

    startChapter1Mission1_6() {
        this.engine.state.mission = '1.6';
        this.engine.state.mapUnlocked = false;
        this.setMission1_6Objectives();
    }

    startChapter1Mission1_7() {
        this.engine.state.mission = '1.7';
        this.engine.state.mapUnlocked = true;
        this.setMission1_7Objectives();
    }

    // ── CHAPTER 2: A NEW ALLY (BINARY STAR SYSTEM) ──
    startChapter2() {
        this.currentChapter = 2;
        this.engine.state.chapter = 2;
        this.engine.state.mission = '2.1';
        this.engine.state.mapUnlocked = true;
        this.setMission2_1Objectives();
    }

    setMission2_1Objectives() {
        this.missionObjectives = [
            { id: '2.1', text: 'Dock at Sector Space Outpost & install Milano combat upgrades', active: true, complete: false }
        ];
        this._renderObjectives();
    }

    setMission2_2Objectives() {
        this.engine.state.mission = '2.2';
        this.missionObjectives = [
            { id: '2.1', text: 'Dock at Sector Space Outpost & install Milano combat upgrades', active: false, complete: true },
            { id: '2.2', text: 'Fly toward Mechanical Planet for heavy plasma & overdrive upgrades', active: true, complete: false }
        ];
        this._renderObjectives();
    }

    setMission2_3Objectives() {
        this.engine.state.mission = '2.3';
        this.missionObjectives = [
            { id: '2.2', text: 'Intercept incoming crippled vessel (Khyron)', active: true, complete: false }
        ];
        this._renderObjectives();
    }

    setMission2_4Objectives(helpedKhyron) {
        this.engine.state.mission = '2.4';
        this.missionObjectives = [
            {
                id: '2.4',
                text: helpedKhyron
                    ? 'Tow Khyron safely to Mechanical Planet & complete dual repairs/upgrades'
                    : 'Dock at Mechanical Planet & install final heavy plasma upgrades',
                active: true,
                complete: false
            }
        ];
        this._renderObjectives();
    }

    setMission2_5Objectives(ks4Done = false, helpedKhyron = true) {
        this.engine.state.mission = '2.5';
        const stepText = (helpedKhyron && !ks4Done)
            ? 'Activate Khyron’s Jump Gate KS-4 [E] first before White Dwarf detonates!'
            : 'Escape through Jump Gate BX-9 [E] before the White Dwarf Type-Ia supernova!';
        this.missionObjectives = [
            { id: '2.5', text: stepText, active: true, complete: false }
        ];
        this._renderObjectives();
    }

    // ── CHAPTER 3: FINAL CONCLUSION (GALACTIC CORE & BLACK HOLE SLINGSHOT) ──
    startChapter3() {
        this.currentChapter = 3;
        this.engine.state.chapter = 3;
        this.engine.state.mission = '3.1';
        this.engine.state.mapUnlocked = true;
        this.setMission3_1Objectives(0);
    }

    setMission3_1Objectives(doneCount = 0) {
        this.engine.state.mission = '3.1';
        this.missionObjectives = [
            { id: '3.1', text: `Power all 3 Relay Jumpchain Gates (${doneCount}/3 active) to unlock Main Gate MX-0`, active: true, complete: doneCount >= 3 }
        ];
        this._renderObjectives();
    }

    setMission3_2Objectives(wave = 1) {
        this.engine.state.mission = '3.2';
        const waveLabels = {
            1: 'Combat Wave 1/3: Destroy 10 Small Interceptors ([L-Click] Plasma | [RMB/B] Belly | [Y] Dodge)',
            2: 'Combat Wave 2/3: Defeat 6 Heavy Rogue Fighters ([L-Click] | [RMB/B] | [Y] Dodge)',
            3: 'Combat Wave 3/3: Destroy Escort & 6 Mothership Weak Points (3 Port / 3 Starboard)!'
        };
        this.missionObjectives = [
            { id: '3.2', text: waveLabels[wave] || waveLabels[1], active: true, complete: false }
        ];
        this._renderObjectives();
    }

    setMission3_3Objectives() {
        this.engine.state.mission = '3.3';
        this.missionObjectives = [
            { id: '3.3', text: 'Fly to SOLARA HOME GATE MX-0 & press [E] to ignite Jumpchain!', active: true, complete: false }
        ];
        this._renderObjectives();
    }

    setMission3_5Objectives(phase = 'power', laps = 0) {
        this.engine.state.mission = '3.5';
        let txt = 'Press [1] Engine Drive & enter the Black Hole Slingshot Ring!';
        if (phase === 'orbit') {
            txt = `Black Hole Slingshot: Orbit cleanly around the event horizon (Lap ${laps}/1 — DO NOT BOOST yet!)`;
        } else if (phase === 'boost') {
            txt = 'OBERTH WINDOW OPEN! Align toward Main Gate MX-0 & PRESS [SHIFT] TO SLINGSHOT!';
        } else if (phase === 'launch') {
            txt = 'SLINGSHOT ENGAGED! Fly straight into SOLARA HOME GATE MX-0 before 01:00 expires!';
        }
        this.missionObjectives = [
            { id: '3.5', text: txt, active: true, complete: false }
        ];
        this._renderObjectives();
    }
}
