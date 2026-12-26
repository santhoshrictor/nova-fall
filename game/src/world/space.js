// ═══════════════════════════════════════════════════════════
// NOVA//FALL — Space Environment
// Star system, celestial bodies, starfield, visual effects
// ═══════════════════════════════════════════════════════════

import * as THREE from 'three';
import { MathUtils as MU } from '../core/engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ── STARFIELD SKYBOX ───────────────────────────────────────

// ── PROCEDURAL GRADIENT NEBULA TEXTURE ─────────────────────

function createNebulaTexture(colorCenter, colorMid, colorEdge) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
    grad.addColorStop(0, colorCenter);
    grad.addColorStop(0.35, colorMid);
    grad.addColorStop(0.7, colorEdge);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
}

// ── CHAPTER 3 OUTER SPACE COSMIC DOME (SHARED CLEAN BACKDROP) ──
export function createDeepSpaceDome(radius = 58000) {
    const skyGeo = new THREE.SphereGeometry(radius, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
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
    const dome = new THREE.Mesh(skyGeo, skyMat);
    dome.name = 'ch3-outer-space-dome';
    dome.renderOrder = -200;
    return dome;
}

// ── STARFIELD SKYBOX & CONSTELLATIONS ──────────────────────

export function createStarfield(count = 5000, radius = 48000) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const frequencies = new Float32Array(count);
    const twinkleAmts = new Float32Array(count);

    const palette = [
        new THREE.Color(0xffffff),
        new THREE.Color(0x88ccff),
        new THREE.Color(0xffeedd),
        new THREE.Color(0x70b0ff)
    ];

    for (let i = 0; i < count; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2.0 * Math.PI;
        const phi = Math.acos(2.0 * v - 1.0);
        const r = radius * (0.6 + 0.4 * Math.cbrt(Math.random()));

        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);

        const col = palette[Math.floor(Math.random() * palette.length)];
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;

        const isTwinkling = Math.random() < 0.10;
        phases[i] = Math.random() * Math.PI * 2.0;
        frequencies[i] = isTwinkling ? (0.8 + Math.random() * 1.6) : 0.0;
        twinkleAmts[i] = isTwinkling ? (0.2 + Math.random() * 0.25) : 0.0;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('frequency', new THREE.BufferAttribute(frequencies, 1));
    geo.setAttribute('twinkleAmt', new THREE.BufferAttribute(twinkleAmts, 1));

    const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
            attribute vec3 color;
            attribute float phase;
            attribute float frequency;
            attribute float twinkleAmt;
            uniform float uTime;
            varying vec3 vColor;
            varying float vAlpha;

            void main() {
                vColor = color;
                float twinkle = 1.0;
                if (twinkleAmt > 0.0) {
                    twinkle = 1.0 + twinkleAmt * sin(uTime * frequency + phase);
                }
                vAlpha = clamp(0.9 * twinkle, 0.5, 1.0);
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = clamp(2.2 * twinkle * (160.0 / -mvPosition.z), 1.2, 3.8);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            varying vec3 vColor;
            varying float vAlpha;

            void main() {
                float dist = length(gl_PointCoord - vec2(0.5));
                if (dist > 0.5) discard;
                float shape = smoothstep(0.5, 0.0, dist);
                gl_FragColor = vec4(vColor, shape * vAlpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        fog: false
    });

    const points = new THREE.Points(geo, mat);
    points.userData.isStarfield = true;
    points.name = 'starfield';
    return points;
}

export function createConstellations(scene) {
    const constellationGroup = new THREE.Group();
    constellationGroup.name = 'celestial-constellations';

    // Deep cosmic space coordinates (> 28,000 units away from inner planets)
    const stars = {
        betelgeuse: new THREE.Vector3(-8500, 10800, -28500),
        bellatrix:  new THREE.Vector3(-3800, 10500, -28500),
        alnitak:    new THREE.Vector3(-6800, 8200, -28500),
        alnilam:    new THREE.Vector3(-6100, 8350, -28500),
        mintaka:    new THREE.Vector3(-5400, 8500, -28500),
        saiph:      new THREE.Vector3(-7800, 5500, -28500),
        rigel:      new THREE.Vector3(-4400, 5200, -28500)
    };

    // Store reference center for telescope and scanner targeting
    constellationGroup.userData.center = new THREE.Vector3(-6100, 8350, -28500);
    constellationGroup.userData.name = "Orion's Belt";
    constellationGroup.getPosition = function() {
        return constellationGroup.userData.center.clone();
    };

    const starGeo = new THREE.SphereGeometry(75, 16, 16);
    const starMat = new THREE.MeshBasicMaterial({ color: 0x99eeff });

    for (const [name, pos] of Object.entries(stars)) {
        const mesh = new THREE.Mesh(starGeo, starMat);
        mesh.position.copy(pos);
        constellationGroup.add(mesh);
    }

    if (scene) scene.add(constellationGroup);
    return constellationGroup;
}

// ── DEEP-SPACE NEBULA GLB INTEGRATION ──────────────────────

function _applyCleanNebulaShader(root, layerScale = 1.0) {
    root.traverse((c) => {
        if (!c.isMesh || !c.material) return;
        const origMat = Array.isArray(c.material) ? c.material[0] : c.material;
        const tex = origMat.map || null;
        if (!tex) {
            c.visible = false;
            return;
        }
        const isStarCard = (origMat.name || '').toLowerCase().includes('stars');
        const layerOpacity = (isStarCard ? 0.30 : 0.24) * layerScale;
        c.material = new THREE.ShaderMaterial({
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
            side: THREE.DoubleSide,
            uniforms: {
                uMap: { value: tex },
                uOpacity: { value: layerOpacity }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D uMap;
                uniform float uOpacity;
                varying vec2 vUv;
                void main() {
                    vec4 texel = texture2D(uMap, vUv);
                    float dist = length(vUv - vec2(0.5));
                    // Circular soft vignette guarantees ZERO square cutout edges near quad border
                    float radial = 1.0 - smoothstep(0.22, 0.46, dist);
                    float luma = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
                    float darkGate = smoothstep(0.08, 0.32, luma);
                    float alpha = texel.a * radial * darkGate * uOpacity;
                    if (alpha <= 0.003) discard;
                    gl_FragColor = vec4(texel.rgb * alpha, alpha);
                }
            `
        });
        c.renderOrder = -120;
    });
}

export function loadNebulaSkybox(scene) {
    const loader = new GLTFLoader();

    // The Helix Nebula - Eye of God
    // Positioned deep in the celestial void (-55,000 units away) as an ethereal, unobtrusive stellar cloud
    loader.load('assets/models/celestial/the_helix_nebula_-_eye_of_god.glb', (gltf) => {
        const helix = gltf.scene;
        helix.name = 'helix-nebula-skybox';
        helix.scale.setScalar(14.0);
        helix.position.set(-14000, 6000, -55000);
        helix.rotation.set(0.2, 0.4, -0.1);
        _applyCleanNebulaShader(helix, 1.0);
        scene.add(helix);
    }, undefined, (err) => {
        console.warn('Could not load helix nebula:', err);
    });
}

export function createNebula() {
    const group = new THREE.Group();
    group.name = 'deep-space-nebulas';

    const loader = new GLTFLoader();

    // Single Iris / Helix Nebula (radial vignette + luma gate removes square card cutouts & white core blowout)
    loader.load('assets/models/celestial/the_helix_nebula_-_eye_of_god.glb', (gltf) => {
        const helix = gltf.scene;
        helix.name = 'helix-nebula-skybox';
        helix.scale.setScalar(14.0);
        helix.position.set(-12000, 4200, -28000);
        helix.rotation.set(0.2, 0.4, -0.1);
        _applyCleanNebulaShader(helix, 1.0);
        group.add(helix);
    }, undefined, (err) => {
        console.warn('Could not load helix nebula:', err);
    });

    return group;
}

// ── CONCENTRIC ORBITAL GUIDE TRACKS ────────────────────────

export function createOrbitalTracks() {
    const group = new THREE.Group();
    group.name = 'concentric-orbital-tracks';

    const orbits = [
        { r: 4200,  name: 'Orbit 0 — Dyson Solar Collectors', color: 0xffaa00 },
        { r: 5400,  name: 'Orbit 1 — Vesper (Molten Heat)', color: 0xff6600 },
        { r: 6600,  name: 'Orbit 2 — Rubicon (High Gravity)', color: 0xff5533 },
        { r: 7800,  name: 'Orbit 3 — Moridia & Observatory', color: 0x00ffaa },
        { r: 9000,  name: 'Orbit 4 — Serendip (Xenon Storm)', color: 0x00e5ff },
        { r: 10200, name: 'Orbit 5 — Tempest & Skyport', color: 0xaa88ff },
        { r: 11400, name: 'Orbit 6 — Frost & Asteroid Belt', color: 0x5599ff },
        { r: 12400, name: 'Orbit 7 — Cryon (Deep Freeze)', color: 0x22ccff }
    ];

    orbits.forEach(orbit => {
        const segments = 160;
        const positions = new Float32Array((segments + 1) * 3);
        for (let i = 0; i <= segments; i++) {
            const theta = (i / segments) * Math.PI * 2;
            positions[i * 3] = Math.cos(theta) * orbit.r;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = Math.sin(theta) * orbit.r;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.LineBasicMaterial({
            color: orbit.color,
            transparent: true,
            opacity: 0.22,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const line = new THREE.Line(geo, mat);
        line.name = `orbital-track-${orbit.r}`;
        group.add(line);
    });

    return group;
}

// ── PROCEDURAL PLANETS (CHAPTER 2/3) ───────────────────────

export function createProceduralPlanet(radius, options = {}) {
    const group = new THREE.Group();
    group.name = options.name || 'planet';
    
    const geo = new THREE.SphereGeometry(radius, 64, 64);
    const mat = new THREE.MeshStandardMaterial({
        color: options.color || 0x888888,
        metalness: options.metalness || 0.1,
        roughness: options.roughness || 0.8,
        emissive: options.emissive || 0x000000,
        emissiveIntensity: options.emissiveIntensity || 0
    });
    
    const planet = new THREE.Mesh(geo, mat);
    group.add(planet);
    
    // Add anomaly/structure if requested
    if (options.hasAnomaly) {
        // Create a massive alien geometric structure
        const anomalyGroup = new THREE.Group();
        const anomalyGeo = new THREE.OctahedronGeometry(radius * 0.15, 0);
        const anomalyMat = new THREE.MeshStandardMaterial({
            color: 0x111122,
            metalness: 0.9,
            roughness: 0.3,
            emissive: options.anomalyEmissive || 0x00ffcc,
            emissiveIntensity: options.anomalyState === 'active' ? 2 : 0.05
        });
        const anomalyMesh = new THREE.Mesh(anomalyGeo, anomalyMat);
        
        // Position it slightly protruding from the surface
        anomalyGroup.position.set(0, radius - (radius * 0.05), 0);
        anomalyGroup.add(anomalyMesh);
        group.add(anomalyGroup);
        
        // Expose anomaly for state changes later
        group.anomalyMat = anomalyMat;
        group.anomalyMesh = anomalyMesh;
    }
    
    // Specific atmospheric effects
    if (options.type === 'ocean') {
        const atmoGeo = new THREE.SphereGeometry(radius * 1.03, 64, 64);
        const atmoMat = new THREE.MeshStandardMaterial({
            color: 0xaaddff,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const atmo = new THREE.Mesh(atmoGeo, atmoMat);
        group.add(atmo);
    }

    // specific network lines for Noctis
    if (options.type === 'dark_network') {
        const wireGeo = new THREE.IcosahedronGeometry(radius * 1.01, 3);
        const wireMat = new THREE.MeshBasicMaterial({
            color: 0xff6600,
            wireframe: true,
            transparent: true,
            opacity: options.networkState === 'active' ? 0.6 : 0.0,
            blending: THREE.AdditiveBlending
        });
        const network = new THREE.Mesh(wireGeo, wireMat);
        group.add(network);
        group.networkMat = wireMat;
    }
    
    return group;
}

// ── ORBIT LINES ────────────────────────────────────────────

// ── STAR (MAIN SUN) ────────────────────────────────────────

export function createStar(radius = 220, color = 0xfff0c4) {
    const group = new THREE.Group();
    group.name = 'star';

    // Load the GLB model as the star's visual representation
    const loader = new GLTFLoader();
    loader.load('assets/models/celestial/sun_model.glb', (gltf) => {
        const sunModel = gltf.scene;
        
        // Dynamically scale the sun to roughly match the original radius (220)
        const box = new THREE.Box3().setFromObject(sunModel);
        const size = box.getSize(new THREE.Vector3());
        const maxDimension = Math.max(size.x, size.y, size.z);
        
        // Target size based on original core radius
        const targetSize = radius * 2.0; 
        const scaleFactor = targetSize / maxDimension;
        sunModel.scale.setScalar(scaleFactor);
        
        // Center the model
        const center = box.getCenter(new THREE.Vector3());
        sunModel.position.sub(center.multiplyScalar(scaleFactor));
        
        // Find and hide the broken flat polygon glow in the GLB
        sunModel.traverse((child) => {
            if (child.isMesh) {
                // If it has a flat geometry (like a plane/quad), hide it
                child.geometry.computeBoundingBox();
                const bbox = child.geometry.boundingBox;
                const meshSize = new THREE.Vector3();
                bbox.getSize(meshSize);
                
                // If one of the dimensions is extremely thin relative to others, it's a 2D plane
                const maxDim = Math.max(meshSize.x, meshSize.y, meshSize.z);
                const minDim = Math.min(meshSize.x, meshSize.y, meshSize.z);
                if (minDim < maxDim * 0.05 || child.name.toLowerCase().includes('glow') || child.name.toLowerCase().includes('plane')) {
                    child.visible = false;
                }
                
                // If it is the main star mesh, transform its material into a glowing star
                if (child.visible && child.material) {
                    // Force the material to be highly emissive and self-lit
                    // If it's a standard material, emissive will overpower the dark textures
                    if (child.material.emissive !== undefined) {
                        child.material.emissive = new THREE.Color(0xffaa22); 
                        child.material.emissiveIntensity = 2.5; 
                        child.material.color = new THREE.Color(0xffffff); // Brighten base
                        child.material.roughness = 1.0;
                        child.material.metalness = 0.0;
                        
                        // If there is an emissive map holding it back, remove it so the color shines fully
                        if (child.material.emissiveMap) {
                            child.material.emissiveMap = null;
                        }
                    } else if (child.material.isMeshBasicMaterial) {
                        // Fallback if the loader created a basic material
                        child.material.color = new THREE.Color(0xfff0c4);
                    }
                }
            }
        });
        
        group.add(sunModel);
    }, undefined, (error) => {
        console.error('Error loading sun_model.glb:', error);
    });

    // NEW HIGH-INTENSITY SUN GLOW (Camera-facing Sprite)
    function createFlareTexture(seed, numFlares, colorBase, colorPeak) {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 1024;
        const ctx = c.getContext('2d');
        const cx = 512, cy = 512;

        for (let i = 0; i < numFlares; i++) {
            const angle = Math.random() * Math.PI * 2;
            const isMajor = Math.random() > 0.8;
            const rayLength = isMajor ? (350 + Math.random() * 200) : (200 + Math.random() * 120); 
            const rayWidth = isMajor ? (15 + Math.random() * 20) : (5 + Math.random() * 10);
            
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(angle - 0.04) * rayWidth, cy + Math.sin(angle - 0.04) * rayWidth);
            ctx.lineTo(cx + Math.cos(angle) * rayLength, cy + Math.sin(angle) * rayLength);
            ctx.lineTo(cx + Math.cos(angle + 0.04) * rayWidth, cy + Math.sin(angle + 0.04) * rayWidth);
            ctx.closePath();
            
            const rayGrad = ctx.createLinearGradient(cx, cy, cx + Math.cos(angle) * rayLength, cy + Math.sin(angle) * rayLength);
            const rayPeak = 128 / rayLength; // Edge of sun (scaled 8x)
            
            rayGrad.addColorStop(0, 'rgba(255, 220, 100, 0.0)');
            if (rayPeak > 0) {
                rayGrad.addColorStop(Math.max(0, rayPeak - 0.05), 'rgba(255, 200, 50, 0.0)'); 
                rayGrad.addColorStop(rayPeak, isMajor ? colorPeak : colorBase); 
            }
            rayGrad.addColorStop(Math.min(1, rayPeak + 0.2), 'rgba(255, 80, 0, 0.15)'); 
            rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.fillStyle = rayGrad;
            ctx.fill();
        }
        return new THREE.CanvasTexture(c);
    }

    const cGlow = document.createElement('canvas');
    cGlow.width = 1024;
    cGlow.height = 1024;
    const ctxG = cGlow.getContext('2d');
    const grad = ctxG.createRadialGradient(512, 512, 0, 512, 512, 512);
    // Huge atmospheric bloom
    grad.addColorStop(0, 'rgba(255, 220, 150, 0.05)'); 
    grad.addColorStop(0.20, 'rgba(255, 200, 50, 0.1)'); 
    grad.addColorStop(0.24, 'rgba(255, 240, 150, 0.95)'); // Bright edge
    grad.addColorStop(0.28, 'rgba(255, 140, 20, 0.85)'); 
    grad.addColorStop(0.40, 'rgba(255, 70, 0, 0.45)'); 
    grad.addColorStop(0.65, 'rgba(150, 20, 0, 0.15)'); 
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctxG.fillStyle = grad;
    ctxG.fillRect(0, 0, 1024, 1024);
    const texGlow = new THREE.CanvasTexture(cGlow);

    const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texGlow, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1.0, fog: false
    }));
    glowSprite.scale.set(radius * 8.0, radius * 8.0, 1);
    group.add(glowSprite);

    const flareMat1 = new THREE.SpriteMaterial({
        map: createFlareTexture(1, 45, 'rgba(255, 150, 20, 0.5)', 'rgba(255, 230, 100, 0.8)'), 
        color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1.0, fog: false
    });
    const flareSprite1 = new THREE.Sprite(flareMat1);
    flareSprite1.scale.set(radius * 8.0, radius * 8.0, 1);
    group.add(flareSprite1);

    const flareMat2 = new THREE.SpriteMaterial({
        map: createFlareTexture(2, 45, 'rgba(255, 120, 10, 0.4)', 'rgba(255, 200, 100, 0.7)'), 
        color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1.0, fog: false
    });
    const flareSprite2 = new THREE.Sprite(flareMat2);
    flareSprite2.scale.set(radius * 8.2, radius * 8.2, 1);
    group.add(flareSprite2);

    // Animation hook
    group.userData.update = function(dt) {
        flareMat1.rotation += dt * 0.05;
        flareMat2.rotation -= dt * 0.03;
        // Pulse the base glow slightly
        const time = Date.now() * 0.002;
        glowSprite.material.opacity = 0.85 + 0.15 * Math.sin(time);
    };

    // High-intensity Sun point light (extended range across expanded Aurelia system)
    const light = new THREE.PointLight(0xffeedd, 4.5, 65000);
    group.add(light);

    // Directional sunlight for clean, crisp shadows and metallic reflections
    const dirLight = new THREE.DirectionalLight(0xfffaec, 2.5);
    dirLight.position.set(0, 100, 0);
    group.add(dirLight);

    // Pleasant celestial ambient fill
    const ambient = new THREE.AmbientLight(0x283c5e, 1.4);
    group.add(ambient);

    // Secondary rim backlight for stunning edge silhouettes
    const rimLight = new THREE.DirectionalLight(0x5599ff, 1.2);
    rimLight.position.set(-1000, -500, -2000);
    group.add(rimLight);

    return group;
}

// ── PLANETARY TEXTURE GENERATOR ───────────────────────────

function createPlanetTexture(type, baseColorHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const baseColor = new THREE.Color(baseColorHex);

    if (type === 'gas') {
        // Multi-layered swirling storm bands
        for (let y = 0; y < 512; y++) {
            const normalizedY = y / 512;
            const wave1 = Math.sin(normalizedY * 35) * 0.15;
            const wave2 = Math.cos(normalizedY * 18 + 1.2) * 0.1;
            const bandVal = (Math.sin(normalizedY * 20 + wave1 * 4) + 1) * 0.5;

            const col = baseColor.clone();
            if (bandVal > 0.6) {
                col.offsetHSL(0.05, 0.2, 0.18 + wave2 * 0.2);
            } else if (bandVal < 0.3) {
                col.offsetHSL(-0.08, 0.15, -0.15);
            } else {
                col.offsetHSL(0, -0.05, wave1 * 0.3);
            }

            ctx.fillStyle = `#${col.getHexString()}`;
            ctx.fillRect(0, y, 1024, 1);
        }

        // Great storm vortex
        const stormGrad = ctx.createRadialGradient(380, 290, 5, 380, 290, 70);
        stormGrad.addColorStop(0, 'rgba(255, 120, 180, 0.9)');
        stormGrad.addColorStop(0.5, 'rgba(180, 50, 220, 0.6)');
        stormGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = stormGrad;
        ctx.beginPath();
        ctx.ellipse(380, 290, 70, 35, 0.2, 0, Math.PI * 2);
        ctx.fill();

    } else if (type === 'rocky') {
        // Continents and oceans
        ctx.fillStyle = '#0a2244';
        ctx.fillRect(0, 0, 1024, 512);

        // Landmasses
        ctx.fillStyle = '#2d5a3c';
        for (let i = 0; i < 16; i++) {
            const cx = (i * 73) % 1024;
            const cy = 100 + (i * 61) % 312;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 90 + (i * 11) % 80, 50 + (i * 7) % 50, (i * 0.4), 0, Math.PI * 2);
            ctx.fill();
        }

        // Mountain ridges
        ctx.fillStyle = '#8b7355';
        for (let i = 0; i < 10; i++) {
            const cx = (i * 97 + 50) % 1024;
            const cy = 120 + (i * 53) % 272;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 40, 20, 0.3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Polar ice caps
        const polarGradTop = ctx.createLinearGradient(0, 0, 0, 70);
        polarGradTop.addColorStop(0, 'rgba(235, 245, 255, 0.95)');
        polarGradTop.addColorStop(1, 'rgba(235, 245, 255, 0)');
        ctx.fillStyle = polarGradTop;
        ctx.fillRect(0, 0, 1024, 70);

        const polarGradBot = ctx.createLinearGradient(0, 512, 0, 442);
        polarGradBot.addColorStop(0, 'rgba(235, 245, 255, 0.95)');
        polarGradBot.addColorStop(1, 'rgba(235, 245, 255, 0)');
        ctx.fillStyle = polarGradBot;
        ctx.fillRect(0, 442, 1024, 70);

    } else if (type === 'ice') {
        // Crystalline ice crust
        ctx.fillStyle = '#b0d8ea';
        ctx.fillRect(0, 0, 1024, 512);

        // Deep azure fissures
        ctx.fillStyle = '#1a557a';
        for (let i = 0; i < 30; i++) {
            const x = (i * 67) % 1024;
            const y = (i * 83) % 512;
            ctx.fillRect(x, y, 120, 3);
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
}

// ── PLANET CLASS ───────────────────────────────────────────

export class CelestialBody {
    constructor(config) {
        this.config = {
            name: 'Unknown',
            type: 'rocky', // rocky, gas, ice, moon
            radius: 50,
            orbitRadius: 1000,
            orbitSpeed: 0.01,
            orbitPhase: 0,
            color: 0x668899,
            emissive: 0x000000,
            hasAtmosphere: false,
            atmosphereColor: 0x4488cc,
            hasRings: false,
            ringColor: 0x998866,
            scanData: {},
            ...config
        };

        this.group = new THREE.Group();
        this.group.name = `planet-${this.config.name}`;
        this.orbitAngle = this.config.orbitPhase;

        this._build();
    }

    _build() {
        const cfg = this.config;

        // VISUAL MODEL SWAP FOR TEMPEST
        if (cfg.name === 'Tempest') {
            // Create an empty surface group to maintain compatibility with update() rotation logic
            this.surface = new THREE.Group();
            this.group.add(this.surface);
            
            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/alien_planet.glb', (gltf) => {
                const planetModel = gltf.scene;
                
                // Dynamically scale the planet to match cfg.radius
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);
                
                // Diameter is radius * 2
                const scaleFactor = (cfg.radius * 2.0) / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                
                // Center the GLB
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                
                this.surface.add(planetModel);
            }, undefined, (error) => {
                console.error('Error loading alien_planet.glb:', error);
            });
            
            // Add custom multi-band alien rings
            this.rings = new THREE.Group();
            
            // Define concentric ring bands with subtle variations
            const ringData = [
                { inner: 1.3, outer: 1.45, opacity: 0.7, color: 0x99aaff },  // bright inner
                { inner: 1.48, outer: 1.65, opacity: 0.5, color: 0x7788ee },
                { inner: 1.7, outer: 1.75, opacity: 0.8, color: 0x6677dd },  // thin bright band
                { inner: 1.8, outer: 2.1, opacity: 0.3, color: 0x5566cc },   // wide faint band
                { inner: 2.15, outer: 2.3, opacity: 0.15, color: 0x4455bb }  // outer ethereal edge
            ];

            ringData.forEach(band => {
                const ringGeo = new THREE.RingGeometry(cfg.radius * band.inner, cfg.radius * band.outer, 128);
                const ringMat = new THREE.MeshBasicMaterial({
                    color: band.color,
                    transparent: true,
                    opacity: band.opacity,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    blending: THREE.AdditiveBlending // subtle cool glow
                });
                const ringMesh = new THREE.Mesh(ringGeo, ringMat);
                // Rotate flat so it lies on the XZ plane of the ring group
                ringMesh.rotation.x = -Math.PI / 2;
                this.rings.add(ringMesh);
            });

            // Dramatic angled perspective
            this.rings.rotation.x = 0.4; // Tilt forward
            this.rings.rotation.z = 0.2; // Tilt sideways
            
            this.group.add(this.rings);
            
            this._updateOrbitPosition();
            return;
        }
        
        // VISUAL MODEL FOR VESPER: Lava Planet GLB (scorched molten inner world)
        if (cfg.name === 'Vesper') {
            this.surface = new THREE.Group();
            this.surface.name = 'vesper-surface';
            this.group.add(this.surface);

            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/lava_planet.glb', (gltf) => {
                const planetModel = gltf.scene;
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const targetDiameter = (cfg.radius || 21) * 2.0;
                const scaleFactor = targetDiameter / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                this.surface.add(planetModel);
            }, undefined, () => {
                // Fallback: fiery orange procedural sphere
                const geo = new THREE.SphereGeometry(cfg.radius || 21, 32, 32);
                const mat = new THREE.MeshStandardMaterial({ color: 0xff4400, emissive: 0x220500, emissiveIntensity: 0.8, roughness: 0.7 });
                this.surface.add(new THREE.Mesh(geo, mat));
            });

            this._updateOrbitPosition();
            return;
        }

        // VISUAL MODEL FOR MORIDIA: Kepler-186f GLB (terrestrial habitable world)
        if (cfg.name === 'Moridia') {
            this.surface = new THREE.Group();
            this.surface.name = 'moridia-surface';
            this.group.add(this.surface);

            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/kepler-186f.glb', (gltf) => {
                const planetModel = gltf.scene;
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const targetDiameter = (cfg.radius || 24) * 2.0;
                const scaleFactor = targetDiameter / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                this.surface.add(planetModel);
            }, undefined, () => {
                // Fallback: blue-green terrestrial sphere
                const geo = new THREE.SphereGeometry(cfg.radius || 24, 32, 32);
                const mat = new THREE.MeshStandardMaterial({ color: 0x338855, emissive: 0x001108, roughness: 0.7 });
                this.surface.add(new THREE.Mesh(geo, mat));
            });

            this._updateOrbitPosition();
            return;
        }

        // VISUAL MODEL FOR SERENDIP: Exotic GLB planet
        if (cfg.name === 'Serendip') {
            this.surface = new THREE.Group();
            this.surface.name = 'serendip-surface';
            this.group.add(this.surface);

            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/planet_serendip__free_sample.glb', (gltf) => {
                const planetModel = gltf.scene;
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const targetDiameter = (cfg.radius || 28) * 2.0;
                const scaleFactor = targetDiameter / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                this.surface.add(planetModel);
            }, undefined, () => {
                // Fallback: teal exotic sphere
                const geo = new THREE.SphereGeometry(cfg.radius || 28, 32, 32);
                const mat = new THREE.MeshStandardMaterial({ color: 0x2266aa, emissive: 0x001122, roughness: 0.6 });
                this.surface.add(new THREE.Mesh(geo, mat));
            });

            this._updateOrbitPosition();
            return;
        }

        // VISUAL MODEL FOR RUBICON: Ringed Red High-Gravity Terrestrial (mars_future__ringed_red_planet.glb)
        if (cfg.name === 'Rubicon') {
            this.surface = new THREE.Group();
            this.surface.name = 'rubicon-surface';
            this.group.add(this.surface);

            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/mars_future__ringed_red_planet.glb', (gltf) => {
                const planetModel = gltf.scene;
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const targetSpan = (cfg.radius || 52) * 3.2; // keeps globe size ~52r while rings frame cleanly
                const scaleFactor = targetSpan / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                this.surface.add(planetModel);
            }, undefined, () => {
                const geo = new THREE.SphereGeometry(cfg.radius || 52, 32, 32);
                const mat = new THREE.MeshStandardMaterial({ color: 0xc84b31, emissive: 0x220804, roughness: 0.65 });
                this.surface.add(new THREE.Mesh(geo, mat));
            });

            this._updateOrbitPosition();
            return;
        }

        // VISUAL MODEL FOR CRYON: Outer Ice Giant (neptune.glb)
        if (cfg.name === 'Cryon') {
            this.surface = new THREE.Group();
            this.surface.name = 'cryon-surface';
            this.group.add(this.surface);

            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/neptune.glb', (gltf) => {
                const planetModel = gltf.scene;
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const targetDiameter = (cfg.radius || 68) * 2.0;
                const scaleFactor = targetDiameter / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                this.surface.add(planetModel);
            }, undefined, () => {
                const geo = new THREE.SphereGeometry(cfg.radius || 68, 32, 32);
                const mat = new THREE.MeshStandardMaterial({ color: 0x1b74e4, emissive: 0x041838, roughness: 0.45 });
                this.surface.add(new THREE.Mesh(geo, mat));
            });

            this._updateOrbitPosition();
            return;
        }

        // VISUAL MODEL FOR FROST: Neptune-class ice giant GLB
        if (cfg.name === 'Frost') {
            this.surface = new THREE.Group();
            this.surface.name = 'frost-surface';
            this.group.add(this.surface);

            const loader = new GLTFLoader();
            loader.load('assets/models/celestial/neptune_v2.glb', (gltf) => {
                const planetModel = gltf.scene;
                const box = new THREE.Box3().setFromObject(planetModel);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const targetDiameter = (cfg.radius || 44) * 2.0;
                const scaleFactor = targetDiameter / maxDim;
                planetModel.scale.setScalar(scaleFactor);
                const center = box.getCenter(new THREE.Vector3());
                planetModel.position.sub(center.multiplyScalar(scaleFactor));
                this.surface.add(planetModel);
            }, undefined, () => {
                // Fallback: deep icy blue sphere
                const geo = new THREE.SphereGeometry(cfg.radius || 44, 32, 32);
                const mat = new THREE.MeshStandardMaterial({ color: 0x2244cc, emissive: 0x000818, roughness: 0.5 });
                this.surface.add(new THREE.Mesh(geo, mat));
            });

            this._updateOrbitPosition();
            return;
        }

        // VISUAL MODEL FOR NEW PROCEDURAL PLANETS (CHAPTER 2/3)
        if (['Lyra', 'Noctis'].includes(cfg.name)) {
            let options = {
                name: cfg.name,
                type: cfg.type,
                color: cfg.color,
                hasAnomaly: true,
                anomalyState: 'dormant',
                networkState: 'dormant'
            };
            if (cfg.name === 'Noctis') options.type = 'dark_network';
            if (cfg.name === 'Lyra') options.type = 'ocean';
            
            const procPlanet = createProceduralPlanet(cfg.radius, options);
            this.surface = procPlanet;
            this.group.add(procPlanet);
            
            this.anomalyMesh = procPlanet.anomalyMesh;
            this.anomalyMat = procPlanet.anomalyMat;
            this.networkMat = procPlanet.networkMat;
            
            this._updateOrbitPosition();
            return;
        }

        // Surface texture
        const planetTex = createPlanetTexture(cfg.type, cfg.color);

        // Planet surface mesh
        const surfaceGeo = new THREE.SphereGeometry(cfg.radius, 48, 48);
        const surfaceMat = new THREE.MeshStandardMaterial({
            map: planetTex,
            color: 0xffffff,
            emissive: cfg.type === 'gas' ? new THREE.Color(cfg.color).multiplyScalar(0.2) : 0x05101a,
            emissiveIntensity: 0.4,
            metalness: 0.1,
            roughness: cfg.type === 'gas' ? 0.4 : 0.7
        });

        this.surface = new THREE.Mesh(surfaceGeo, surfaceMat);
        this.group.add(this.surface);

        // Atmosphere glow corona
        if (cfg.hasAtmosphere) {
            const atmoGeo = new THREE.SphereGeometry(cfg.radius * 1.06, 32, 32);
            const atmoMat = new THREE.MeshBasicMaterial({
                color: cfg.atmosphereColor,
                transparent: true,
                opacity: 0.35,
                blending: THREE.AdditiveBlending,
                side: THREE.BackSide,
                depthWrite: false
            });
            this.atmosphere = new THREE.Mesh(atmoGeo, atmoMat);
            this.group.add(this.atmosphere);

            // Outer ethereal haze
            const hazeGeo = new THREE.SphereGeometry(cfg.radius * 1.2, 32, 32);
            const hazeMat = new THREE.MeshBasicMaterial({
                color: cfg.atmosphereColor,
                transparent: true,
                opacity: 0.15,
                blending: THREE.AdditiveBlending,
                side: THREE.BackSide,
                depthWrite: false
            });
            this.group.add(new THREE.Mesh(hazeGeo, hazeMat));
        }

        // Planetary Rings
        if (cfg.hasRings) {
            const innerR = cfg.radius * 1.4;
            const outerR = cfg.radius * 2.5;
            const ringGeo = new THREE.RingGeometry(innerR, outerR, 64);
            const ringMat = new THREE.MeshStandardMaterial({
                color: cfg.ringColor,
                emissive: new THREE.Color(cfg.ringColor).multiplyScalar(0.3),
                transparent: true,
                opacity: 0.75,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            this.rings = new THREE.Mesh(ringGeo, ringMat);
            this.rings.rotation.x = Math.PI / 2 + 0.15;
            this.group.add(this.rings);
        }

        // Initial orbit position
        this._updateOrbitPosition();
    }

    _updateOrbitPosition() {
        const y = this.config.y !== undefined ? this.config.y : 0;
        this.group.position.set(
            Math.cos(this.orbitAngle) * this.config.orbitRadius,
            y,
            Math.sin(this.orbitAngle) * this.config.orbitRadius
        );
    }

    update(dt) {
        // Orbit
        this.orbitAngle += this.config.orbitSpeed * dt;
        this._updateOrbitPosition();

        // Rotation
        this.surface.rotation.y += dt * 0.08;
    }

    getMesh() { return this.group; }
    getPosition() { return this.group.position.clone(); }
    getName() { return this.config.name; }
    getRadius() { return this.config.radius; }
}

// ── ASTEROID BELT ──────────────────────────────────────────

// ── ASTEROID BELT (GLB ASSETS & MINERAL SIGNATURES) ────────

export function createAsteroidBelt(innerRadius = 2400, outerRadius = 2700, count = 220) {
    const group = new THREE.Group();
    group.name = 'asteroid-belt';

    const mineralTemplates = [
        "Nickel-Iron Matrix: 78.4%, Platinum Group Metals: 4.2%, Silicate Volatiles: 17.4%",
        "Carbonaceous Chondrite: 64.2%, Hydrated Minerals: 28.1%, Rare Earth Elements: 7.7%",
        "Titanium-Magnetite: 52.3%, High-Purity Deuterium Ice: 36.8%, Gold/Palladium Ore: 10.9%",
        "Silicate Pyroxene: 82.1%, Cobalt-Nickel Alloy: 12.5%, Xenon Isotopes: 5.4%",
        "Refractory Inclusions: 48.6%, Native Copper/Iron: 39.2%, Osmium-Iridium: 12.2%"
    ];

    group.scannableAsteroids = [];

    // Instant fallback low-poly rocks so belt is immediately visible
    const fallbackMat = new THREE.MeshStandardMaterial({ color: 0x555566, roughness: 0.85, metalness: 0.4 });
    const fallbackGeos = [
        new THREE.DodecahedronGeometry(1.6, 1),
        new THREE.IcosahedronGeometry(1.8, 0),
        new THREE.OctahedronGeometry(2.0, 1)
    ];

    for (let i = 0; i < 30; i++) {
        const mesh = new THREE.Mesh(fallbackGeos[i % fallbackGeos.length], fallbackMat);
        const angle = Math.random() * Math.PI * 2;
        const r = MU.randomRange(innerRadius, outerRadius);
        mesh.position.set(Math.cos(angle) * r, (Math.random() - 0.5) * 50, Math.sin(angle) * r);
        const astScale = MU.randomRange(1.0, 3.5);
        mesh.scale.setScalar(astScale);
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        
        const comp = mineralTemplates[i % mineralTemplates.length];
        mesh.userData = {
            isAsteroid: true,
            collisionRadius: astScale * 2.0,
            name: `Asteroid A-${100 + i}`,
            type: 'Belt Chondrite',
            scanData: {
                type: 'Chondrite Asteroid',
                mass: `${(Math.random() * 5.0 + 1.0).toFixed(2)} × 10^11 kg`,
                surfaceGravity: '0.0002 g',
                surfaceTemp: `${Math.round(115 + Math.random() * 40)} K (-158°C)`,
                atmosphere: 'None (Vacuum)',
                composition: comp,
                sciFiVector: `[BELT-A // ${(Math.cos(angle) * r).toFixed(1)} // ${(Math.sin(angle) * r).toFixed(1)}]`,
                note: comp,
                scienceType: 'established'
            },
            getPosition: () => mesh.position.clone()
        };
        group.add(mesh);
        group.scannableAsteroids.push(mesh);
    }

    // Load the 3 GLB Asteroids
    const loader = new GLTFLoader();
    const asteroidFiles = [
        'assets/models/asteroids/asteroid_with_minerals.glb',
        'assets/models/asteroids/astroid_bennu.glb',
        'assets/models/asteroids/psyche_astroid_yur.glb'
    ];

    const loadedModels = [];
    let loadCounter = 0;

    asteroidFiles.forEach((path) => {
        loader.load(path, (gltf) => {
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            root.userData.normScale = 6.0 / maxDim; // Baseline diameter ~6 units
            loadedModels.push(root);
            loadCounter++;

            if (loadCounter === asteroidFiles.length) {
                // Spawn GLB asteroids distributed throughout belt
                for (let i = 0; i < count; i++) {
                    const template = loadedModels[i % loadedModels.length];
                    const clone = template.clone(true);

                    const angle = Math.random() * Math.PI * 2;
                    const r = MU.randomRange(innerRadius, outerRadius);
                    const y = (Math.random() - 0.5) * 80;

                    const posX = Math.cos(angle) * r;
                    const posZ = Math.sin(angle) * r;
                    clone.position.set(posX, y, posZ);

                    clone.rotation.set(
                        Math.random() * Math.PI * 2,
                        Math.random() * Math.PI * 2,
                        Math.random() * Math.PI * 2
                    );

                    const multScale = MU.randomRange(0.7, 3.2);
                    const s = (template.userData.normScale || 1) * multScale;
                    clone.scale.setScalar(s);

                    const comp = mineralTemplates[i % mineralTemplates.length];
                    const astId = `AST-${1000 + i}`;
                    clone.userData = {
                        isAsteroid: true,
                        collisionRadius: multScale * 3.0,
                        name: `Asteroid ${astId}`,
                        type: 'Mineral Asteroid',
                        scanData: {
                            type: 'Asteroid Belt Mineral Body',
                            mass: `${(Math.random() * 8.0 + 1.2).toFixed(2)} × 10^11 kg`,
                            surfaceGravity: '0.0003 g',
                            surfaceTemp: `${Math.round(110 + Math.random() * 50)} K (-163°C)`,
                            atmosphere: 'None (Vacuum)',
                            composition: comp,
                            sciFiVector: `[BELT // ${posX.toFixed(1)} // ${posZ.toFixed(1)}]`,
                            note: comp,
                            scienceType: 'established'
                        },
                        getPosition: () => clone.position.clone()
                    };

                    group.add(clone);
                    group.scannableAsteroids.push(clone);
                }
            }
        }, undefined, (err) => {
            console.warn(`Could not load asteroid GLB ${path}:`, err);
        });
    });

    return group;
}

// ── SPACE DUST PARTICLES ───────────────────────────────────

export function createSpaceDust(count = 2000, range = 500) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * range;
        positions[i * 3 + 1] = (Math.random() - 0.5) * range;
        positions[i * 3 + 2] = (Math.random() - 0.5) * range;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    let circleTex = null;
    if (typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = 32; c.height = 32;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.4)');
        g.addColorStop(1.0, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 32);
        circleTex = new THREE.CanvasTexture(c);
    }

    const mat = new THREE.PointsMaterial({
        color: 0x888899,
        size: 0.3,
        map: circleTex,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true
    });

    const dust = new THREE.Points(geo, mat);
    dust.name = 'space-dust';
    return { mesh: dust, positions, range, count };
}

export function updateSpaceDust(dust, cameraPosition) {
    // Move dust particles relative to camera to create infinite field illusion
    const pos = dust.positions;
    const halfRange = dust.range / 2;
    for (let i = 0; i < dust.count; i++) {
        for (let j = 0; j < 3; j++) {
            const idx = i * 3 + j;
            const camCoord = j === 0 ? cameraPosition.x : j === 1 ? cameraPosition.y : cameraPosition.z;
            const diff = pos[idx] - camCoord;
            if (diff > halfRange) pos[idx] -= dust.range;
            if (diff < -halfRange) pos[idx] += dust.range;
        }
    }
    dust.mesh.geometry.attributes.position.needsUpdate = true;
}

// ── AURELIA STAR SYSTEM ────────────────────────────────────

export class AureliaSystem {
    constructor(scene) {
        this.scene = scene;
        this.bodies = [];
        this.objects = [];

        this._build();
    }

    _build() {
        // Outer space cosmic sky dome matching Chapter 3's backdrop (no Milky Way GLB in Ch1/Ch2)
        this.outerSpaceDome = createDeepSpaceDome(58000);
        this.scene.add(this.outerSpaceDome);
        this.objects.push(this.outerSpaceDome);

        // Starfield
        this.starfield = createStarfield(3200);
        this.scene.add(this.starfield);
        this.objects.push(this.starfield);

        // Celestial Constellations (Orion's Belt)
        this.constellations = createConstellations(this.scene);
        this.objects.push(this.constellations);

        // Single Iris / Helix Nebula backdrop (additive, black-cutout-free)
        this.nebula = createNebula();
        this.scene.add(this.nebula);
        this.objects.push(this.nebula);

        // Aurelia Star (G-type) — Enlarged 2x Barycenter of the expanded system
        this.star = createStar(560, 0xffe4a0);
        this.star.position.set(0, 0, 0);
        this.scene.add(this.star);
        this.objects.push(this.star);

        // Orbital guide tracks: create but keep INVISIBLE in 3D space.
        // They appear ONLY on the 2D Star Map overlay [M].
        this.orbitalTracks = createOrbitalTracks();
        this.orbitalTracks.visible = false; // Hidden in 3D view — Map-only
        this.scene.add(this.orbitalTracks);
        this.objects.push(this.orbitalTracks);

        // ── COMPACT ≤40s-HOP SOLAR SYSTEM PROGRESSION (SAFE CLEARANCE AROUND SUN) ──
        // Orbit 1 (Radius 5,400): VESPER — Scorched molten lava world closest to the sun
        this.vesper = new CelestialBody({
            name: 'Vesper',
            type: 'rocky',
            radius: 42,
            orbitRadius: 5400,
            orbitSpeed: 0.0005,
            orbitPhase: 1.15,
            color: 0xff4400,
            emissive: 0x220500,
            hasAtmosphere: true,
            atmosphereColor: 0xff6600,
            scanData: {
                type: 'MOLTEN LAVA WORLD (EXTREME HEAT)',
                mass: '0.92 Earth masses (5.49 × 10^24 kg)',
                surfaceGravity: '9.1 m/s² (0.93 g)',
                surfaceTemp: '890 K (617°C)',
                atmosphere: '96.5% SO₂, 3.5% CO₂ — Runaway Greenhouse',
                orbitalPeriod: '88 Standard Days',
                sciFiVector: '[SEC-01 // 5400]',
                note: 'Thermal hazard zone: Superheated radiation spikes ship reactor heat & drains shields inside 180m.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.vesper.getMesh());
        this.bodies.push(this.vesper);

        // Orbit 2 (Radius 6,600): RUBICON — Ringed Red Super-Mars (High-Gravity Well)
        this.rubicon = new CelestialBody({
            name: 'Rubicon',
            type: 'rocky',
            radius: 52,
            orbitRadius: 6600,
            orbitSpeed: 0.00038,
            orbitPhase: 4.5,
            y: 60,
            color: 0xd94e34,
            emissive: 0x240a04,
            hasAtmosphere: true,
            atmosphereColor: 0xff7744,
            scanData: {
                type: 'RINGED HIGH-GRAVITY TERRESTRIAL',
                mass: '2.48 Earth masses (1.48 × 10^25 kg)',
                surfaceGravity: '18.1 m/s² (1.85 g)',
                surfaceTemp: '245 K (-28°C)',
                atmosphere: 'Thin Iron-Oxide Aerosol, 88% CO₂, 12% Ar',
                orbitalPeriod: '198 Standard Days',
                sciFiVector: '[SEC-02 // 6600]',
                note: 'High-density core exerts strong 1.85g gravitational well inside 320m — ideal for gravity-assist slingshots, requires [SHIFT] thrust to escape.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.rubicon.getMesh());
        this.bodies.push(this.rubicon);

        // Orbit 3 (Radius 7,800): MORIDIA — Terrestrial kepler-class habitable world (Shield Recharge Magnetosphere)
        this.moridia = new CelestialBody({
            name: 'Moridia',
            type: 'rocky',
            radius: 44,
            orbitRadius: 7800,
            orbitSpeed: 0.00032,
            orbitPhase: 2.35,
            color: 0x338855,
            emissive: 0x001108,
            hasAtmosphere: true,
            atmosphereColor: 0x44aaff,
            scanData: {
                type: 'TERRESTRIAL HABITABLE (MAGNETOSPHERE)',
                mass: '1.12 Earth masses (6.69 × 10^24 kg)',
                surfaceGravity: '9.8 m/s² (1.00 g)',
                surfaceTemp: '310 K (37°C)',
                atmosphere: '74% N₂, 22% O₂, 3% CO₂, 1% Ar',
                orbitalPeriod: '365 Standard Days',
                sciFiVector: '[SEC-03 // 7800]',
                note: 'Temperate biosphere & clean geomagnetic dipole deflect solar wind, helping recharge ship shields inside 240m.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.moridia.getMesh());
        this.bodies.push(this.moridia);

        // Orbit 4 (Radius 9,000): SERENDIP — Exotic alien terrestrial
        this.serendip = new CelestialBody({
            name: 'Serendip',
            type: 'rocky',
            radius: 48,
            orbitRadius: 9000,
            orbitSpeed: 0.00025,
            orbitPhase: 0.5,
            color: 0x2266aa,
            emissive: 0x001122,
            hasAtmosphere: true,
            atmosphereColor: 0x6699ff,
            scanData: {
                type: 'EXOTIC TERRESTRIAL',
                mass: '1.34 Earth masses (8.01 × 10^24 kg)',
                surfaceGravity: '10.2 m/s² (1.04 g)',
                surfaceTemp: '265 K (-8°C)',
                atmosphere: '68% N₂, 18% O₂, 12% Ar, 2% Xe',
                orbitalPeriod: '612 Standard Days',
                sciFiVector: '[SEC-04 // 9000]',
                note: 'Crystalline atmospheric haze. Unusual magnetic pole reversal cycle. Potential xenobiological activity.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.serendip.getMesh());
        this.bodies.push(this.serendip);

        // Orbit 5 (Radius 10,200): TEMPEST — Ringed gas giant with alien planet GLB
        this.tempest = new CelestialBody({
            name: 'Tempest',
            type: 'gas',
            radius: 130,
            orbitRadius: 10200,
            orbitSpeed: 0.00005,
            orbitPhase: Math.atan2(-6100, -8100),
            y: 120,
            color: 0x8866aa,
            atmosphereColor: 0xaa88cc,
            hasAtmosphere: true,
            hasRings: true,
            ringColor: 0x7766aa,
            scanData: {
                type: 'RINGED GAS GIANT',
                mass: '94.2 Earth masses (5.63 × 10^26 kg)',
                surfaceGravity: '10.4 m/s² (1.06 g surface pressure)',
                surfaceTemp: '134 K (-139°C) | Core: 8,200°C',
                atmosphere: '86.2% H₂, 13.4% He, 0.4% CH₄',
                orbitalPeriod: '8.4 Earth Years',
                sciFiVector: '[SEC-05 // 10200]',
                note: 'Violent cyclonic storm bands. Dense multi-band ring system with shepherd moons. Outer orbit home to Aurelia Skyport.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.tempest.getMesh());
        this.bodies.push(this.tempest);

        // Orbit 6 (Radius 11,400): FROST — Deep cold ice giant (Neptune-class)
        this.frost = new CelestialBody({
            name: 'Frost',
            type: 'ice',
            radius: 75,
            orbitRadius: 11400,
            orbitSpeed: 0.00008,
            orbitPhase: 1.95,
            color: 0x2244cc,
            emissive: 0x000818,
            hasAtmosphere: true,
            atmosphereColor: 0x4466ff,
            scanData: {
                type: 'DEEP COLD ICE GIANT',
                mass: '17.1 Earth masses (1.02 × 10^26 kg)',
                surfaceGravity: '11.1 m/s² (1.13 g)',
                surfaceTemp: '72 K (-201°C)',
                atmosphere: '80% H₂, 19% He, 1% CH₄ (trace methane gives blue hue)',
                orbitalPeriod: '164 Earth Years',
                sciFiVector: '[SEC-06 // 11400]',
                note: 'Cryogenic ice giant: supersonic winds glaze ship thrusters (-60% speed) inside 280m.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.frost.getMesh());
        this.bodies.push(this.frost);

        // Orbit 7 (Radius 12,400): CRYON — Outer Ice World (Cryo-Cooling Methane Giant, neptune.glb)
        this.cryon = new CelestialBody({
            name: 'Cryon',
            type: 'ice',
            radius: 68,
            orbitRadius: 12400,
            orbitSpeed: 0.00006,
            orbitPhase: -0.75,
            y: -40,
            color: 0x1b74e4,
            emissive: 0x041838,
            hasAtmosphere: true,
            atmosphereColor: 0x22ddff,
            scanData: {
                type: 'SUPER-COLD METHANE ICE GIANT',
                mass: '14.6 Earth masses (8.72 × 10^25 kg)',
                surfaceGravity: '10.9 m/s² (1.11 g)',
                surfaceTemp: '58 K (-215°C)',
                atmosphere: '77% H₂, 20% He, 3% Frozen CH₄ Ice Crystals',
                orbitalPeriod: '215 Earth Years',
                sciFiVector: '[SEC-07 // 12400]',
                note: 'Sub-zero methane exosphere vents reactor overheat (-18 heat/s) inside 300m while glazing lateral thrusters.',
                scienceType: 'established'
            }
        });
        this.scene.add(this.cryon.getMesh());
        this.bodies.push(this.cryon);

        // Dense Main Asteroid & Meteor Belt (9,400–11,800) + Mid-System Meteor Clusters (5,600–9,000)
        this.asteroidBelt = createAsteroidBelt(9400, 11800, 200);
        this.scene.add(this.asteroidBelt);
        this.objects.push(this.asteroidBelt);

        this.midMeteors = createAsteroidBelt(5600, 9000, 120);
        this.scene.add(this.midMeteors);
        this.objects.push(this.midMeteors);

        // Space dust (immersive field, follows camera)
        this.spaceDust = createSpaceDust(2000, 600);
        this.scene.add(this.spaceDust.mesh);
        this.objects.push(this.spaceDust.mesh);
    }

    update(dt, cameraPosition) {
        // Update twinkling starfield
        if (this.starfield && this.starfield.material && this.starfield.material.uniforms && this.starfield.material.uniforms.uTime) {
            this.starfield.material.uniforms.uTime.value += dt;
        }

        // Gently orbit & drift meteor/asteroid belts so space feels alive
        if (this.asteroidBelt) this.asteroidBelt.rotation.y += dt * 0.0022;
        if (this.midMeteors) this.midMeteors.rotation.y -= dt * 0.0035;

        // Update planets
        for (const body of this.bodies) {
            body.update(dt);
        }

        // Slowly rotate nebula for depth
        this.nebula.rotation.y += dt * 0.001;

        if (this.star && this.star.userData.update) {
            this.star.userData.update(dt);
        }

        // Update space dust to follow camera
        if (cameraPosition) {
            updateSpaceDust(this.spaceDust, cameraPosition);
        }
    }

    getAllBodies() {
        return this.bodies;
    }

    getBodyByName(name) {
        if (!name) return null;
        const n = name.toLowerCase();
        return this.bodies.find(b => {
            const bName = (b.config && b.config.name) || b.name || '';
            return bName.toLowerCase() === n || (n === 'meridia' && bName.toLowerCase() === 'moridia') || (n === 'moridia' && bName.toLowerCase() === 'meridia');
        }) || null;
    }
    
    setNodeActive(planetName) {
        let targetBody = null;
        if (planetName === 'Vesper') targetBody = this.vesper;
        if (planetName === 'Moridia' || planetName === 'Meridia') targetBody = this.moridia;
        
        if (targetBody && targetBody.anomalyMat) {
            targetBody.anomalyMat.emissiveIntensity = 2.0;
            targetBody.anomalyMat.color.setHex(0xffffff);
            
            // Generate a giant beam of light shooting out
            const beamGeo = new THREE.CylinderGeometry(2, 2, 8000, 16);
            const beamMat = new THREE.MeshBasicMaterial({
                color: targetBody.anomalyMat.emissive,
                transparent: true,
                opacity: 0.6,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide
            });
            const beam = new THREE.Mesh(beamGeo, beamMat);
            beam.position.copy(targetBody.anomalyMesh.position);
            beam.position.y += 4000;
            targetBody.group.add(beam);
            
            if (targetBody.networkMat) {
                targetBody.networkMat.opacity = 0.8;
            }
        }
    }

    removeFromScene() {
        for (const obj of this.objects) {
            this.scene.remove(obj);
        }
        for (const body of this.bodies) {
            this.scene.remove(body.getMesh());
        }
    }

    removeSystemBodiesKeepSkybox() {
        for (const body of this.bodies) {
            this.scene.remove(body.getMesh());
        }
        if (this.star) {
            this.scene.remove(this.star);
            this.star.visible = false;
        }
        if (this.orbitalTracks) this.scene.remove(this.orbitalTracks);
        if (this.asteroidBelt) this.scene.remove(this.asteroidBelt);
        if (this.midMeteors) this.scene.remove(this.midMeteors);
    }
}

// ── ORBIT LINE VISUALIZER ──────────────────────────────────

export function createOrbitLine(radius, color = 0x223344, segments = 128) {
    const points = [];
    for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        points.push(new THREE.Vector3(
            Math.cos(angle) * radius,
            0,
            Math.sin(angle) * radius
        ));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.15,
        depthWrite: false
    });
    return new THREE.Line(geo, mat);
}

// ── WAYPOINT MARKER ────────────────────────────────────────

export function createWaypointMarker(color = 0x00d4ff) {
    const group = new THREE.Group();

    // Diamond shape
    const geo = new THREE.OctahedronGeometry(2, 0);
    const mat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.5,
        wireframe: true
    });
    const marker = new THREE.Mesh(geo, mat);
    group.add(marker);

    // Inner glow
    const innerGeo = new THREE.OctahedronGeometry(1.2, 0);
    const innerMat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    group.add(inner);

    return group;
}

// ── CHAPTER 1 POI FACTORIES ────────────────────────────────

/**
 * Strange Signal — a small pulsing energy beacon for Mission 1.2
 */
export function createStrangeSignal(position) {
    const group = new THREE.Group();
    group.name = 'strange-signal';
    group.position.copy(position);

    // Outer ring
    const ringGeo = new THREE.RingGeometry(4, 4.6, 32);
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0x00ffcc, transparent: true, opacity: 0.5,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    // Core sphere
    const coreGeo = new THREE.SphereGeometry(1.5, 16, 16);
    const coreMat = new THREE.MeshBasicMaterial({
        color: 0x00ffee, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(core);

    // Sprite glow
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64; spriteCanvas.height = 64;
    const sCtx = spriteCanvas.getContext('2d');
    const grad = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,255,220,0.9)');
    grad.addColorStop(0.4, 'rgba(0,200,180,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);
    const spriteTex = new THREE.CanvasTexture(spriteCanvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: spriteTex, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sprite.scale.set(18, 18, 1);
    group.add(sprite);

    // Animation
    let t = 0;
    group.userData.update = function(dt) {
        t += dt;
        coreMat.opacity = 0.5 + 0.4 * Math.sin(t * 3);
        ringMat.opacity = 0.3 + 0.3 * Math.abs(Math.sin(t * 1.5));
        ring.rotation.z += dt * 0.8;
        group.position.y = position.y + Math.sin(t * 0.6) * 1.5;
    };

    group.getPosition = () => group.position.clone();
    return group;
}

/**
 * Abandoned Relay — a small dormant comm structure for Mission 1.3
 */
export function createAbandonedRelay(position) {
    const group = new THREE.Group();
    group.name = 'abandoned-relay';
    group.position.copy(position);

    // Central mast
    const mastGeo = new THREE.CylinderGeometry(0.4, 0.6, 14, 8);
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.9, metalness: 0.6 });
    const mast = new THREE.Mesh(mastGeo, mastMat);
    group.add(mast);

    // Dish
    const dishGeo = new THREE.TorusGeometry(5, 0.3, 8, 24, Math.PI * 1.8);
    const dishMat = new THREE.MeshStandardMaterial({ color: 0x445566, roughness: 0.8, metalness: 0.7 });
    const dish = new THREE.Mesh(dishGeo, dishMat);
    dish.position.set(0, 7, 0);
    dish.rotation.x = Math.PI * 0.2;
    group.add(dish);

    // Arms
    for (let i = 0; i < 3; i++) {
        const armGeo = new THREE.CylinderGeometry(0.15, 0.15, 8, 5);
        const arm = new THREE.Mesh(armGeo, mastMat);
        arm.position.set(
            Math.cos((i / 3) * Math.PI * 2) * 3.5,
            2,
            Math.sin((i / 3) * Math.PI * 2) * 3.5
        );
        arm.rotation.z = Math.PI / 4;
        group.add(arm);
    }

    // Status light — dim and flickering (offline)
    const lightGeo = new THREE.SphereGeometry(0.5, 8, 8);
    const lightMat = new THREE.MeshBasicMaterial({
        color: 0xff3300, transparent: true, opacity: 0.4
    });
    const statusLight = new THREE.Mesh(lightGeo, lightMat);
    statusLight.position.set(0, 8, 0);
    group.add(statusLight);

    let t = 0;
    group.userData.update = function(dt) {
        t += dt;
        // Erratic flicker
        lightMat.opacity = Math.random() < 0.05 ? 0.8 : (0.1 + 0.1 * Math.sin(t * 7));
    };

    group.getPosition = () => group.position.clone();
    return group;
}

/**
 * First Anomaly — energy distortion field for Mission 1.4
 */
export function createFirstAnomaly(position) {
    const group = new THREE.Group();
    group.name = 'first-anomaly';
    group.position.copy(position);

    // Multiple overlapping rings forming a distortion
    const colors = [0x4400ff, 0x0044ff, 0x0088ff];
    const rings = [];
    for (let i = 0; i < 3; i++) {
        const rGeo = new THREE.TorusGeometry(8 + i * 3, 0.4, 8, 40);
        const rMat = new THREE.MeshBasicMaterial({
            color: colors[i], transparent: true, opacity: 0.3,
            blending: THREE.AdditiveBlending, depthWrite: false
        });
        const r = new THREE.Mesh(rGeo, rMat);
        r.rotation.x = (i * Math.PI) / 3;
        group.add(r);
        rings.push({ mesh: r, mat: rMat, speed: 0.3 + i * 0.2 });
    }

    // Distortion particles
    const particleCount = 80;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 5 + Math.random() * 8;
        pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        pPos[i * 3 + 2] = r * Math.cos(phi);
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
        color: 0x6644ff, size: 0.8, transparent: true, opacity: 0.6,
        blending: THREE.AdditiveBlending, depthWrite: false
    });
    const particles = new THREE.Points(pGeo, pMat);
    group.add(particles);

    let t = 0;
    group.userData.update = function(dt) {
        t += dt;
        rings.forEach((r, i) => {
            r.mesh.rotation.x += dt * r.speed * (i % 2 === 0 ? 1 : -1);
            r.mesh.rotation.y += dt * r.speed * 0.5;
            r.mat.opacity = 0.15 + 0.2 * Math.abs(Math.sin(t * 0.8 + i));
        });
        particles.rotation.y += dt * 0.15;
        pMat.opacity = 0.4 + 0.3 * Math.sin(t * 1.2);
    };

    group.getPosition = () => group.position.clone();
    return group;
}

/**
 * Three Weak Signal Markers — for Mission 1.6 (pointing toward Vesper, Lyra, Noctis)
 * Returns array of three marker groups
 */
export function createThreeSignalMarkers(positions) {
    return positions.map((pos, i) => {
        const group = new THREE.Group();
        group.name = `weak-signal-${String.fromCharCode(65 + i)}`; // A, B, C
        group.position.copy(pos);

        const labelColors = [0x00aaff, 0x00ffaa, 0xff8800];
        const geo = new THREE.OctahedronGeometry(3.5, 0);
        const mat = new THREE.MeshBasicMaterial({
            color: labelColors[i], transparent: true, opacity: 0.4,
            wireframe: true
        });
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);

        // Subtle sprite glow
        const sc = document.createElement('canvas');
        sc.width = 64; sc.height = 64;
        const sx = sc.getContext('2d');
        const sg = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
        const col = i === 0 ? 'rgba(0,150,255,0.8)' : i === 1 ? 'rgba(0,255,150,0.8)' : 'rgba(255,120,0,0.8)';
        sg.addColorStop(0, col);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        sx.fillStyle = sg;
        sx.fillRect(0, 0, 64, 64);
        const spriteMat = new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(sc), transparent: true,
            blending: THREE.AdditiveBlending, depthWrite: false
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(20, 20, 1);
        group.add(sprite);

        let t = i * 1.5; // offset phases
        group.userData.update = function(dt) {
            t += dt;
            mesh.rotation.y += dt * 0.6;
            mesh.rotation.x += dt * 0.3;
            mat.opacity = 0.2 + 0.25 * Math.abs(Math.sin(t * 1.5));
        };

        group.getPosition = () => group.position.clone();
        return group;
    });
}

// ── SPIDER-MAN 2 STYLE GLIDE RINGS NAVIGATION GUIDE ────────

// Shared procedural mist texture for aerodynamic wind vortex center
let _sharedMistTexture = null;
function getMistTexture() {
    if (!_sharedMistTexture) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        grad.addColorStop(0.3, 'rgba(80, 250, 215, 0.25)');
        grad.addColorStop(0.7, 'rgba(0, 212, 255, 0.08)');
        grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
        _sharedMistTexture = new THREE.CanvasTexture(canvas);
    }
    return _sharedMistTexture;
}

// Shared geometries for high rendering performance
let _sharedArcGeo = null;
let _sharedCapGeo = null;
let _sharedMiddleRingGeo = null;
let _sharedDashGeo = null;
let _sharedDiscGeo = null;
let _sharedBurstGeo = null;

function getSpiderManRingGeometries() {
    if (!_sharedArcGeo) {
        // 1. Quadrant curved segment arc (spans ~74 deg with 16 deg gaps between quadrants)
        _sharedArcGeo = new THREE.TorusGeometry(8.2, 0.28, 12, 20, Math.PI * 0.41);

        // 2. Rectangular endcap tick notch at arc ends
        _sharedCapGeo = new THREE.BoxGeometry(0.35, 1.1, 0.2);

        // 3. Middle continuous glowing thin ring
        _sharedMiddleRingGeo = new THREE.RingGeometry(6.6, 6.8, 48);

        // 4. Single dash element for inner dashed halo (16 evenly spaced dashes)
        _sharedDashGeo = new THREE.RingGeometry(5.2, 5.55, 6, 1, 0, Math.PI * 0.075);

        // 5. Central aerodynamic wind vortex mist disc
        _sharedDiscGeo = new THREE.CircleGeometry(5.1, 32);

        // 6. Expanding shockwave ring
        _sharedBurstGeo = new THREE.RingGeometry(7.2, 10.4, 40);
    }
    return {
        arc: _sharedArcGeo,
        cap: _sharedCapGeo,
        middleRing: _sharedMiddleRingGeo,
        dash: _sharedDashGeo,
        disc: _sharedDiscGeo,
        burst: _sharedBurstGeo
    };
}

export class GlideRing {
    constructor(radius = 18.0, hexColor = 0x4efac8) {
        this.radius = radius;
        this.colorHex = hexColor;
        this.group = new THREE.Group();
        this.group.name = 'spiderman-glide-ring';

        const geos = getSpiderManRingGeometries();

        // ── TIER 1: 4 SEGMENTED OUTER QUADRANT ARCS & GLOWING END CAPS ──
        this.outerGroup = new THREE.Group();
        this.arcMat = new THREE.MeshBasicMaterial({
            color: hexColor,
            transparent: true,
            opacity: 0.15,
            blending: THREE.NormalBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });

        this.capMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.2,
            blending: THREE.NormalBlending,
            depthWrite: false
        });

        this.quadrantArcs = [];
        this.capMeshes = [];

        for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2;
            const arc = new THREE.Mesh(geos.arc, this.arcMat);
            // Offset arc so gaps are centered at 0, 90, 180, 270
            arc.rotation.z = angle - (Math.PI * 0.41) / 2;
            this.outerGroup.add(arc);
            this.quadrantArcs.push(arc);

            // Two bright endcap ticks per quadrant arc
            const startAngle = angle - (Math.PI * 0.41) / 2;
            const endAngle = angle + (Math.PI * 0.41) / 2;

            for (const capAngle of [startAngle, endAngle]) {
                const cap = new THREE.Mesh(geos.cap, this.capMat);
                cap.position.set(Math.cos(capAngle) * radius, Math.sin(capAngle) * radius, 0);
                cap.rotation.z = capAngle;
                this.outerGroup.add(cap);
                this.capMeshes.push(cap);
            }
        }
        this.group.add(this.outerGroup);

        // ── TIER 2: MIDDLE CONTINUOUS GLOWING RING ──
        this.middleMat = new THREE.MeshBasicMaterial({
            color: hexColor,
            transparent: true,
            opacity: 0.1,
            blending: THREE.NormalBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.middleRing = new THREE.Mesh(geos.middleRing, this.middleMat);
        this.group.add(this.middleRing);

        // ── TIER 3: INNER ROTATING DASHED HALO (16 DASHES) ──
        this.dashGroup = new THREE.Group();
        this.dashMat = new THREE.MeshBasicMaterial({
            color: hexColor,
            transparent: true,
            opacity: 0.15,
            blending: THREE.NormalBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });

        for (let i = 0; i < 16; i++) {
            const dashAngle = (i * Math.PI * 2) / 16;
            const dash = new THREE.Mesh(geos.dash, this.dashMat);
            dash.rotation.z = dashAngle;
            this.dashGroup.add(dash);
        }
        this.group.add(this.dashGroup);

        // ── TIER 4: CENTRAL AERODYNAMIC WIND MIST VORTEX ──
        this.discMat = new THREE.MeshBasicMaterial({
            color: hexColor,
            map: getMistTexture(),
            transparent: true,
            opacity: 0.05,
            blending: THREE.NormalBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.disc = new THREE.Mesh(geos.disc, this.discMat);
        this.group.add(this.disc);

        // ── TIER 5: FLY-THROUGH SHOCKWAVE BURST RING ──
        this.burstMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        this.burstMesh = new THREE.Mesh(geos.burst, this.burstMat);
        this.burstMesh.visible = false;
        this.group.add(this.burstMesh);

        // State & animation properties
        this.rotSpeed = 0.35;
        this.burstTimer = 0;
        this.cooldownTimer = 0;
        this.pulsePhase = Math.random() * Math.PI * 2;
    }

    setColor(hexColor) {
        if (this.colorHex === hexColor) return;
        this.colorHex = hexColor;
        this.arcMat.color.set(hexColor);
        this.middleMat.color.set(hexColor);
        this.dashMat.color.set(hexColor);
        this.discMat.color.set(hexColor);
    }

    triggerPass() {
        this.burstTimer = 1.0;
        this.cooldownTimer = 2.5; // Prevent immediate re-trigger
        this.burstMesh.visible = true;
        this.burstMesh.scale.set(1, 1, 1);
        this.burstMat.opacity = 1.0;
        this.arcMat.color.set(0xffffff);
        this.capMat.color.set(0x80ffff);
    }

    update(dt, wave, alphaMod = 1.0) {
        if (this.cooldownTimer > 0) {
            this.cooldownTimer -= dt;
        }

        // Rotate outer segmented arcs clockwise, inner dashed ring counter-clockwise
        this.outerGroup.rotation.z += this.rotSpeed * dt;
        this.dashGroup.rotation.z -= this.rotSpeed * dt * 1.8;

        // Pulsing wave traveling along the tunnel
        const waveFactor = 0.5 + 0.5 * wave;
        const targetOpacity = (0.65 + 0.35 * waveFactor) * alphaMod;

        this.arcMat.opacity = targetOpacity;
        this.capMat.opacity = 0.95 * alphaMod;
        this.middleMat.opacity = targetOpacity * 0.6;
        this.dashMat.opacity = (0.7 + 0.3 * waveFactor) * alphaMod;
        this.discMat.opacity = (0.2 + 0.15 * waveFactor) * alphaMod;

        const scalePulse = 1.0 + 0.05 * waveFactor;
        this.group.scale.set(scalePulse, scalePulse, scalePulse);

        // Fly-through shockwave expansion & restoration
        if (this.burstTimer > 0) {
            this.burstTimer -= dt * 2.5;
            const progress = 1.0 - Math.max(0, this.burstTimer);
            const expand = 1.0 + progress * 2.8;
            this.burstMesh.scale.set(expand, expand, expand);
            this.burstMat.opacity = Math.max(0, this.burstTimer * 1.4);

            if (this.burstTimer <= 0) {
                this.burstMesh.visible = false;
                this.arcMat.color.set(this.colorHex);
                this.capMat.color.set(0xffffff);
            }
        }
    }
}

export class NavGlideRings {
    constructor(scene, count = 20) {
        this.scene = scene;
        this.count = count;
        this.rings = [];
        this.group = new THREE.Group();
        this.group.name = 'spider-man-wind-tunnel-guide';
        this.currentColorHex = 0x4efac8;
        this.waveTimer = 0;
        this.lastBoostTime = 0;

        // Larger, sleek simple Spider-Man 2 speed-boost glide rings (radius 38)
        for (let i = 0; i < this.count; i++) {
            const ring = new GlideRing(38.0, this.currentColorHex);
            this.rings.push(ring);
            this.group.add(ring.group);
        }

        this.streamMesh = null;
        this.scene.add(this.group);

        // Anchored stationary route points so rings stay fixed in space every 1,000m until target changes
        this._anchorStart = null;
        this._anchorTarget = null;
        this._routeCurve = null;
        this._routeTotalLen = 0;
        this._point = new THREE.Vector3();
        this._nextPoint = new THREE.Vector3();
    }

    setVisible(visible) {
        this.group.visible = visible;
    }

    _rebuildRoute(startPos, targetPos) {
        this._anchorStart = startPos.clone();
        this._anchorTarget = targetPos.clone();

        // Check closest point along chord startPos -> targetPos relative to Sun (0,0,0).
        // If straight path cuts near the Sun (< 2,500m), bend intermediate waypoints safely around the Sun!
        const dir = targetPos.clone().sub(startPos);
        const segLenSq = dir.lengthSq();
        let p1 = startPos.clone().lerp(targetPos, 0.33);
        let p2 = startPos.clone().lerp(targetPos, 0.66);

        if (segLenSq > 10) {
            const tClosest = THREE.MathUtils.clamp(-startPos.dot(dir) / segLenSq, 0.08, 0.92);
            const closest = startPos.clone().addScaledVector(dir, tClosest);
            if (closest.length() < 2550) {
                const outward = closest.length() > 5
                    ? closest.clone().normalize()
                    : new THREE.Vector3(-dir.z, 0, dir.x).normalize();
                if (outward.y < 0.05 && outward.y > -0.05) outward.y = 0;
                outward.normalize();
                const safeMid1 = outward.clone().multiplyScalar(2750).addScaledVector(dir, -0.15 * Math.sqrt(segLenSq) * 0.25);
                const safeMid2 = outward.clone().multiplyScalar(2750).addScaledVector(dir,  0.15 * Math.sqrt(segLenSq) * 0.25);
                p1.copy(safeMid1);
                p2.copy(safeMid2);
            }
        }

        this._routeCurve = new THREE.CatmullRomCurve3([this._anchorStart, p1, p2, this._anchorTarget]);
        this._routeTotalLen = this._routeCurve.getLength();
    }

    update(dt, ship, shipPos, targetPos, targetColorHex, audioManager, onRingBoost) {
        if (!ship || !targetPos || ship.docked) {
            this.setVisible(false);
            return;
        }

        const distToTarget = shipPos.distanceTo(targetPos);
        if (distToTarget < 120) {
            this.setVisible(false);
            return;
        }

        this.setVisible(true);
        this.waveTimer += dt * 3.8;

        // Rebuild anchored path only when target changed or route isn't initialized yet
        const targetMoved = !this._anchorTarget || this._anchorTarget.distanceTo(targetPos) > 150;
        if (!this._routeCurve || targetMoved) {
            this._rebuildRoute(shipPos, targetPos);
        }

        // Fixed 1,000m spacing along the anchored flight lane!
        const startOffset = 750;
        const spacing = 1000;
        const totalLen = Math.max(1, this._routeTotalLen);

        for (let i = 0; i < this.count; i++) {
            const ring = this.rings[i];
            const distOnCurve = startOffset + i * spacing;

            if (distOnCurve >= totalLen - 250) {
                ring.group.visible = false;
                continue;
            }
            ring.group.visible = true;

            const t = THREE.MathUtils.clamp(distOnCurve / totalLen, 0.01, 0.99);
            this._routeCurve.getPointAt(t, this._point);
            const nextT = Math.min(1.0, t + 0.01);
            this._routeCurve.getPointAt(nextT, this._nextPoint);

            ring.group.position.copy(this._point);
            ring.group.lookAt(this._nextPoint);
            ring.setColor(targetColorHex);

            // Fly-through Spider-Man 2 Speed Boost Detection (generous 46m ring aperture!)
            const ringDistToShip = shipPos.distanceTo(this._point);
            if (ringDistToShip < 46.0 && ring.cooldownTimer <= 0) {
                ring.triggerPass();

                if (audioManager && audioManager.initialized) {
                    audioManager.playGlideRingBoost();
                }

                // Trigger smooth 2.8s slipstream speed burst (up to 330 m/s -> ~45s route!)
                ship.glideBoostTimer = 2.8;
                const surgeDir = ship.getForward().clone();
                ship.velocity.addScaledVector(surgeDir, 95.0);

                const now = performance.now();
                if (onRingBoost && now - this.lastBoostTime > 900) {
                    this.lastBoostTime = now;
                    onRingBoost();
                }
            }

            const wave = Math.sin(this.waveTimer - i * 0.55);
            const alpha = t > 0.90 ? Math.max(0.15, (1.0 - t) / 0.10) : 1.0;
            ring.update(dt, wave, alpha);
        }
    }

    dispose() {
        this.scene.remove(this.group);
    }
}

// ── DAMAGED SPACE SCENE (Chapter 0) ───────────────────────

export function createDamagedSpaceScene(scene) {
    // Same outer space sky dome + pinpoint stars (no galaxy GLB) + single Iris nebula
    const outerSpaceDome = createDeepSpaceDome(58000);
    scene.add(outerSpaceDome);

    const starfield = createStarfield(3200);
    scene.add(starfield);

    // Subtle single nebula
    const nebula = createNebula();
    scene.add(nebula);

    // Debris field around player
    const debrisGroup = new THREE.Group();
    const debrisMat = new THREE.MeshStandardMaterial({
        color: 0x444455,
        metalness: 0.7,
        roughness: 0.5
    });

    for (let i = 0; i < 30; i++) {
        const size = MU.randomRange(0.2, 2);
        const geo = Math.random() > 0.5
            ? new THREE.BoxGeometry(size, size * 0.5, size * 0.7)
            : new THREE.DodecahedronGeometry(size * 0.5, 0);
        const debris = new THREE.Mesh(geo, debrisMat);
        debris.position.set(
            MU.randomRange(-50, 50),
            MU.randomRange(-20, 20),
            MU.randomRange(-50, 50)
        );
        debris.rotation.set(
            Math.random() * Math.PI,
            Math.random() * Math.PI,
            Math.random() * Math.PI
        );
        debrisGroup.add(debris);
    }
    scene.add(debrisGroup);

    // Dim distant star
    const distantStar = createStar(50, 0xccaa88);
    distantStar.position.set(20000, 5000, -15000);
    distantStar.traverse(child => {
        if (child.isLight) child.intensity *= 0.3;
    });
    scene.add(distantStar);

    // Very dim ambient (boosted slightly for better exposure)
    const ambient = new THREE.AmbientLight(0x111122, 1.2);
    scene.add(ambient);
    
    // Add the Moon to the arrival system
    const moon = createMoon(1800);
    moon.position.set(6000, 2000, -4000);
    scene.add(moon);

    // Emergency red light from ship
    const emergencyLight = new THREE.PointLight(0xff2200, 0.8, 30);
    emergencyLight.position.set(0, 2, 0);
    scene.add(emergencyLight);

    return {
        starfield,
        nebula,
        debrisGroup,
        distantStar,
        emergencyLight,
        update(dt) {
            // Slowly tumble debris
            debrisGroup.children.forEach((d, i) => {
                d.rotation.x += dt * 0.1 * (i % 3 === 0 ? 1 : -0.5);
                d.rotation.y += dt * 0.08 * (i % 2 === 0 ? 1 : -0.7);
            });

            // Pulse emergency light
            emergencyLight.intensity = 0.5 + Math.sin(Date.now() * 0.005) * 0.4;
        },
        removeFromScene(scene) {
            scene.remove(outerSpaceDome);
            scene.remove(starfield);
            scene.remove(nebula);
            scene.remove(debrisGroup);
            scene.remove(distantStar);
            scene.remove(ambient);
            scene.remove(emergencyLight);
            scene.remove(moon);
        }
    };
}

// ── MOON ───────────────────────────────────────────────

export function createMoon(radius = 1500) {
    const group = new THREE.Group();
    group.name = 'moon';

    const loader = new GLTFLoader();
    loader.load('assets/models/celestial/moon.glb', (gltf) => {
        const moonModel = gltf.scene;
        
        const box = new THREE.Box3().setFromObject(moonModel);
        const size = box.getSize(new THREE.Vector3());
        const maxDimension = Math.max(size.x, size.y, size.z);
        
        const scaleFactor = (radius * 2) / maxDimension;
        moonModel.scale.setScalar(scaleFactor);
        
        const center = box.getCenter(new THREE.Vector3());
        moonModel.position.sub(center.multiplyScalar(scaleFactor));
        
        group.add(moonModel);
    }, undefined, (error) => {
        console.error('Error loading moon.glb:', error);
    });

    // Soft, realistic moonlight illuminating the ship and rings
    const moonLight = new THREE.DirectionalLight(0xcceeff, 1.8); 
    moonLight.position.set(0, 0, 0); // Light radiates from the moon's position
    
    // Ambient boost near the moon to help global exposure slightly
    const softGlow = new THREE.PointLight(0xaaccff, 0.4, radius * 12);
    softGlow.position.set(0, 0, 0);
    
    group.add(moonLight);
    group.add(softGlow);

    return group;
}

// ═══════════════════════════════════════════════════════════
// CHAPTER 2 — BINARY STAR SECTOR SYSTEM
// ═══════════════════════════════════════════════════════════

export class BinarySectorSystem {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = 'chapter2-binary-sector';
        this.mixers = [];
        this.activeWaves = [];
        this.whiteDwarfDestabilized = false;
        this.time = 0;

        // Key coordinates (clean ~4.5km–11km traversal with Nav Glide Rings!)
        this.binaryCenterPos = new THREE.Vector3(0, 0, 0);
        this.spaceOutpostPos = new THREE.Vector3(3400, 60, 2800);
        this.mechanicalPlanetPos = new THREE.Vector3(-5600, 40, -3400);
        this.whiteDwarfPos = new THREE.Vector3(6800, 140, -6200);
        this.gateBX9Pos = new THREE.Vector3(-7600, 80, 4200);
        this.gateKS4Pos = new THREE.Vector3(-7250, 160, 4650);

        this.orbitalTracks = null;
        this.binaryStarsGroup = new THREE.Group();
        this.spaceOutpostGroup = new THREE.Group();
        this.mechanicalPlanetGroup = new THREE.Group();
        this.whiteDwarfGroup = new THREE.Group();
        this.khyronGroup = new THREE.Group();
        this.mechAsteroidsGroup = null;
        this.sectorPlanets = [];
        this.starFlares = [];
        this.towLine = null;
        this.towActive = false;

        this._build();
        scene.add(this.group);
    }

    _createBinaryStarFlare(localRadius, variant = 'yellow') {
        const isYellow = variant === 'yellow';
        const cGlow = document.createElement('canvas');
        cGlow.width = 512;
        cGlow.height = 512;
        const ctxG = cGlow.getContext('2d');
        const grad = ctxG.createRadialGradient(256, 256, 0, 256, 256, 256);
        if (isYellow) {
            grad.addColorStop(0.0, 'rgba(255, 240, 175, 0.25)');
            grad.addColorStop(0.22, 'rgba(255, 200, 60, 0.78)');
            grad.addColorStop(0.34, 'rgba(255, 130, 20, 0.58)');
            grad.addColorStop(0.58, 'rgba(220, 65, 5, 0.20)');
            grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        } else {
            grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.35)');
            grad.addColorStop(0.22, 'rgba(240, 248, 255, 0.88)');
            grad.addColorStop(0.36, 'rgba(195, 228, 255, 0.52)');
            grad.addColorStop(0.60, 'rgba(140, 195, 255, 0.16)');
            grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        }
        ctxG.fillStyle = grad;
        ctxG.fillRect(0, 0, 512, 512);

        const makeRays = (numRays) => {
            const c = document.createElement('canvas');
            c.width = 512;
            c.height = 512;
            const ctx = c.getContext('2d');
            const cx = 256, cy = 256;
            for (let i = 0; i < numRays; i++) {
                const angle = Math.random() * Math.PI * 2;
                const isMajor = Math.random() > 0.78;
                const rayLength = isMajor ? (185 + Math.random() * 68) : (105 + Math.random() * 65);
                const rayWidth = isMajor ? (8 + Math.random() * 10) : (3 + Math.random() * 5);

                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + Math.cos(angle - 0.04) * rayWidth, cy + Math.sin(angle - 0.04) * rayWidth);
                ctx.lineTo(cx + Math.cos(angle) * rayLength, cy + Math.sin(angle) * rayLength);
                ctx.lineTo(cx + Math.cos(angle + 0.04) * rayWidth, cy + Math.sin(angle + 0.04) * rayWidth);
                ctx.closePath();

                const rayGrad = ctx.createLinearGradient(cx, cy, cx + Math.cos(angle) * rayLength, cy + Math.sin(angle) * rayLength);
                const rayPeak = Math.min(0.65, 58 / rayLength);
                rayGrad.addColorStop(0, 'rgba(255,255,255,0)');
                rayGrad.addColorStop(Math.max(0, rayPeak - 0.05), 'rgba(255,255,255,0)');
                rayGrad.addColorStop(
                    rayPeak,
                    isYellow
                        ? (isMajor ? 'rgba(255, 225, 95, 0.85)' : 'rgba(255, 145, 20, 0.55)')
                        : (isMajor ? 'rgba(255, 255, 255, 0.90)' : 'rgba(205, 232, 255, 0.55)')
                );
                rayGrad.addColorStop(
                    Math.min(1, rayPeak + 0.22),
                    isYellow ? 'rgba(255, 85, 0, 0.16)' : 'rgba(170, 215, 255, 0.14)'
                );
                rayGrad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = rayGrad;
                ctx.fill();
            }
            return new THREE.CanvasTexture(c);
        };

        const g = new THREE.Group();
        const scale = localRadius * 13.5;

        const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(cGlow),
            color: 0xffffff,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.96,
            fog: false
        }));
        glowSprite.scale.set(scale, scale, 1);
        g.add(glowSprite);

        const flareMat1 = new THREE.SpriteMaterial({
            map: makeRays(42),
            color: 0xffffff,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 1.0,
            fog: false
        });
        const flareSprite1 = new THREE.Sprite(flareMat1);
        flareSprite1.scale.set(scale * 1.15, scale * 1.15, 1);
        g.add(flareSprite1);

        const flareMat2 = new THREE.SpriteMaterial({
            map: makeRays(38),
            color: 0xffffff,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.92,
            fog: false
        });
        const flareSprite2 = new THREE.Sprite(flareMat2);
        flareSprite2.scale.set(scale * 1.22, scale * 1.22, 1);
        g.add(flareSprite2);

        this.starFlares.push({ glowSprite, flareMat1, flareMat2, phaseOffset: isYellow ? 0 : 1.7 });
        return g;
    }

    _build() {
        const loader = new GLTFLoader();

        // 0. Subtle, thin dimmed Chapter 2 Orbital Reference Rings (non-additive, low opacity)
        this.orbitalTracks = new THREE.Group();
        this.orbitalTracks.name = 'ch2-dim-orbital-tracks';
        [3200, 4400, 4800, 5600, 6550, 8100, 9200].forEach((r) => {
            const line = createOrbitLine(r, 0x3b6380, 160);
            if (line.material) {
                line.material.opacity = 0.065;
                line.material.blending = THREE.NormalBlending;
                line.material.depthWrite = false;
            }
            this.orbitalTracks.add(line);
        });
        this.group.add(this.orbitalTracks);

        // Scattered Binary Sector Asteroid Cluster (kept compact for smooth FPS)
        this.sectorBelts = createAsteroidBelt(4800, 8600, 36);
        this.group.add(this.sectorBelts);

        // 1. CENTER BINARY STAR SYSTEM WITH ATMOSPHERIC MASS FLOW + DUAL YELLOW & WHITE FLARES
        this.binaryStarsGroup.position.copy(this.binaryCenterPos);
        this.binaryStarsGroup.name = 'binary-stars-center';
        this.group.add(this.binaryStarsGroup);

        loader.load('assets/models/celestial/binary_star_system_with_atmospheric_mass_flow.glb', (gltf) => {
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 1450.0 / maxDim;
            model.scale.setScalar(scale);
            const center = box.getCenter(new THREE.Vector3());
            model.position.sub(center.multiplyScalar(scale));

            model.traverse((c) => {
                if (!c.isMesh) return;
                const nm = (c.name || '').toLowerCase();
                if (c.material) {
                    if (nm.includes('ellipsetrajector')) {
                        c.material.transparent = true;
                        c.material.opacity = 0.16;
                    } else {
                        c.material.emissiveIntensity = Math.min(2.4, Math.max(1.1, c.material.emissiveIntensity || 1.2));
                    }
                }
                if (nm.includes('star01')) {
                    if (c.material) {
                        c.material.emissive.setHex(0xffb833);
                        c.material.emissiveIntensity = 1.65;
                    }
                    const yellowFlare = this._createBinaryStarFlare(10.0, 'yellow');
                    const yLight = new THREE.PointLight(0xffb444, 2.8, 35000, 0.35);
                    c.add(yellowFlare);
                    c.add(yLight);
                    this.star01Mesh = c;
                } else if (nm.includes('star02')) {
                    if (c.material) {
                        c.material.color.setHex(0xffffff);
                        c.material.emissive.setHex(0xf2f7ff);
                        c.material.emissiveIntensity = 1.95;
                    }
                    const whiteFlare = this._createBinaryStarFlare(4.6, 'white');
                    const wLight = new THREE.PointLight(0xffffff, 2.8, 35000, 0.35);
                    c.add(whiteFlare);
                    c.add(wLight);
                    this.star02Mesh = c;
                }
            });
            this.binaryStarsGroup.add(model);

            if (gltf.animations && gltf.animations.length > 0) {
                const mixer = new THREE.AnimationMixer(model);
                const clip = THREE.AnimationClip.findByName(gltf.animations, 'Orbiting') || gltf.animations[0];
                const act = mixer.clipAction(clip);
                act.timeScale = 0.65;
                act.play();
                this.mixers.push(mixer);
            }
        }, undefined, (err) => console.warn('Binary star model load warn:', err));

        // 2. SPACE OUTPOST (Upgrades: Wingtips, Prow Lances, Dorsal Turret — no blue torus ring)
        this.spaceOutpostGroup.position.copy(this.spaceOutpostPos);
        this.spaceOutpostGroup.name = 'ch2-space-outpost';
        this.spaceOutpost = {
            name: 'SECTOR BINARY OUTPOST',
            getPosition: () => this.spaceOutpostGroup.position.clone(),
            interactable: true
        };
        this.group.add(this.spaceOutpostGroup);

        const opLight = new THREE.PointLight(0x66e0ff, 2.2, 420);
        opLight.position.set(0, 60, 0);
        this.spaceOutpostGroup.add(opLight);

        loader.load('assets/models/stations/space_outpost.glb', (gltf) => {
            const m = gltf.scene;
            const box = new THREE.Box3().setFromObject(m);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 280.0 / maxDim;
            m.scale.setScalar(scale);
            const ctr = box.getCenter(new THREE.Vector3());
            m.position.sub(ctr.multiplyScalar(scale));
            this.spaceOutpostGroup.add(m);
        }, undefined, (err) => console.warn('Space outpost load warn:', err));

        // 3. MECHANICAL PLANET (with hovering orbiting asteroids & Khyron dual-repair cavern bay)
        this.mechanicalPlanetGroup.position.copy(this.mechanicalPlanetPos);
        this.mechanicalPlanetGroup.name = 'ch2-mechanical-planet';
        this.mechanicalPlanet = {
            name: 'MECHANICAL PLANET',
            getPosition: () => this.mechanicalPlanetGroup.position.clone(),
            getDockPosition: () => this.mechanicalPlanetGroup.position.clone().add(new THREE.Vector3(360, 20, 140)),
            interactable: true
        };
        this.group.add(this.mechanicalPlanetGroup);

        const mpLight = new THREE.PointLight(0x88ccff, 2.6, 1400);
        mpLight.position.set(420, 180, 320);
        this.mechanicalPlanetGroup.add(mpLight);

        loader.load('assets/models/celestial/mechanical_planet.glb', (gltf) => {
            const m = gltf.scene;
            const box = new THREE.Box3().setFromObject(m);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 680.0 / maxDim;
            m.scale.setScalar(scale);
            const ctr = box.getCenter(new THREE.Vector3());
            m.position.sub(ctr.multiplyScalar(scale));
            // Rotate cavern mouth cleanly toward the incoming center starfield
            m.rotation.y = -Math.PI * 0.25;
            this.mechAsteroidsGroup = m.getObjectByName('Mech_OrbitingAsteroids') || null;
            this.mechanicalPlanetGroup.add(m);
        }, undefined, (err) => console.warn('Mechanical planet load warn:', err));

        // 4. WHITE DWARF (Farther offset star that triggers 10-min collapse + 2-min Orange Plasma Waves!)
        this.whiteDwarfGroup.position.copy(this.whiteDwarfPos);
        this.whiteDwarfGroup.name = 'ch2-white-dwarf';
        this.group.add(this.whiteDwarfGroup);

        const wdLight = new THREE.PointLight(0x55e8ff, 3.5, 4500, 0.5);
        this.whiteDwarfGroup.add(wdLight);

        // Soft additive cyan glow halo behind White Dwarf
        if (typeof document !== 'undefined') {
            const c = document.createElement('canvas');
            c.width = 256; c.height = 256;
            const ctx = c.getContext('2d');
            const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
            g.addColorStop(0, 'rgba(210, 252, 255, 0.95)');
            g.addColorStop(0.35, 'rgba(0, 210, 255, 0.45)');
            g.addColorStop(0.75, 'rgba(30, 100, 255, 0.14)');
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 256, 256);
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                map: new THREE.CanvasTexture(c),
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                transparent: true
            }));
            sp.scale.set(1100, 1100, 1);
            this.whiteDwarfGroup.add(sp);
        }

        loader.load('assets/models/celestial/white_dwarf.glb', (gltf) => {
            const m = gltf.scene;
            const box = new THREE.Box3().setFromObject(m);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 520.0 / maxDim;
            m.scale.setScalar(scale);
            const ctr = box.getCenter(new THREE.Vector3());
            m.position.sub(ctr.multiplyScalar(scale));
            this.whiteDwarfMesh = m;
            this.whiteDwarfGroup.add(m);
        }, undefined, (err) => console.warn('White dwarf load warn:', err));

        // 5. KHYRON'S SHIP (starts battle-damaged jedi_star_fighter_damaged.glb + smoking trail)
        this.khyronGroup.name = 'ch2-khyron-fighter';
        this.khyronGroup.visible = false;
        this.khyron = {
            name: 'KHYRON STARFIGHTER',
            getPosition: () => this.khyronGroup.position.clone(),
            repaired: false,
            interactable: true
        };
        this.group.add(this.khyronGroup);

        const khLight = new THREE.PointLight(0xff6622, 2.0, 95);
        this.khyronLight = khLight;
        this.khyronGroup.add(khLight);

        this._loader = loader;
        loader.load('assets/models/ships/jedi_star_fighter_damaged.glb', (gltf) => {
            const m = gltf.scene;
            const box = new THREE.Box3().setFromObject(m);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 12.5 / maxDim;
            m.scale.setScalar(scale);
            const ctr = box.getCenter(new THREE.Vector3());
            m.position.sub(ctr.multiplyScalar(scale));
            this.khyronMesh = m;
            this.khyronGroup.add(m);
        }, undefined, (err) => console.warn('Khyron damaged ship load warn:', err));

        // Live rising smoke & ember sparks from damaged starboard wing
        const smokeCount = 60;
        const smokePos = new Float32Array(smokeCount * 3);
        const smokeVel = [];
        for (let i = 0; i < smokeCount; i++) {
            smokePos[i * 3] = 2.8 + (Math.random() - 0.5) * 2.0;
            smokePos[i * 3 + 1] = (Math.random() - 0.5) * 1.4;
            smokePos[i * 3 + 2] = (Math.random() - 0.5) * 3.5;
            smokeVel.push({
                x: (Math.random() - 0.3) * 1.6,
                y: 1.5 + Math.random() * 2.6,
                z: -(3.5 + Math.random() * 4.5),
                life: Math.random()
            });
        }
        const smokeGeo = new THREE.BufferGeometry();
        smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
        let smokeTex = null;
        if (typeof document !== 'undefined') {
            const sc = document.createElement('canvas');
            sc.width = 64; sc.height = 64;
            const sctx = sc.getContext('2d');
            const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
            sg.addColorStop(0, 'rgba(255, 130, 45, 0.9)');
            sg.addColorStop(0.35, 'rgba(70, 65, 68, 0.65)');
            sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            sctx.fillStyle = sg;
            sctx.fillRect(0, 0, 64, 64);
            smokeTex = new THREE.CanvasTexture(sc);
        }
        this.khyronSmoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({
            map: smokeTex,
            color: 0xffffff,
            size: 3.6,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
            sizeAttenuation: true
        }));
        this.khyronSmoke.userData.vel = smokeVel;
        this.khyronGroup.add(this.khyronSmoke);

        // Physical 3D Armored Tow Rope & Magnetic Couplers (Option A: Milano aft -> Khyron bow)
        this.towRopeGroup = new THREE.Group();
        this.towRopeGroup.name = 'ch2-physical-tow-rope';
        this.towRopeGroup.visible = false;
        this.towSegments = [];
        this.towCouplerShip = null;
        this.towCouplerKhyron = null;

        const cableMat = new THREE.MeshStandardMaterial({
            color: 0x2b333d,
            metalness: 0.85,
            roughness: 0.35
        });
        const cableCollarMat = new THREE.MeshStandardMaterial({
            color: 0x00e5ff,
            emissive: 0x00aaff,
            emissiveIntensity: 1.4,
            metalness: 0.4,
            roughness: 0.25
        });
        const segGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.0, 10);
        segGeo.rotateX(Math.PI / 2); // align cylinder along local +Z for lookAt()
        const ringGeo = new THREE.TorusGeometry(0.42, 0.08, 8, 16);

        for (let i = 0; i < 14; i++) {
            const seg = new THREE.Group();
            const linkMesh = new THREE.Mesh(segGeo, cableMat);
            seg.add(linkMesh);
            if (i % 2 === 1) {
                const collar = new THREE.Mesh(ringGeo, cableCollarMat);
                seg.add(collar);
            }
            this.towRopeGroup.add(seg);
            this.towSegments.push(seg);
        }

        // Load Blender 3D Armored Tow Couplers for both anchor ends
        loader.load('assets/models/ships/tow_coupler.glb', (gltf) => {
            const mkClamp = (flip) => {
                const root = gltf.scene.clone(true);
                root.scale.setScalar(2.4);
                if (flip) root.rotation.y = Math.PI;
                return root;
            };
            this.towCouplerShip = mkClamp(false);
            this.towCouplerKhyron = mkClamp(true);
            this.towRopeGroup.add(this.towCouplerShip);
            this.towRopeGroup.add(this.towCouplerKhyron);
        }, undefined, () => { /* cylinder cable segments stay visible as fallback */ });

        this.towLine = this.towRopeGroup;
        this.group.add(this.towRopeGroup);

        // 6. THREE NEW BINARY SECTOR PLANETS (spread across non-overlapping quadrants)
        const avoidPoints = [
            this.binaryCenterPos,
            this.spaceOutpostPos,
            this.mechanicalPlanetPos,
            this.whiteDwarfPos,
            this.gateBX9Pos,
            this.gateKS4Pos
        ];

        const pickSafePosition = (orbitR, baseAngle, yVal) => {
            for (let attempt = 0; attempt < 24; attempt++) {
                const jitter = (Math.random() - 0.5) * 0.55; // +/- ~16 deg
                const theta = baseAngle + jitter;
                const pos = new THREE.Vector3(
                    Math.cos(theta) * orbitR,
                    yVal + (Math.random() - 0.5) * 140,
                    Math.sin(theta) * orbitR
                );
                const clear = avoidPoints.every(p => p.distanceTo(pos) >= 2400);
                if (clear) {
                    avoidPoints.push(pos);
                    return pos;
                }
            }
            const fallback = new THREE.Vector3(Math.cos(baseAngle) * orbitR, yVal, Math.sin(baseAngle) * orbitR);
            avoidPoints.push(fallback);
            return fallback;
        };

        const planetSpecs = [
            {
                id: 'theia_prime',
                name: 'THEIA PRIME',
                modelPath: 'assets/models/celestial/theia_prime_a_-_molten_lava_planet.glb',
                orbitRadius: 4800,
                baseAngle: 1.98,
                y: -150,
                targetSize: 470,
                collisionRadius: 210,
                spinSpeed: 0.035,
                lightColor: 0xff6a22,
                color: '#ff6a22',
                classification: 'MOLTEN TECTONIC EXOPLANET',
                mass: '1.18 Earth Masses',
                gravity: '10.6 m/s² (1.08 g)',
                temp: '1,120 K (847°C)',
                atmosphere: 'Silicate Vapor & Volcanic Sulfur Dioxide',
                lore: 'Tidal flexing from the twin Binary Stars fractures Theia Prime into glowing magma rivers and drifting volcanic moons.'
            },
            {
                id: 'venus_sector',
                name: 'AURELIAN VENUS',
                modelPath: 'assets/models/celestial/venus.glb',
                orbitRadius: 5600,
                baseAngle: -0.32,
                y: 190,
                targetSize: 390,
                collisionRadius: 195,
                spinSpeed: -0.025,
                lightColor: 0xffd27a,
                color: '#ffcf66',
                classification: 'SUPER-GREENHOUSE TERRESTRIAL',
                mass: '0.82 Earth Masses',
                gravity: '8.87 m/s² (0.90 g)',
                temp: '737 K (464°C)',
                atmosphere: '96.5% CO₂ · Sulfuric Acid Cloud Decks',
                lore: 'Spins retrograde under a choking super-greenhouse blanket trapping extreme infrared radiation.'
            },
            {
                id: 'saturn_major',
                name: 'KRONOS SATURN',
                modelPath: 'assets/models/celestial/saturn__20_major_moons_8k.glb',
                orbitRadius: 8100,
                baseAngle: -2.02,
                y: 230,
                targetSize: 1080,
                collisionRadius: 230,
                spinSpeed: 0.022,
                lightColor: 0xffe4b5,
                color: '#ffd998',
                classification: 'RINGED GAS GIANT (20 MOONS)',
                mass: '95.2 Earth Masses',
                gravity: '10.44 m/s² (1.06 g)',
                temp: '134 K (-139°C)',
                atmosphere: '96.3% H₂, 3.25% He — Resonant Ring Shepherd System',
                lore: 'Massive ringed gas giant anchoring twenty major shepherd and icy satellites at the edge of the Binary Sector.'
            }
        ];

        planetSpecs.forEach((spec) => {
            const pPos = pickSafePosition(spec.orbitRadius, spec.baseAngle, spec.y);
            const pGroup = new THREE.Group();
            pGroup.name = `ch2-planet-${spec.id}`;
            pGroup.position.copy(pPos);
            this.group.add(pGroup);

            const pLight = new THREE.PointLight(spec.lightColor, 2.0, 2600, 0.45);
            pLight.position.set(0, spec.targetSize * 0.45, spec.targetSize * 0.45);
            pGroup.add(pLight);

            const pRecord = {
                ...spec,
                pos: pPos,
                group: pGroup,
                getPosition: () => pGroup.position.clone()
            };
            this.sectorPlanets.push(pRecord);

            loader.load(spec.modelPath, (gltf) => {
                const m = gltf.scene;
                m.updateMatrixWorld(true);
                const saturnCore = m.getObjectByName('Saturn_0') || m.getObjectByName('Object_7');
                if (spec.id === 'saturn_major' && saturnCore) {
                    const cBox = new THREE.Box3().setFromObject(saturnCore);
                    const cSize = cBox.getSize(new THREE.Vector3());
                    const coreMax = Math.max(cSize.x, cSize.y, cSize.z) || 1;
                    const scale = 340.0 / coreMax;
                    m.scale.setScalar(scale);
                    m.updateMatrixWorld(true);
                    const cBox2 = new THREE.Box3().setFromObject(saturnCore);
                    m.position.sub(cBox2.getCenter(new THREE.Vector3()));
                } else {
                    const box = new THREE.Box3().setFromObject(m);
                    const size = box.getSize(new THREE.Vector3());
                    const maxDim = Math.max(size.x, size.y, size.z) || 1;
                    const scale = spec.targetSize / maxDim;
                    m.scale.setScalar(scale);
                    m.updateMatrixWorld(true);
                    const box2 = new THREE.Box3().setFromObject(m);
                    const ctr = box2.getCenter(new THREE.Vector3());
                    m.position.sub(ctr);
                }
                m.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = false;
                        child.receiveShadow = false;
                        if (child.material && child.material.map) {
                            child.material.map.anisotropy = 1;
                        }
                    }
                });
                pGroup.add(m);
            }, undefined, (err) => console.warn(`Chapter 2 planet (${spec.name}) load warn:`, err));
        });
    }

    repairKhyronShip() {
        this.khyron.repaired = true;
        if (this.khyronSmoke) this.khyronSmoke.visible = false;
        if (this.khyronLight) this.khyronLight.color.setHex(0x00ffaa);
        if (this._loader && this.khyronGroup) {
            this._loader.load('assets/models/ships/jedi_star_fighter.glb', (gltf) => {
                if (this.khyronMesh && this.khyronMesh.parent) {
                    this.khyronMesh.parent.remove(this.khyronMesh);
                }
                const m = gltf.scene;
                const box = new THREE.Box3().setFromObject(m);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1;
                const scale = 12.5 / maxDim;
                m.scale.setScalar(scale);
                const ctr = box.getCenter(new THREE.Vector3());
                m.position.sub(ctr.multiplyScalar(scale));
                this.khyronMesh = m;
                this.khyronGroup.add(m);
            }, undefined, (err) => console.warn('Khyron repaired ship load warn:', err));
        }
    }

    triggerOrangePlasmaWave(onHitPlayer = null) {
        // Volumetric fiery-orange GLSL plasma blast shell (no wireframe pipes or rigid rings)
        const sphereGeo = new THREE.SphereGeometry(1, 56, 40);
        const sphereMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0.72 }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vPos;
                varying vec3 vViewDir;
                void main() {
                    vPos = position;
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    vNormal = normalize(normalMatrix * normal);
                    vViewDir = normalize(-mv.xyz);
                    gl_Position = projectionMatrix * mv;
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform float uOpacity;
                varying vec3 vNormal;
                varying vec3 vPos;
                varying vec3 vViewDir;
                void main() {
                    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
                    float rim = pow(1.0 - ndotv, 1.65);
                    float swirl = 0.5 + 0.5 * sin(vPos.x * 11.0 + uTime * 4.0)
                                      * cos(vPos.y * 9.0 - uTime * 3.0)
                                      * sin(vPos.z * 11.0 + uTime * 5.0);
                    vec3 deepOrange = vec3(1.0, 0.30, 0.04);
                    vec3 brightAmber = vec3(1.0, 0.76, 0.22);
                    vec3 col = mix(deepOrange, brightAmber, clamp(swirl * 0.65 + rim * 0.55, 0.0, 1.0));
                    float alpha = uOpacity * clamp(rim * 0.92 + swirl * 0.18 + 0.06, 0.0, 1.0);
                    gl_FragColor = vec4(col, alpha);
                }
            `,
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        sphere.position.copy(this.whiteDwarfPos);
        this.group.add(sphere);

        const wave = {
            sphere,
            ring: null,
            radius: 260,
            maxRadius: 21000,
            speed: 2600,
            hitTriggered: false,
            onHitPlayer
        };
        this.activeWaves.push(wave);
        return wave;
    }

    update(dt, shipPos = null) {
        this.time += dt;
        for (const mx of this.mixers) mx.update(dt);

        if (this.sectorBelts) this.sectorBelts.rotation.y += dt * 0.0028;
        for (const f of this.starFlares) {
            if (f.flareMat1) f.flareMat1.rotation += dt * 0.05;
            if (f.flareMat2) f.flareMat2.rotation -= dt * 0.03;
            if (f.glowSprite && f.glowSprite.material) {
                f.glowSprite.material.opacity = 0.84 + 0.14 * Math.sin(this.time * 2.2 + f.phaseOffset);
            }
        }
        for (const p of this.sectorPlanets) {
            if (p.group) p.group.rotation.y += dt * (p.spinSpeed || 0.02);
        }
        if (this.mechAsteroidsGroup) {
            this.mechAsteroidsGroup.rotation.y += dt * 0.22;
            this.mechAsteroidsGroup.rotation.z += dt * 0.08;
        }
        if (this.whiteDwarfMesh) {
            // Smooth accelerated spin when destabilized (zero choppy jitter!)
            this.whiteDwarfMesh.rotation.y += dt * (this.whiteDwarfDestabilized ? 0.52 : 0.14);
        }

        // Animate Khyron's damaged wing smoke & sparks while unrepaired
        if (this.khyronGroup && this.khyronGroup.visible && this.khyronSmoke && this.khyronSmoke.visible) {
            const attr = this.khyronSmoke.geometry.attributes.position;
            const vels = this.khyronSmoke.userData.vel;
            for (let i = 0; i < vels.length; i++) {
                const v = vels[i];
                v.life += dt * 0.9;
                if (v.life >= 1) {
                    v.life = 0;
                    attr.setXYZ(i, 2.8 + (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.0, (Math.random() - 0.5) * 2.5);
                } else {
                    attr.setXYZ(
                        i,
                        attr.getX(i) + v.x * dt,
                        attr.getY(i) + v.y * dt,
                        attr.getZ(i) + v.z * dt
                    );
                }
            }
            attr.needsUpdate = true;
        }

        // Update Doomsday Orange Plasma Waves & detect wave-front passing Milano!
        for (let i = this.activeWaves.length - 1; i >= 0; i--) {
            const w = this.activeWaves[i];
            const prevR = w.radius;
            w.radius += w.speed * dt;
            w.sphere.scale.setScalar(w.radius);

            const lifeFrac = Math.min(1, w.radius / w.maxRadius);
            if (w.sphere.material.uniforms) {
                w.sphere.material.uniforms.uTime.value = this.time;
                w.sphere.material.uniforms.uOpacity.value = Math.max(0, 0.78 * (1 - lifeFrac * 0.92));
            } else {
                w.sphere.material.opacity = Math.max(0, 0.45 * (1 - lifeFrac));
            }

            if (shipPos && !w.hitTriggered) {
                const distToShip = shipPos.distanceTo(this.whiteDwarfPos);
                if (distToShip >= prevR - 250 && distToShip <= w.radius + 250) {
                    w.hitTriggered = true;
                    if (w.onHitPlayer) w.onHitPlayer(w);
                }
            }

            if (w.radius >= w.maxRadius) {
                this.group.remove(w.sphere);
                if (w.ring) this.group.remove(w.ring);
                this.activeWaves.splice(i, 1);
            }
        }
    }

    updateTowBeam(shipHitchPos, khyronClampPos) {
        if (!this.towRopeGroup) return;
        this.towRopeGroup.visible = !!this.towActive;
        if (!this.towActive) return;

        // Smooth physical 3D catenary sag between Milano aft clamp & Khyron nose clamp
        const mid = new THREE.Vector3().addVectors(shipHitchPos, khyronClampPos).multiplyScalar(0.5);
        const span = shipHitchPos.distanceTo(khyronClampPos);
        mid.y -= Math.min(7.5, span * 0.055);
        mid.x += Math.sin(this.time * 1.8) * 0.85;

        const n = this.towSegments.length;
        const pA = new THREE.Vector3();
        const pB = new THREE.Vector3();
        const evalQuad = (t, target) => {
            const omt = 1 - t;
            target.set(
                omt * omt * shipHitchPos.x + 2 * omt * t * mid.x + t * t * khyronClampPos.x,
                omt * omt * shipHitchPos.y + 2 * omt * t * mid.y + t * t * khyronClampPos.y,
                omt * omt * shipHitchPos.z + 2 * omt * t * mid.z + t * t * khyronClampPos.z
            );
        };

        for (let i = 0; i < n; i++) {
            const t0 = i / n;
            const t1 = (i + 1) / n;
            evalQuad(t0, pA);
            evalQuad(t1, pB);
            const seg = this.towSegments[i];
            const segLen = Math.max(0.5, pA.distanceTo(pB));
            seg.position.copy(pA).lerp(pB, 0.5);
            seg.lookAt(pB);
            seg.children[0].scale.z = segLen * 1.05;
        }

        if (this.towCouplerShip) {
            this.towCouplerShip.position.copy(shipHitchPos);
            this.towCouplerShip.lookAt(mid);
        }
        if (this.towCouplerKhyron) {
            this.towCouplerKhyron.position.copy(khyronClampPos);
            this.towCouplerKhyron.lookAt(mid);
        }
    }

    removeFromScene() {
        this.scene.remove(this.group);
    }
}
