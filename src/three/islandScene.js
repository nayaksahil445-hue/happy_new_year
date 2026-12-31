import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createBalloonTexture,
  createBrickTexture,
  createClockFaceTexture,
  createCountdownNumberTexture,
  createGlowTexture,
  createIslandFloorTexture,
  createMidnightSignTexture,
  createMonthPlaqueTexture,
  createPolaroidTexture,
} from './textures.js';
import { createBoyCharacter, createGingerCat, createGirlCharacter } from './characters.js';

const ISLAND_RADIUS = 14.5;
const ARCH_RADIUS = 12.6;
const BONFIRE_POS = new THREE.Vector3(-6.4, 0, 5.4);
const BONFIRE_LOG_POS = new THREE.Vector3(-7.7, 0, 6.7);
const BOAT_BASE_POS = new THREE.Vector3(16.6, -0.35, 3.8);

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

function heartPoint(t, scale = 1) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x: (x / 16) * scale, y: (y / 16) * scale };
}

export class IslandScene {
  constructor(container, config, callbacks = {}) {
    this.container = container;
    this.config = config;
    this.callbacks = callbacks;

    this.mode = 'explore'; // 'explore' | 'bonfire' | 'boat' | 'heart' | 'midnight'
    this.skyTarget = config.defaultScene === 'night' ? 1 : 0; // 0 = sunset, 1 = night
    this.skyMix = this.skyTarget;
    this.isEntered = false;

    this.time = 0;
    this.clock = new THREE.Clock();
    this.disposed = false;

    // Camera choreography
    this.camTargetPos = new THREE.Vector3(0, 7.2, 23.5);
    this.camTargetLook = new THREE.Vector3(0, 6.2, 0);
    this.isTransitioningCam = false;
    this.userDragging = false;

    // Couple walk state
    this.walkAngle = 0.08;
    this.coupleCenter = new THREE.Vector3(0, 0, 8.2);
    this.isHugging = false;

    // Midnight state
    this.midnightStage = 'idle'; // 'idle' | 'countdown' | 'finale'
    this.midnightTimer = 0;
    this.lastCountdownShown = 0;
    this.finaleProgress = 0;
    this.fireworkCooldown = 0;
    this.popupSent = false;

    // Dynamic collections
    this.archGroups = [];
    this.polaroidTextures = [];
    this.polaroidMeshes = [];
    this.heartFlyingCards = [];
    this.globeCards = [];
    this.fairyLights = [];
    this.fireworks = [];
    this.confetti = null;
    this.confettiData = [];
    this.clouds = [];
    this.skyDrawPoints = [];
    this.autoHeartActive = false;
    this.autoHeartT = 0;
    this.isDrawingSky = false;
    this.emberParticles = null;
    this.flameMeshes = [];
    this.shootingStars = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    // Shared glow sprite texture
    this.glowTex = createGlowTexture(
      'rgba(255,255,255,1)',
      'rgba(255,220,150,0.6)',
      'rgba(255,160,90,0)'
    );
    this.pinkGlowTex = createGlowTexture(
      'rgba(255,245,252,1)',
      'rgba(255,140,196,0.72)',
      'rgba(255,90,150,0)'
    );

    this.initRenderer();
    this.initScene();
    this.initSky();
    this.initLighting();
    this.initIsland();
    this.initClockTower();
    this.initMonthlyArches();
    this.initClouds();
    this.initBonfire();
    this.initBoat();
    this.initBalloon();
    this.initCharacters();
    this.initMidnightElements();
    this.initSkyDrawer();
    this.initConfetti();
    this.initEvents();

    this.animate = this.animate.bind(this);
    this.animate();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#d99aa8', 0.0068);

    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 58 : 48, aspect, 0.2, 260);
    this.camera.position.set(0, 7.2, aspect < 0.85 ? 27.5 : 23.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minPolarAngle = 0.22;
    this.controls.target.set(0, 6.2, 0);
    this.controls.addEventListener('start', () => {
      this.userDragging = true;
      this.isTransitioningCam = false;
    });
    this.controls.addEventListener('end', () => {
      this.userDragging = false;
    });
  }

  initSky() {
    // Dreamy shader dome smoothly blending Pink-Lavender Sunset <-> Deep Starry Night
    this.skyUniforms = {
      uMix: { value: this.skyMix },
      uTime: { value: 0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uMix;
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

          // Sunset gradient (lavender zenith -> dusty rose -> glowing peach horizon)
          vec3 sunTop = vec3(0.45, 0.44, 0.72);
          vec3 sunMid = vec3(0.88, 0.60, 0.70);
          vec3 sunLow = vec3(1.0, 0.80, 0.64);
          vec3 sunsetCol = mix(sunLow, sunMid, smoothstep(0.32, 0.56, h));
          sunsetCol = mix(sunsetCol, sunTop, smoothstep(0.56, 0.92, h));

          // Starry night gradient (deep indigo -> royal blue -> soft violet glow)
          vec3 nightTop = vec3(0.03, 0.04, 0.16);
          vec3 nightMid = vec3(0.07, 0.10, 0.30);
          vec3 nightLow = vec3(0.18, 0.13, 0.34);
          vec3 nightCol = mix(nightLow, nightMid, smoothstep(0.30, 0.55, h));
          nightCol = mix(nightCol, nightTop, smoothstep(0.55, 0.94, h));

          vec3 col = mix(sunsetCol, nightCol, uMix);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 24), skyMat);
    this.scene.add(skyDome);

    // Twinkling stars (fade in smoothly during night & midnight!)
    const starCount = 1100;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const r = 82 + Math.random() * 58;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.85 + 0.08);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      colors[i * 3] = tint > 0.7 ? 1 : 0.9;
      colors[i * 3 + 1] = tint > 0.4 ? 0.95 : 0.85;
      colors[i * 3 + 2] = tint > 0.7 ? 0.8 : 1;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.starMat = new THREE.PointsMaterial({
      size: 0.9,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);
  }

  initLighting() {
    this.hemiLight = new THREE.HemisphereLight('#ffe3d4', '#725d8a', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffd7b0', 1.65);
    this.sunLight.position.set(18, 28, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.camera.left = -20;
    this.sunLight.shadow.camera.right = 20;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -16;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Subtle cool rim light from behind
    this.rimLight = new THREE.DirectionalLight('#9ab2ff', 0.55);
    this.rimLight.position.set(-18, 14, -18);
    this.scene.add(this.rimLight);

    // Warm tower glow
    this.towerLight = new THREE.PointLight('#ffcb75', 22, 34, 1.5);
    this.towerLight.position.set(0, 12.2, 3.6);
    this.scene.add(this.towerLight);
  }

  initIsland() {
    const islandGroup = new THREE.Group();

    // Main circular clock-face floor
    const floorTex = createIslandFloorTexture();
    const topGeo = new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS * 0.99, 0.7, 64);
    const sideMat = new THREE.MeshStandardMaterial({ color: '#d8b48c', roughness: 0.78 });
    const topMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7, metalness: 0.05 });
    const floor = new THREE.Mesh(topGeo, [sideMat, topMat, sideMat]);
    floor.position.y = -0.35;
    floor.receiveShadow = true;
    islandGroup.add(floor);

    // Floating rocky sandstone underside
    const underMat = new THREE.MeshStandardMaterial({ color: '#9c787c', roughness: 0.92, flatShading: true });
    const under = new THREE.Mesh(new THREE.ConeGeometry(ISLAND_RADIUS * 0.97, 7.6, 22), underMat);
    under.rotation.x = Math.PI;
    under.position.y = -4.5;
    islandGroup.add(under);

    // Golden outer trim ring
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e5be75', metalness: 0.5, roughness: 0.35 });
    const edgeRing = new THREE.Mesh(new THREE.TorusGeometry(ISLAND_RADIUS - 0.12, 0.18, 12, 72), trimMat);
    edgeRing.rotation.x = Math.PI / 2;
    edgeRing.position.y = 0.02;
    islandGroup.add(edgeRing);

    // Elegant balustrade railing around island perimeter
    const railMat = new THREE.MeshStandardMaterial({ color: '#f0e2d0', roughness: 0.62 });
    const railTop = new THREE.Mesh(new THREE.TorusGeometry(13.8, 0.13, 10, 72), railMat);
    railTop.rotation.x = Math.PI / 2;
    railTop.position.y = 1.05;
    islandGroup.add(railTop);

    const railMid = new THREE.Mesh(new THREE.TorusGeometry(13.8, 0.07, 8, 72), trimMat);
    railMid.rotation.x = Math.PI / 2;
    railMid.position.y = 0.52;
    islandGroup.add(railMid);

    // Balusters
    const balGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.02, 8);
    for (let i = 0; i < 60; i += 1) {
      const a = (i / 60) * Math.PI * 2;
      const b = new THREE.Mesh(balGeo, railMat);
      b.position.set(Math.cos(a) * 13.8, 0.52, Math.sin(a) * 13.8);
      islandGroup.add(b);
    }

    // 12 warm lantern posts around the edge
    const lanternMat = new THREE.MeshBasicMaterial({ color: '#ffe5a3' });
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.45, 8), trimMat);
      post.position.set(Math.cos(a) * 13.8, 0.72, Math.sin(a) * 13.8);
      islandGroup.add(post);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), lanternMat);
      orb.position.set(Math.cos(a) * 13.8, 1.56, Math.sin(a) * 13.8);
      islandGroup.add(orb);

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: '#ffd285',
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.position.copy(orb.position);
      sprite.scale.set(1.2, 1.2, 1);
      islandGroup.add(sprite);
    }

    this.scene.add(islandGroup);
  }

  initClockTower() {
    this.towerGroup = new THREE.Group();
    const brickTex = createBrickTexture();
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.8 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: '#edd7bc', roughness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#3b3754', roughness: 0.62, metalness: 0.18 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e8c16d', metalness: 0.65, roughness: 0.25 });
    const winGlowMat = new THREE.MeshBasicMaterial({ color: '#ffd98e' });

    // Base plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 4.8), stoneTrimMat);
    plinth.position.y = 0.7;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.towerGroup.add(plinth);

    // Lower brick shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.6, 7.2, 3.6), brickMat);
    shaft.position.y = 5.0;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    this.towerGroup.add(shaft);

    // Glowing arched windows on all 4 sides
    const archWinGeo = new THREE.BoxGeometry(0.86, 1.9, 0.14);
    for (let s = 0; s < 4; s += 1) {
      const wg = new THREE.Group();
      wg.rotation.y = (s * Math.PI) / 2;

      const win = new THREE.Mesh(archWinGeo, winGlowMat);
      win.position.set(0, 4.6, 1.8);
      wg.add(win);

      const archTop = new THREE.Mesh(new THREE.CircleGeometry(0.43, 18), winGlowMat);
      archTop.position.set(0, 5.55, 1.875);
      wg.add(archTop);

      // Mullion cross
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, 0.18), roofMat);
      vBar.position.set(0, 4.8, 1.82);
      wg.add(vBar);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.18), roofMat);
      hBar.position.set(0, 4.8, 1.82);
      wg.add(hBar);

      // Frame sill
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.3), stoneTrimMat);
      sill.position.set(0, 3.62, 1.86);
      wg.add(sill);

      this.towerGroup.add(wg);
    }

    // Mid cornice band
    const midCornice = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 4.2), stoneTrimMat);
    midCornice.position.y = 8.65;
    midCornice.castShadow = true;
    this.towerGroup.add(midCornice);

    // Clock box housing
    const clockBox = new THREE.Mesh(new THREE.BoxGeometry(3.85, 3.6, 3.85), brickMat);
    clockBox.position.y = 10.6;
    clockBox.castShadow = true;
    this.towerGroup.add(clockBox);

    // Corner decorative pilasters
    [-1.88, 1.88].forEach((x) => {
      [-1.88, 1.88].forEach((z) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.7, 0.4), stoneTrimMat);
        pil.position.set(x, 10.6, z);
        this.towerGroup.add(pil);
      });
    });

    // 4 illuminated clock faces with animated hands!
    const faceTex = createClockFaceTexture();
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
    this.clockHands = [];
    for (let s = 0; s < 4; s += 1) {
      const fg = new THREE.Group();
      fg.position.y = 10.6;
      fg.rotation.y = (s * Math.PI) / 2;

      const dial = new THREE.Mesh(new THREE.CircleGeometry(1.38, 36), faceMat);
      dial.position.z = 1.98;
      fg.add(dial);

      // Center pin
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12),
        new THREE.MeshBasicMaterial({ color: '#2b180c' })
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.z = 2.02;
      fg.add(pin);

      // Hour hand
      const hourPivot = new THREE.Group();
      hourPivot.position.z = 2.02;
      const hBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.72, 0.04),
        new THREE.MeshBasicMaterial({ color: '#22140c' })
      );
      hBar.position.y = 0.3;
      hourPivot.add(hBar);
      fg.add(hourPivot);

      // Minute hand
      const minPivot = new THREE.Group();
      minPivot.position.z = 2.05;
      const mBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 1.05, 0.04),
        new THREE.MeshBasicMaterial({ color: '#22140c' })
      );
      mBar.position.y = 0.45;
      minPivot.add(mBar);
      fg.add(minPivot);

      // Seconds hand (gold/crimson)
      const secPivot = new THREE.Group();
      secPivot.position.z = 2.08;
      const sBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 1.12, 0.03),
        new THREE.MeshBasicMaterial({ color: '#c43b3b' })
      );
      sBar.position.y = 0.46;
      secPivot.add(sBar);
      fg.add(secPivot);

      this.clockHands.push({ hourPivot, minPivot, secPivot });
      this.towerGroup.add(fg);
    }

    // Upper cornice
    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.42, 4.5), stoneTrimMat);
    topCornice.position.y = 12.55;
    this.towerGroup.add(topCornice);

    // Pyramidal sloped roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.75, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 14.12;
    roof.castShadow = true;
    this.towerGroup.add(roof);

    // Cupola lantern above roof
    const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.25, 16), stoneTrimMat);
    cupolaBase.position.y = 15.35;
    this.towerGroup.add(cupolaBase);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.25, 8), goldMat);
      col.position.set(Math.cos(a) * 0.78, 16.05, Math.sin(a) * 0.78);
      this.towerGroup.add(col);
    }
    const cupolaCap = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
    cupolaCap.position.y = 16.65;
    this.towerGroup.add(cupolaCap);

    // Golden spire holding the spinning Photo Globe!
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.4, 10), goldMat);
    spire.position.y = 17.6;
    this.towerGroup.add(spire);

    // Fairy string lights draped along both cornices (extra bright at midnight!)
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
    [
      { y: 8.48, half: 2.18, count: 8 },
      { y: 12.38, half: 2.34, count: 9 },
      { y: 14.95, half: 1.35, count: 5 },
    ].forEach((tier) => {
      for (let side = 0; side < 4; side += 1) {
        const g = new THREE.Group();
        g.rotation.y = (side * Math.PI) / 2;
        for (let i = 0; i <= tier.count; i += 1) {
          const t = i / tier.count;
          const x = -tier.half + t * tier.half * 2;
          const sag = Math.sin(t * Math.PI) * 0.28;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bulbMat);
          bulb.position.set(x, tier.y - sag, tier.half);
          g.add(bulb);

          const glow = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.glowTex,
              color: '#ffdb8a',
              transparent: true,
              opacity: 0.72,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          glow.position.copy(bulb.position);
          glow.scale.set(0.75, 0.75, 1);
          g.add(glow);
          this.fairyLights.push({ glow, baseOpacity: 0.65, phase: Math.random() * Math.PI * 2 });
        }
        this.towerGroup.add(g);
      }
    });

    this.scene.add(this.towerGroup);
  }

  initMonthlyArches() {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#f0dec9', roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e2bb6e', metalness: 0.55, roughness: 0.32 });
    const cordMat = new THREE.MeshBasicMaterial({ color: '#c89d54' });

    this.archGroups = [];
    this.polaroidTextures = [];
    this.polaroidMeshes = [];

    for (let i = 0; i < 12; i += 1) {
      const mem = this.config.memories[i];
      // Offset by 15 degrees so front +Z view stays completely open!
      const angle = ((i + 0.5) / 12) * Math.PI * 2 + Math.PI / 2;
      const arch = new THREE.Group();
      arch.position.set(Math.cos(angle) * ARCH_RADIUS, 0, Math.sin(angle) * ARCH_RADIUS);
      // Face toward island center
      arch.rotation.y = -angle - Math.PI / 2;

      // Two sandstone pillars
      [-1.35, 1.35].forEach((x) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.05, 12), stoneMat);
        pillar.position.set(x, 1.52, 0);
        pillar.castShadow = true;
        arch.add(pillar);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.56), goldMat);
        cap.position.set(x, 3.12, 0);
        arch.add(cap);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.28, 0.58), goldMat);
        base.position.set(x, 0.14, 0);
        arch.add(base);
      });

      // Curved semicircular archway
      const curve = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.19, 12, 28, Math.PI),
        stoneMat
      );
      curve.position.y = 3.15;
      curve.castShadow = true;
      arch.add(curve);

      // Wooden Month Plaque (`JAN`..`DEC`) on top of arch
      const plaqueTex = createMonthPlaqueTexture(mem.month);
      const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.55 });
      const plaqueSide = new THREE.MeshStandardMaterial({ color: '#7a4b21', roughness: 0.8 });
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.62, 0.18),
        [plaqueSide, plaqueSide, plaqueSide, plaqueSide, plaqueMat, plaqueMat]
      );
      plaque.position.set(0, 4.72, 0);
      plaque.castShadow = true;
      arch.add(plaque);

      // Hanging Polaroid swing pivot
      const swing = new THREE.Group();
      swing.position.set(0, 4.35, 0);

      [-0.58, 0.58].forEach((x) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 6), cordMat);
        cord.position.set(x, -0.45, 0);
        swing.add(cord);
      });

      const polTex = createPolaroidTexture(mem);
      this.polaroidTextures.push(polTex);

      const cardMat = new THREE.MeshStandardMaterial({
        map: polTex,
        roughness: 0.45,
        side: THREE.DoubleSide,
      });
      const card = new THREE.Mesh(new THREE.BoxGeometry(1.82, 2.18, 0.05), [
        stoneMat,
        stoneMat,
        stoneMat,
        stoneMat,
        cardMat,
        cardMat,
      ]);
      card.position.set(0, -1.9, 0);
      card.userData = { monthIndex: i, type: 'polaroid' };
      card.castShadow = true;
      swing.add(card);
      this.polaroidMeshes.push(card);

      arch.add(swing);
      arch.userData = { swing, phase: i * 0.55, angle, monthIndex: i };
      this.scene.add(arch);
      this.archGroups.push(arch);
    }

    // Load any custom user images already stored
    this.refreshAllMemoryTextures();
  }

  refreshAllMemoryTextures() {
    this.config.memories.forEach((mem, i) => {
      if (mem.imageData) {
        const img = new Image();
        img.onload = () => {
          this.applyMemoryTexture(i, mem, img);
        };
        img.src = mem.imageData;
      } else {
        this.applyMemoryTexture(i, mem, null);
      }
    });
  }

  applyMemoryTexture(index, mem, img) {
    const newTex = createPolaroidTexture(mem, img);
    const oldTex = this.polaroidTextures[index];
    this.polaroidTextures[index] = newTex;

    const card = this.polaroidMeshes[index];
    if (card && Array.isArray(card.material)) {
      card.material[4].map = newTex;
      card.material[4].needsUpdate = true;
      card.material[5].map = newTex;
      card.material[5].needsUpdate = true;
    }

    if (this.globeCards[index]) {
      this.globeCards[index].material.map = newTex;
      this.globeCards[index].material.needsUpdate = true;
    }

    // Update heart collage cards (some map cyclically to cover 18 heart slots!)
    this.heartFlyingCards.forEach((hc) => {
      if (hc.monthIndex === index) {
        hc.mesh.material.map = newTex;
        hc.mesh.material.needsUpdate = true;
      }
    });

    if (oldTex) oldTex.dispose();
  }

  initClouds() {
    const cloudMatSunset = new THREE.MeshStandardMaterial({
      color: '#ffdfe0',
      roughness: 0.95,
      emissive: '#f5b0b6',
      emissiveIntensity: 0.14,
    });
    this.cloudMat = cloudMatSunset;

    const puffGeo = new THREE.SphereGeometry(1, 14, 12);
    for (let i = 0; i < 34; i += 1) {
      const g = new THREE.Group();
      const angle = (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const dist = 16.5 + Math.random() * 28;
      const y = -5.5 + (Math.random() - 0.5) * 6.5 - (dist > 28 ? 1.5 : 0);

      const puffs = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < puffs; p += 1) {
        const m = new THREE.Mesh(puffGeo, cloudMatSunset);
        const s = 2.6 + Math.random() * 3.2;
        m.scale.set(s * 1.35, s * 0.65, s * 1.15);
        m.position.set((p - puffs / 2) * 3.2, Math.random() * 0.9, (Math.random() - 0.5) * 2.2);
        g.add(m);
      }

      g.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
      g.userData = { angle, dist, baseY: y, speed: 0.008 + Math.random() * 0.012, phase: Math.random() * Math.PI * 2 };
      this.scene.add(g);
      this.clouds.push(g);
    }

    // Soft clouds directly under the boat
    const boatCloud = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const p = new THREE.Mesh(puffGeo, cloudMatSunset);
      p.scale.set(3.1, 0.9, 2.4);
      p.position.set(BOAT_BASE_POS.x + (i - 1.5) * 1.9, -1.25, BOAT_BASE_POS.z + (i % 2) * 0.8);
      boatCloud.add(p);
    }
    this.scene.add(boatCloud);
  }

  initBonfire() {
    const group = new THREE.Group();
    group.position.copy(BONFIRE_POS);

    // Ring of warm stones
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#7d7379', roughness: 0.9 });
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat);
      rock.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
      rock.scale.set(1.15, 0.72, 1.0);
      rock.castShadow = true;
      group.add(rock);
    }

    // Crossed firewood logs
    const woodMat = new THREE.MeshStandardMaterial({ color: '#5c3b24', roughness: 0.92 });
    for (let i = 0; i < 3; i += 1) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 8), woodMat);
      log.position.y = 0.25;
      log.rotation.z = Math.PI / 2.6;
      log.rotation.y = (i / 3) * Math.PI;
      log.castShadow = true;
      group.add(log);
    }

    // Layered glowing campfire flames
    const flameColors = ['#ff5500', '#ff9e00', '#fff09c'];
    this.flameMeshes = flameColors.map((col, idx) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(0.48 - idx * 0.13, 1.25 - idx * 0.2, 10),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 - idx * 0.12 })
      );
      m.position.y = 0.65 + idx * 0.08;
      group.add(m);
      return m;
    });

    // Warm bonfire point light
    this.bonfireLight = new THREE.PointLight('#ff923b', 14, 14, 1.6);
    this.bonfireLight.position.set(0, 1.3, 0);
    group.add(this.bonfireLight);

    // Floating embers
    const emberCount = 28;
    const ePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i += 1) {
      ePos[i * 3] = (Math.random() - 0.5) * 0.9;
      ePos[i * 3 + 1] = Math.random() * 2.4;
      ePos[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    this.emberParticles = new THREE.Points(
      eGeo,
      new THREE.PointsMaterial({
        size: 0.18,
        map: this.glowTex,
        color: '#ffbe55',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    group.add(this.emberParticles);

    // Sitting log facing the bonfire (perpendicular to vector from fire to log)
    const sitLog = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 2.7, 12), woodMat);
    sitLog.rotation.z = Math.PI / 2;
    sitLog.rotation.y = -Math.PI / 4;
    sitLog.position.set(
      BONFIRE_LOG_POS.x - BONFIRE_POS.x,
      0.32,
      BONFIRE_LOG_POS.z - BONFIRE_POS.z
    );
    sitLog.castShadow = true;
    sitLog.receiveShadow = true;
    group.add(sitLog);

    this.scene.add(group);
  }

  initBoat() {
    this.boatGroup = new THREE.Group();
    this.boatGroup.position.copy(BOAT_BASE_POS);
    this.boatGroup.rotation.y = -0.35;

    const hullMat = new THREE.MeshStandardMaterial({ color: '#9c6639', roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e6b86a', roughness: 0.4, metalness: 0.3 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#c44569', roughness: 0.85 });

    // Wooden boat body (stretched tapered sphere/box shell)
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.78, 1.8), hullMat);
    hull.position.y = 0.28;
    hull.castShadow = true;
    this.boatGroup.add(hull);

    // Pointed bow & stern
    [-2.15, 2.15].forEach((x) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.25, 4), hullMat);
      tip.rotation.z = x > 0 ? -Math.PI / 2 : Math.PI / 2;
      tip.rotation.x = Math.PI / 4;
      tip.scale.set(0.65, 1.0, 1.35);
      tip.position.set(x, 0.45, 0);
      this.boatGroup.add(tip);
    });

    // Rim rails
    const rim = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 1.9), trimMat);
    rim.position.y = 0.7;
    this.boatGroup.add(rim);

    // Cozy red-rose bench cushion
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, 1.35), cushionMat);
    cushion.position.set(0, 0.45, 0);
    this.boatGroup.add(cushion);

    // Cute bow lantern
    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), trimMat);
    lanternPost.position.set(2.3, 1.25, 0);
    this.boatGroup.add(lanternPost);
    const lanternOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ffe5a3' })
    );
    lanternOrb.position.set(2.3, 1.82, 0);
    this.boatGroup.add(lanternOrb);
    const lGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#ffd075',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lGlow.position.copy(lanternOrb.position);
    lGlow.scale.set(1.4, 1.4, 1);
    this.boatGroup.add(lGlow);

    this.scene.add(this.boatGroup);
  }

  initBalloon() {
    this.balloonGroup = new THREE.Group();
    this.balloonGroup.position.set(-19.5, 11.2, -5.5);

    const balloonMat = new THREE.MeshStandardMaterial({
      map: createBalloonTexture(),
      roughness: 0.7,
    });
    const env = new THREE.Mesh(new THREE.SphereGeometry(3.0, 28, 22), balloonMat);
    env.scale.set(1, 1.15, 1);
    this.balloonGroup.add(env);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.8, 1.1, 18), balloonMat);
    neck.position.y = -3.1;
    this.balloonGroup.add(neck);

    // Ropes
    const ropeMat = new THREE.MeshBasicMaterial({ color: '#5c4028' });
    [-0.5, 0.5].forEach((x) => {
      [-0.5, 0.5].forEach((z) => {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 6), ropeMat);
        rope.position.set(x * 1.1, -4.35, z * 1.1);
        this.balloonGroup.add(rope);
      });
    });

    // Wicker basket
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color: '#a46f3d', roughness: 0.9 })
    );
    basket.position.y = -5.4;
    this.balloonGroup.add(basket);

    // Warm burner glow inside mouth
    const burner = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#ffbe6b',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    burner.position.y = -3.65;
    burner.scale.set(2.2, 2.2, 1);
    this.balloonGroup.add(burner);

    this.scene.add(this.balloonGroup);
  }

  initCharacters() {
    this.boy = createBoyCharacter(this.config);
    this.girl = createGirlCharacter(this.config);
    this.cat = createGingerCat();

    this.scene.add(this.boy.root);
    this.scene.add(this.girl.root);
    this.scene.add(this.cat.root);
    this.cat.root.visible = this.config.showCat !== false;

    this.positionCoupleStanding(this.coupleCenter, Math.PI);
  }

  positionCoupleStanding(center, yaw = Math.PI) {
    const dirX = Math.cos(yaw);
    const dirZ = -Math.sin(yaw);
    this.boy.root.position.set(center.x + dirX * 0.48, 0, center.z + dirZ * 0.48);
    this.girl.root.position.set(center.x - dirX * 0.48, 0, center.z - dirZ * 0.48);
    this.boy.root.rotation.y = yaw;
    this.girl.root.rotation.y = yaw;
  }

  initMidnightElements() {
    // 1. Rotating Photo Globe perched atop the clock tower spire
    this.globeGroup = new THREE.Group();
    this.globeGroup.position.set(0, 19.3, 0);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.78, 22, 18),
      new THREE.MeshStandardMaterial({
        color: '#ffe29a',
        emissive: '#ffb84d',
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.25,
        roughness: 0.2,
      })
    );
    this.globeGroup.add(core);

    // Golden meridian rings
    const ringMat = new THREE.MeshBasicMaterial({ color: '#f3cf7a', transparent: true, opacity: 0.6 });
    [0, Math.PI / 3, (2 * Math.PI) / 3].forEach((rotY) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.03, 6, 36), ringMat);
      ring.rotation.y = rotY;
      this.globeGroup.add(ring);
    });

    this.globeCards = [];
    for (let i = 0; i < 12; i += 1) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 12);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.98;
      const mat = new THREE.MeshBasicMaterial({
        map: this.polaroidTextures[i],
        side: THREE.DoubleSide,
      });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.04), mat);
      card.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
      card.lookAt(card.position.clone().multiplyScalar(2));
      this.globeGroup.add(card);
      this.globeCards.push(card);
    }

    const globeHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#ffd98a',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    globeHalo.scale.set(7.8, 7.8, 1);
    this.globeGroup.add(globeHalo);
    this.scene.add(this.globeGroup);

    // 2. Flying Heart Collage Polaroid cards (hidden until midnight finale!)
    // 18 slots arranged along a crisp lush heart framing the clock tower!
    const heartSlots = 18;
    this.heartGroup = new THREE.Group();
    this.heartFlyingCards = [];
    for (let i = 0; i < heartSlots; i += 1) {
      const t = (i / heartSlots) * Math.PI * 2;
      const pt = heartPoint(t, 6.9);
      const monthIndex = i % 12;
      const mat = new THREE.MeshBasicMaterial({
        map: this.polaroidTextures[monthIndex],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.1), mat);
      card.visible = false;
      const targetPos = new THREE.Vector3(pt.x, 12.6 + pt.y * 0.92, 2.55 + Math.sin(t * 2) * 0.25);
      const startPos = new THREE.Vector3(0, 19.3, 0);
      this.heartGroup.add(card);
      this.heartFlyingCards.push({
        mesh: card,
        monthIndex,
        startPos,
        targetPos,
        rotZ: Math.sin(t) * 0.14,
        phase: i * 0.4,
      });
    }

    // Glowing outline heart spark ring around the collage
    const outlinePts = [];
    for (let i = 0; i <= 90; i += 1) {
      const p = heartPoint((i / 90) * Math.PI * 2, 7.35);
      outlinePts.push(new THREE.Vector3(p.x, 12.6 + p.y * 0.92, 2.2));
    }
    this.heartOutline = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(outlinePts),
      new THREE.LineBasicMaterial({
        color: '#ff96c0',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      })
    );
    this.heartGroup.add(this.heartOutline);
    this.scene.add(this.heartGroup);

    // 3. Glowing "2027 • Partner1 ♥ Partner2" sign above the heart!
    this.midnightSignTex = createMidnightSignTexture(
      this.config.year,
      this.config.partner1,
      this.config.partner2
    );
    this.midnightSignMat = new THREE.SpriteMaterial({
      map: this.midnightSignTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.midnightSign = new THREE.Sprite(this.midnightSignMat);
    this.midnightSign.position.set(0, 21.1, 2.4);
    this.midnightSign.scale.set(14.5, 4.8, 1);
    this.midnightSign.visible = false;
    this.scene.add(this.midnightSign);

    // 4. Countdown glowing sprite (5..1)
    this.countdownSpriteMat = new THREE.SpriteMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.countdownSprite = new THREE.Sprite(this.countdownSpriteMat);
    this.countdownSprite.position.set(0, 17.5, 4.2);
    this.countdownSprite.scale.set(8.2, 8.2, 1);
    this.countdownSprite.visible = false;
    this.scene.add(this.countdownSprite);
  }

  initSkyDrawer() {
    // Invisible drawing plane behind tower facing camera for sky heart drawing
    this.skyDrawPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 22),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    this.skyDrawPlane.position.set(0, 13.5, -14);
    this.scene.add(this.skyDrawPlane);

    this.skyDrawGroup = new THREE.Group();
    this.scene.add(this.skyDrawGroup);
  }

  spawnSkySpark(pos, color = '#fff0b8', scale = 1.15) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: color === '#ff7fb5' ? this.pinkGlowTex : this.glowTex,
        color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.position.copy(pos);
    sprite.scale.set(scale, scale, 1);
    this.skyDrawGroup.add(sprite);
    this.skyDrawPoints.push({ sprite, age: 0, maxAge: 6.5, baseScale: scale });
  }

  autoDrawHeart() {
    this.autoHeartActive = true;
    this.autoHeartT = 0;
  }

  clearSkyDrawing() {
    this.skyDrawPoints.forEach((p) => {
      this.skyDrawGroup.remove(p.sprite);
      p.sprite.material.dispose();
    });
    this.skyDrawPoints = [];
  }

  initConfetti() {
    const count = 240;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#ffd166'),
      new THREE.Color('#ff6b9d'),
      new THREE.Color('#9be7ff'),
      new THREE.Color('#c792ff'),
      new THREE.Color('#fff5d6'),
    ];
    this.confettiData = [];
    for (let i = 0; i < count; i += 1) {
      const c = palette[i % palette.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = 8 + Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
      this.confettiData.push({
        vy: 1.8 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 1.4,
        phase: Math.random() * Math.PI * 2,
      });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.confetti = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.42,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.scene.add(this.confetti);
  }

  spawnFirework(isHeart = false) {
    const origin = new THREE.Vector3(
      (Math.random() - 0.5) * 26,
      14 + Math.random() * 11,
      -5 - Math.random() * 10
    );
    const colors = ['#ffd166', '#ff6fa5', '#9ee6ff', '#d4a1ff', '#ff9f68'];
    const color = new THREE.Color(colors[Math.floor(Math.random() * colors.length)]);
    const count = isHeart ? 56 : 70;
    const positions = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;
      if (isHeart) {
        const t = (i / count) * Math.PI * 2;
        const hp = heartPoint(t, 6.2 + Math.random() * 0.8);
        velocities.push(new THREE.Vector3(hp.x, hp.y, (Math.random() - 0.5) * 0.8));
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 3.5 + Math.random() * 4.8;
        velocities.push(
          new THREE.Vector3(
            speed * Math.sin(phi) * Math.cos(theta),
            speed * Math.cos(phi),
            speed * Math.sin(phi) * Math.sin(theta)
          )
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: isHeart ? 0.9 : 0.72,
      map: isHeart ? this.pinkGlowTex : this.glowTex,
      color: isHeart ? '#ff79b0' : color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.fireworks.push({ points, velocities, age: 0, maxAge: 2.1 + Math.random() * 0.7, isHeart });
    if (this.callbacks.onFirework) this.callbacks.onFirework();
  }

  initEvents() {
    this.onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.fov = this.camera.aspect < 0.85 ? 58 : 48;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;

    this.onPointerDown = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.mode === 'heart') {
        this.isDrawingSky = true;
        this.controls.enabled = false;
        this.tryDrawSkyAtPointer();
        return;
      }

      // Check Polaroid click
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.polaroidMeshes, false);
      if (hits.length > 0 && this.callbacks.onSelectMonth) {
        const idx = hits[0].object.userData.monthIndex;
        this.callbacks.onSelectMonth(idx);
      }
    };

    this.onPointerMove = (e) => {
      if (!this.isDrawingSky || this.mode !== 'heart') return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.tryDrawSkyAtPointer();
    };

    this.onPointerUp = () => {
      if (this.isDrawingSky) {
        this.isDrawingSky = false;
        this.controls.enabled = true;
      }
    };

    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  tryDrawSkyAtPointer() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.skyDrawPlane, false);
    if (hits.length > 0) {
      const p = hits[0].point.clone();
      this.spawnSkySpark(p, Math.random() > 0.35 ? '#fff2b8' : '#ff7fb5', 1.15);
      if (Math.random() > 0.65 && this.callbacks.onSparkle) {
        this.callbacks.onSparkle();
      }
    }
  }

  setEntered(entered) {
    this.isEntered = entered;
    if (entered) {
      this.setMode('explore');
    }
  }

  setSkyMood(mood) {
    this.skyTarget = mood === 'night' ? 1 : 0;
  }

  setMode(mode) {
    this.mode = mode;
    this.controls.enabled = true;
    this.isDrawingSky = false;

    // Reset marshmallow sticks unless bonfire
    const showSticks = mode === 'bonfire';
    this.boy.leftArm.stick.visible = false;
    this.boy.rightArm.stick.visible = showSticks;
    this.girl.leftArm.stick.visible = showSticks;
    this.girl.rightArm.stick.visible = false;

    if (mode !== 'midnight') {
      this.isHugging = false;
      this.midnightStage = 'idle';
      this.countdownSprite.visible = false;
      this.resetHeartCollage();
    }

    const portrait = this.camera.aspect < 0.85;

    if (mode === 'explore') {
      this.setCameraGoal(
        new THREE.Vector3(0, 7.2, portrait ? 27.5 : 22.8),
        new THREE.Vector3(0, 6.2, 0)
      );
    } else if (mode === 'bonfire') {
      this.setCameraGoal(
        new THREE.Vector3(-2.6, 3.0, 9.8),
        new THREE.Vector3(-7.0, 1.35, 5.9)
      );
    } else if (mode === 'boat') {
      this.setCameraGoal(
        new THREE.Vector3(21.4, 3.0, 9.2),
        new THREE.Vector3(16.5, 1.0, 3.9)
      );
    } else if (mode === 'heart') {
      this.setCameraGoal(
        new THREE.Vector3(0, 4.4, portrait ? 24 : 18.5),
        new THREE.Vector3(0, 12.2, -10)
      );
      this.autoDrawHeart();
    } else if (mode === 'midnight') {
      this.startMidnight();
    }
  }

  focusMonth(index) {
    const arch = this.archGroups[index];
    if (!arch) return;
    const angle = arch.userData.angle;
    const inDist = ARCH_RADIUS - 5.2;
    const camPos = new THREE.Vector3(Math.cos(angle) * inDist, 3.3, Math.sin(angle) * inDist);
    const lookPos = new THREE.Vector3(Math.cos(angle) * ARCH_RADIUS, 2.7, Math.sin(angle) * ARCH_RADIUS);
    this.setCameraGoal(camPos, lookPos);
  }

  setCameraGoal(pos, look) {
    this.camTargetPos.copy(pos);
    this.camTargetLook.copy(look);
    this.isTransitioningCam = true;
  }

  startMidnight() {
    this.mode = 'midnight';
    this.skyTarget = 1;
    this.midnightStage = 'countdown';
    this.midnightTimer = 0;
    this.lastCountdownShown = 0;
    this.finaleProgress = 0;
    this.popupSent = false;
    this.isHugging = false;

    this.resetHeartCollage();
    this.midnightSign.visible = false;
    this.midnightSignMat.opacity = 0;
    this.globeGroup.visible = true;
    this.globeGroup.scale.set(1, 1, 1);

    const portrait = this.camera.aspect < 0.85;
    this.setCameraGoal(
      new THREE.Vector3(0, 4.2, portrait ? 26.5 : 21.8),
      new THREE.Vector3(0, 12.2, 0)
    );
  }

  resetHeartCollage() {
    this.heartFlyingCards.forEach((hc) => {
      hc.mesh.visible = false;
      hc.mesh.material.opacity = 0;
      hc.mesh.position.copy(hc.startPos);
    });
    this.heartOutline.material.opacity = 0;
    this.midnightSign.visible = false;
    this.midnightSignMat.opacity = 0;
    this.globeGroup.visible = true;
    this.globeGroup.scale.set(1, 1, 1);
    if (this.confetti) this.confetti.material.opacity = 0;
  }

  updateConfig(nextConfig) {
    const prev = this.config;
    this.config = nextConfig;

    // Outfit colors & cat visibility
    this.boy.shirtMat.color.set(nextConfig.boyShirtColor || '#6ea8e5');
    this.girl.dressMat.color.set(nextConfig.girlDressColor || '#ff7fa5');
    this.cat.root.visible = nextConfig.showCat !== false;

    // Update midnight neon sign if year or names changed
    if (
      prev.year !== nextConfig.year ||
      prev.partner1 !== nextConfig.partner1 ||
      prev.partner2 !== nextConfig.partner2
    ) {
      const old = this.midnightSignTex;
      this.midnightSignTex = createMidnightSignTexture(
        nextConfig.year,
        nextConfig.partner1,
        nextConfig.partner2
      );
      this.midnightSignMat.map = this.midnightSignTex;
      this.midnightSignMat.needsUpdate = true;
      if (old) old.dispose();
    }

    // Update any changed memory photos or captions
    nextConfig.memories.forEach((mem, i) => {
      const oldMem = prev.memories[i];
      if (!oldMem || oldMem.caption !== mem.caption || oldMem.imageData !== mem.imageData) {
        if (mem.imageData) {
          const img = new Image();
          img.onload = () => this.applyMemoryTexture(i, mem, img);
          img.src = mem.imageData;
        } else {
          this.applyMemoryTexture(i, mem, null);
        }
      }
    });
  }

  captureSnapshot() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  updateCharacters(dt) {
    const t = this.time;

    // Reset arm/leg base poses smoothly
    if (this.mode === 'bonfire') {
      // Sitting side-by-side on the log facing the bonfire
      const logAngle = Math.atan2(BONFIRE_POS.x - BONFIRE_LOG_POS.x, BONFIRE_POS.z - BONFIRE_LOG_POS.z);
      this.boy.root.position.set(BONFIRE_LOG_POS.x - 0.36, -0.02, BONFIRE_LOG_POS.z - 0.36);
      this.girl.root.position.set(BONFIRE_LOG_POS.x + 0.36, -0.02, BONFIRE_LOG_POS.z + 0.36);
      this.boy.root.rotation.y = logAngle;
      this.girl.root.rotation.y = logAngle;

      // Sitting legs bent forward toward the fire
      [this.boy, this.girl].forEach((ch) => {
        ch.leftLeg.rotation.x = -1.25;
        ch.rightLeg.rotation.x = -1.25;
        ch.body.position.y = Math.sin(t * 2.2) * 0.018;
      });
      this.boy.rightArm.pivot.rotation.set(-0.82 + Math.sin(t * 1.9) * 0.06, 0, -0.1);
      this.boy.leftArm.pivot.rotation.set(0, 0, 0.14);
      this.girl.leftArm.pivot.rotation.set(-0.82 + Math.cos(t * 1.9) * 0.06, 0, 0.1);
      this.girl.rightArm.pivot.rotation.set(0, 0, -0.14);
      this.boy.headGroup.rotation.x = 0.08;
      this.girl.headGroup.rotation.x = 0.08;

      this.cat.root.position.set(BONFIRE_LOG_POS.x + 1.05, 0, BONFIRE_LOG_POS.z + 0.95);
      this.cat.root.rotation.y = logAngle - 0.3;
      this.cat.tailPivot.rotation.z = Math.sin(t * 3.1) * 0.35;
      return;
    }

    if (this.mode === 'boat') {
      const bob = this.boatGroup.position.y;
      const by = this.boatGroup.rotation.y;
      const cx = this.boatGroup.position.x;
      const cz = this.boatGroup.position.z;
      // Offset side-by-side along boat's local Z (across width) facing the glowing bow (+X local)
      const sideX = Math.sin(by);
      const sideZ = Math.cos(by);
      this.boy.root.position.set(cx + sideX * 0.34, bob + 0.02, cz + sideZ * 0.34);
      this.girl.root.position.set(cx - sideX * 0.34, bob + 0.02, cz - sideZ * 0.34);
      this.boy.root.rotation.y = by + Math.PI * 0.5;
      this.girl.root.rotation.y = by + Math.PI * 0.5;

      [this.boy, this.girl].forEach((ch) => {
        ch.leftLeg.rotation.x = -1.25;
        ch.rightLeg.rotation.x = -1.25;
        ch.body.position.y = Math.sin(t * 1.8) * 0.02;
      });
      this.boy.rightArm.pivot.rotation.set(-0.22, 0, -0.35);
      this.girl.leftArm.pivot.rotation.set(-0.22, 0, 0.35);
      this.boy.headGroup.rotation.z = -0.12;
      this.girl.headGroup.rotation.z = 0.16;

      this.cat.root.position.set(cx + Math.cos(by) * 1.35, bob + 0.52, cz - Math.sin(by) * 1.35);
      this.cat.root.rotation.y = by - Math.PI * 0.5;
      this.cat.tailPivot.rotation.z = Math.sin(t * 3.5) * 0.35;
      return;
    }

    // Reset head tilts & legs from sitting
    this.boy.headGroup.rotation.z = 0;
    this.girl.headGroup.rotation.z = 0;

    if (this.mode === 'midnight' || this.mode === 'heart') {
      // Standing prominently at the south side looking up at the clock tower!
      this.coupleCenter.lerp(new THREE.Vector3(0, 0, 8.2), dt * 3);
      if (this.isHugging) {
        // Warm romantic midnight hug!
        this.boy.root.position.lerp(new THREE.Vector3(0.24, 0, 8.2), dt * 4);
        this.girl.root.position.lerp(new THREE.Vector3(-0.24, 0, 8.2), dt * 4);
        this.boy.root.rotation.y = THREE.MathUtils.lerp(this.boy.root.rotation.y, -Math.PI * 0.55, dt * 4);
        this.girl.root.rotation.y = THREE.MathUtils.lerp(this.girl.root.rotation.y, Math.PI * 0.55, dt * 4);

        this.boy.leftArm.pivot.rotation.set(-0.85, 0.35, 0.45);
        this.boy.rightArm.pivot.rotation.set(-0.95, -0.35, -0.45);
        this.girl.leftArm.pivot.rotation.set(-0.95, 0.35, 0.45);
        this.girl.rightArm.pivot.rotation.set(-0.85, -0.35, -0.45);
        this.boy.body.position.y = Math.sin(t * 2.5) * 0.02;
        this.girl.body.position.y = Math.sin(t * 2.5 + 0.5) * 0.02;
        this.boy.leftLeg.rotation.x = 0;
        this.boy.rightLeg.rotation.x = 0;
        this.girl.leftLeg.rotation.x = 0;
        this.girl.rightLeg.rotation.x = 0;
      } else {
        this.boy.root.position.lerp(new THREE.Vector3(0.46, 0, 8.2), dt * 3.5);
        this.girl.root.position.lerp(new THREE.Vector3(-0.46, 0, 8.2), dt * 3.5);
        this.boy.root.rotation.y = THREE.MathUtils.lerp(this.boy.root.rotation.y, Math.PI, dt * 3.5);
        this.girl.root.rotation.y = THREE.MathUtils.lerp(this.girl.root.rotation.y, Math.PI, dt * 3.5);
        // Holding inner hands looking up!
        this.boy.leftArm.pivot.rotation.set(0, 0, 0.36);
        this.boy.rightArm.pivot.rotation.set(0, 0, -0.1);
        this.girl.rightArm.pivot.rotation.set(0, 0, -0.36);
        this.girl.leftArm.pivot.rotation.set(0, 0, 0.1);
        this.boy.headGroup.rotation.x = -0.38;
        this.girl.headGroup.rotation.x = -0.38;
        this.boy.leftLeg.rotation.x = 0;
        this.boy.rightLeg.rotation.x = 0;
        this.girl.leftLeg.rotation.x = 0;
        this.girl.rightLeg.rotation.x = 0;
      }

      // Ginger cat watching happily right beside them!
      this.cat.root.position.lerp(new THREE.Vector3(1.55, 0, 8.5), dt * 3.2);
      this.cat.root.rotation.y = Math.PI + 0.25;
      this.cat.tailPivot.rotation.z = Math.sin(t * 4.2) * 0.4;
      this.cat.legs.forEach((l) => {
        l.rotation.x = 0;
      });
      return;
    }

    // Explore mode: sweet gentle hand-in-hand stroll side-by-side around the clock face!
    this.walkAngle += dt * 0.14;
    const walkR = 8.4;
    const wx = Math.sin(this.walkAngle) * walkR;
    const wz = Math.cos(this.walkAngle) * walkR;
    const tangentYaw = this.walkAngle + Math.PI / 2;

    this.coupleCenter.set(wx, 0, wz);
    // Radial unit vector so couple walks side-by-side holding inner hands
    const rx = Math.sin(this.walkAngle);
    const rz = Math.cos(this.walkAngle);
    this.boy.root.position.set(wx + rx * 0.46, 0, wz + rz * 0.46);
    this.girl.root.position.set(wx - rx * 0.46, 0, wz - rz * 0.46);
    this.boy.root.rotation.y = tangentYaw;
    this.girl.root.rotation.y = tangentYaw;

    const stride = Math.sin(t * 4.4);
    this.boy.leftLeg.rotation.x = stride * 0.34;
    this.boy.rightLeg.rotation.x = -stride * 0.34;
    this.girl.leftLeg.rotation.x = -stride * 0.3;
    this.girl.rightLeg.rotation.x = stride * 0.3;
    this.boy.body.position.y = Math.abs(stride) * 0.04;
    this.girl.body.position.y = Math.abs(stride) * 0.04;
    this.boy.headGroup.rotation.x = 0;
    this.girl.headGroup.rotation.x = 0;

    // Holding inner hands while swinging outer arms lightly
    this.boy.leftArm.pivot.rotation.set(0, 0, 0.35);
    this.girl.rightArm.pivot.rotation.set(0, 0, -0.35);
    this.boy.rightArm.pivot.rotation.set(-stride * 0.25, 0, -0.1);
    this.girl.leftArm.pivot.rotation.set(stride * 0.25, 0, 0.1);

    // Ginger cat trots excitedly right beside them
    const catAngle = this.walkAngle + 0.14;
    this.cat.root.position.set(Math.sin(catAngle) * (walkR + 1.05), 0, Math.cos(catAngle) * (walkR + 1.05));
    this.cat.root.rotation.y = catAngle + Math.PI / 2;
    this.cat.tailPivot.rotation.z = Math.sin(t * 5.2) * 0.42;
    this.cat.legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(t * 8 + (i % 2 ? Math.PI : 0)) * 0.35;
    });
  }

  updateMidnight(dt) {
    if (this.midnightStage === 'idle') return;
    this.midnightTimer += dt;

    if (this.midnightStage === 'countdown') {
      const remaining = 5 - Math.floor(this.midnightTimer);
      if (remaining >= 1) {
        if (remaining !== this.lastCountdownShown) {
          this.lastCountdownShown = remaining;
          const tex = createCountdownNumberTexture(remaining);
          if (this.countdownSpriteMat.map) this.countdownSpriteMat.map.dispose();
          this.countdownSpriteMat.map = tex;
          this.countdownSpriteMat.needsUpdate = true;
          this.countdownSprite.visible = true;
          if (this.callbacks.onCountdown) this.callbacks.onCountdown(remaining);
        }
        const frac = this.midnightTimer % 1;
        const pulse = 1 + Math.sin(frac * Math.PI) * 0.32;
        this.countdownSprite.scale.set(7.6 * pulse, 7.6 * pulse, 1);
        this.countdownSpriteMat.opacity = Math.sin(frac * Math.PI);
      } else {
        // 12:00 AM FINALE!
        this.midnightStage = 'finale';
        this.countdownSprite.visible = false;
        this.midnightTimer = 0;
        this.isHugging = true;
        this.globeGroup.visible = false;
        this.midnightSign.visible = true;

        this.heartFlyingCards.forEach((hc) => {
          hc.mesh.visible = true;
        });

        // Initial big burst of fireworks (including a heart firework!)
        this.spawnFirework(true);
        this.spawnFirework(false);
        this.spawnFirework(false);
        if (this.callbacks.onMidnight) this.callbacks.onMidnight();
      }
      return;
    }

    // Finale stage animation!
    this.finaleProgress = Math.min(1, this.finaleProgress + dt * 0.55);
    const eased = easeOutCubic(this.finaleProgress);

    this.heartFlyingCards.forEach((hc) => {
      hc.mesh.position.lerpVectors(hc.startPos, hc.targetPos, eased);
      // Add graceful floating breathing motion once assembled
      if (this.finaleProgress > 0.7) {
        hc.mesh.position.y += Math.sin(this.time * 1.6 + hc.phase) * 0.14;
      }
      hc.mesh.rotation.z = hc.rotZ + Math.sin(this.time * 1.2 + hc.phase) * 0.04;
      hc.mesh.rotation.y = (1 - eased) * Math.PI * 1.5;
      hc.mesh.material.opacity = Math.min(1, eased * 1.4);
    });

    this.heartOutline.material.opacity = Math.max(0, (eased - 0.35) * 1.25);
    this.midnightSignMat.opacity = Math.max(0, (eased - 0.25) * 1.35);
    this.midnightSign.position.y = 21.1 + Math.sin(this.time * 1.8) * 0.18;

    // Confetti shower
    if (this.confetti) {
      this.confetti.material.opacity = Math.min(0.95, eased * 1.1);
      const posAttr = this.confetti.geometry.getAttribute('position');
      for (let i = 0; i < this.confettiData.length; i += 1) {
        const d = this.confettiData[i];
        let y = posAttr.getY(i) - d.vy * dt;
        let x = posAttr.getX(i) + Math.sin(this.time * 2 + d.phase) * dt * 0.8;
        if (y < 0.2) {
          y = 26 + Math.random() * 6;
          x = (Math.random() - 0.5) * 30;
        }
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    }

    // Ongoing celebratory fireworks
    this.fireworkCooldown -= dt;
    if (this.fireworkCooldown <= 0) {
      this.spawnFirework(Math.random() > 0.58);
      this.fireworkCooldown = 0.72 + Math.random() * 0.65;
    }

    // Trigger cute love reply bubble ~2.6s into finale
    if (!this.popupSent && this.midnightTimer > 2.6) {
      this.popupSent = true;
      if (this.callbacks.onLovePopup) this.callbacks.onLovePopup();
    }
  }

  animate() {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;

    // Smooth sunset <-> night sky transition
    this.skyMix = THREE.MathUtils.lerp(this.skyMix, this.skyTarget, dt * 1.4);
    this.skyUniforms.uMix.value = this.skyMix;
    this.skyUniforms.uTime.value = this.time;
    this.starMat.opacity = THREE.MathUtils.lerp(0.12, 0.95, this.skyMix);

    // Fog + lighting respond harmoniously to sky mood
    const fogSunset = new THREE.Color('#d99aa8');
    const fogNight = new THREE.Color('#1a1b3d');
    this.scene.fog.color.copy(fogSunset).lerp(fogNight, this.skyMix);

    this.hemiLight.intensity = THREE.MathUtils.lerp(1.22, 0.68, this.skyMix);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.65, 0.6, this.skyMix);
    this.towerLight.intensity = THREE.MathUtils.lerp(14, this.midnightStage === 'finale' ? 42 : 26, this.skyMix);
    this.cloudMat.color.copy(new THREE.Color('#ffe2e2')).lerp(new THREE.Color('#5a5a8c'), this.skyMix);
    this.cloudMat.emissive.copy(new THREE.Color('#f5b0b6')).lerp(new THREE.Color('#282552'), this.skyMix);

    // Animate clock hands (ticking near 12:00, locking at 12:00 at midnight!)
    let minAngle = -(this.time * 0.14) % (Math.PI * 2);
    let hourAngle = -0.5;
    let secAngle = -(this.time * 1.2) % (Math.PI * 2);
    if (this.midnightStage === 'countdown') {
      const progress = Math.min(1, this.midnightTimer / 5);
      minAngle = (1 - progress) * 0.52;
      hourAngle = (1 - progress) * 0.08;
      secAngle = (1 - progress) * 0.9;
    } else if (this.midnightStage === 'finale') {
      minAngle = 0;
      hourAngle = 0;
      secAngle = 0;
    }
    this.clockHands.forEach((h) => {
      h.hourPivot.rotation.z = hourAngle;
      h.minPivot.rotation.z = minAngle;
      h.secPivot.rotation.z = secAngle;
    });

    // Spin Photo Globe slowly
    if (this.globeGroup.visible) {
      this.globeGroup.rotation.y += dt * 0.35;
      this.globeGroup.position.y = 19.3 + Math.sin(this.time * 1.3) * 0.25;
    }

    // Sway Polaroids gently
    this.archGroups.forEach((arch) => {
      arch.userData.swing.rotation.x = Math.sin(this.time * 1.4 + arch.userData.phase) * 0.06;
    });

    // Twinkle fairy lights (extra sparkly during finale!)
    const bulbBoost = this.midnightStage === 'finale' ? 1.35 : 0.7 + this.skyMix * 0.35;
    this.fairyLights.forEach((fl) => {
      fl.glow.material.opacity =
        (fl.baseOpacity + Math.sin(this.time * 3.8 + fl.phase) * 0.22) * bulbBoost;
    });

    // Drift fluffy clouds gently around the island
    this.clouds.forEach((c) => {
      c.userData.angle += c.userData.speed * dt;
      c.position.x = Math.cos(c.userData.angle) * c.userData.dist;
      c.position.z = Math.sin(c.userData.angle) * c.userData.dist;
      c.position.y = c.userData.baseY + Math.sin(this.time * 0.6 + c.userData.phase) * 0.4;
    });

    // Drift hot-air balloon
    this.balloonGroup.position.y = 11.2 + Math.sin(this.time * 0.7) * 1.1;
    this.balloonGroup.rotation.y = Math.sin(this.time * 0.3) * 0.22;

    // Gentle boat bobbing
    this.boatGroup.position.y = BOAT_BASE_POS.y + Math.sin(this.time * 1.3) * 0.22;
    this.boatGroup.rotation.z = Math.sin(this.time * 1.1) * 0.04;

    // Flicker campfire flames + rise embers
    this.flameMeshes.forEach((f, idx) => {
      const flick = 0.85 + Math.sin(this.time * (9 + idx * 3)) * 0.2;
      f.scale.set(0.92 + Math.sin(this.time * 7 + idx) * 0.08, flick, 1);
    });
    this.bonfireLight.intensity = 13 + Math.sin(this.time * 11) * 3.5;
    if (this.emberParticles) {
      const pos = this.emberParticles.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        let y = pos.getY(i) + dt * (0.7 + (i % 5) * 0.12);
        if (y > 3.1) y = 0.4;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Auto-draw glowing heart across sky
    if (this.autoHeartActive) {
      this.autoHeartT += dt * 0.95;
      if (this.autoHeartT <= Math.PI * 2 + 0.1) {
        const hp = heartPoint(this.autoHeartT, 5.2);
        const pos = new THREE.Vector3(hp.x, 14.5 + hp.y * 0.92, -13.5);
        this.spawnSkySpark(pos, this.autoHeartT % 0.6 > 0.3 ? '#fff3c4' : '#ff85b8', 1.45);
      } else {
        this.autoHeartActive = false;
      }
    }

    // Fade drawn sky sparks gracefully
    for (let i = this.skyDrawPoints.length - 1; i >= 0; i -= 1) {
      const p = this.skyDrawPoints[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.skyDrawGroup.remove(p.sprite);
        p.sprite.material.dispose();
        this.skyDrawPoints.splice(i, 1);
      } else {
        const life = 1 - p.age / p.maxAge;
        p.sprite.material.opacity = life;
        const s = p.baseScale * (0.65 + life * 0.55);
        p.sprite.scale.set(s, s, 1);
      }
    }

    // Update firework bursts
    for (let i = this.fireworks.length - 1; i >= 0; i -= 1) {
      const fw = this.fireworks[i];
      fw.age += dt;
      if (fw.age >= fw.maxAge) {
        this.scene.remove(fw.points);
        fw.points.geometry.dispose();
        fw.points.material.dispose();
        this.fireworks.splice(i, 1);
      } else {
        const posAttr = fw.points.geometry.getAttribute('position');
        const gravity = fw.isHeart ? 0.55 : 2.1;
        const drag = fw.isHeart ? 0.96 : 0.985;
        for (let k = 0; k < fw.velocities.length; k += 1) {
          const v = fw.velocities[k];
          v.y -= gravity * dt;
          v.multiplyScalar(drag);
          posAttr.setXYZ(
            k,
            posAttr.getX(k) + v.x * dt,
            posAttr.getY(k) + v.y * dt,
            posAttr.getZ(k) + v.z * dt
          );
        }
        posAttr.needsUpdate = true;
        fw.points.material.opacity = Math.max(0, 1 - fw.age / fw.maxAge);
      }
    }

    this.updateCharacters(dt);
    this.updateMidnight(dt);

    // Gentle intro orbit before user enters
    if (!this.isEntered && !this.userDragging) {
      const r = this.camera.aspect < 0.85 ? 28 : 23.5;
      const a = this.time * 0.12;
      this.camera.position.set(Math.sin(a) * r, 7.8 + Math.sin(this.time * 0.35) * 0.6, Math.cos(a) * r);
      this.controls.target.set(0, 6.8, 0);
    } else if (this.isTransitioningCam && !this.userDragging) {
      this.camera.position.lerp(this.camTargetPos, dt * 3.0);
      this.controls.target.lerp(this.camTargetLook, dt * 3.0);
      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.08 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.08
      ) {
        this.isTransitioningCam = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
