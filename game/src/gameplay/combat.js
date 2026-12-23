import * as THREE from 'three';
import { MathUtils as MU, UI } from '../core/engine.js';

export class CombatSystem {
    constructor(engine, scene, ship) {
        this.engine = engine;
        this.scene = scene;
        this.ship = ship;

        this.enemies = [];
        this.projectiles = [];
        this.wave = 0;
        this.isActive = false;
        
        this.maxWaves = 3;

        this.enemyGeo = new THREE.TetrahedronGeometry(4, 1);
        this.enemyMat = new THREE.MeshStandardMaterial({
            color: 0x111111,
            metalness: 0.8,
            roughness: 0.2,
            emissive: 0xff3300,
            emissiveIntensity: 0.5
        });
        
        this.projectileGeo = new THREE.SphereGeometry(0.4, 4, 4);
        this.playerProjMat = new THREE.MeshBasicMaterial({ color: 0x00d4ff });
        this.enemyProjMat = new THREE.MeshBasicMaterial({ color: 0xff3344 });

        this.lastFireTime = 0;
        this.fireCooldown = 0.25; // seconds
        this.timeSinceLastFire = 0;
    }

    startCombat() {
        this.isActive = true;
        this.wave = 0;
        this.enemies = [];
        this.projectiles = [];
        this.nextWave();
        
        // Notify player
        UI.showWarning('COMBAT OVERRIDE: INCOMING HOSTILES');
        if (this.engine.audioManager && this.engine.audioManager.initialized) {
            this.engine.audioManager.playAlert();
        }
    }

    nextWave() {
        this.wave++;
        if (this.wave > this.maxWaves) {
            this.endCombat(true);
            return;
        }

        const count = this.wave === 1 ? 4 : (this.wave === 2 ? 7 : 1);
        const isElite = this.wave === 3;
        
        UI.notify('WAVE ' + this.wave, `${count} HOSTILE(S) DETECTED`, 'warning', 4000);

        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(this.enemyGeo, this.enemyMat);
            
            // Random position around ship
            const offset = new THREE.Vector3(
                (Math.random() - 0.5) * 400,
                (Math.random() - 0.5) * 100,
                -200 - Math.random() * 200
            ).applyQuaternion(this.ship.quaternion);
            
            mesh.position.copy(this.ship.position).add(offset);
            
            if (isElite) {
                mesh.scale.setScalar(3);
            }
            
            this.scene.add(mesh);
            this.enemies.push({
                mesh: mesh,
                health: isElite ? 300 : 50,
                speed: isElite ? 40 : 80 + Math.random() * 40,
                fireTimer: Math.random() * 2,
                isElite: isElite
            });
        }
    }

    endCombat(victory) {
        this.isActive = false;
        this.enemies.forEach(e => this.scene.remove(e.mesh));
        this.projectiles.forEach(p => this.scene.remove(p.mesh));
        this.enemies = [];
        this.projectiles = [];
        UI.hideWarning();
        
        if (victory) {
            UI.notify('COMBAT OVER', 'ALL HOSTILES DESTROYED. AREA SECURE.', 'success', 5000);
            this.engine.emit('combat-victory');
        } else {
            this.engine.emit('combat-defeat');
        }
    }

    firePlayerWeapon() {
        if (!this.isActive || this.timeSinceLastFire < this.fireCooldown) return;
        
        this.timeSinceLastFire = 0;
        
        // Weapon power routing
        const pr = this.engine.state.ship.powerRouting;
        const pwrBonus = pr ? pr.engine * 0.2 : 0; 
        
        // Fire dual blasters
        const forward = this.ship.getForward();
        const right = this.ship.getRight();
        
        const offsets = [-2, 2];
        offsets.forEach(offsetX => {
            const mesh = new THREE.Mesh(this.projectileGeo, this.playerProjMat);
            const pos = this.ship.position.clone()
                .addScaledVector(forward, 5)
                .addScaledVector(right, offsetX);
                
            mesh.position.copy(pos);
            this.scene.add(mesh);
            
            this.projectiles.push({
                mesh: mesh,
                velocity: forward.clone().multiplyScalar(400),
                isPlayer: true,
                damage: 25 * (1 + pwrBonus),
                life: 2.0
            });
        });
    }

    update(dt) {
        if (!this.isActive) return;

        this.timeSinceLastFire += dt;

        // Player shooting
        if (this.engine.input.isDown('KeyF') || this.engine.input.isDown('Space')) {
            // Re-purpose F or Space for shooting during combat
            this.firePlayerWeapon();
        }
        if (this.engine.input.isDown('KeyE')) { // Alternative trigger
             this.firePlayerWeapon();
        }

        // Update Projectiles
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.mesh.position.addScaledVector(p.velocity, dt);
            p.life -= dt;
            
            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                this.projectiles.splice(i, 1);
                continue;
            }

            // Collision detection
            if (p.isPlayer) {
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const e = this.enemies[j];
                    const dist = p.mesh.position.distanceTo(e.mesh.position);
                    const hitRadius = e.isElite ? 15 : 6;
                    
                    if (dist < hitRadius) {
                        e.health -= p.damage;
                        // Visual hit
                        e.mesh.material.emissiveIntensity = 2.0;
                        setTimeout(() => { if (e && e.mesh) e.mesh.material.emissiveIntensity = 0.5; }, 100);
                        
                        // Remove projectile
                        this.scene.remove(p.mesh);
                        this.projectiles.splice(i, 1);
                        
                        if (e.health <= 0) {
                            this.scene.remove(e.mesh);
                            this.enemies.splice(j, 1);
                        }
                        break;
                    }
                }
            } else {
                // Enemy projectile hitting player
                const dist = p.mesh.position.distanceTo(this.ship.position);
                if (dist < 10) {
                    // Shield mitigation
                    const shield = this.engine.state.ship.shields;
                    let dmg = 10;
                    if (shield > 0) {
                        const mitigate = Math.min(shield, dmg * 0.8);
                        this.engine.state.ship.shields -= mitigate;
                        dmg -= mitigate;
                    }
                    this.engine.state.ship.hull -= dmg;
                    this.engine.flashDamage();
                    
                    this.scene.remove(p.mesh);
                    this.projectiles.splice(i, 1);
                    
                    if (this.engine.state.ship.hull <= 0) {
                        this.endCombat(false);
                    }
                }
            }
        }
        
        // Update Enemies
        if (this.enemies.length === 0 && this.wave > 0 && this.isActive) {
            setTimeout(() => this.nextWave(), 2000);
        }

        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            
            // AI Movement: try to get behind or in front of player
            const toPlayer = this.ship.position.clone().sub(e.mesh.position);
            const dist = toPlayer.length();
            toPlayer.normalize();
            
            if (dist > 150) {
                e.mesh.position.addScaledVector(toPlayer, e.speed * dt);
            } else if (dist < 80) {
                e.mesh.position.addScaledVector(toPlayer, -e.speed * dt);
            }
            
            // Random strafing
            e.mesh.position.x += Math.sin(Date.now() * 0.001 + i) * 20 * dt;
            e.mesh.position.y += Math.cos(Date.now() * 0.0015 + i) * 20 * dt;
            
            e.mesh.lookAt(this.ship.position);
            
            // Enemy shooting
            e.fireTimer -= dt;
            if (e.fireTimer <= 0 && dist < 300) {
                e.fireTimer = e.isElite ? 0.8 : 2.0 + Math.random();
                
                const mesh = new THREE.Mesh(this.projectileGeo, this.enemyProjMat);
                mesh.position.copy(e.mesh.position);
                
                // Add slight inaccuracy
                const targetDir = toPlayer.clone();
                targetDir.x += (Math.random() - 0.5) * 0.1;
                targetDir.y += (Math.random() - 0.5) * 0.1;
                targetDir.normalize();
                
                this.scene.add(mesh);
                this.projectiles.push({
                    mesh: mesh,
                    velocity: targetDir.multiplyScalar(e.isElite ? 350 : 200),
                    isPlayer: false,
                    damage: e.isElite ? 20 : 10,
                    life: 3.0
                });
            }
        }
    }
}
