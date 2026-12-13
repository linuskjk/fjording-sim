import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import './style.css';
import { initializeNordDesktop } from './nord.js';

const seed = 842619;
const chunkSize = 180;
const chunks = new Map();
const colliders = [];
const aiBoats = [];
const worldLandmarks = [];
const renderFrustum = new THREE.Frustum();
const projectionViewMatrix = new THREE.Matrix4();
let renderFrustumReady = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91bec4);
scene.fog = new THREE.FogExp2(0x91bec4, 0.0018);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 720);
// Graphics settings are available in-game with P. The old Fjord OS render
// preset remains supported and is migrated into this more detailed profile.
const RENDER_SCALE_KEY = 'nord.os.renderScale.v2';
const GRAPHICS_SETTINGS_KEY = 'fjordbound.graphics.v3';
const RENDER_SCALE_VALUES = { memorySaver: 0.55, performance: 0.72, balanced: 0.85, quality: 1.0 };
const QUALITY_PROFILES = {
  memorySaver: { renderScale: 0.55, renderDistance: 170, lodDistance: 72, antialias: 'off', shadows: false, shadowResolution: 256, frustumCulling: true },
  performance: { renderScale: 0.72, renderDistance: 230, lodDistance: 92, antialias: 'off', shadows: false, shadowResolution: 256, frustumCulling: true },
  balanced: { renderScale: 0.85, renderDistance: 285, lodDistance: 118, antialias: 'fxaa', shadows: true, shadowResolution: 512, frustumCulling: true },
  quality: { renderScale: 1, renderDistance: 360, lodDistance: 160, antialias: 'fxaa', shadows: true, shadowResolution: 1024, frustumCulling: true }
};
function readRenderScale() {
  try {
    const saved = localStorage.getItem(RENDER_SCALE_KEY) || 'balanced';
    return RENDER_SCALE_VALUES[saved] ? saved : 'balanced';
  } catch { return 'balanced'; }
}
function clampSetting(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? THREE.MathUtils.clamp(number, min, max) : fallback;
}
function loadGraphicsSettings() {
  const fallbackPreset = readRenderScale();
  const defaults = { ...QUALITY_PROFILES[fallbackPreset], preset: fallbackPreset, preload: true };
  try {
    const saved = JSON.parse(localStorage.getItem(GRAPHICS_SETTINGS_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return defaults;
    return {
      ...defaults,
      preset: QUALITY_PROFILES[saved.preset] ? saved.preset : 'custom',
      renderScale: clampSetting(saved.renderScale, 0.5, 1, defaults.renderScale),
      renderDistance: Math.round(clampSetting(saved.renderDistance, 140, 420, defaults.renderDistance)),
      lodDistance: Math.round(clampSetting(saved.lodDistance, 55, 260, defaults.lodDistance)),
      antialias: saved.antialias === 'fxaa' ? 'fxaa' : 'off',
      shadows: typeof saved.shadows === 'boolean' ? saved.shadows : defaults.shadows,
      shadowResolution: [256, 512, 1024].includes(Number(saved.shadowResolution)) ? Number(saved.shadowResolution) : defaults.shadowResolution,
      frustumCulling: saved.frustumCulling !== false,
      preload: saved.preload !== false
    };
  } catch { return defaults; }
}
const graphicsSettings = loadGraphicsSettings();
let appliedFrustumCulling = null;
let renderScalePreset = graphicsSettings.preset === 'custom' ? 'performance' : graphicsSettings.preset;
let renderPixelRatioCap = graphicsSettings.renderScale;
// Render scale is a percentage of the display's effective device-pixel ratio.
// Cap the base ratio at 2x so high-DPI phones/monitors do not explode GPU memory.
const getRenderPixelRatio = () => Math.min(devicePixelRatio || 1, 2) * renderPixelRatioCap;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(getRenderPixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = graphicsSettings.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);
let effectComposer = null;
let fxaaPass = null;
function disposeAntialiasComposer() {
  effectComposer?.dispose();
  effectComposer = null;
  fxaaPass = null;
}
function createAntialiasComposer() {
  if (effectComposer) return;
  effectComposer = new EffectComposer(renderer);
  effectComposer.addPass(new RenderPass(scene, camera));
  fxaaPass = new ShaderPass(FXAAShader);
  effectComposer.addPass(fxaaPass);
  effectComposer.setPixelRatio(renderer.getPixelRatio());
  effectComposer.setSize(innerWidth, innerHeight);
  updateFxaaResolution();
}
function updateFxaaResolution() {
  if (!fxaaPass) return;
  const ratio = renderer.getPixelRatio();
  fxaaPass.material.uniforms.resolution.value.set(1 / (innerWidth * ratio), 1 / (innerHeight * ratio));
}
function renderScene() {
  if (graphicsSettings.antialias === 'fxaa') {
    createAntialiasComposer();
    effectComposer.render();
  } else {
    renderer.render(scene, camera);
  }
}

scene.add(new THREE.HemisphereLight(0xcdeeff, 0x315c63, 1.45));
const sun = new THREE.DirectionalLight(0xffedb5, 3.1);
sun.position.set(-90, 120, 55);
sun.castShadow = graphicsSettings.shadows;
sun.shadow.mapSize.set(graphicsSettings.shadowResolution, graphicsSettings.shadowResolution);
sun.shadow.camera.left = -72;
sun.shadow.camera.right = 72;
sun.shadow.camera.top = 72;
sun.shadow.camera.bottom = -72;
sun.shadow.camera.far = 220;
scene.add(sun);

function persistGraphicsSettings() {
  try { localStorage.setItem(GRAPHICS_SETTINGS_KEY, JSON.stringify(graphicsSettings)); } catch { /* settings remain active for this session */ }
  try { localStorage.setItem(RENDER_SCALE_KEY, renderScalePreset); } catch { /* legacy NORD setting */ }
}
function setQualityPreset(preset) {
  const profile = QUALITY_PROFILES[preset];
  if (!profile) return;
  Object.assign(graphicsSettings, profile, { preset });
  renderScalePreset = preset;
  persistGraphicsSettings();

  // Keep the sector plan in sync even when a preset is changed from Fjord OS.
  // The actual scene changes stay deferred until the workstation closes.
  const cx = Math.floor(boatX / chunkSize), cz = Math.floor(boatZ / chunkSize);
  const radius = getChunkLoadRadius();
  pruneChunkQueue(cx, cz, radius);
  if (graphicsSettings.preload) queueChunkNeighborhood(cx, cz, radius);
  else if (typeof computerState === 'undefined' || computerState === 'closed') {
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) generateChunk(cx + dx, cz + dz);
  }

  if (typeof computerState === 'undefined' || computerState === 'closed') {
    applyGraphicsSettings();
    updateChunks();
  }
}
function applyGraphicsSettings() {
  if (typeof computerState !== 'undefined' && computerState !== 'closed' && computerState !== 'camera-out') return;
  renderPixelRatioCap = graphicsSettings.renderScale;
  renderer.setPixelRatio(getRenderPixelRatio());
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = graphicsSettings.shadows;
  sun.castShadow = graphicsSettings.shadows;
  const desiredShadowSize = graphicsSettings.shadowResolution;
  if (sun.shadow.mapSize.x !== desiredShadowSize || sun.shadow.mapSize.y !== desiredShadowSize) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
  }
  if (graphicsSettings.antialias === 'fxaa') createAntialiasComposer();
  else disposeAntialiasComposer();
  if (effectComposer) {
    effectComposer.setPixelRatio(renderer.getPixelRatio());
    effectComposer.setSize(innerWidth, innerHeight);
    updateFxaaResolution();
  }
  oceanMesh.frustumCulled = graphicsSettings.frustumCulling;
  oceanMesh.receiveShadow = graphicsSettings.shadows;
  if (appliedFrustumCulling !== graphicsSettings.frustumCulling) {
    scene.traverse((object) => {
      if (object.isMesh || object.isInstancedMesh || object.isPoints || object.isLine) {
        object.frustumCulled = graphicsSettings.frustumCulling;
      }
    });
    appliedFrustumCulling = graphicsSettings.frustumCulling;
  }
  camera.updateProjectionMatrix();
  persistGraphicsSettings();
  if (typeof updateGraphicsPanel === 'function') updateGraphicsPanel();
}

// One continuous animated ocean surface replaces separate water tiles. A single
// geometry avoids per-chunk lighting/fog seams and keeps wave phase continuous
// across the entire visible area at every graphics preset.
const oceanGeometry = new THREE.PlaneGeometry(1500, 1500, 120, 120);
oceanGeometry.rotateX(-Math.PI / 2);
oceanGeometry.computeBoundingSphere();
const oceanMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x1b7282,
  roughness: 0.34,
  metalness: 0.015,
  clearcoat: 0.48,
  clearcoatRoughness: 0.3,
  transparent: false,
  opacity: 1,
  depthWrite: true
});
const oceanMesh = new THREE.Mesh(oceanGeometry, oceanMaterial);
oceanMesh.receiveShadow = graphicsSettings.shadows;
oceanMesh.frustumCulled = graphicsSettings.frustumCulling;
scene.add(oceanMesh);
// A flat fallback surface stays underneath the animated near ocean and fills
// the far horizon. It uses the exact same opaque material, so it cannot create
// transparent colour bands between water sectors.
const distantOceanGeometry = new THREE.PlaneGeometry(2300, 2300, 1, 1);
distantOceanGeometry.rotateX(-Math.PI / 2);
const distantOcean = new THREE.Mesh(distantOceanGeometry, oceanMaterial);
distantOcean.position.y = -1.15;
distantOcean.receiveShadow = false;
scene.add(distantOcean);
const basePositions = oceanGeometry.attributes.position.array.slice();
let lastOceanCenterX = NaN;
let lastOceanCenterZ = NaN;
let oceanWaveAccumulator = 0.08;

// The ocean moves in coarse increments under the boat. World-space wave
// sampling means the water never changes phase when this mesh is repositioned.
function updateOceanTiles() {
  const centerX = Math.round(boatX / 50) * 50;
  const centerZ = Math.round(boatZ / 50) * 50;
  if (centerX === lastOceanCenterX && centerZ === lastOceanCenterZ) return;
  lastOceanCenterX = centerX;
  lastOceanCenterZ = centerZ;
  oceanMesh.position.set(centerX, 0, centerZ);
  oceanMesh.updateMatrixWorld(true);
  // Re-sample the whole surface immediately after a coarse recenter so wave
  // heights remain continuous at the boat instead of waiting for the next tick.
  oceanWaveAccumulator = 1 / 24;
}

function updateCameraFrustum() {
  camera.updateMatrixWorld(true);
  projectionViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  renderFrustum.setFromProjectionMatrix(projectionViewMatrix);
  renderFrustumReady = true;
}

function updateOceanVisibility() {
  // The continuous near-water mesh follows the player and covers the maximum
  // render distance, so it remains one coherent surface rather than being
  // culled in individual rectangles.
  oceanMesh.visible = true;
}

function updateOceanWaves(dt) {
  oceanWaveAccumulator += dt;
  if (oceanWaveAccumulator < 1 / 24) return;
  oceanWaveAccumulator = 0;

  const positions = oceanGeometry.attributes.position;
  const worldOffsetX = oceanMesh.position.x;
  const worldOffsetZ = oceanMesh.position.z;
  for (let i = 0; i < positions.count; i++) {
    const worldX = basePositions[i * 3] + worldOffsetX;
    const worldZ = basePositions[i * 3 + 2] + worldOffsetZ;
    positions.array[i * 3 + 1] = waveHeight(worldX, worldZ, time);
  }
  positions.needsUpdate = true;
  // Smooth normals over the complete water surface. There are no independent
  // tile edges, so neighboring areas share exactly the same shading.
  oceanGeometry.computeVertexNormals();
}

function waveHeight(x, z, t) {
  return Math.sin(x * 0.038 + t * 0.72) * 0.38
    + Math.cos(z * 0.032 - t * 0.55) * 0.31
    + Math.sin((x - z) * 0.062 + t * 0.92) * 0.14
    + Math.sin((x * 0.7 + z) * 0.055 + t * 1.18) * 0.12
    + Math.sin(x * 0.21 - t * 1.7) * Math.cos(z * 0.17 + t * 1.2) * 0.025;
}

function seeded(cx, cz, salt = 0) {
  let n = (cx * 374761393 + cz * 668265263 + seed + salt * 144269) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function hullGeometry(length, beam, depth) {
  const vertices = [], indices = [], segs = 10;
  const rings = [
    { z: -length / 2, w: 0.05, d: 0.05 },
    { z: -length * 0.38, w: beam * 0.78, d: depth * 0.78 },
    { z: length * 0.25, w: beam, d: depth },
    { z: length * 0.46, w: beam * 0.62, d: depth * 0.72 },
  ];
  rings.forEach((ring) => {
    for (let s = 0; s < segs; s++) {
      const angle = s / segs * Math.PI * 2;
      const y = Math.sin(angle) < 0 ? ring.d * Math.sin(angle) - depth * 0.18 : ring.d * Math.sin(angle) * 0.42;
      vertices.push(Math.cos(angle) * ring.w, y, ring.z);
    }
  });
  for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < segs; s++) {
    const n = (s + 1) % segs, a = r * segs + s, b = r * segs + n, c = (r + 1) * segs + n, d = (r + 1) * segs + s;
    indices.push(a, b, d, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const boat = new THREE.Group();
scene.add(boat);
const hullMat = new THREE.MeshPhysicalMaterial({ color: 0x355f70, roughness: 0.42, metalness: 0.12, clearcoat: 0.65, flatShading: true });
const deckMat = new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: 0.68, flatShading: true });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x172f3b, roughness: 0.48, metalness: 0.1 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x91b9c3, roughness: 0.12, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb9c1c1, roughness: 0.22, metalness: 0.82 });

const hull = new THREE.Mesh(hullGeometry(5.7, 1.38, 0.82), hullMat); hull.position.y = 0.12; hull.rotation.y = Math.PI; hull.castShadow = true; boat.add(hull);
const deck = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 3.15), deckMat); deck.position.set(0, 0.64, 0.15); deck.castShadow = true; boat.add(deck);
const console = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.58, 0.72), trimMat); console.position.set(0, 0.98, 0.7); console.castShadow = true; boat.add(console);
const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.64, 0.055), glassMat); windshield.position.set(0, 1.42, 0.38); windshield.rotation.x = -0.42; boat.add(windshield);
const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), chromeMat); steeringWheel.position.set(0, 1.42, 1.05); steeringWheel.rotation.x = Math.PI / 2; boat.add(steeringWheel);
for (const side of [-1, 1]) {
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.7, 8), chromeMat); rail.rotation.x = Math.PI / 2; rail.position.set(side * 0.98, 0.48, 0); boat.add(rail);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: side < 0 ? 0xe34f56 : 0x77dfbd, emissive: side < 0 ? 0x8b1d24 : 0x2d8067, emissiveIntensity: 1.4 }));
  light.position.set(side * 0.86, 0.82, -2.42); boat.add(light);
}
const engine = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 0.58), trimMat); engine.position.set(0, 0.55, 2.72); engine.castShadow = true; boat.add(engine);
const engineCover = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), hullMat); engineCover.scale.set(0.86, 1.15, 1); engineCover.position.set(0, 0.98, 2.64); boat.add(engineCover);
const propellerBlades = [];
for (let i = 0; i < 3; i++) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.48), chromeMat);
  blade.position.set(Math.cos(i * Math.PI * 2 / 3) * 0.32, 0.18, 2.8);
  propellerBlades.push(blade); boat.add(blade);
}

const WAKE_CAPACITY = 256;
const wakePositions = new Float32Array(WAKE_CAPACITY * 3), wakeLives = new Float32Array(WAKE_CAPACITY), wakeVX = new Float32Array(WAKE_CAPACITY), wakeVZ = new Float32Array(WAKE_CAPACITY);
const wakeGeometry = new THREE.BufferGeometry(); wakeGeometry.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
const wake = new THREE.Points(wakeGeometry, new THREE.PointsMaterial({ color: 0xe6fbf6, size: 0.34, transparent: true, opacity: 0.58, depthWrite: false, sizeAttenuation: true }));
scene.add(wake); wakeLives.fill(-1); let wakeCursor = 0;

// Generated islands reuse shared geometry and materials. The previous version
// allocated a fresh rock/tree/leaf material and geometry for almost every mesh,
// multiplying memory use as chunks were discovered.
const worldGeometryCache = new Map();
const worldMaterialCache = new Map();
function sharedWorldGeometry(key, factory) {
  if (!worldGeometryCache.has(key)) worldGeometryCache.set(key, factory());
  return worldGeometryCache.get(key);
}
function sharedWorldMaterial(key, factory) {
  if (!worldMaterialCache.has(key)) worldMaterialCache.set(key, factory());
  return worldMaterialCache.get(key);
}

function makeIsland(x, z, scale, kind, parent = scene) {
  const group = new THREE.Group();
  const detailGroup = new THREE.Group();
  const rockColor = kind === 'palm' || kind === 'beach' ? 0x66805d : 0x557c67;
  const rock = new THREE.Mesh(
    sharedWorldGeometry('island-rock', () => new THREE.DodecahedronGeometry(5.4, 2)),
    sharedWorldMaterial(`island-rock-${rockColor}`, () => new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.96, flatShading: true }))
  );
  rock.scale.set(
    (kind === 'long' ? 2.5 : 1.9) * scale,
    (kind === 'beach' ? 0.42 : 0.62) * scale,
    (kind === 'long' ? 0.75 : 1.15) * scale
  );
  rock.position.y = 1.25 * scale;
  rock.castShadow = true;
  rock.receiveShadow = true;
  detailGroup.add(rock);

  if (kind === 'lighthouse') {
    const towerBottom = 1;
    const stripeBottom = 4.75;
    const stripeTop = 6.05;
    const towerTop = 8;
    const towerRadiusAt = (y) => 1.25 - ((y - towerBottom) / (towerTop - towerBottom)) * 0.25;
    const towerWhite = sharedWorldMaterial('lighthouse-white', () => new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.7 }));
    const towerRed = sharedWorldMaterial('lighthouse-red', () => new THREE.MeshStandardMaterial({ color: 0xb94e43, roughness: 0.7 }));
    const sections = [
      { bottom: towerBottom, top: stripeBottom, material: towerWhite, key: 'lower' },
      { bottom: stripeBottom, top: stripeTop, material: towerRed, key: 'stripe' },
      { bottom: stripeTop, top: towerTop, material: towerWhite, key: 'upper' }
    ];
    for (const section of sections) {
      const lowerRadius = towerRadiusAt(section.bottom);
      const upperRadius = towerRadiusAt(section.top);
      const height = section.top - section.bottom;
      const geometry = sharedWorldGeometry(`lighthouse-${section.key}`, () => new THREE.CylinderGeometry(upperRadius, lowerRadius, 1, 12, 1, true));
      const segment = new THREE.Mesh(geometry, section.material);
      segment.scale.set(scale, height * scale, scale);
      segment.position.y = ((section.bottom + section.top) / 2) * scale;
      segment.castShadow = true;
      detailGroup.add(segment);
    }

    const lantern = new THREE.Mesh(
      sharedWorldGeometry('lighthouse-lantern', () => new THREE.CylinderGeometry(0.78, 0.78, 1.1, 10)),
      sharedWorldMaterial('lighthouse-lantern', () => new THREE.MeshStandardMaterial({ color: 0xffdf91, emissive: 0xe9a941, emissiveIntensity: 2.4, roughness: 0.25 }))
    );
    lantern.scale.setScalar(scale);
    lantern.position.set(0, 8.25 * scale, 0);
    lantern.castShadow = true;
    detailGroup.add(lantern);

    const roof = new THREE.Mesh(
      sharedWorldGeometry('lighthouse-roof', () => new THREE.ConeGeometry(1.35, 1.15, 12)),
      sharedWorldMaterial('lighthouse-roof', () => new THREE.MeshStandardMaterial({ color: 0x5b3f35, roughness: 0.72 }))
    );
    roof.scale.setScalar(scale);
    roof.position.set(0, 9.35 * scale, 0);
    roof.castShadow = true;
    detailGroup.add(roof);
  } else if (kind === 'palm' || kind === 'beach') {
    const sand = new THREE.Mesh(
      sharedWorldGeometry('island-sand', () => new THREE.CylinderGeometry(11.5, 12.8, 1.55, 24)),
      sharedWorldMaterial('island-sand', () => new THREE.MeshStandardMaterial({ color: 0xdac797, roughness: 0.95 }))
    );
    sand.scale.setScalar(scale);
    sand.position.y = 0.15 * scale;
    sand.receiveShadow = true;
    detailGroup.add(sand);

    // Instancing keeps palms visually consistent while cutting dozens of draw
    // calls and duplicate Object3D allocations per island.
    const palmCount = 5 + Math.floor(Math.random() * 7);
    const trunkGeometry = sharedWorldGeometry('palm-trunk', () => new THREE.CylinderGeometry(0.12, 0.18, 1, 7));
    const trunkMaterial = sharedWorldMaterial('palm-trunk', () => new THREE.MeshStandardMaterial({ color: 0x80623e, roughness: 1 }));
    const leafGeometry = sharedWorldGeometry('palm-leaf', () => new THREE.ConeGeometry(0.18, 2.2, 5));
    const leafMaterial = sharedWorldMaterial('palm-leaf', () => new THREE.MeshStandardMaterial({ color: 0x3d7b50, roughness: 0.9 }));
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, palmCount);
    const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, palmCount * 7);
    trunks.castShadow = true;
    leaves.castShadow = true;
    const dummy = new THREE.Object3D();
    let leafIndex = 0;
    for (let i = 0; i < palmCount; i++) {
      const height = (2.8 + Math.random() * 1.2) * scale;
      const px = (i - palmCount / 2) * 1.2 * scale;
      const pz = Math.sin(i * 1.7) * 2.4 * scale;
      dummy.position.set(px, height / 2, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(scale, height, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      for (let leaf = 0; leaf < 7; leaf++) {
        dummy.position.set(px, height, pz);
        dummy.rotation.set(0, leaf * Math.PI * 2 / 7, Math.PI / 2.8);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        leaves.setMatrixAt(leafIndex++, dummy.matrix);
      }
    }
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    detailGroup.add(trunks, leaves);
  } else {
    const treeCount = 5 + Math.floor(Math.random() * 5);
    const treeGeometry = sharedWorldGeometry('forest-tree', () => new THREE.ConeGeometry(0.75, 3.2, 7));
    const treeMaterials = [
      sharedWorldMaterial('forest-tree-dark', () => new THREE.MeshStandardMaterial({ color: 0x2f5e4c, roughness: 1 })),
      sharedWorldMaterial('forest-tree-light', () => new THREE.MeshStandardMaterial({ color: 0x3d704f, roughness: 1 }))
    ];
    const counts = [Math.ceil(treeCount / 2), Math.floor(treeCount / 2)];
    const treeMeshes = counts.map((count, index) => {
      const mesh = new THREE.InstancedMesh(treeGeometry, treeMaterials[index], count);
      mesh.castShadow = true;
      return mesh;
    });
    const dummy = new THREE.Object3D();
    const indices = [0, 0];
    for (let i = 0; i < treeCount; i++) {
      const size = scale * (0.75 + Math.random() * 0.55);
      const materialIndex = i % 2;
      const mesh = treeMeshes[materialIndex];
      dummy.position.set((i - treeCount / 2) * 1.5 * size, 2.6 * size, Math.sin(i * 2.1) * 2.1 * size);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(indices[materialIndex]++, dummy.matrix);
    }
    treeMeshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; detailGroup.add(mesh); });
  }

  // A deliberately simple silhouette replaces detailed trees/structures
  // beyond the selected LOD distance. It preserves the coastline outline
  // while cutting draw calls and vertex work for distant islands.
  const farLod = new THREE.Group();
  const farRock = new THREE.Mesh(
    sharedWorldGeometry('island-rock-lod', () => new THREE.IcosahedronGeometry(5.4, 0)),
    sharedWorldMaterial(`island-rock-${rockColor}`, () => new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.96, flatShading: true }))
  );
  farRock.scale.copy(rock.scale);
  farRock.position.copy(rock.position);
  farLod.add(farRock);
  if (kind === 'lighthouse') {
    const beacon = new THREE.Mesh(
      sharedWorldGeometry('lighthouse-lod-beacon', () => new THREE.CylinderGeometry(0.55, 0.68, 3.8, 5)),
      sharedWorldMaterial('lighthouse-white', () => new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.7 }))
    );
    beacon.position.y = 5.2 * scale;
    beacon.scale.setScalar(scale);
    farLod.add(beacon);
  } else if (kind === 'forest' || kind === 'palm') {
    const tree = new THREE.Mesh(
      sharedWorldGeometry('island-lod-tree', () => new THREE.ConeGeometry(1.1, 4.2, 5)),
      sharedWorldMaterial('forest-tree-dark', () => new THREE.MeshStandardMaterial({ color: 0x2f5e4c, roughness: 1 }))
    );
    tree.position.set(0, 3.0 * scale, 0);
    tree.scale.setScalar(scale);
    farLod.add(tree);
  }
  farLod.visible = false;
  group.add(detailGroup, farLod);
  group.userData.islandLod = true;
  group.userData.detailGroup = detailGroup;
  group.userData.farLod = farLod;
  group.userData.currentLowDetail = false;
  group.userData.worldX = x;
  group.userData.worldZ = z;
  group.position.set(x, -1, z);
  parent.add(group);
  group.updateMatrixWorld(true);
  group.userData.renderBounds = new THREE.Box3().setFromObject(group);
  if (parent === scene) worldLandmarks.push(group);
  const islandRadius = kind === 'beach' || kind === 'palm' ? 11.8 * scale : 9.2 * scale * (kind === 'long' ? 1.45 : 1);
  colliders.push({ x, z, radius: islandRadius, group, chunkRoot: parent === scene ? null : parent });
  return group;
}

function makeDock(x, z, scale, rotation, parent = scene) {
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(
    sharedWorldGeometry('dock-deck', () => new THREE.BoxGeometry(7.5, 0.22, 2.4)),
    sharedWorldMaterial('dock-deck', () => new THREE.MeshStandardMaterial({ color: 0x73563d, roughness: 0.92 }))
  );
  deck.scale.set(scale, 1, scale);
  deck.position.y = 0.72;
  deck.castShadow = true;
  dock.add(deck);
  const postGeometry = sharedWorldGeometry('dock-post', () => new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7));
  const postMaterial = sharedWorldMaterial('dock-post', () => new THREE.MeshStandardMaterial({ color: 0x594531, roughness: 1 }));
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(postGeometry, postMaterial);
    post.position.set(i * 1.05 * scale, 0.1, i % 2 ? -0.9 * scale : 0.9 * scale);
    dock.add(post);
  }
  dock.position.set(x, 0, z);
  dock.rotation.y = rotation;
  parent.add(dock);
  dock.updateMatrixWorld(true);
  dock.userData.renderBounds = new THREE.Box3().setFromObject(dock);
  if (parent === scene) worldLandmarks.push(dock);
  colliders.push({ x, z, radius: 2.2 * scale, group: dock, chunkRoot: parent === scene ? null : parent });
}

function makeShipwreck(x, z, rotation, parent = scene) {
  const wreck = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 8.5), new THREE.MeshStandardMaterial({ color: 0x604331, roughness: 0.95, flatShading: true })); hull.position.y = 0.35; hull.rotation.z = 0.12; hull.castShadow = true; wreck.add(hull);
  for (const side of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 5.8), new THREE.MeshStandardMaterial({ color: 0x7a5a40, roughness: 1 })); rail.position.set(side * 1.7, 1.2, -0.4); wreck.add(rail); }
  wreck.position.set(x, 0, z); wreck.rotation.y = rotation; parent.add(wreck);
  wreck.updateMatrixWorld(true); wreck.userData.renderBounds = new THREE.Box3().setFromObject(wreck);
  if (parent === scene) worldLandmarks.push(wreck);
  colliders.push({ x, z, radius: 4.8, group: wreck, chunkRoot: parent === scene ? null : parent });
}

makeIsland(-78, -125, 2.8, 'lighthouse');
makeIsland(120, -185, 3.4, 'forest');
makeIsland(175, 55, 2.5, 'palm');
makeIsland(-155, 85, 2.1, 'long');
makeIsland(-185, -35, 2.0, 'forest');
makeIsland(55, 155, 2.4, 'beach');
makeDock(-145, 32, 1.1, 0.25);
makeShipwreck(-115, 145, 0.55);
makeShipwreck(185, -35, -0.38);

const checkpoints = [
  new THREE.Vector3(-78, 0, -95), new THREE.Vector3(-155, 0, -5),
  new THREE.Vector3(105, 0, -95), new THREE.Vector3(-145, 0, 32),
  new THREE.Vector3(205, 0, 55), new THREE.Vector3(-125, 0, 85)
];
const checkpointNames = ['Visit the lighthouse', 'Explore the forest inlet', 'Clear the eastern channel', 'Discover the old fishing dock', 'Land at the palm beach', 'Scout the long cliffs'];
const checkpointReached = new Array(checkpoints.length).fill(false);
const waypointMarkers = [];
checkpoints.forEach((point, i) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: 0xf6c66f, transparent: true, opacity: 0.85 })); ring.rotation.x = Math.PI / 2; ring.position.copy(point).setY(3.4); scene.add(ring); waypointMarkers.push(ring);
  const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.5, 10), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf1b963 : 0xd96c55, roughness: 0.45 })); buoy.position.copy(point).setY(0.35); buoy.castShadow = true; scene.add(buoy); colliders.push({ x: point.x, z: point.z, radius: 1.2, group: buoy });
});

const generatedChunks = new Map();
const chunkQueue = [];
const queuedChunkKeys = new Set();
let lastChunkCenterKey = '';
function queueChunk(cx, cz) {
  const key = `${cx},${cz}`;
  if (generatedChunks.has(key) || queuedChunkKeys.has(key)) return;
  queuedChunkKeys.add(key);
  chunkQueue.push({ cx, cz, key });
}
function queueChunkNeighborhood(cx, cz, radius) {
  const pending = [];
  for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
    const key = `${cx + dx},${cz + dz}`;
    if (!generatedChunks.has(key) && !queuedChunkKeys.has(key)) pending.push({ cx: cx + dx, cz: cz + dz, distance: Math.abs(dx) + Math.abs(dz) });
  }
  pending.sort((a, b) => a.distance - b.distance);
  for (const item of pending) queueChunk(item.cx, item.cz);
}
function getChunkLoadRadius() {
  return graphicsSettings.renderDistance > 260 ? 2 : 1;
}
function pruneChunkQueue(cx, cz, radius = getChunkLoadRadius()) {
  for (let i = chunkQueue.length - 1; i >= 0; i--) {
    const item = chunkQueue[i];
    if (Math.max(Math.abs(item.cx - cx), Math.abs(item.cz - cz)) > radius) {
      queuedChunkKeys.delete(item.key);
      chunkQueue.splice(i, 1);
    }
  }
}
let lastChunkBuildAt = 0;
function processChunkQueue(maxChunks = 1, force = false) {
  const now = performance.now();
  if (!force && now - lastChunkBuildAt < 180) return;
  lastChunkBuildAt = now;
  const cx = Math.floor(boatX / chunkSize);
  const cz = Math.floor(boatZ / chunkSize);
  const activeRadius = getChunkLoadRadius();
  pruneChunkQueue(cx, cz, activeRadius);
  let generated = 0;
  while (generated < maxChunks && chunkQueue.length) {
    const next = chunkQueue.shift();
    queuedChunkKeys.delete(next.key);
    const stillNearby = Math.max(Math.abs(next.cx - cx), Math.abs(next.cz - cz)) <= activeRadius;
    if (stillNearby && !generatedChunks.has(next.key)) {
      generateChunk(next.cx, next.cz);
      generated++;
    }
  }
}
function generateChunk(cx, cz) {
  const key = `${cx},${cz}`;
  if (generatedChunks.has(key)) return;
  const group = new THREE.Group();
  group.visible = false; // Becomes visible after updateChunks applies distance/frustum tests.
  scene.add(group);
  for (let i = 0; i < 2; i++) {
    const r = seeded(cx, cz, i); if (r < 0.22) continue;
    const x = cx * chunkSize + (seeded(cx, cz, i + 10) - 0.5) * 150;
    const z = cz * chunkSize + (seeded(cx, cz, i + 20) - 0.5) * 150;
    const scale = 0.75 + seeded(cx, cz, i + 30) * 2.2;
    const roll = seeded(cx, cz, i + 40);
    const kind = roll < 0.18 ? 'lighthouse' : roll < 0.38 ? 'palm' : roll < 0.58 ? 'forest' : roll < 0.78 ? 'long' : 'beach';
    makeIsland(x, z, scale, kind, group);
    if (kind === 'palm' || kind === 'beach') {
      const angle = seeded(cx, cz, i + 60) * Math.PI * 2;
      makeDock(x + Math.cos(angle) * 11 * scale, z + Math.sin(angle) * 11 * scale, 0.7 + scale * 0.1, angle, group);
    }
  }
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (object.isMesh || object.isInstancedMesh || object.isPoints || object.isLine) {
      object.frustumCulled = graphicsSettings.frustumCulling;
    }
  });
  group.userData.renderBounds = new THREE.Box3().setFromObject(group);
  group.userData.chunkX = cx;
  group.userData.chunkZ = cz;
  generatedChunks.set(key, group);
}

function updateIslandDetail(island) {
  if (!island.userData.islandLod) return;
  const islandDistance = Math.hypot(island.userData.worldX - boatX, island.userData.worldZ - boatZ);
  const useLowDetail = islandDistance > graphicsSettings.lodDistance;
  if (island.userData.currentLowDetail !== useLowDetail) {
    island.userData.currentLowDetail = useLowDetail;
    island.userData.detailGroup.visible = !useLowDetail;
    island.userData.farLod.visible = useLowDetail;
  }
}

function updateChunks() {
  const cx = Math.floor(boatX / chunkSize);
  const cz = Math.floor(boatZ / chunkSize);
  const centerKey = `${cx},${cz}`;
  const loadRadius = getChunkLoadRadius();
  if (centerKey !== lastChunkCenterKey) {
    pruneChunkQueue(cx, cz, loadRadius);
    const firstLoad = lastChunkCenterKey === '';
    lastChunkCenterKey = centerKey;
    if (firstLoad) {
      // The first 3x3 sectors are created behind the loading screen. Additional
      // sectors are queued and generated gradually while the player sails.
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) generateChunk(cx + dx, cz + dz);
    }
    if (graphicsSettings.preload) queueChunkNeighborhood(cx, cz, loadRadius);
    else {
      for (let dz = -loadRadius; dz <= loadRadius; dz++) for (let dx = -loadRadius; dx <= loadRadius; dx++) generateChunk(cx + dx, cz + dz);
    }
  }

  const unloadRadius = loadRadius;
  for (const [key, group] of generatedChunks) {
    const chunkDx = group.userData.chunkX - cx;
    const chunkDz = group.userData.chunkZ - cz;
    const chunkDistance = Math.max(Math.abs(chunkDx), Math.abs(chunkDz));
    if (chunkDistance > unloadRadius) {
      scene.remove(group);
      // InstancedMesh owns a per-chunk instance-matrix GPU buffer even though
      // its base geometry/material are shared. Dispose that buffer on unload.
      group.traverse((object) => {
        if (object.isInstancedMesh && typeof object.dispose === 'function') object.dispose();
      });
      for (let i = colliders.length - 1; i >= 0; i--) {
        if (colliders[i].chunkRoot === group) colliders.splice(i, 1);
      }
      generatedChunks.delete(key);
      continue;
    }
    const centerX = (group.userData.chunkX + 0.5) * chunkSize;
    const centerZ = (group.userData.chunkZ + 0.5) * chunkSize;
    const distance = Math.hypot(centerX - boatX, centerZ - boatZ);
    const withinRange = distance <= graphicsSettings.renderDistance + chunkSize * 0.85;
    const boundsVisible = !graphicsSettings.frustumCulling || !renderFrustumReady || renderFrustum.intersectsBox(group.userData.renderBounds);
    group.visible = withinRange && boundsVisible;
    if (group.visible) {
      for (const island of group.children) updateIslandDetail(island);
    }
  }

  for (const landmark of worldLandmarks) {
    const dx = landmark.position.x - boatX;
    const dz = landmark.position.z - boatZ;
    const nearEnough = dx * dx + dz * dz < graphicsSettings.renderDistance * graphicsSettings.renderDistance;
    const boundsVisible = !graphicsSettings.frustumCulling || !renderFrustumReady || renderFrustum.intersectsBox(landmark.userData.renderBounds);
    landmark.visible = nearEnough && boundsVisible;
    if (landmark.visible) updateIslandDetail(landmark);
  }
  for (const ai of aiBoats) {
    const dx = ai.position.x - boatX, dz = ai.position.z - boatZ;
    ai.visible = dx * dx + dz * dz < (graphicsSettings.renderDistance + 80) ** 2;
  }
}

function makeAiBoat(x, z, initialHeading, palette) {
  const ai = new THREE.Group();

  // AI vessels share the player's motorboat silhouette, but use simpler,
  // more weathered finishes and slightly less equipment so the player's boat
  // remains the most detailed and visually distinctive vessel.
  const aiHullMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.hull,
    roughness: 0.62,
    metalness: 0.035,
    clearcoat: 0.18,
    clearcoatRoughness: 0.55,
    flatShading: true
  });
  const aiDeckMaterial = new THREE.MeshStandardMaterial({ color: palette.deck, roughness: 0.82, flatShading: true });
  const aiTrimMaterial = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.68, metalness: 0.04 });
  const aiGlassMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.glass,
    roughness: 0.28,
    metalness: 0.02,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide
  });
  const aiMetalMaterial = new THREE.MeshStandardMaterial({ color: 0x8c9998, roughness: 0.48, metalness: 0.48 });
  const aiLightMaterial = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.5 });

  const aiHull = new THREE.Mesh(hullGeometry(5.35, 1.28, 0.74), aiHullMaterial);
  aiHull.position.y = 0.12;
  aiHull.rotation.y = Math.PI;
  aiHull.castShadow = true;
  aiHull.receiveShadow = true;
  ai.add(aiHull);

  const aiDeck = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 3.05), aiDeckMaterial);
  aiDeck.position.set(0, 0.62, 0.12);
  aiDeck.castShadow = true;
  aiDeck.receiveShadow = true;
  ai.add(aiDeck);

  const aiConsole = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.52, 0.68), aiTrimMaterial);
  aiConsole.position.set(0, 0.94, 0.68);
  aiConsole.castShadow = true;
  ai.add(aiConsole);

  const aiWindshield = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.52, 0.055), aiGlassMaterial);
  aiWindshield.position.set(0, 1.34, 0.38);
  aiWindshield.rotation.x = -0.42;
  ai.add(aiWindshield);

  const aiWheel = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.022, 7, 18), aiMetalMaterial);
  aiWheel.position.set(0, 1.34, 1.0);
  aiWheel.rotation.x = Math.PI / 2;
  ai.add(aiWheel);

  // Modest side rails and navigation lamps keep the boats readable as vessels.
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 4.35, 7), aiMetalMaterial);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.91, 0.46, 0);
    rail.castShadow = true;
    ai.add(rail);

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 8, 6),
      aiLightMaterial(side < 0 ? 0x9d4544 : 0x4c9a7d)
    );
    lamp.position.set(side * 0.79, 0.77, -2.22);
    ai.add(lamp);
  }

  // A subdued outboard motor gives each AI boat a believable stern silhouette.
  const motorBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.48), aiTrimMaterial);
  motorBase.position.set(0, 0.52, 2.55);
  motorBase.castShadow = true;
  ai.add(motorBase);

  const motorCover = new THREE.Mesh(new THREE.SphereGeometry(0.405, 10, 8), aiHullMaterial);
  motorCover.scale.set(0.88, 1.12, 1);
  motorCover.position.set(0, 0.91, 2.52);
  motorCover.castShadow = true;
  ai.add(motorCover);

  const motorLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.55, 0.14), aiMetalMaterial);
  motorLeg.position.set(0, 0.17, 2.73);
  ai.add(motorLeg);

  ai.scale.setScalar(0.92);
  ai.position.set(x, 0.5, z);
  ai.userData.heading = initialHeading;
  ai.userData.radius = 3.2;
  scene.add(ai);
  aiBoats.push(ai);
}

makeAiBoat(-35, -50, 0.4, { hull: 0x6a7778, deck: 0xd0cbbd, trim: 0x35444a, glass: 0x6f9297 });
makeAiBoat(75, 40, -1.1, { hull: 0x405964, deck: 0xcac5b9, trim: 0x2d3f46, glass: 0x63848a });
makeAiBoat(-145, 165, 2.2, { hull: 0x626d5f, deck: 0xd4cbb8, trim: 0x3c4740, glass: 0x738a83 });

let heading = 0, speed = 5.5, boatX = 0, boatZ = 0, time = 0, elapsed = 0, routeComplete = false, boostEnergy = 100;
const keys = new Set();

// Fjord OS is an independent onboard workstation. Its first milestone is the
// cinematic startup and desktop shell; future applications can be added here.
const computerDurations = {
  cameraIn: 0.92,
  fadeIn: 0.72,
  logo: 1.15,
  boot: 4.1,
  fadeOut: 0.48,
  cameraOut: 0.9
};
let computerState = 'closed';
let computerElapsed = 0;
let sceneRenderSuspended = false;
let animationFrameId = null;
const computerOverlay = document.querySelector('#computer-overlay');
const bootStatus = document.querySelector('#boot-status');
const bootPercent = document.querySelector('#boot-percent');
const bootProgressFill = document.querySelector('#boot-progress-fill');
const loginContinueButton = document.querySelector('#login-continue-button');
const cameraStartPosition = new THREE.Vector3();
const cameraStartLookTarget = new THREE.Vector3();
const cameraClosePosition = new THREE.Vector3();
const cameraCloseLookTarget = new THREE.Vector3();
const cameraRestorePosition = new THREE.Vector3();
const cameraRestoreLookTarget = new THREE.Vector3();
const computerLookTarget = new THREE.Vector3();

function setComputerScreenStage(stage) {
  if (!computerOverlay) return;
  computerOverlay.dataset.stage = stage;
  const visible = stage !== 'off';
  computerOverlay.classList.toggle('screen-active', visible);
  computerOverlay.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function suspendWorldScene() {
  sceneRenderSuspended = true;
  renderer.domElement.style.visibility = 'hidden';
}

function applyRenderScale() {
  camera.aspect = innerWidth / innerHeight;
  applyGraphicsSettings();
  if (graphicsSettings.shadows) renderer.shadowMap.needsUpdate = true;
}

function resumeWorldScene() {
  applyRenderScale();
  updateOceanTiles();
  updateCameraFrustum();
  const cx = Math.floor(boatX / chunkSize), cz = Math.floor(boatZ / chunkSize);
  const radius = getChunkLoadRadius();
  pruneChunkQueue(cx, cz, radius);
  if (graphicsSettings.preload) queueChunkNeighborhood(cx, cz, radius);
  else {
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) generateChunk(cx + dx, cz + dz);
  }
  updateChunks();
  updateOceanVisibility();
  // Keep the cached shadow map through the camera-out shot. It is refreshed
  // once the normal sailing camera is back, avoiding transition-time GPU work.
  sceneRenderSuspended = false;
  renderer.domElement.style.visibility = 'visible';
  renderScene();
}

function ensureAnimationLoop() {
  if (animationFrameId === null) animationFrameId = requestAnimationFrame(animate);
}

function getCloseCameraPosition(target = new THREE.Vector3()) {
  const boatHeight = boat.position.y;
  return target.set(
    boatX + Math.sin(heading) * 5.7,
    boatHeight + 3.35,
    boatZ + Math.cos(heading) * 5.7
  );
}

function getCloseCameraLookTarget(target = new THREE.Vector3()) {
  return target.set(boatX, boat.position.y + 1.0, boatZ);
}

function getFollowCameraPosition(target = new THREE.Vector3()) {
  return target.set(
    boatX + Math.sin(heading) * 13.5,
    8.3,
    boatZ + Math.cos(heading) * 13.5
  );
}

function getFollowCameraLookTarget(target = new THREE.Vector3()) {
  return target.set(boatX, 2.25, boatZ);
}

function openComputer() {
  if (computerState !== 'closed') return;
  if (!document.querySelector('#graphics-settings-overlay')?.classList.contains('hidden')) return;
  if (!document.querySelector('#finish-card')?.classList.contains('hidden')) return;

  keys.clear();
  computerElapsed = 0;
  // Keep the existing shadow map during the short cinematic move. The boat
  // changes position only slightly and the map is refreshed on exit.
  renderer.shadowMap.autoUpdate = false;
  computerState = 'camera-in';
  cameraStartPosition.copy(camera.position);
  cameraStartLookTarget.copy(getFollowCameraLookTarget());
  if (bootStatus) bootStatus.textContent = 'Checking memory';
  if (bootPercent) bootPercent.textContent = '0%';
  if (bootProgressFill) bootProgressFill.style.width = '0%';
  setComputerScreenStage('off');
  ensureAnimationLoop();
}

function closeComputer() {
  if (computerState !== 'desktop') return;
  document.dispatchEvent(new Event('nord:session-exit'));
  keys.clear();
  computerElapsed = 0;
  computerState = 'fade-out';
  cameraStartPosition.copy(camera.position);
  cameraStartLookTarget.copy(getCloseCameraLookTarget());
  setComputerScreenStage('closing');
  ensureAnimationLoop();
}

function getNordSystemStats() {
  const heap = performance.memory;
  const drawingBufferSize = new THREE.Vector2();
  renderer.getDrawingBufferSize(drawingBufferSize);
  // Approximation only: 4 bytes for color + 4 bytes for depth/stencil per pixel.
  const drawingBufferEstimateMb = drawingBufferSize.width * drawingBufferSize.height * 8 / (1024 * 1024);
  const seenGeometries = new Set();
  let geometryBytes = 0;
  let meshObjects = 0;
  scene.traverse((object) => {
    if (!object.geometry) return;
    meshObjects++;
    const geometry = object.geometry;
    if (seenGeometries.has(geometry)) return;
    seenGeometries.add(geometry);
    for (const attribute of Object.values(geometry.attributes || {})) {
      const array = attribute.array || attribute.data?.array;
      if (array?.byteLength) geometryBytes += array.byteLength;
    }
    if (geometry.index?.array?.byteLength) geometryBytes += geometry.index.array.byteLength;
    for (const attributes of Object.values(geometry.morphAttributes || {})) {
      for (const attribute of attributes) {
        const array = attribute.array || attribute.data?.array;
        if (array?.byteLength) geometryBytes += array.byteLength;
      }
    }
  });
  return {
    jsHeapUsedMb: heap ? heap.usedJSHeapSize / (1024 * 1024) : null,
    jsHeapTotalMb: heap ? heap.totalJSHeapSize / (1024 * 1024) : null,
    jsHeapLimitMb: heap ? heap.jsHeapSizeLimit / (1024 * 1024) : null,
    geometryDataMb: geometryBytes / (1024 * 1024),
    drawingBufferEstimateMb,
    meshObjects,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    oceanTiles: 1,
    islandChunks: generatedChunks.size,
    pixelRatio: renderer.getPixelRatio(),
    renderPreset: renderScalePreset
  };
}

initializeNordDesktop({ onExit: closeComputer, getSystemStats: getNordSystemStats });

window.addEventListener('nord:render-scale-change', (event) => {
  const preset = event.detail?.preset;
  if (!QUALITY_PROFILES[preset]) return;
  setQualityPreset(preset);
  // Renderer work is deferred until the desktop is closed.
  if (computerState === 'closed' && !sceneRenderSuspended) renderScene();
});

function updateComputerSequence(dt) {
  if (computerState === 'closed' || computerState === 'desktop') return;
  computerElapsed += dt;

  if (computerState === 'camera-in') {
    const amount = THREE.MathUtils.clamp(computerElapsed / computerDurations.cameraIn, 0, 1);
    const eased = amount * amount * (3 - 2 * amount);
    camera.position.lerpVectors(cameraStartPosition, getCloseCameraPosition(cameraClosePosition), eased);
    computerLookTarget.lerpVectors(cameraStartLookTarget, getCloseCameraLookTarget(cameraCloseLookTarget), eased);
    camera.lookAt(computerLookTarget);
    if (amount >= 1) {
      speed = 0;
      computerState = 'fade-in';
      computerElapsed = 0;
      setComputerScreenStage('fade');
    }
    return;
  }

  if (computerState === 'fade-in') {
    if (computerElapsed >= computerDurations.fadeIn) {
      computerState = 'logo';
      computerElapsed = 0;
      setComputerScreenStage('logo');
      suspendWorldScene();
    }
    return;
  }

  if (computerState === 'logo') {
    if (computerElapsed >= computerDurations.logo) {
      computerState = 'boot';
      computerElapsed = 0;
      setComputerScreenStage('boot');
    }
    return;
  }

  if (computerState === 'boot') {
    const progress = THREE.MathUtils.clamp(computerElapsed / computerDurations.boot, 0, 1);
    const percent = Math.round(progress * 100);
    if (bootPercent) bootPercent.textContent = `${percent}%`;
    if (bootProgressFill) bootProgressFill.style.width = `${percent}%`;
    if (bootStatus) {
      bootStatus.textContent = progress < 0.16 ? 'Checking memory' :
        progress < 0.34 ? 'Checking devices' :
        progress < 0.56 ? 'Loading system files' :
        progress < 0.78 ? 'Starting desktop' :
        progress < 0.96 ? 'Preparing user settings' : 'Ready';
    }
    if (progress >= 1) {
      computerState = 'login';
      computerElapsed = 0;
      setComputerScreenStage('login');
    }
    return;
  }

  if (computerState === 'login') {
    // Deliberate sign-in: the desktop stays locked on this screen until the
    // player presses the on-screen button (or Enter).
    return;
  }

  if (computerState === 'fade-out') {
    if (computerElapsed >= computerDurations.fadeOut) {
      computerState = 'camera-out';
      computerElapsed = 0;
      // Return to the regular follow-camera framing so the boat is centred
      // consistently after leaving the desktop.
      getFollowCameraPosition(cameraRestorePosition);
      getFollowCameraLookTarget(cameraRestoreLookTarget);
      resumeWorldScene();
      setComputerScreenStage('off');
    }
    return;
  }

  if (computerState === 'camera-out') {
    const amount = THREE.MathUtils.clamp(computerElapsed / computerDurations.cameraOut, 0, 1);
    const eased = amount * amount * (3 - 2 * amount);
    camera.position.lerpVectors(cameraStartPosition, cameraRestorePosition, eased);
    computerLookTarget.lerpVectors(cameraStartLookTarget, cameraRestoreLookTarget, eased);
    camera.lookAt(computerLookTarget);
    if (amount >= 1) {
      camera.position.copy(cameraRestorePosition);
      computerLookTarget.copy(cameraRestoreLookTarget);
      camera.lookAt(computerLookTarget);
      computerState = 'closed';
      computerElapsed = 0;
      keys.clear();
      renderer.shadowMap.autoUpdate = true;
      renderer.shadowMap.needsUpdate = true;
    }
  }
}

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const target = event.target;
  const editingText = target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'));
  if (editingText && key !== 'escape') return;

  // In Fjord OS, ordinary keys must remain available to text fields and apps.
  // Escape is reserved for returning to sailing.
  if (computerState !== 'closed') {
    if (key === 'escape') {
      if (computerState === 'desktop') closeComputer();
      event.preventDefault();
    }
    return;
  }

  if (key === 'escape' && !document.querySelector('#graphics-settings-overlay')?.classList.contains('hidden')) {
    closeGraphicsSettings();
    event.preventDefault();
    return;
  }
  if (key === 'e') {
    if (!event.repeat) openComputer();
    event.preventDefault();
    return;
  }
  if (key === 'p') {
    if (!event.repeat) toggleGraphicsSettings();
    event.preventDefault();
    return;
  }
  if (!document.querySelector('#graphics-settings-overlay')?.classList.contains('hidden')) return;
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(key)) {
    keys.add(key);
    event.preventDefault();
  }
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

const graphicsOverlay = document.querySelector('#graphics-settings-overlay');
const graphicsControls = {
  preset: document.querySelector('#graphics-preset'),
  scale: document.querySelector('#graphics-scale'),
  scaleValue: document.querySelector('#graphics-scale-value'),
  distance: document.querySelector('#graphics-distance'),
  distanceValue: document.querySelector('#graphics-distance-value'),
  lod: document.querySelector('#graphics-lod'),
  lodValue: document.querySelector('#graphics-lod-value'),
  antialias: document.querySelector('#graphics-antialias'),
  shadows: document.querySelector('#graphics-shadows'),
  shadowResolution: document.querySelector('#graphics-shadow-resolution'),
  culling: document.querySelector('#graphics-culling'),
  preload: document.querySelector('#graphics-preload')
};
function updateGraphicsPanel() {
  if (!graphicsOverlay) return;
  if (graphicsControls.preset) graphicsControls.preset.value = graphicsSettings.preset;
  if (graphicsControls.scale) graphicsControls.scale.value = String(Math.round(graphicsSettings.renderScale * 100));
  if (graphicsControls.scaleValue) graphicsControls.scaleValue.textContent = `${Math.round(graphicsSettings.renderScale * 100)}%`;
  if (graphicsControls.distance) graphicsControls.distance.value = String(graphicsSettings.renderDistance);
  if (graphicsControls.distanceValue) graphicsControls.distanceValue.textContent = `${graphicsSettings.renderDistance} m`;
  if (graphicsControls.lod) graphicsControls.lod.value = String(graphicsSettings.lodDistance);
  if (graphicsControls.lodValue) graphicsControls.lodValue.textContent = `${graphicsSettings.lodDistance} m`;
  if (graphicsControls.antialias) graphicsControls.antialias.value = graphicsSettings.antialias;
  if (graphicsControls.shadows) graphicsControls.shadows.checked = graphicsSettings.shadows;
  if (graphicsControls.shadowResolution) graphicsControls.shadowResolution.value = String(graphicsSettings.shadowResolution);
  if (graphicsControls.culling) graphicsControls.culling.checked = graphicsSettings.frustumCulling;
  if (graphicsControls.preload) graphicsControls.preload.checked = graphicsSettings.preload;
}
function openGraphicsSettings() {
  keys.clear();
  updateGraphicsPanel();
  graphicsOverlay?.classList.remove('hidden');
  graphicsOverlay?.setAttribute('aria-hidden', 'false');
}
function closeGraphicsSettings() {
  graphicsOverlay?.classList.add('hidden');
  graphicsOverlay?.setAttribute('aria-hidden', 'true');
  keys.clear();
  updateChunks();
  updateOceanVisibility();
  renderScene();
}
function toggleGraphicsSettings() {
  if (!graphicsOverlay) return;
  if (graphicsOverlay.classList.contains('hidden')) openGraphicsSettings();
  else closeGraphicsSettings();
}
graphicsControls.preset?.addEventListener('change', (event) => setQualityPreset(event.target.value));
graphicsControls.scale?.addEventListener('input', (event) => {
  graphicsSettings.renderScale = clampSetting(event.target.value, 50, 100, 72) / 100;
  graphicsSettings.preset = 'custom';
  renderScalePreset = 'performance';
  applyGraphicsSettings();
});
graphicsControls.distance?.addEventListener('input', (event) => {
  graphicsSettings.renderDistance = Math.round(clampSetting(event.target.value, 140, 420, 230));
  graphicsSettings.preset = 'custom';
  applyGraphicsSettings();
  const cx = Math.floor(boatX / chunkSize), cz = Math.floor(boatZ / chunkSize);
  const radius = getChunkLoadRadius();
  pruneChunkQueue(cx, cz, radius);
  if (graphicsSettings.preload) queueChunkNeighborhood(cx, cz, radius);
  else {
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) generateChunk(cx + dx, cz + dz);
  }
  updateChunks();
});
graphicsControls.lod?.addEventListener('input', (event) => {
  graphicsSettings.lodDistance = Math.round(clampSetting(event.target.value, 55, 260, 100));
  graphicsSettings.preset = 'custom';
  applyGraphicsSettings();
  updateChunks();
});
graphicsControls.antialias?.addEventListener('change', (event) => {
  graphicsSettings.antialias = event.target.value === 'fxaa' ? 'fxaa' : 'off';
  graphicsSettings.preset = 'custom';
  applyGraphicsSettings();
  renderScene();
});
graphicsControls.shadows?.addEventListener('change', (event) => {
  graphicsSettings.shadows = Boolean(event.target.checked);
  graphicsSettings.preset = 'custom';
  applyGraphicsSettings();
  renderScene();
});
graphicsControls.shadowResolution?.addEventListener('change', (event) => {
  graphicsSettings.shadowResolution = [256, 512, 1024].includes(Number(event.target.value)) ? Number(event.target.value) : 512;
  graphicsSettings.preset = 'custom';
  applyGraphicsSettings();
  renderScene();
});
graphicsControls.culling?.addEventListener('change', (event) => {
  graphicsSettings.frustumCulling = Boolean(event.target.checked);
  graphicsSettings.preset = 'custom';
  applyGraphicsSettings();
  updateChunks();
  updateOceanVisibility();
  renderScene();
});
graphicsControls.preload?.addEventListener('change', (event) => {
  graphicsSettings.preload = Boolean(event.target.checked);
  graphicsSettings.preset = 'custom';
  persistGraphicsSettings();
  const cx = Math.floor(boatX / chunkSize), cz = Math.floor(boatZ / chunkSize);
  const radius = getChunkLoadRadius();
  if (graphicsSettings.preload) {
    pruneChunkQueue(cx, cz, radius);
    queueChunkNeighborhood(cx, cz, radius);
  } else {
    chunkQueue.length = 0;
    queuedChunkKeys.clear();
  }
});
document.querySelector('#graphics-close-button')?.addEventListener('click', closeGraphicsSettings);
graphicsOverlay?.addEventListener('click', (event) => { if (event.target === graphicsOverlay) closeGraphicsSettings(); });

function completeComputerSignIn() {
  if (computerState !== 'login') return;
  computerState = 'desktop';
  computerElapsed = 0;
  setComputerScreenStage('desktop');
}
loginContinueButton?.addEventListener('click', completeComputerSignIn);
document.addEventListener('keydown', (event) => {
  if (computerState === 'login' && event.key === 'Enter') {
    event.preventDefault();
    completeComputerSignIn();
  }
});

document.querySelectorAll('.touch-button').forEach((button) => {
  const key = button.id === 'touch-left' ? 'a' : button.id === 'touch-right' ? 'd' : button.id === 'touch-throttle' ? 'w' : 's';
  button.addEventListener('pointerdown', (event) => { event.preventDefault(); keys.add(key); });
  button.addEventListener('pointerup', () => keys.delete(key)); button.addEventListener('pointercancel', () => keys.delete(key));
});

const speedLabel = document.querySelector('#speed'), objectiveLabel = document.querySelector('#objective'), objectiveDistance = document.querySelector('#objective-distance'), routeCount = document.querySelector('#route-count'), compassLabel = document.querySelector('#compass');
const clock = new THREE.Clock();

function formatTime(seconds) { const min = Math.floor(seconds / 60), sec = Math.floor(seconds % 60), cs = Math.floor((seconds % 1) * 100); return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`; }

function animate() {
  animationFrameId = null;
  if (computerState === 'desktop') return;
  ensureAnimationLoop();
  const dt = Math.min(clock.getDelta(), 0.04);

  if (!graphicsOverlay?.classList.contains('hidden')) {
    updateCameraFrustum();
    updateChunks();
    updateOceanVisibility();
    renderScene();
    return;
  }

  // Once the display has gone black, do not simulate or render any sailing
  // objects. The CSS desktop runs independently while the WebGL loop sleeps.
  if (sceneRenderSuspended) {
    updateComputerSequence(dt);
    return;
  }

  // During the camera-in shot, keep only the boat's short coast, camera,
  // visibility checks and draw call alive. Skip waves, wakes, AI movement and
  // HUD work so the transition does not compete with the normal sailing loop.
  if (computerState === 'camera-in') {
    time += dt;
    speed = THREE.MathUtils.damp(speed, 0, 3.2, dt);
    const coastDirection = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    boatX += coastDirection.x * speed * dt;
    boatZ += coastDirection.z * speed * dt;
    for (const collider of colliders) {
      const dx = boatX - collider.x;
      const dz = boatZ - collider.z;
      const distance = Math.hypot(dx, dz);
      if (distance < collider.radius && distance > 0.001) {
        boatX = collider.x + (dx / distance) * collider.radius;
        boatZ = collider.z + (dz / distance) * collider.radius;
        speed = 0;
      }
    }
    boat.position.set(boatX, waveHeight(boatX, boatZ, time) + 0.38, boatZ);
    distantOcean.position.set(boatX, -1.15, boatZ);
    boat.rotation.y = heading;
    boat.rotation.z = THREE.MathUtils.damp(boat.rotation.z, 0, 4, dt);
    boat.rotation.x = THREE.MathUtils.damp(boat.rotation.x, 0, 4, dt);
    steeringWheel.rotation.z = THREE.MathUtils.damp(steeringWheel.rotation.z, 0, 5, dt);
    propellerBlades.forEach((blade) => { blade.rotation.x += (Math.abs(speed) * 0.32 + 0.08) * dt; });
    updateComputerSequence(dt);
    updateOceanTiles();
    updateCameraFrustum();
    updateChunks();
    if (graphicsSettings.preload) processChunkQueue(1);
    updateOceanVisibility();
    renderScene();
    return;
  }

  // The fade-to-black is CSS-only; the previous WebGL frame can remain on the
  // canvas, so do not spend GPU time drawing an unchanged sailing scene.
  if (computerState === 'fade-in') {
    updateComputerSequence(dt);
    return;
  }

  // Restore only the camera view while exiting Fjord OS; resume vessel/water
  // simulation after the camera has returned to the sailing position.
  if (computerState === 'camera-out') {
    updateComputerSequence(dt);
    updateCameraFrustum();
    updateChunks();
    updateOceanVisibility();
    renderScene();
    return;
  }

  time += dt;
  const controlsLocked = computerState !== 'closed';
  const forward = !controlsLocked && (keys.has('w') || keys.has('arrowup'));
  const reverse = !controlsLocked && (keys.has('s') || keys.has('arrowdown'));
  const left = !controlsLocked && (keys.has('a') || keys.has('arrowleft'));
  const right = !controlsLocked && (keys.has('d') || keys.has('arrowright'));
  const boost = !controlsLocked && keys.has('shift');
  if (forward || reverse || left || right) { if (!routeComplete) elapsed += dt; }

  const usingBoost = boost && forward && boostEnergy > 0;
  if (usingBoost) boostEnergy = Math.max(0, boostEnergy - 24 * dt); else boostEnergy = Math.min(100, boostEnergy + 8 * dt);
  const targetSpeed = forward ? (usingBoost ? 18 : 7.6) : reverse ? -4 : 0;
  speed = THREE.MathUtils.damp(speed, targetSpeed, 1.25, dt);
  const steering = (left ? 1 : 0) - (right ? 1 : 0);
  if (steering) {
    const steeringStrength = THREE.MathUtils.clamp(Math.abs(speed) / 8, 0.18, 1);
    heading += steering * (reverse ? -1 : 1) * 0.95 * steeringStrength * dt;
  }

  const forwardVector = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  boatX += forwardVector.x * speed * dt; boatZ += forwardVector.z * speed * dt;
  for (const collider of colliders) {
    const dx = boatX - collider.x, dz = boatZ - collider.z, distance = Math.hypot(dx, dz);
    if (distance < collider.radius) { if (distance > 0.001) { boatX = collider.x + dx / distance * collider.radius; boatZ = collider.z + dz / distance * collider.radius; } speed *= -0.18; }
  }

  const localWave = (
    waveHeight(boatX - 1.2, boatZ, time) +
    waveHeight(boatX + 1.2, boatZ, time) +
    waveHeight(boatX, boatZ - 1.2, time) +
    waveHeight(boatX, boatZ + 1.2, time)
  ) * 0.25;
  const boatHeight = THREE.MathUtils.clamp(localWave + 0.38, -0.15, 1.02);
  boat.position.set(boatX, boatHeight, boatZ);
  distantOcean.position.set(boatX, -1.15, boatZ);
  boat.rotation.y = heading;
  boat.rotation.z = THREE.MathUtils.damp(boat.rotation.z, Math.sin(time * 1.35) * 0.025 + (left ? 0.06 : right ? -0.06 : 0), 3.2, dt);
  boat.rotation.x = THREE.MathUtils.damp(boat.rotation.x, Math.sin(time * 1.1) * 0.018, 3.2, dt);
  steeringWheel.rotation.z = THREE.MathUtils.damp(steeringWheel.rotation.z, steering * 0.55, 5, dt);
  propellerBlades.forEach((blade) => blade.rotation.x += (Math.abs(speed) * 0.32 + 0.08) * dt);

  updateOceanTiles();
  updateOceanWaves(dt);

  if (Math.abs(speed) > 0.8) {
    const count = THREE.MathUtils.clamp(Math.ceil(Math.abs(speed) * 0.7), 2, 12);
    for (let n = 0; n < count; n++) {
      const i = wakeCursor++ % WAKE_CAPACITY, side = (n % 2 ? 1 : -1) * (0.48 + Math.random() * 0.32), stern = 2.7 + Math.random() * 0.75;
      wakePositions[i * 3] = boatX - forwardVector.x * stern + Math.cos(heading) * side;
      wakePositions[i * 3 + 2] = boatZ - forwardVector.z * stern + Math.sin(heading) * side;
      wakePositions[i * 3 + 1] = waveHeight(wakePositions[i * 3], wakePositions[i * 3 + 2], time) + 0.16;
      wakeLives[i] = 5.5 + Math.random() * 4; wakeVX[i] = -forwardVector.x * 0.16 + (Math.random() - 0.5) * 0.12; wakeVZ[i] = -forwardVector.z * 0.16 + (Math.random() - 0.5) * 0.12;
    }
  }
  for (let i = 0; i < WAKE_CAPACITY; i++) if (wakeLives[i] > 0) { wakeLives[i] -= dt; wakePositions[i * 3] += wakeVX[i] * dt; wakePositions[i * 3 + 2] += wakeVZ[i] * dt; wakePositions[i * 3 + 1] = waveHeight(wakePositions[i * 3], wakePositions[i * 3 + 2], time) + 0.14; } else wakePositions[i * 3 + 1] = -100;
  wakeGeometry.attributes.position.needsUpdate = true;

  aiBoats.forEach((ai, i) => {
    ai.userData.heading += Math.sin(time * 0.18 + i) * dt * 0.12;
    ai.position.x += Math.sin(ai.userData.heading) * 1.8 * dt;
    ai.position.z -= Math.cos(ai.userData.heading) * 1.8 * dt;
    ai.position.y = waveHeight(ai.position.x, ai.position.z, time) + 0.35;
    ai.rotation.y = ai.userData.heading;
    ai.rotation.z = Math.sin(time * 1.2 + i) * 0.022;
    ai.rotation.x = Math.sin(time * 0.95 + i * 0.7) * 0.014;
    if (!controlsLocked && Math.hypot(ai.position.x - boatX, ai.position.z - boatZ) < 4.5) {
      boatX -= forwardVector.x * 0.8;
      boatZ -= forwardVector.z * 0.8;
      speed *= -0.25;
    }
  });

  if (computerState === 'closed') {
    camera.position.lerp(getFollowCameraPosition(cameraRestorePosition), 1 - Math.exp(-6.5 * dt));
    camera.lookAt(getFollowCameraLookTarget(computerLookTarget));
  }
  updateComputerSequence(dt);

  let nearestIndex = -1, nearestDistance = Infinity;
  checkpoints.forEach((point, i) => {
    if (checkpointReached[i]) return;
    const distance = Math.hypot(point.x - boatX, point.z - boatZ); if (distance < nearestDistance) { nearestDistance = distance; nearestIndex = i; }
    if (distance < 7) { checkpointReached[i] = true; waypointMarkers[i].visible = false; nearestIndex = -1; const toast = document.querySelector('#quest-toast'); if (document.querySelector('#toast-title')) document.querySelector('#toast-title').textContent = checkpointNames[i]; toast?.classList.remove('hidden'); clearTimeout(window.questToastTimeout); window.questToastTimeout = setTimeout(() => toast?.classList.add('hidden'), 2600); }
  });
  if (nearestIndex >= 0) { objectiveLabel.textContent = checkpointNames[nearestIndex]; objectiveDistance.textContent = `${Math.round(nearestDistance)} m`; }
  const reachedCount = checkpointReached.filter(Boolean).length; routeCount.textContent = `${reachedCount}/${checkpoints.length}`;
  if (reachedCount === checkpoints.length && !routeComplete) { routeComplete = true; objectiveLabel.textContent = 'Route complete'; objectiveDistance.textContent = 'FINISHED'; document.querySelector('#finish-card')?.classList.remove('hidden'); document.querySelector('#finish-time').textContent = formatTime(elapsed); }

  const degrees = ((heading * -180 / Math.PI) + 360) % 360;
  compassLabel.textContent = `${String(Math.round(degrees)).padStart(3, '0')}°`;
  checkpoints.forEach((point, i) => {
    const marker = document.querySelector(`#map-marker-${i}`); if (!marker) return; marker.style.display = checkpointReached[i] ? 'none' : 'block';
    const dx = point.x - boatX, dz = point.z - boatZ;
    const forwardX = Math.sin(heading), forwardZ = -Math.cos(heading);
    const rightX = Math.cos(heading), rightZ = Math.sin(heading);
    const forwardAmount = dx * forwardVector.x + dz * forwardVector.z;
    const rightAmount = -(dx * forwardVector.z + dz * (-forwardVector.x));
    marker.style.left = `${THREE.MathUtils.clamp(50 + rightAmount * 0.32, 10, 90)}%`; marker.style.top = `${THREE.MathUtils.clamp(50 - forwardAmount * 0.32, 10, 90)}%`;
  });

  speedLabel.textContent = (speed * 0.72).toFixed(1);
  const boostBar = document.querySelector('#boost-bar'); if (boostBar) boostBar.style.width = `${boostEnergy}%`;
  updateCameraFrustum();
  updateChunks();
  if (graphicsSettings.preload) processChunkQueue(1);
  updateOceanVisibility();
  renderScene();
}


document.querySelector('#keep-exploring-button')?.addEventListener('click', () => { document.querySelector('#finish-card')?.classList.add('hidden'); objectiveLabel.textContent = 'Free exploration'; objectiveDistance.textContent = 'NO ACTIVE QUEST'; });
document.querySelector('#restart-button')?.addEventListener('click', () => location.reload());
document.querySelector('#resume-button')?.addEventListener('click', () => document.querySelector('#pause-overlay')?.classList.add('hidden'));
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (!sceneRenderSuspended && computerState !== 'desktop') applyRenderScale();
  else if (effectComposer) {
    effectComposer.setSize(innerWidth, innerHeight);
    updateFxaaResolution();
  }
});



// Preload the starting coastline and compile the scene's shader variants before
// removing the loading cover. The world is procedural, so this prepares local
// geometry/materials and GPU programs rather than downloading a large map.
async function preloadStartingWorld() {
  const screen = document.querySelector('#loading-screen');
  const bar = document.querySelector('#loading-bar');
  const label = document.querySelector('#loading-label');
  const setProgress = (value, message) => {
    if (bar) bar.style.width = `${value}%`;
    if (label) label.textContent = message;
  };
  try {
    setProgress(8, 'Applying display profile');
    applyGraphicsSettings();
    setProgress(18, 'Generating nearby coastline');
    updateOceanTiles();
    updateCameraFrustum();
    updateChunks();
    setProgress(42, 'Preparing water and boat');
    renderer.compileAsync ? await renderer.compileAsync(scene, camera) : renderer.compile(scene, camera);
    setProgress(72, 'Warming up graphics pipeline');
    renderScene();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    renderScene();
    setProgress(92, graphicsSettings.preload ? 'Preparing nearby sectors' : 'Finishing setup');
    if (graphicsSettings.preload) processChunkQueue(2, true);
    renderScene();
  } catch (error) {
    console.warn('Fjording Sim preload completed with fallback:', error);
  }
  setProgress(100, 'Ready to explore');
  await new Promise((resolve) => setTimeout(resolve, 220));
  screen?.classList.add('loaded');
  animate();
}

preloadStartingWorld();
