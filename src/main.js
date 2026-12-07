import * as THREE from 'three';
import './style.css';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91bec4);
scene.fog = new THREE.FogExp2(0x91bec4, 0.0018);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1400);
camera.position.set(0, 8, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xcdeeff, 0x315c63, 1.45));
const sun = new THREE.DirectionalLight(0xffedb5, 3.1);
sun.position.set(-90, 120, 55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.camera.far = 300;
scene.add(sun);

const oceanGeometry = new THREE.PlaneGeometry(1100, 1100, 190, 190);
oceanGeometry.rotateX(-Math.PI / 2);
const oceanMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x1b7282,
  roughness: 0.28,
  metalness: 0.05,
  clearcoat: 0.85,
  clearcoatRoughness: 0.22,
  flatShading: false,
  transparent: true,
  opacity: 0.96
});
const ocean = new THREE.Mesh(oceanGeometry, oceanMaterial);
ocean.receiveShadow = true;
scene.add(ocean);
const basePositions = oceanGeometry.attributes.position.array.slice();

function waveHeight(x, z, t) {
  const swellA = Math.sin(x * 0.038 + t * 0.72) * 0.38;
  const swellB = Math.cos(z * 0.032 - t * 0.55) * 0.31;
  const rollingCross = Math.sin((x - z) * 0.062 + t * 0.92) * 0.14;
  const chop = Math.sin((x * 0.7 + z) * 0.055 + t * 1.18) * 0.12;
  const ripple = Math.sin(x * 0.21 - t * 1.7) * Math.cos(z * 0.17 + t * 1.2) * 0.025;
  const glint = Math.sin((x + z) * 0.14 + t * 0.42) * 0.018;
  return swellA + swellB + rollingCross + chop + ripple + glint;
}

function makeHullGeometry(length, beam, depth) {
  const verts = [];
  const indices = [];
  const rings = [
    { z: -length / 2, w: 0.05, d: 0.05 },
    { z: -length * 0.38, w: beam * 0.78, d: depth * 0.78 },
    { z: length * 0.25, w: beam, d: depth },
    { z: length * 0.46, w: beam * 0.62, d: depth * 0.72 },
  ];
  const segs = 8;
  rings.forEach((ring, r) => {
    for (let s = 0; s < segs; s++) {
      const angle = (s / segs) * Math.PI * 2;
      const x = Math.cos(angle) * ring.w;
      let y;
      if (Math.sin(angle) < 0) y = ring.d * Math.sin(angle) - depth * 0.18;
      else y = ring.d * Math.sin(angle) * 0.42;
      verts.push(x, y, ring.z);
    }
  });
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const n = (s + 1) % segs;
      const a = r * segs + s;
      const b = r * segs + n;
      const c = (r + 1) * segs + n;
      const d = (r + 1) * segs + s;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const boat = new THREE.Group();
scene.add(boat);

const hullMat = new THREE.MeshPhysicalMaterial({ color: 0x355f70, roughness: 0.42, metalness: 0.12, clearcoat: 0.65, clearcoatRoughness: 0.28, flatShading: true });
const deckMat = new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: 0.68, flatShading: true });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x172f3b, roughness: 0.48, metalness: 0.1 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x91b9c3, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb9c1c1, roughness: 0.22, metalness: 0.82 });

const hull = new THREE.Mesh(makeHullGeometry(5.7, 1.38, 0.82), hullMat);
hull.position.y = 0.12;
hull.rotation.y = Math.PI;
hull.castShadow = true;
hull.receiveShadow = true;
boat.add(hull);

const deck = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 3.15), deckMat);
deck.position.set(0, 0.64, 0.15);
deck.castShadow = true;
boat.add(deck);

const frontDeck = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), deckMat);
frontDeck.scale.set(1.18, 0.12, 1.15);
frontDeck.position.set(0, 0.68, -1.62);
frontDeck.castShadow = true;
boat.add(frontDeck);

const console = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.58, 0.72), trimMat);
console.position.set(0, 0.98, 0.7);
console.castShadow = true;
boat.add(console);

const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.64, 0.055), glassMat);
windshield.position.set(0, 1.42, 0.38);
windshield.rotation.x = -0.42;
boat.add(windshield);

const steeringColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), chromeMat);
steeringColumn.position.set(0, 1.22, 0.92);
steeringColumn.rotation.x = -0.45;
boat.add(steeringColumn);

const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), chromeMat);
steeringWheel.position.set(0, 1.42, 1.05);
steeringWheel.rotation.x = Math.PI / 2;
steeringWheel.castShadow = true;
boat.add(steeringWheel);

for (const side of [-1, 1]) {
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.7, 8), chromeMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(side * 0.98, 0.48, 0);
  rail.castShadow = true;
  boat.add(rail);
}

const engine = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 0.58), trimMat);
engine.position.set(0, 0.55, 2.72);
engine.castShadow = true;
boat.add(engine);

const engineCover = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), hullMat);
engineCover.scale.set(0.86, 1.15, 1);
engineCover.position.set(0, 0.98, 2.64);
engineCover.castShadow = true;
boat.add(engineCover);

const propeller = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.82, 8), chromeMat);
propeller.position.set(0, 0.18, 2.8);
propeller.rotation.z = Math.PI / 2;
boat.add(propeller);

const propellerBlades = [];
for (let i = 0; i < 3; i++) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.48), chromeMat);
  blade.position.set(Math.cos(i * Math.PI * 2 / 3) * 0.32, 0.18, 2.8);
  blade.rotation.y = i * Math.PI * 2 / 3;
  propellerBlades.push(blade);
  boat.add(blade);
}

const wakeGeometry = new THREE.BufferGeometry();
const wakePositions = new Float32Array(90 * 3);
wakeGeometry.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
const wakeMaterial = new THREE.PointsMaterial({ color: 0xdaf5ef, size: 0.22, transparent: true, opacity: 0.38, depthWrite: false });
const wake = new THREE.Points(wakeGeometry, wakeMaterial);
scene.add(wake);

const wakeParticleCount = 700;
const wakeParticleGeometry = new THREE.BufferGeometry();
const wakeParticlePositions = new Float32Array(wakeParticleCount * 3);
const wakeParticleLives = new Float32Array(wakeParticleCount);
const wakeParticleVelocityX = new Float32Array(wakeParticleCount);
const wakeParticleVelocityZ = new Float32Array(wakeParticleCount);
wakeParticleGeometry.setAttribute('position', new THREE.BufferAttribute(wakeParticlePositions, 3));
for (let i = 0; i < wakeParticleCount; i++) wakeParticleLives[i] = -1;
const wakeParticleMaterial = new THREE.PointsMaterial({
  color: 0xe6fbf6,
  size: 0.34,
  transparent: true,
  opacity: 0.58,
  depthWrite: false,
  sizeAttenuation: true
});
const persistentWake = new THREE.Points(wakeParticleGeometry, wakeParticleMaterial);
scene.add(persistentWake);
let wakeSpawnCursor = 0;

const islandCollision = [];
function makeIsland(x, z, scale = 1, accent = 0x557c67, kind = 'mountain') {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(5.4 * scale, 2), new THREE.MeshStandardMaterial({ color: accent, flatShading: true, roughness: 0.96 }));
  rock.scale.set(kind === 'long' ? 2.5 : kind === 'round' ? 1.45 : 1.9, kind === 'round' ? 0.45 : 0.62, kind === 'long' ? 0.75 : 1.15);
  rock.position.y = 1.25 * scale;
  rock.castShadow = true;
  rock.receiveShadow = true;
  group.add(rock);

  if (kind === 'mountain') {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(2.8 * scale, 8 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x3d6658, flatShading: true, roughness: 1 }));
    peak.position.set(1.4 * scale, 5.4 * scale, -1.2 * scale);
    peak.castShadow = true;
    group.add(peak);
    const snow = new THREE.Mesh(new THREE.ConeGeometry(0.65 * scale, 2.1 * scale, 7), new THREE.MeshStandardMaterial({ color: 0xe8eee2, roughness: 0.9 }));
    snow.position.copy(peak.position).add(new THREE.Vector3(0, 3.4 * scale, 0));
    group.add(snow);
  } else if (kind === 'beach' || kind === 'palm') {
    const beach = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5 * scale, 12.8 * scale, 1.55 * scale, 24),
      new THREE.MeshStandardMaterial({ color: 0xdac797, roughness: 0.95 })
    );
    beach.position.y = 0.15 * scale;
    beach.receiveShadow = true;
    group.add(beach);
    const palmCount = 5 + Math.floor(Math.random() * 7);
    for (let i = 0; i < palmCount; i++) {
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 3.2 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x80623e, roughness: 1 }));
      trunk.position.y = 2.8 * scale;
      trunk.rotation.z = (i % 3 - 1) * 0.08;
      palm.add(trunk);
      for (let leaf = 0; leaf < 7; leaf++) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 2.2 * scale, 5), new THREE.MeshStandardMaterial({ color: 0x3d7b50, roughness: 0.9 }));
        crown.position.y = 4.5 * scale;
        crown.rotation.z = Math.PI / 2.8;
        crown.rotation.y = leaf * Math.PI * 2 / 7;
        palm.add(crown);
      }
      palm.position.set((i - 3.5) * 1.2 * scale, 0, Math.sin(i * 1.7) * 2.4 * scale);
      group.add(palm);
    }
  } else if (kind === 'lighthouse') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0 * scale, 1.25 * scale, 7 * scale, 12), new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.7 }));
    tower.position.set(0, 4.5 * scale, 0);
    tower.castShadow = true;
    group.add(tower);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.04 * scale, 1.15 * scale, 1.3 * scale, 12), new THREE.MeshStandardMaterial({ color: 0xb94e43, roughness: 0.7 }));
    stripe.position.set(0, 5.4 * scale, 0);
    group.add(stripe);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.62 * scale, 0.62 * scale, 0.9 * scale, 10), new THREE.MeshStandardMaterial({ color: 0xffdf91, emissive: 0xe9a941, emissiveIntensity: 2, roughness: 0.25 }));
    lantern.position.set(0, 8.25 * scale, 0);
    group.add(lantern);
  } else {
    for (let i = 0; i < (kind === 'round' ? 5 : 7); i++) {
      const pine = new THREE.Mesh(new THREE.ConeGeometry(0.75 * scale, 3.2 * scale, 7), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2f5e4c : 0x3d704f, roughness: 1 }));
      pine.position.set((i - 3) * 1.5 * scale, 2.6 * scale, Math.sin(i * 2.1) * 2.1 * scale);
      pine.castShadow = true;
      group.add(pine);
    }
  }
  group.position.set(x, -1.0, z);
  scene.add(group);
  islandCollision.push({ x, z, radius: 7.8 * scale * (kind === 'long' ? 1.45 : 1), group });
  return group;
}

makeIsland(-78, -125, 2.8, 0x567963, 'lighthouse');
makeIsland(120, -185, 3.4, 0x647a62, 'forest');
makeIsland(175, 55, 2.5, 0x4f7969, 'palm');
makeIsland(-155, 85, 2.1, 0x66816c, 'long');
makeIsland(-185, -35, 2.0, 0x5d7d67, 'forest');
makeIsland(55, 155, 2.4, 0x54765f, 'beach');

function makeShipwreck(x, z, rotation = 0) {
  const wreck = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 8.5), new THREE.MeshStandardMaterial({ color: 0x604331, roughness: 0.95, flatShading: true }));
  hull.position.y = 0.35;
  hull.rotation.z = 0.12;
  hull.castShadow = true;
  wreck.add(hull);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 5.8), new THREE.MeshStandardMaterial({ color: 0x7a5a40, roughness: 1 }));
    rail.position.set(side * 1.7, 1.2, -0.4);
    rail.rotation.z = side * 0.12;
    wreck.add(rail);
  }
  wreck.position.set(x, 0, z);
  wreck.rotation.y = rotation;
  scene.add(wreck);
  wreck.userData.collider = { x, z, radius: 4.8 };
  return wreck;
}

makeShipwreck(-115, 145, 0.55);
makeShipwreck(185, -35, -0.38);

function makeFishingDock(x, z, rotation = 0) {
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.22, 2.4), new THREE.MeshStandardMaterial({ color: 0x73563d, roughness: 0.92 }));
  deck.position.y = 0.72;
  deck.castShadow = true;
  dock.add(deck);
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x594531, roughness: 1 }));
    post.position.set(i * 1.05, 0.1, i % 2 ? -0.9 : 0.9);
    dock.add(post);
  }
  dock.position.set(x, 0, z);
  dock.rotation.y = rotation;
  scene.add(dock);
}
makeFishingDock(-145, 32, 0.25);

const checkpoints = [
  new THREE.Vector3(-78, 0, -95),
  new THREE.Vector3(-155, 0, -5),
  new THREE.Vector3(105, 0, -95),
  new THREE.Vector3(-145, 0, 32),
  new THREE.Vector3(205, 0, 55),
  new THREE.Vector3(-125, 0, 85),
];
const checkpointNames = [
  'Visit the lighthouse',
  'Explore the forest inlet',
  'Clear the eastern channel',
  'Discover the old fishing dock',
  'Land at the palm beach',
  'Scout the long cliffs',
];
const checkpointKinds = ['lighthouse', 'forest', 'channel', 'dock', 'beach', 'cliffs'];

const checkpointReached = new Array(checkpoints.length).fill(false);
const waypointMarkers = [];
checkpoints.forEach((p, i) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: 0xf6c66f, transparent: true, opacity: 0.85 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(p).setY(3.4);
  scene.add(ring);
  waypointMarkers.push(ring);
  const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.5, 10), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf1b963 : 0xd96c55, roughness: 0.45 }));
  buoy.position.copy(p).setY(0.35);
  buoy.castShadow = true;
  scene.add(buoy);
});

let heading = 0;
let speed = 5;
let boatX = 0;
let boatZ = 0;
let time = 0;
let currentCheckpoint = -1;
let raceStarted = false;
let elapsed = 0;
let routeComplete = false;
let windDirection = -0.35;
let boostEnergy = 100;
const clock = new THREE.Clock();
const speedLabel = document.querySelector('#speed');
const objectiveLabel = document.querySelector('#objective');
const objectiveDistance = document.querySelector('#objective-distance');
const compassLabel = document.querySelector('#compass');
const routeCount = document.querySelector('#route-count');

const keys = new Set();
addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd'].includes(key)) e.preventDefault();
  if (key === 'p') document.querySelector('#pause-overlay')?.classList.toggle('hidden');
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function setTouchControl(id, key) {
  const el = document.querySelector(id);
  if (!el) return;
  const down = (e) => { e.preventDefault(); keys.add(key); };
  const up = (e) => { e.preventEvent?.(); keys.delete(key); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}
setTouchControl('#touch-left', 'a');
setTouchControl('#touch-right', 'd');
setTouchControl('#touch-throttle', 'w');
setTouchControl('#touch-brake', 's');

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

const worldSeed = 842619;
const chunkSize = 180;
const chunkRadius = 2;
const generatedChunks = new Map();

function seededRandom(cx, cz, salt = 0) {
  let n = (cx * 374761393 + cz * 668265263 + worldSeed + salt * 144269) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  n = (n ^ (n >> 16)) >>> 0;
  return n / 4294967295;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  time += dt;

  const forward = keys.has('w') || keys.has('arrowup');
  const reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const boost = keys.has('shift');

  if (forward || reverse || left || right) raceStarted = true;
  if (raceStarted && !routeComplete) elapsed += dt;

  const usingBoost = boost && forward && boostEnergy > 0;
  if (usingBoost) boostEnergy = Math.max(0, boostEnergy - 24 * dt);
  else boostEnergy = Math.min(100, boostEnergy + 8 * dt);
  const targetSpeed = forward ? (usingBoost ? 18 : 7.6) : reverse ? -4 : 0;
  speed = THREE.MathUtils.damp(speed, targetSpeed, 1.25, dt);
  const steering = (left ? 1 : 0) - (right ? 1 : 0);
  if (steering !== 0) {
    const steeringSpeed = THREE.MathUtils.clamp(Math.abs(speed) / 8, 0.18, 1);
    heading -= steering * 0.95 * steeringSpeed * dt;
  }

  const previousBoatX = boatX;
  const previousBoatZ = boatZ;
  const forwardVector = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  boatX += forwardVector.x * speed * dt;
  boatZ += forwardVector.z * speed * dt;

  for (const island of islandCollision) {
    const dx = boatX - island.x;
    const dz = boatZ - island.z;
    const distance = Math.hypot(dx, dz);
    if (distance < island.radius) {
      if (distance > 0.001) {
        boatX = island.x + dx / distance * island.radius;
        boatZ = island.z + dz / distance * island.radius;
      }
      speed *= -0.18;
      heading += steering * dt * 0.25;
      break;
    }
  }

  const localWave = waveHeight(boatX, boatZ, time);
  boat.position.set(boatX, localWave + 0.28, boatZ);
  boat.rotation.y = heading;
  boat.rotation.z = THREE.MathUtils.damp(boat.rotation.z, Math.sin(time * 1.35) * 0.025 + (left ? 0.06 : right ? -0.06 : 0), 3.2, dt);
  boat.rotation.x = THREE.MathUtils.damp(boat.rotation.x, Math.sin(time * 1.1) * 0.018, 3.2, dt);
  steeringWheel.rotation.z = THREE.MathUtils.damp(steeringWheel.rotation.z, steering * 0.55, 5, dt);
  propellerBlades.forEach((blade, i) => {
    blade.rotation.x += (Math.abs(speed) * 0.32 + 0.08) * dt;
    blade.position.y = 0.18 + Math.sin(time * 8 + i) * 0.005;
  });

  const positions = oceanGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = basePositions[i * 3];
    const z = basePositions[i * 3 + 2];
    positions.array[i * 3 + 1] = waveHeight(x + boatX * 0.18, z + boatZ * 0.18, time);
  }
  positions.needsUpdate = true;
  oceanGeometry.computeVertexNormals();

  const wakeArray = wakeGeometry.attributes.position.array;
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1;
    const back = 1.8 + (i / 90) * 15;
    const jitter = Math.sin(i * 7.31 + time * 2.2) * 0.18;
    wakeArray[i * 3] = boatX - Math.sin(heading) * back + Math.cos(heading) * side * (0.45 + i * 0.006) + jitter;
    wakeArray[i * 3 + 1] = waveHeight(wakeArray[i * 3], boatZ - Math.cos(heading) * back, time) + 0.12;
    wakeArray[i * 3 + 2] = boatZ + Math.cos(heading) * back + Math.sin(heading) * side * (0.45 + i * 0.006);
  }
  wakeGeometry.attributes.position.needsUpdate = true;
  wakeMaterial.opacity = THREE.MathUtils.clamp(speed / 18, 0.08, 0.48);

  if (Math.abs(speed) > 0.8) {
    const spawnCount = THREE.MathUtils.clamp(Math.ceil(Math.abs(speed) * 0.7), 2, 12);
    for (let n = 0; n < spawnCount; n++) {
      const i = wakeSpawnCursor++ % wakeParticleCount;
      const side = (n % 2 ? 1 : -1) * (0.48 + Math.random() * 0.32);
      const sternOffset = 2.7 + Math.random() * 0.75;
      wakeParticlePositions[i * 3] = boatX - forwardVector.x * sternOffset + Math.cos(heading) * side;
      wakeParticlePositions[i * 3 + 2] = boatZ - forwardVector.z * sternOffset + Math.sin(heading) * side;
      wakeParticlePositions[i * 3 + 1] = waveHeight(wakeParticlePositions[i * 3], wakeParticlePositions[i * 3 + 2], time) + 0.16;
      wakeParticleLives[i] = 5.5 + Math.random() * 4;
      wakeParticleVelocityX[i] = -forwardVector.x * (0.12 + Math.random() * 0.12) + (Math.random() - 0.5) * 0.12;
      wakeParticleVelocityZ[i] = -forwardVector.z * (0.12 + Math.random() * 0.12) + (Math.random() - 0.5) * 0.12;
    }
  }

  for (let i = 0; i < wakeParticleCount; i++) {
    if (wakeParticleLives[i] > 0) {
      wakeParticleLives[i] -= dt;
      wakeParticlePositions[i * 3] += wakeParticleVelocityX[i] * dt;
      wakeParticlePositions[i * 3 + 2] += wakeParticleVelocityZ[i] * dt;
      wakeParticlePositions[i * 3 + 1] = waveHeight(wakeParticlePositions[i * 3], wakeParticlePositions[i * 3 + 2], time) + 0.14;
    } else if (wakeParticlePositions[i * 3 + 1] > -50) {
      wakeParticlePositions[i * 3 + 1] = -100;
    }
  }
  wakeParticleGeometry.attributes.position.needsUpdate = true;

  const behind = new THREE.Vector3(Math.sin(heading) * 13.5, 7.2, Math.cos(heading) * 13.5);
  const desiredCamera = new THREE.Vector3(boatX, 0, boatZ).add(behind);
  desiredCamera.y += 1.1;
  camera.position.lerp(desiredCamera, 1 - Math.exp(-6.5 * dt));
  camera.lookAt(boatX, 2.25, boatZ);

  let nearestIndex = -1;
  let nearestDistance = Infinity;
  checkpoints.forEach((target, i) => {
    if (checkpointReached[i]) return;
    const distance = Math.hypot(target.x - boatX, target.z - boatZ);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = i;
    }
    if (distance < 7) {
      checkpointReached[i] = true;
      waypointMarkers[i].visible = false;
      nearestIndex = -1;
      const toast = document.querySelector('#quest-toast');
      const toastTitle = document.querySelector('#toast-title');
      if (toastTitle) toastTitle.textContent = checkpointNames[i];
      toast?.classList.remove('hidden');
      clearTimeout(window.questToastTimeout);
      window.questToastTimeout = setTimeout(() => toast?.classList.add('hidden'), 2600);
    }
  });

  if (nearestIndex >= 0) {
    currentCheckpoint = nearestIndex;
    const target = checkpoints[currentCheckpoint];
    const distance = nearestDistance;
    objectiveLabel.textContent = checkpointNames[currentCheckpoint];
    objectiveDistance.textContent = `${Math.round(distance)} m`;
    waypointMarkers[currentCheckpoint].rotation.z = time * 0.5;
  }

  const reachedCount = checkpointReached.filter(Boolean).length;
  routeCount.textContent = `${reachedCount}/${checkpoints.length}`;
  if (reachedCount === checkpoints.length && !routeComplete) {
    routeComplete = true;
    objectiveLabel.textContent = 'Route complete';
    objectiveDistance.textContent = 'FINISHED';
    document.querySelector('#finish-card')?.classList.remove('hidden');
    document.querySelector('#finish-time').textContent = formatTime(elapsed);
  }

  const degrees = ((heading * -180 / Math.PI) + 360) % 360;
  compassLabel.textContent = `${String(Math.round(degrees)).padStart(3, '0')}°`;
  document.querySelector('#wind-arrow')?.style.setProperty('--wind-angle', `${windDirection * 180 / Math.PI + 90}deg`);
  document.querySelector('#minimap-boat')?.style.setProperty('--boat-heading', `${degrees}deg`);

  checkpoints.forEach((target, i) => {
    const marker = document.querySelector(`#map-marker-${i}`);
    if (!marker) return;
    marker.style.display = checkpointReached[i] ? 'none' : 'block';
    const dx = target.x - boatX;
    const dz = target.z - boatZ;

    const forwardX = Math.sin(heading);
    const forwardZ = -Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = Math.sin(heading);
    const forwardAmount = dx * forwardX + dz * forwardZ;
    const rightAmount = dx * rightX + dz * rightZ;

    const scale = 0.32;
    const px = THREE.MathUtils.clamp(50 + rightAmount * scale, 10, 90);
    const py = THREE.MathUtils.clamp(50 - forwardAmount * scale, 10, 90);
    marker.style.left = `${px}%`;
    marker.style.top = `${py}%`;
  });

  for (const island of islandCollision) {
    island.group.visible = Math.hypot(island.x - boatX, island.z - boatZ) < 260;
  }

  speedLabel.textContent = (speed * 0.72).toFixed(1);

  const boostBar = document.querySelector('#boost-bar');
  if (boostBar) boostBar.style.width = `${boostEnergy}%`;

  updateWorldChunks();
  updateAiBoats();
  updateAiAvoidance();

  renderer.render(scene, camera);
}
animate();

document.querySelector('#restart-button')?.addEventListener('click', () => location.reload());
document.querySelector('#resume-button')?.addEventListener('click', () => document.querySelector('#pause-overlay')?.classList.add('hidden'));

for (const side of [-1, 1]) {
  const runningLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 6),
    new THREE.MeshStandardMaterial({ color: side < 0 ? 0xe34f56 : 0x77dfbd, emissive: side < 0 ? 0x8b1d24 : 0x2d8067, emissiveIntensity: 1.4 })
  );
  runningLight.position.set(side * 0.86, 0.82, -2.42);
  boat.add(runningLight);
}
const cleatGeo = new THREE.BoxGeometry(0.26, 0.045, 0.09);
for (const z of [-1.15, 1.15]) {
  for (const side of [-1, 1]) {
    const cleat = new THREE.Mesh(cleatGeo, chromeMat);
    cleat.position.set(side * 0.88, 0.76, z);
    boat.add(cleat);
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});

function makeDockAtIsland(x, z, scale, rotation) {
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5 * scale, 0.22, 2.4 * scale), new THREE.MeshStandardMaterial({ color: 0x73563d, roughness: 0.92 }));
  deck.position.y = 0.72;
  deck.castShadow = true;
  dock.add(deck);
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x594531, roughness: 1 }));
    post.position.set(i * 1.05 * scale, 0.1, i % 2 ? -0.9 * scale : 0.9 * scale);
    dock.add(post);
  }
  dock.position.set(x, 0, z);
  dock.rotation.y = rotation;
  scene.add(dock);
  islandCollision.push({ x: x + Math.sin(rotation) * 3, z: z - Math.cos(rotation) * 3, radius: 2.2 * scale, group: dock });
}

function generateChunk(cx, cz) {
  const key = `${cx},${cz}`;
  if (generatedChunks.has(key)) return;
  const chunk = new THREE.Group();
  chunk.name = `chunk-${key}`;
  chunk.userData.chunkKey = key;
  scene.add(chunk);

  for (let i = 0; i < 3; i++) {
    const r = seededRandom(cx, cz, i);
    if (r < 0.22) continue;
    const x = cx * chunkSize + (seededRandom(cx, cz, i + 10) - 0.5) * 150;
    const z = cz * chunkSize + (seededRandom(cx, cz, i + 20) - 0.5) * 150;
    const scale = 0.75 + seededRandom(cx, cz, i + 30) * 2.2;
    const kindRoll = seededRandom(cx, cz, i + 40);
    const kind = kindRoll < 0.18 ? 'lighthouse' : kindRoll < 0.38 ? 'palm' : kindRoll < 0.58 ? 'forest' : kindRoll < 0.78 ? 'long' : 'beach';
    const savedKind = kind;
    const savedAccent = new THREE.Color().setHSL(0.32 + seededRandom(cx, cz, i + 50) * 0.07, 0.32, 0.34);
    const island = makeIsland(x, z, scale, savedAccent.getHex(), savedKind);
    island.userData.chunkKey = key;
    chunk.add(island);

    if (kind === 'palm' || kind === 'beach') {
      const dockAngle = seededRandom(cx, cz, i + 60) * Math.PI * 2;
      makeDockAtIsland(x + Math.cos(dockAngle) * 11 * scale, z + Math.sin(dockAngle) * 11 * scale, 0.8 + scale * 0.12, dockAngle);
    }
  }

  if (seededRandom(cx, cz, 71) > 0.72) {
    const wreckX = cx * chunkSize + (seededRandom(cx, cz, 72) - 0.5) * 130;
    const wreckZ = cz * chunkSize + (seededRandom(cx, cz, 73) - 0.5) * 130;
    makeShipwreck(wreckX, wreckZ, seededRandom(cx, cz, 74) * Math.PI * 2);
  }

  generatedChunks.set(key, chunk);
}

function updateWorldChunks() {
  const cx = Math.floor(boatX / chunkSize);
  const cz = Math.floor(boatZ / chunkSize);
  for (let dz = -chunkRadius; dz <= chunkRadius; dz++) {
    for (let dx = -chunkRadius; dx <= chunkRadius; dx++) generateChunk(cx + dx, cz + dz);
  }
  for (const [key, chunk] of generatedChunks) {
    const [x, z] = key.split(',').map(Number);
    chunk.visible = Math.max(Math.abs(x - cx), Math.abs(z - cz)) <= chunkRadius;
  }
}

updateWorldChunks();

document.querySelector('#keep-exploring-button')?.addEventListener('click', () => {
  document.querySelector('#finish-card')?.classList.add('hidden');
  objectiveLabel.textContent = 'Free exploration';
  objectiveDistance.textContent = 'NO ACTIVE QUEST';
});

const aiBoats = [];
function makeAiBoat(x, z, headingValue) {
  const ai = new THREE.Group();
  const aiHull = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.8, 5), new THREE.MeshStandardMaterial({ color: 0xd8d0bf, roughness: 0.55, metalness: 0.08, flatShading: true }));
  aiHull.rotation.x = Math.PI / 2;
  aiHull.scale.set(0.7, 1, 0.48);
  ai.add(aiHull);
  ai.position.set(x, 0.5, z);
  ai.userData.heading = headingValue;
  ai.userData.radius = 3;
  scene.add(ai);
  aiBoats.push(ai);
}
makeAiBoat(-35, -50, 0.4);
makeAiBoat(75, 40, -1.1);
makeAiBoat(-145, 165, 2.2);

const aiBoatPath = new Map();
function updateAiBoats() {
  aiBoats.forEach((ai, i) => {
    ai.userData.heading += Math.sin(time * 0.18 + i) * dt * 0.12;
    ai.position.x += Math.sin(ai.userData.heading) * 1.8 * dt;
    ai.position.z -= Math.cos(ai.userData.heading) * 1.8 * dt;
    ai.position.y = waveHeight(ai.position.x, ai.position.z, time) + 0.35;
    ai.rotation.y = ai.userData.heading;
    ai.rotation.z = Math.sin(time * 1.2 + i) * 0.025;
    if (Math.hypot(ai.position.x - boatX, ai.position.z - boatZ) < 4.5) {
      boatX -= forwardVector.x * 0.8;
      boatZ -= forwardVector.z * 0.8;
      speed *= -0.25;
    }
  });
}

const aiAvoidanceTargets = [];
function updateAiAvoidance() {
  aiAvoidanceTargets.length = 0;
  islandCollision.forEach((island) => {
    const target = new THREE.Vector3(island.x, 0, island.z);
    aiAvoidanceTargets.push(target);
  });
  aiBoats.forEach((ai) => {
    const { heading, radius } = ai.userData;
    const avoidanceForce = new THREE.Vector3();
    aiAvoidanceTargets.forEach((target) => {
      const dx = target.x - ai.position.x;
      const dz = target.z - ai.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < radius * 2) {
        const angle = Math.atan2(dz, dx);
        const steer = angle - heading;
        if (steer > Math.PI) steer -= Math.PI * 2;
        if (steer < -Math.PI) steer += Math.PI * 2;
        const strength = THREE.MathUtils.clamp((radius * 2 - distance) / (radius * 2), 0, 1);
        avoidanceForce.x -= Math.cos(steer) * strength * 0.08;
        avoidanceForce.z -= Math.sin(steer) * strength * 0.08;
      }
    });
    if (avoidanceForce.length() > 0) {
      avoidanceForce.normalize();
      ai.userData.heading = Math.atan2(avoidanceForce.z, avoidanceForce.x);
    }
  });
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  time += dt;

  const forward = keys.has('w') || keys.has('arrowup');
  const reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const boost = keys.has('shift');

  if (forward || reverse || left || right) raceStarted = true;
  if (raceStarted && !routeComplete) elapsed += dt;

  const usingBoost = boost && forward && boostEnergy > 0;
  if (usingBoost) boostEnergy = Math.max(0, boostEnergy - 24 * dt);
  else boostEnergy = Math.min(100, boostEnergy + 8 * dt);
  const targetSpeed = forward ? (usingBoost ? 18 : 7.6) : reverse ? -4 : 0;
  speed = THREE.MathUtils.damp(speed, targetSpeed, 1.25, dt);
  const steering = (left ? 1 : 0) - (right ? 1 : 0);
  if (steering !== 0) {
    const steeringSpeed = THREE.MathUtils.clamp(Math.abs(speed) / 8, 0.18, 1);
    heading -= steering * 0.95 * steeringSpeed * dt;
  }

  const previousBoatX = boatX;
  const previousBoatZ = boatZ;
  const forwardVector = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  boatX += forwardVector.x * speed * dt;
  boatZ += forwardVector.z * speed * dt;

  for (const island of islandCollision) {
    const dx = boatX - island.x;
    const dz = boatZ - island.z;
    const distance = Math.hypot(dx, dz);
    if (distance < island.radius) {
      if (distance > 0.001) {
        boatX = island.x + dx / distance * island.radius;
        boatZ = island.z + dz / distance * island.radius;
      }
      speed *= -0.18;
      heading += steering * dt * 0.25;
      break;
    }
  }

  const localWave = waveHeight(boatX, boatZ, time);
  boat.position.set(boatX, localWave + 0.28, boatZ);
  boat.rotation.y = heading;
  boat.rotation.z = THREE.MathUtils.damp(boat.rotation.z, Math.sin(time * 1.35) * 0.025 + (left ? 0.06 : right ? -0.06 : 0), 3.2, dt);
  boat.rotation.x = THREE.MathUtils.damp(boat.rotation.x, Math.sin(time * 1.1) * 0.018, 3.2, dt);
  steeringWheel.rotation.z = THREE.MathUtils.damp(steeringWheel.rotation.z, steering * 0.55, 5, dt);
  propellerBlades.forEach((blade, i) => {
    blade.rotation.x += (Math.abs(speed) * 0.32 + 0.08) * dt;
    blade.position.y = 0.18 + Math.sin(time * 8 + i) * 0.005;
  });

  const positions = oceanGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = basePositions[i * 3];
    const z = basePositions[i * 3 + 2];
    positions.array[i * 3 + 1] = waveHeight(x + boatX * 0.18, z + boatZ * 0.18, time);
  }
  positions.needsUpdate = true;
  oceanGeometry.computeVertexNormals();

  const wakeArray = wakeGeometry.attributes.position.array;
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1;
    const back = 1.8 + (i / 90) * 15;
    const jitter = Math.sin(i * 7.31 + time * 2.2) * 0.18;
    wakeArray[i * 3] = boatX - Math.sin(heading) * back + Math.cos(heading) * side * (0.45 + i * 0.006) + jitter;
    wakeArray[i * 3 + 1] = waveHeight(wakeArray[i * 3], boatZ - Math.cos(heading) * back, time) + 0.12;
    wakeArray[i * 3 + 2] = boatZ + Math.cos(heading) * back + Math.sin(heading) * side * (0.45 + i * 0.006);
  }
  wakeGeometry.attributes.position.needsUpdate = true;
  wakeMaterial.opacity = THREE.MathUtils.clamp(speed / 18, 0.08, 0.48);

  if (Math.abs(speed) > 0.8) {
    const spawnCount = THREE.MathUtils.clamp(Math.ceil(Math.abs(speed) * 0.7), 2, 12);
    for (let n = 0; n < spawnCount; n++) {
      const i = wakeSpawnCursor++ % wakeParticleCount;
      const side = (n % 2 ? 1 : -1) * (0.48 + Math.random() * 0.32);
      const sternOffset = 2.7 + Math.random() * 0.75;
      wakeParticlePositions[i * 3] = boatX - forwardVector.x * sternOffset + Math.cos(heading) * side;
      wakeParticlePositions[i * 3 + 2] = boatZ - forwardVector.z * sternOffset + Math.sin(heading) * side;
      wakeParticlePositions[i * 3 + 1] = waveHeight(wakeParticlePositions[i * 3], wakeParticlePositions[i * 3 + 2], time) + 0.16;
      wakeParticleLives[i] = 5.5 + Math.random() * 4;
      wakeParticleVelocityX[i] = -forwardVector.x * (0.12 + Math.random() * 0.12) + (Math.random() - 0.5) * 0.12;
      wakeParticleVelocityZ[i] = -forwardVector.z * (0.12 + Math.random() * 0.12) + (Math.random() - 0.5) * 0.12;
    }
  }

  for (let i = 0; i < wakeParticleCount; i++) {
    if (wakeParticleLives[i] > 0) {
      wakeParticleLives[i] -= dt;
      wakeParticlePositions[i * 3] += wakeParticleVelocityX[i] * dt;
      wakeParticlePositions[i * 3 + 2] += wakeParticleVelocityZ[i] * dt;
      wakeParticlePositions[i * 3 + 1] = waveHeight(wakeParticlePositions[i * 3], wakeParticlePositions[i * 3 + 2], time) + 0.14;
    } else if (wakeParticlePositions[i * 3 + 1] > -50) {
      wakeParticlePositions[i * 3 + 1] = -100;
    }
  }
  wakeParticleGeometry.attributes.position.needsUpdate = true;

  const behind = new THREE.Vector3(Math.sin(heading) * 13.5, 7.2, Math.cos(heading) * 13.5);
  const desiredCamera = new THREE.Vector3(boatX, 0, boatZ).add(behind);
  desiredCamera.y += 1.1;
  camera.position.lerp(desiredCamera, 1 - Math.exp(-6.5 * dt));
  camera.lookAt(boatX, 2.25, boatZ);

  let nearestIndex = -1;
  let nearestDistance = Infinity;
  checkpoints.forEach((target, i) => {
    if (checkpointReached[i]) return;
    const distance = Math.hypot(target.x - boatX, target.z - boatZ);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = i;
    }
    if (distance < 7) {
      checkpointReached[i] = true;
      waypointMarkers[i].visible = false;
      nearestIndex = -1;
      const toast = document.querySelector('#quest-toast');
      const toastTitle = document.querySelector('#toast-title');
      if (toastTitle) toastTitle.textContent = checkpointNames[i];
      toast?.classList.remove('hidden');
      clearTimeout(window.questToastTimeout);
      window.questToastTimeout = setTimeout(() => toast?.classList.add('hidden'), 2600);
    }
  });

  if (nearestIndex >= 0) {
    currentCheckpoint = nearestIndex;
    const target = checkpoints[currentCheckpoint];
    const distance = nearestDistance;
    objectiveLabel.textContent = checkpointNames[currentCheckpoint];
    objectiveDistance.textContent = `${Math.round(distance)} m`;
    waypointMarkers[currentCheckpoint].rotation.z = time * 0.5;
  }

  const reachedCount = checkpointReached.filter(Boolean).length;
  routeCount.textContent = `${reachedCount}/${checkpoints.length}`;
  if (reachedCount === checkpoints.length && !routeComplete) {
    routeComplete = true;
    objectiveLabel.textContent = 'Route complete';
    objectiveDistance.textContent = 'FINISHED';
    document.querySelector('#finish-card')?.classList.remove('hidden');
    document.querySelector('#finish-time').textContent = formatTime(elapsed);
  }

  const degrees = ((heading * -180 / Math.PI) + 360) % 360;
  compassLabel.textContent = `${String(Math.round(degrees)).padStart(3, '0')}°`;
  document.querySelector('#wind-arrow')?.style.setProperty('--wind-angle', `${windDirection * 180 / Math.PI + 90}deg`);
  document.querySelector('#minimap-boat')?.style.setProperty('--boat-heading', `${degrees}deg`);

  checkpoints.forEach((target, i) => {
    const marker = document.querySelector(`#map-marker-${i}`);
    if (!marker) return;
    marker.style.display = checkpointReached[i] ? 'none' : 'block';
    const dx = target.x - boatX;
    const dz = target.z - boatZ;

    const forwardX = Math.sin(heading);
    const forwardZ = -Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = Math.sin(heading);
    const forwardAmount = dx * forwardX + dz * forwardZ;
    const rightAmount = dx * rightX + dz * rightZ;

    const scale = 0.32;
    const px = THREE.MathUtils.clamp(50 + rightAmount * scale, 10, 90);
    const py = THREE.MathUtils.clamp(50 - forwardAmount * scale, 10, 90);
    marker.style.left = `${px}%`;
    marker.style.top = `${py}%`;
  });

  for (const island of islandCollision) {
    island.group.visible = Math.hypot(island.x - boatX, island.z - boatZ) < 260;
  }

  speedLabel.textContent = (speed * 0.72).toFixed(1);

  const boostBar = document.querySelector('#boost-bar');
  if (boostBar) boostBar.style.width = `${boostEnergy}%`;

  updateWorldChunks();
  updateAiBoats();
  updateAiAvoidance();

  renderer.render(scene, camera);
}
animate();

document.querySelector('#restart-button')?.addEventListener('click', () => location.reload());
document.querySelector('#resume-button')?.addEventListener('click', () => document.querySelector('#pause-overlay')?.classList.add('hidden'));

for (const side of [-1, 1]) {
  const runningLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 6),
    new THREE.MeshStandardMaterial({ color: side < 0 ? 0xe34f56 : 0x77dfbd, emissive: side < 0 ? 0x8b1d24 : 0x2d8067, emissiveIntensity: 1.4 })
  );
  runningLight.position.set(side * 0.86, 0.82, -2.42);
  boat.add(runningLight);
}
const cleatGeo = new THREE.BoxGeometry(0.26, 0.045, 0.09);
for (const z of [-1.15, 1.15]) {
  for (const side of [-1, 1]) {
    const cleat = new THREE.Mesh(cleatGeo, chromeMat);
    cleat.position.set(side * 0.88, 0.76, z);
    boat.add(cleat);
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});

function makeDockAtIsland(x, z, scale, rotation) {
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5 * scale, 0.22, 2.4 * scale), new THREE.MeshStandardMaterial({ color: 0x73563d, roughness: 0.92 }));
  deck.position.y = 0.72;
  deck.castShadow = true;
  dock.add(deck);
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x594531, roughness: 1 }));
    post.position.set(i * 1.05 * scale, 0.1, i % 2 ? -0.9 * scale : 0.9 * scale);
    dock.add(post);
  }
  dock.position.set(x, 0, z);
  dock.rotation.y = rotation;
  scene.add(dock);
  islandCollision.push({ x: x + Math.sin(rotation) * 3, z: z - Math.cos(rotation) * 3, radius: 2.2 * scale, group: dock });
}

function generateChunk(cx, cz) {
  const key = `${cx},${cz}`;
  if (generatedChunks.has(key)) return;
  const chunk = new THREE.Group();
  chunk.name = `chunk-${key}`;
  chunk.userData.chunkKey = key;
  scene.add(chunk);

  for (let i = 0; i < 3; i++) {
    const r = seededRandom(cx, cz, i);
    if (r < 0.22) continue;
    const x = cx * chunkSize + (seededRandom(cx, cz, i + 10) - 0.5) * 150;
    const z = cz * chunkSize + (seededRandom(cx, cz, i + 20) - 0.5) * 150;
    const scale = 0.75 + seededRandom(cx, cz, i + 30) * 2.2;
    const kindRoll = seededRandom(cx, cz, i + 40);
    const kind = kindRoll < 0.18 ? 'lighthouse' : kindRoll < 0.38 ? 'palm' : kindRoll < 0.58 ? 'forest' : kindRoll < 0.78 ? 'long' : 'beach';
    const savedKind = kind;
    const savedAccent = new THREE.Color().setHSL(0.32 + seededRandom(cx, cz, i + 50) * 0.07, 0.32, 0.34);
    const island = makeIsland(x, z, scale, savedAccent.getHex(), savedKind);
    island.userData.chunkKey = key;
    chunk.add(island);

    if (kind === 'palm' || kind === 'beach') {
      const dockAngle = seededRandom(cx, cz, i + 60) * Math.PI * 2;
      makeDockAtIsland(x + Math.cos(dockAngle) * 11 * scale, z + Math.sin(dockAngle) * 11 * scale, 0.8 + scale * 0.12, dockAngle);
    }
  }

  if (seededRandom(cx, cz, 71) > 0.72) {
    const wreckX = cx * chunkSize + (seededRandom(cx, cz, 72) - 0.5) * 130;
    const wreckZ = cz * chunkSize + (seededRandom(cx, cz, 73) - 0.5) * 130;
    makeShipwreck(wreckX, wreckZ, seededRandom(cx, cz, 74) * Math.PI * 2);
  }

  generatedChunks.set(key, chunk);
}

function updateWorldChunks() {
  const cx = Math.floor(boatX / chunkSize);
  const cz = Math.floor(boatZ / chunkSize);
  for (let dz = -chunkRadius; dz <= chunkRadius; dz++) {
    for (let dx = -chunkRadius; dx <= chunkRadius; dx++) generateChunk(cx + dx, cz + dz);
  }
  for (const [key, chunk] of generatedChunks) {
    const [x, z] = key.split(',').map(Number);
    chunk.visible = Math.max(Math.abs(x - cx), Math.abs(z - cz)) <= chunkRadius;
  }
}

updateWorldChunks();

document.querySelector('#keep-exploring-button')?.addEventListener('click', () => {
  document.querySelector('#finish-card')?.classList.add('hidden');
  objectiveLabel.textContent = 'Free exploration';
  objectiveDistance.textContent = 'NO ACTIVE QUEST';
});

