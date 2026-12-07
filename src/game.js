import * as THREE from 'three';
import './style.css';

const seed = 842619;
const chunkSize = 180;
const chunks = new Map();
const colliders = [];
const aiBoats = [];

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91bec4);
scene.fog = new THREE.FogExp2(0x91bec4, 0.0018);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1400);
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

const oceanGeometry = new THREE.PlaneGeometry(260, 260, 100, 100);
oceanGeometry.rotateX(-Math.PI / 2);
const oceanMaterial = new THREE.MeshPhysicalMaterial({ color: 0x1b7282, roughness: 0.28, metalness: 0.05, clearcoat: 0.85, clearcoatRoughness: 0.22, opacity: 0.96, transparent: true });
const oceanTiles = new Map();
function updateOceanTiles() {
  const cx = Math.floor(boatX / 260);
  const cz = Math.floor(boatZ / 260);
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = cx + dx;
      const tz = cz + dz;
      const key = `${tx},${tz}`;
      let tile = oceanTiles.get(key);
      if (!tile) {
        tile = new THREE.Mesh(oceanGeometry.clone(), oceanMaterial);
        tile.receiveShadow = true;
        scene.add(tile);
        oceanTiles.set(key, tile);
      }
      tile.position.set(tx * 260, 0, tz * 260);
      tile.visible = true;
      tile.userData.active = true;
    }
  }
  for (const [key, tile] of oceanTiles) {
    const [tx, tz] = key.split(',').map(Number);
    const distance = Math.max(Math.abs(tx - cx), Math.abs(tz - cz));
    if (distance > 3) {
      tile.visible = false;
      tile.userData.active = false;
    }
  }
}
const ocean = oceanTiles;
const basePositions = oceanGeometry.attributes.position.array.slice();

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

const wakePositions = new Float32Array(700 * 3), wakeLives = new Float32Array(700), wakeVX = new Float32Array(700), wakeVZ = new Float32Array(700);
const wakeGeometry = new THREE.BufferGeometry(); wakeGeometry.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
const wake = new THREE.Points(wakeGeometry, new THREE.PointsMaterial({ color: 0xe6fbf6, size: 0.34, transparent: true, opacity: 0.58, depthWrite: false, sizeAttenuation: true }));
scene.add(wake); wakeLives.fill(-1); let wakeCursor = 0;

function makeIsland(x, z, scale, kind, parent = scene) {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(5.4 * scale, 2), new THREE.MeshStandardMaterial({ color: kind === 'palm' || kind === 'beach' ? 0x66805d : 0x557c67, roughness: 0.96, flatShading: true }));
  rock.scale.set(kind === 'long' ? 2.5 : 1.9, kind === 'beach' ? 0.42 : 0.62, kind === 'long' ? 0.75 : 1.15); rock.position.y = 1.25 * scale; rock.castShadow = true; group.add(rock);

  if (kind === 'lighthouse') {
    // Build the tapered tower as adjoining open-ended sections. This avoids
    // overlapping surfaces between the white tower and its red stripe, which
    // otherwise cause z-fighting when viewed from a distance.
    const towerBottom = 1;
    const stripeBottom = 4.75;
    const stripeTop = 6.05;
    const towerTop = 8;
    const towerRadiusAt = (y) => 1.25 - ((y - towerBottom) / (towerTop - towerBottom)) * 0.25;
    const towerWhite = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.7 });
    const towerRed = new THREE.MeshStandardMaterial({ color: 0xb94e43, roughness: 0.7 });

    for (const section of [
      { bottom: towerBottom, top: stripeBottom, material: towerWhite },
      { bottom: stripeBottom, top: stripeTop, material: towerRed },
      { bottom: stripeTop, top: towerTop, material: towerWhite }
    ]) {
      const lowerRadius = towerRadiusAt(section.bottom) * scale;
      const upperRadius = towerRadiusAt(section.top) * scale;
      const height = (section.top - section.bottom) * scale;
      const segment = new THREE.Mesh(
        new THREE.CylinderGeometry(upperRadius, lowerRadius, height, 12, 1, true),
        section.material
      );
      segment.position.y = ((section.bottom + section.top) / 2) * scale;
      segment.castShadow = true;
      group.add(segment);
    }

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.78 * scale, 0.78 * scale, 1.1 * scale, 10), new THREE.MeshStandardMaterial({ color: 0xffdf91, emissive: 0xe9a941, emissiveIntensity: 2.4, roughness: 0.25 })); lantern.position.set(0, 8.25 * scale, 0); lantern.castShadow = true; group.add(lantern);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35 * scale, 1.15 * scale, 12), new THREE.MeshStandardMaterial({ color: 0x5b3f35, roughness: 0.72 })); roof.position.set(0, 9.35 * scale, 0); roof.castShadow = true; group.add(roof);
  } else if (kind === 'palm' || kind === 'beach') {
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(11.5 * scale, 12.8 * scale, 1.55 * scale, 24), new THREE.MeshStandardMaterial({ color: 0xdac797, roughness: 0.95 })); sand.position.y = 0.15 * scale; sand.receiveShadow = true; group.add(sand);
    const palmCount = 5 + Math.floor(Math.random() * 7);
    for (let i = 0; i < palmCount; i++) {
      const palm = new THREE.Group();
      const height = (2.8 + Math.random() * 1.2) * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, height, 7), new THREE.MeshStandardMaterial({ color: 0x80623e, roughness: 1 })); trunk.position.y = height / 2; palm.add(trunk);
      for (let leaf = 0; leaf < 7; leaf++) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 2.2 * scale, 5), new THREE.MeshStandardMaterial({ color: 0x3d7b50, roughness: 0.9 })); crown.position.y = height; crown.rotation.z = Math.PI / 2.8; crown.rotation.y = leaf * Math.PI * 2 / 7; palm.add(crown);
      }
      palm.position.set((i - palmCount / 2) * 1.2 * scale, 0, Math.sin(i * 1.7) * 2.4 * scale); group.add(palm);
    }
  } else {
    const treeCount = 5 + Math.floor(Math.random() * 5);
    for (let i = 0; i < treeCount; i++) {
      const size = scale * (0.75 + Math.random() * 0.55);
      const tree = new THREE.Mesh(new THREE.ConeGeometry(0.75 * size, 3.2 * size, 7), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2f5e4c : 0x3d704f, roughness: 1 }));
      tree.position.set((i - treeCount / 2) * 1.5 * size, 2.6 * size, Math.sin(i * 2.1) * 2.1 * size); tree.castShadow = true; group.add(tree);
    }
  }
  group.position.set(x, -1, z); parent.add(group);
  const islandRadius = kind === 'beach' || kind === 'palm' ? 11.8 * scale : 9.2 * scale * (kind === 'long' ? 1.45 : 1);
  colliders.push({ x, z, radius: islandRadius, group });
  return group;
}

function makeDock(x, z, scale, rotation) {
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5 * scale, 0.22, 2.4 * scale), new THREE.MeshStandardMaterial({ color: 0x73563d, roughness: 0.92 })); deck.position.y = 0.72; deck.castShadow = true; dock.add(deck);
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x594531, roughness: 1 })); post.position.set(i * 1.05 * scale, 0.1, i % 2 ? -0.9 * scale : 0.9 * scale); dock.add(post);
  }
  dock.position.set(x, 0, z); dock.rotation.y = rotation; scene.add(dock); colliders.push({ x, z, radius: 2.2 * scale, group: dock });
}

function makeShipwreck(x, z, rotation) {
  const wreck = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 8.5), new THREE.MeshStandardMaterial({ color: 0x604331, roughness: 0.95, flatShading: true })); hull.position.y = 0.35; hull.rotation.z = 0.12; hull.castShadow = true; wreck.add(hull);
  for (const side of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 5.8), new THREE.MeshStandardMaterial({ color: 0x7a5a40, roughness: 1 })); rail.position.set(side * 1.7, 1.2, -0.4); wreck.add(rail); }
  wreck.position.set(x, 0, z); wreck.rotation.y = rotation; scene.add(wreck); colliders.push({ x, z, radius: 4.8, group: wreck });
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
function generateChunk(cx, cz) {
  const key = `${cx},${cz}`; if (generatedChunks.has(key)) return;
  const group = new THREE.Group(); scene.add(group);
  for (let i = 0; i < 3; i++) {
    const r = seeded(cx, cz, i); if (r < 0.22) continue;
    const x = cx * chunkSize + (seeded(cx, cz, i + 10) - 0.5) * 150;
    const z = cz * chunkSize + (seeded(cx, cz, i + 20) - 0.5) * 150;
    const scale = 0.75 + seeded(cx, cz, i + 30) * 2.2;
    const roll = seeded(cx, cz, i + 40);
    const kind = roll < 0.18 ? 'lighthouse' : roll < 0.38 ? 'palm' : roll < 0.58 ? 'forest' : roll < 0.78 ? 'long' : 'beach';
    const island = makeIsland(x, z, scale, kind, group);
    if (kind === 'palm' || kind === 'beach') {
      const angle = seeded(cx, cz, i + 60) * Math.PI * 2;
      makeDock(x + Math.cos(angle) * 11 * scale, z + Math.sin(angle) * 11 * scale, 0.7 + scale * 0.1, angle);
      dockParentFix(group, island);
    }
  }
  generatedChunks.set(key, group);
}
function dockParentFix(_group, _island) {}
function updateChunks() {
  const cx = Math.floor(boatX / chunkSize), cz = Math.floor(boatZ / chunkSize);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) generateChunk(cx + dx, cz + dz);
  generatedChunks.forEach((group, key) => {
    const [x, z] = key.split(',').map(Number);
    group.visible = Math.max(Math.abs(x - cx), Math.abs(z - cz)) <= 2;
  });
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
addEventListener('keydown', (event) => { const key = event.key.toLowerCase(); keys.add(key); if ('wasdarrowupdownleftright '.includes(key)) event.preventEvent?.(); event.preventDefault?.(); if (key === 'p') document.querySelector('#pause-overlay')?.classList.toggle('hidden'); });
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

document.querySelectorAll('.touch-button').forEach((button) => {
  const key = button.id === 'touch-left' ? 'a' : button.id === 'touch-right' ? 'd' : button.id === 'touch-throttle' ? 'w' : 's';
  button.addEventListener('pointerdown', (event) => { event.preventDefault(); keys.add(key); });
  button.addEventListener('pointerup', () => keys.delete(key)); button.addEventListener('pointercancel', () => keys.delete(key));
});

const speedLabel = document.querySelector('#speed'), objectiveLabel = document.querySelector('#objective'), objectiveDistance = document.querySelector('#objective-distance'), routeCount = document.querySelector('#route-count'), compassLabel = document.querySelector('#compass');
const clock = new THREE.Clock();

function formatTime(seconds) { const min = Math.floor(seconds / 60), sec = Math.floor(seconds % 60), cs = Math.floor((seconds % 1) * 100); return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`; }

let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04); time += dt;
  const forward = keys.has('w') || keys.has('arrowup'), reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft'), right = keys.has('d') || keys.has('arrowright'), boost = keys.has('shift');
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
  boat.position.set(boatX, boatHeight, boatZ); boat.rotation.y = heading;
  boat.rotation.z = THREE.MathUtils.damp(boat.rotation.z, Math.sin(time * 1.35) * 0.025 + (left ? 0.06 : right ? -0.06 : 0), 3.2, dt);
  boat.rotation.x = THREE.MathUtils.damp(boat.rotation.x, Math.sin(time * 1.1) * 0.018, 3.2, dt);
  steeringWheel.rotation.z = THREE.MathUtils.damp(steeringWheel.rotation.z, steering * 0.55, 5, dt);
  propellerBlades.forEach((blade) => blade.rotation.x += (Math.abs(speed) * 0.32 + 0.08) * dt);

  updateOceanTiles();
  for (const tile of oceanTiles.values()) {
    if (!tile.visible) continue;
    const positions = tile.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const lx = basePositions[i * 3];
      const lz = basePositions[i * 3 + 2];
      positions.array[i * 3 + 1] = waveHeight(lx + tile.position.x + boatX * 0.18, lz + tile.position.z + boatZ * 0.18, time);
    }
    positions.needsUpdate = true;
  }
  if (Math.floor(time * 8) !== Math.floor((time - dt) * 8)) oceanGeometry.computeVertexNormals();

  if (Math.abs(speed) > 0.8) {
    const count = THREE.MathUtils.clamp(Math.ceil(Math.abs(speed) * 0.7), 2, 12);
    for (let n = 0; n < count; n++) {
      const i = wakeCursor++ % 700, side = (n % 2 ? 1 : -1) * (0.48 + Math.random() * 0.32), stern = 2.7 + Math.random() * 0.75;
      wakePositions[i * 3] = boatX - forwardVector.x * stern + Math.cos(heading) * side;
      wakePositions[i * 3 + 2] = boatZ - forwardVector.z * stern + Math.sin(heading) * side;
      wakePositions[i * 3 + 1] = waveHeight(wakePositions[i * 3], wakePositions[i * 3 + 2], time) + 0.16;
      wakeLives[i] = 5.5 + Math.random() * 4; wakeVX[i] = -forwardVector.x * 0.16 + (Math.random() - 0.5) * 0.12; wakeVZ[i] = -forwardVector.z * 0.16 + (Math.random() - 0.5) * 0.12;
    }
  }
  for (let i = 0; i < 700; i++) if (wakeLives[i] > 0) { wakeLives[i] -= dt; wakePositions[i * 3] += wakeVX[i] * dt; wakePositions[i * 3 + 2] += wakeVZ[i] * dt; wakePositions[i * 3 + 1] = waveHeight(wakePositions[i * 3], wakePositions[i * 3 + 2], time) + 0.14; } else wakePositions[i * 3 + 1] = -100;
  wakeGeometry.attributes.position.needsUpdate = true;

  aiBoats.forEach((ai, i) => {
    ai.userData.heading += Math.sin(time * 0.18 + i) * dt * 0.12;
    ai.position.x += Math.sin(ai.userData.heading) * 1.8 * dt;
    ai.position.z -= Math.cos(ai.userData.heading) * 1.8 * dt;
    ai.position.y = waveHeight(ai.position.x, ai.position.z, time) + 0.35;
    ai.rotation.y = ai.userData.heading;
    ai.rotation.z = Math.sin(time * 1.2 + i) * 0.022;
    ai.rotation.x = Math.sin(time * 0.95 + i * 0.7) * 0.014;
    if (Math.hypot(ai.position.x - boatX, ai.position.z - boatZ) < 4.5) {
      boatX -= forwardVector.x * 0.8;
      boatZ -= forwardVector.z * 0.8;
      speed *= -0.25;
    }
  });

  const desiredCamera = new THREE.Vector3(boatX, 0, boatZ).add(new THREE.Vector3(Math.sin(heading) * 13.5, 8.3, Math.cos(heading) * 13.5));
  camera.position.lerp(desiredCamera, 1 - Math.exp(-6.5 * dt)); camera.lookAt(boatX, 2.25, boatZ);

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
  updateChunks(); renderer.render(scene, camera);
}

updateChunks(); animate();
document.querySelector('#keep-exploring-button')?.addEventListener('click', () => { document.querySelector('#finish-card')?.classList.add('hidden'); objectiveLabel.textContent = 'Free exploration'; objectiveDistance.textContent = 'NO ACTIVE QUEST'; });
document.querySelector('#restart-button')?.addEventListener('click', () => location.reload());
document.querySelector('#resume-button')?.addEventListener('click', () => document.querySelector('#pause-overlay')?.classList.add('hidden'));
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); });

if (firstFrame) {
    firstFrame = false;
    const loading = document.querySelector('#loading-screen');
    const loadingBar = document.querySelector('#loading-bar');
    if (loadingBar) loadingBar.style.width = '100%';
    setTimeout(() => loading?.classList.add('loaded'), 350);
  }